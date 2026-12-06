import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  guestLogin: vi.fn(),
  getUserInfo: vi.fn(),
  updateAvatar: vi.fn(),
  message: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  },
}))

vi.mock('@/api/user', () => ({
  login: mocks.login,
  register: mocks.register,
  logout: mocks.logout,
  guestLogin: mocks.guestLogin,
  getUserInfo: mocks.getUserInfo,
  updateAvatar: mocks.updateAvatar,
}))
vi.mock('@/utils/message', () => ({
  Message: mocks.message,
  dialog: { create: vi.fn() },
  notification: {},
}))
vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return {
    ...actual,
    useRouter: () => ({ push: mocks.push }),
  }
})

import AuthDialog from '@/components/auth/AuthDialog.vue'
import GuestDialog from '@/components/auth/GuestDialog.vue'
import { useUserStore } from '@/stores/user'

const userInfo = {
  username: 'alice',
  nickname: 'Alice',
  isAdmin: false,
  isGuest: false,
}

/** NModal 通过 Teleport 渲染到 body，统一从 document 里查询弹窗内的元素 */
function query<T extends Element = Element>(selector: string): T | null {
  return document.querySelector(`.n-modal ${selector}`)
}

function queryAll<T extends Element = Element>(selector: string): T[] {
  return Array.from(document.querySelectorAll(`.n-modal ${selector}`))
}

function modalText(): string {
  return document.querySelector('.n-modal')?.textContent ?? ''
}

/** 按 visible 文本找弹窗里的 Naive 按钮（渲染为原生 button） */
function buttonByText(text: string): HTMLButtonElement | null {
  return queryAll<HTMLButtonElement>('button.n-button')
    .find((btn) => btn.textContent?.includes(text)) ?? null
}

/** 模拟用户输入：写值后派发原生 input 事件，让 NInput 的 v-model:value 生效 */
async function fillInput(selector: string, value: string) {
  const input = query<HTMLInputElement>(selector)
  expect(input, `input not found: ${selector}`).toBeTruthy()
  input!.value = value
  input!.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
}

/** 挂载 AuthDialog：弹窗显隐由 store 驱动（storeToRefs 要求真实 pinia store） */
function mountAuth(): VueWrapper {
  const pinia = createPinia()
  setActivePinia(pinia)
  return mount(AuthDialog, { global: { plugins: [pinia] } })
}

/** 挂载 GuestDialog：模拟父组件的 v-model:show（emit 后回写 prop） */
function mountGuest(): VueWrapper {
  const pinia = createPinia()
  setActivePinia(pinia)
  let wrapper!: VueWrapper
  wrapper = mount(GuestDialog, {
    global: { plugins: [pinia] },
    props: {
      show: false,
      'onUpdate:show': (value: boolean) => wrapper.setProps({ show: value }),
    },
  })
  return wrapper
}

