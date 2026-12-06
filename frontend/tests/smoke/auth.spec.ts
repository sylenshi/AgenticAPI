import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  guestLogin: vi.fn(),
  getUserInfo: vi.fn(),
  updateAvatar: vi.fn(),
  warning: vi.fn(),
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
  Message: { warning: mocks.warning },
}))

import { useUserStore } from '@/stores/user'

const userInfo = {
  username: 'alice',
  nickname: 'Alice',
  isAdmin: false,
  isGuest: false,
}

describe('authentication smoke', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    Object.values(mocks).forEach((mock) => mock.mockReset())
  })

  it('persists the token and user info after login', async () => {
    mocks.login.mockResolvedValue({ data: { token: 'token-1', userInfo } })
    const store = useUserStore()

    await expect(store.loginAction({ username: 'alice', password: 'secret' })).resolves.toEqual(userInfo)
    expect(localStorage.getItem('agenticapi_token')).toBe('token-1')
    expect(store.token).toBe('token-1')
    expect(store.userInfo).toEqual(userInfo)
  })

  it('keeps the logged-out state when login fails', async () => {
    mocks.login.mockRejectedValue(new Error('密码错误'))
    const store = useUserStore()

    await expect(store.loginAction({ username: 'alice', password: 'wrong' })).rejects.toThrow('密码错误')
    expect(store.token).toBe('')
    expect(store.userInfo).toBeNull()
    expect(localStorage.getItem('agenticapi_token')).toBeNull()
  })

  it('clears invalid auth state and opens the login dialog on unauthorized', () => {
    const store = useUserStore()
    store.token = 'expired-token'
    store.userInfo = userInfo

    store.handleUnauthorized()

    expect(store.token).toBe('')
    expect(store.userInfo).toBeNull()
    expect(store.authDialogVisible).toBe(true)
    expect(store.authDialogMode).toBe('login')
    expect(mocks.warning).toHaveBeenCalledWith('请先登录')
  })
})
