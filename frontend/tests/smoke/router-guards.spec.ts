import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const mocks = vi.hoisted(() => ({
  warning: vi.fn(),
  getUserInfo: vi.fn(),
}))

vi.mock('@/utils/message', () => ({
  Message: {
    warning: mocks.warning,
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
  dialog: { create: vi.fn() },
  notification: {},
}))
vi.mock('@/api/user', () => ({
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  guestLogin: vi.fn(),
  getUserInfo: mocks.getUserInfo,
  updateAvatar: vi.fn(),
}))

import router, { routePending } from '@/router'
import { useUserStore } from '@/stores/user'

const adminInfo = {
  username: 'admin',
  nickname: 'Admin',
  isAdmin: true,
  isGuest: false,
}

describe('router guard smoke', () => {
  beforeEach(async () => {
    setActivePinia(createPinia())
    localStorage.clear()
    mocks.warning.mockReset()
    mocks.getUserInfo.mockReset()
    await router.push('/home')
  })

  it('opens login and blocks protected navigation for guests', async () => {
    const store = useUserStore()

    await router.push('/monitor')

    expect(router.currentRoute.value.path).toBe('/home')
    expect(store.authDialogVisible).toBe(true)
    expect(store.authDialogMode).toBe('login')
    expect(store.consumeRedirectAfterLogin()).toBe('/monitor')
    expect(routePending.value).toBe(false)
  })

  it('blocks non-admin users from admin routes', async () => {
    const store = useUserStore()
    store.token = 'token-1'
    store.userInfo = { ...adminInfo, isAdmin: false }

    await router.push('/dashboard/channels')

    expect(router.currentRoute.value.path).toBe('/home')
    expect(mocks.warning).toHaveBeenCalledWith('需要管理员权限')
    expect(routePending.value).toBe(false)
  })

  it('allows admin users into admin routes', async () => {
    const store = useUserStore()
    store.token = 'token-1'
    store.userInfo = adminInfo

    await router.push('/dashboard/channels')

    expect(router.currentRoute.value.path).toBe('/dashboard/channels')
    expect(routePending.value).toBe(false)
  })

  it('restores missing user info before allowing a protected route', async () => {
    const store = useUserStore()
    store.token = 'token-1'
    let respond!: (response: { data: typeof adminInfo }) => void
    mocks.getUserInfo.mockReturnValue(new Promise(resolve => { respond = resolve }))
    const headerRequest = store.fetchUserInfo()
    const navigation = router.push('/dashboard/keys')
    await vi.waitFor(() => expect(routePending.value).toBe(true))

    expect(mocks.getUserInfo).toHaveBeenCalledTimes(1)
    respond({ data: adminInfo })
    await Promise.all([headerRequest, navigation])

    expect(mocks.getUserInfo).toHaveBeenCalledTimes(1)
    expect(store.userInfo).toEqual(adminInfo)
    expect(router.currentRoute.value.path).toBe('/dashboard/keys')
    expect(routePending.value).toBe(false)
  })
})