describe('AuthDialog (Naive UI)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('opens and closes through v-model:show bound to the store', async () => {
    const wrapper = mountAuth()
    const store = useUserStore()

    expect(document.querySelector('.n-modal')).toBeNull()

    store.openAuthDialog('login')
    await flushPromises()

    expect(modalText()).toContain('登录')
    expect(queryAll('.n-input')).toHaveLength(2)
    expect(query<HTMLInputElement>('input')).toBeTruthy()

    // 点右上角关闭按钮，v-model:show 写回 store
    const closeButton = document.querySelector<HTMLButtonElement>('.n-modal .n-base-close')
    expect(closeButton).toBeTruthy()
    closeButton!.click()
    await flushPromises()

    expect(store.authDialogVisible).toBe(false)
    wrapper.unmount()
  })

  it('switches to register mode and resets fields', async () => {
    mountAuth()
    const store = useUserStore()
    store.openAuthDialog('login')
    await flushPromises()

    await fillInput('input[placeholder="2-50 个字符"]', 'alice')
    await fillInput('input[placeholder="6-100 个字符"]', 'secret123')

    // 底部文字链接切换模式，watch 触发 resetFields（清值 + 清校验状态）
    document.querySelector<HTMLAnchorElement>('.n-modal .auth-switch-link')!.click()
    await flushPromises()

    expect(modalText()).toContain('注册')
    expect(queryAll('.n-input')).toHaveLength(3)
    expect(query<HTMLInputElement>('input[placeholder="2-50 个字符"]')!.value).toBe('')
    expect(query<HTMLInputElement>('input[placeholder="6-100 个字符"]')!.value).toBe('')
    expect(query<HTMLInputElement>('input[placeholder="再次输入密码"]')!.value).toBe('')
  })

  it('does not submit when validation fails', async () => {
    mountAuth()
    const store = useUserStore()
    store.openAuthDialog('login')
    await flushPromises()

    // 用户名 1 个字符、密码 3 个字符，均低于 min 限制
    await fillInput('input[placeholder="2-50 个字符"]', 'a')
    await fillInput('input[placeholder="6-100 个字符"]', '123')

    buttonByText('登录')!.click()
    await flushPromises()

    expect(mocks.login).not.toHaveBeenCalled()
    expect(store.authDialogVisible).toBe(true)
  })

  it('blocks register submit when confirm password differs', async () => {
    mountAuth()
    const store = useUserStore()
    store.openAuthDialog('register')
    await flushPromises()

    await fillInput('input[placeholder="2-50 个字符"]', 'alice')
    await fillInput('input[placeholder="6-100 个字符"]', 'secret123')
    await fillInput('input[placeholder="再次输入密码"]', 'different')

    buttonByText('注册')!.click()
    await flushPromises()

    expect(mocks.register).not.toHaveBeenCalled()
    expect(modalText()).toContain('两次输入的密码不一致')
    expect(store.authDialogVisible).toBe(true)
  })

  it('submits login on Enter key with valid fields', async () => {
    mountAuth()
    const store = useUserStore()
    mocks.login.mockResolvedValue({ data: { token: 'token-1', userInfo } })
    store.openAuthDialog('login')
    await flushPromises()

    await fillInput('input[placeholder="2-50 个字符"]', 'alice')
    await fillInput('input[placeholder="6-100 个字符"]', 'secret123')

    // 表单上监听 @keyup.enter（事件从输入框冒泡到 form）
    query<HTMLInputElement>('input[placeholder="2-50 个字符"]')!
      .dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }))
    await flushPromises()

    expect(mocks.login).toHaveBeenCalledWith({ username: 'alice', password: 'secret123' })
    expect(store.authDialogVisible).toBe(false)
  })

  it('logs in, toasts success, closes and redirects back', async () => {
    mountAuth()
    const store = useUserStore()
    mocks.login.mockResolvedValue({ data: { token: 'token-1', userInfo } })
    // 路由守卫拦截时记录的回跳地址
    store.openAuthDialog('login', '/dashboard')
    await flushPromises()

    await fillInput('input[placeholder="2-50 个字符"]', 'alice')
    await fillInput('input[placeholder="6-100 个字符"]', 'secret123')

    buttonByText('登录')!.click()
    await flushPromises()

    expect(mocks.login).toHaveBeenCalledTimes(1)
    expect(mocks.message.success).toHaveBeenCalledWith('欢迎回来，alice')
    expect(store.authDialogVisible).toBe(false)
    expect(mocks.push).toHaveBeenCalledWith('/dashboard')
  })

  it('registers successfully and closes without redirect', async () => {
    mountAuth()
    const store = useUserStore()
    mocks.register.mockResolvedValue({ data: { token: 'token-1', userInfo } })
    store.openAuthDialog('register')
    await flushPromises()

    await fillInput('input[placeholder="2-50 个字符"]', 'alice')
    await fillInput('input[placeholder="6-100 个字符"]', 'secret123')
    await fillInput('input[placeholder="再次输入密码"]', 'secret123')

    buttonByText('注册')!.click()
    await flushPromises()

    expect(mocks.register).toHaveBeenCalledWith({ username: 'alice', password: 'secret123' })
    expect(mocks.message.success).toHaveBeenCalledWith('注册成功，欢迎加入')
    expect(store.authDialogVisible).toBe(false)
    expect(mocks.push).not.toHaveBeenCalled()
  })

  it('shows a login failure message and keeps the dialog open', async () => {
    mountAuth()
    const store = useUserStore()
    mocks.login.mockRejectedValue(new Error('用户名或密码错误'))
    store.openAuthDialog('login')
    await flushPromises()

    await fillInput('input[placeholder="2-50 个字符"]', 'alice')
    await fillInput('input[placeholder="6-100 个字符"]', 'wrong-password')

    buttonByText('登录')!.click()
    await flushPromises()

    expect(mocks.message.error).toHaveBeenCalledWith('用户名或密码错误')
    expect(store.authDialogVisible).toBe(true)
  })

  it('keeps the submit button loading until the action settles', async () => {
    mountAuth()
    const store = useUserStore()
    let resolveLogin!: (value: { data: { token: string; userInfo: typeof userInfo } }) => void
    mocks.login.mockImplementation(
      () => new Promise((resolve) => { resolveLogin = resolve }),
    )
    store.openAuthDialog('login')
    await flushPromises()

    await fillInput('input[placeholder="2-50 个字符"]', 'alice')
    await fillInput('input[placeholder="6-100 个字符"]', 'secret123')

    buttonByText('登录')!.click()
    await flushPromises()
    expect(query('.n-button')!.className).toContain('n-button--loading')

    resolveLogin({ data: { token: 'token-1', userInfo } })
    await flushPromises()

    expect(query('.n-button')!.className).not.toContain('n-button--loading')
    expect(mocks.message.success).toHaveBeenCalledWith('欢迎回来，alice')
    expect(store.authDialogVisible).toBe(false)
  })
})

