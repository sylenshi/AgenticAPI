import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, reactive } from 'vue'
import { flushPromises, shallowMount } from '@vue/test-utils'

const mocks = vi.hoisted(() => ({
  route: { path: '/home' },
  push: vi.fn(),
  openAuthDialog: vi.fn(),
  fetchUserInfo: vi.fn(),
  updateAvatarAction: vi.fn(),
  logoutAction: vi.fn(),
  confirmDialog: vi.fn(),
  success: vi.fn(),
  store: null as Record<string, unknown> | null,
}))

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return {
    ...actual,
    useRoute: () => mocks.route,
    useRouter: () => ({ push: mocks.push }),
  }
})

vi.mock('@/stores/user', () => ({
  useUserStore: () => mocks.store,
}))

vi.mock('@/utils/message', () => ({
  Message: { success: mocks.success },
}))

vi.mock('@/utils/feedback', () => ({
  confirmDialog: mocks.confirmDialog,
}))

import AppHeader from '@/layouts/AppHeader.vue'

const NButtonStub = defineComponent({
  props: ['type', 'size', 'quaternary', 'loading'],
  emits: ['click'],
  template: '<button :data-type="type" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>',
})

const NAvatarStub = defineComponent({
  props: ['size'],
  template: '<span class="avatar-stub"><slot /></span>',
})

const NDropdownStub = defineComponent({
  props: ['options', 'show', 'trigger'],
  emits: ['select', 'update:show'],
  template: '<div class="dropdown-stub"><slot /></div>',
})

const GuestDialogStub = defineComponent({
  props: ['show'],
  template: '<div class="guest-dialog-stub" />',
})

function mountHeader() {
  return shallowMount(AppHeader, {
    global: {
      stubs: {
        Button: NButtonStub,
        Avatar: NAvatarStub,
        Dropdown: NDropdownStub,
        AuthDialog: true,
        GuestDialog: GuestDialogStub,
        RouterLink: { props: ['to'], template: '<a><slot /></a>' },
      },
    },
  })
}

describe('global header migration', () => {
  beforeEach(() => {
    mocks.route.path = '/home'
    Object.values(mocks).forEach((value) => {
      if (typeof value === 'function') value.mockReset()
    })
    mocks.store = reactive({
      isLoggedIn: false,
      userInfo: null,
      displayName: 'Alice',
      openAuthDialog: mocks.openAuthDialog,
      fetchUserInfo: mocks.fetchUserInfo,
      updateAvatarAction: mocks.updateAvatarAction,
      logoutAction: mocks.logoutAction,
    })
  })

  it('opens login, register, and guest entry points without changing their actions', async () => {
    const wrapper = mountHeader()
    const buttons = wrapper.findAllComponents(NButtonStub)
    const clickButton = async (text: string) => {
      const button = buttons.find((item) => item.text() === text)
      expect(button).toBeDefined()
      await button!.trigger('click')
    }

    await clickButton('登录')
    await clickButton('免费注册')
    await clickButton('访客')

    expect(mocks.openAuthDialog).toHaveBeenNthCalledWith(1, 'login')
    expect(mocks.openAuthDialog).toHaveBeenNthCalledWith(2, 'register')
    expect(wrapper.findComponent(GuestDialogStub).props('show')).toBe(true)
  })

  it('keeps dashboard navigation active and clears the highlight on docs', () => {
    mocks.route.path = '/dashboard/keys'
    const dashboard = mountHeader()
    expect(dashboard.findAll('.nav-link.active').map((link) => link.text())).toEqual(['控制台'])

    mocks.route.path = '/docs'
    const docs = mountHeader()
    expect(docs.findAll('.nav-link.active')).toHaveLength(0)
  })

  it('uses the selected mobile option as the router target', async () => {
    const wrapper = mountHeader()
    const dropdown = wrapper.findAllComponents(NDropdownStub)[0]

    expect(dropdown.props('options')).toEqual(expect.arrayContaining([
      { label: '首页', key: '/home' },
      { label: '模型广场', key: '/models' },
    ]))
    dropdown.vm.$emit('select', '/models')
    await flushPromises()
    expect(mocks.push).toHaveBeenCalledWith('/models')
  })

  it('refreshes user info on menu open and dispatches user commands', async () => {
    mocks.store!.isLoggedIn = true
    mocks.store!.userInfo = { avatar: '', balance: '12.34' }
    const wrapper = mountHeader()
    const dropdown = wrapper.findAllComponents(NDropdownStub)[1]

    dropdown.vm.$emit('update:show', true)
    expect(mocks.fetchUserInfo).toHaveBeenCalledTimes(1)
    expect(dropdown.props('options')).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: 'balance', label: '余额 12.34 元' }),
      expect.objectContaining({ key: 'avatar' }),
      expect.objectContaining({ key: 'docs' }),
      expect.objectContaining({ key: 'logout' }),
    ]))

    dropdown.vm.$emit('select', 'avatar')
    dropdown.vm.$emit('select', 'docs')
    await flushPromises()

    expect(mocks.updateAvatarAction).toHaveBeenCalledTimes(1)
    expect(mocks.push).toHaveBeenCalledWith('/docs')
  })

  it('renders the avatar image when the user has one', () => {
    mocks.store!.isLoggedIn = true
    mocks.store!.userInfo = { avatar: '/avatars/alice.png', balance: '0.00' }
    const wrapper = mountHeader()

    expect(wrapper.find('.user-avatar-img img').attributes('src')).toBe('/avatars/alice.png')
  })

  it('confirms logout and returns dashboard users to the home page', async () => {
    mocks.route.path = '/dashboard/overview'
    mocks.store!.isLoggedIn = true
    mocks.confirmDialog.mockResolvedValue(true)
    const wrapper = mountHeader()
    const dropdown = wrapper.findAllComponents(NDropdownStub)[1]

    dropdown.vm.$emit('select', 'logout')
    await flushPromises()

    expect(mocks.confirmDialog).toHaveBeenCalledWith('确定退出登录吗？', '退出登录', '退出登录', true)
    expect(mocks.logoutAction).toHaveBeenCalledTimes(1)
    expect(mocks.success).toHaveBeenCalledWith('已退出登录')
    expect(mocks.push).toHaveBeenCalledWith('/home')
  })
})