describe('GuestDialog (Naive UI)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('opens on v-model:show and emits update:show false on cancel', async () => {
    const wrapper = mountGuest()

    await wrapper.setProps({ show: true })
    await flushPromises()

    expect(modalText()).toContain('注意事项')
    expect(modalText()).toContain('数据不会跨会话保留')
    // 对外暴露的是 v-model:show（父组件 AppHeader 用它开关弹窗）
    expect(wrapper.emitted('update:show')).toBeUndefined()

    buttonByText('取消')!.click()
    await flushPromises()

    expect(wrapper.emitted('update:show')?.at(-1)).toEqual([false])
    expect(wrapper.props('show')).toBe(false)
  })

  it('keeps the confirm button loading while the guest request is pending', async () => {
    const wrapper = mountGuest()
    let resolveGuest!: (value: { data: { token: string; userInfo: typeof userInfo } }) => void
    mocks.guestLogin.mockImplementation(
      () => new Promise((resolve) => { resolveGuest = resolve }),
    )

    await wrapper.setProps({ show: true })
    await flushPromises()

    buttonByText('继续以访客浏览')!.click()
    await flushPromises()

    expect(mocks.guestLogin).toHaveBeenCalledTimes(1)
    expect(buttonByText('继续以访客浏览')!.className).toContain('n-button--loading')
    // 请求进行中取消按钮禁用
    expect(buttonByText('取消')!.disabled).toBe(true)

    resolveGuest({
      data: {
        token: 'guest-token',
        userInfo: { username: 'guest-1', nickname: '访客小号', isAdmin: false, isGuest: true },
      },
    })
    await flushPromises()

    expect(mocks.message.success).toHaveBeenCalledWith('已进入访客模式（访客小号，24 小时内有效）')
    expect(wrapper.emitted('update:show')?.at(-1)).toEqual([false])
    expect(wrapper.props('show')).toBe(false)
  })

  it('keeps the dialog open and toasts the error when guest login fails', async () => {
    const wrapper = mountGuest()
    mocks.guestLogin.mockRejectedValue(new Error('访客额度已用完'))

    await wrapper.setProps({ show: true })
    await flushPromises()

    buttonByText('继续以访客浏览')!.click()
    await flushPromises()

    expect(mocks.message.error).toHaveBeenCalledWith('访客额度已用完')
    expect(wrapper.emitted('update:show')).toBeUndefined()
    expect(wrapper.props('show')).toBe(true)
  })
})
