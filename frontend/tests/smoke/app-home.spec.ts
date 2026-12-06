import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { shallowMount } from '@vue/test-utils'

const mocks = vi.hoisted(() => ({
  loadModels: vi.fn(),
  loadSite: vi.fn(),
  fetchUser: vi.fn(),
  openAuthDialog: vi.fn(),
  push: vi.fn(),
  models: Array.from({ length: 8 }, (_, index) => ({
    name: `model-${index + 1}`,
    icon: 'OpenAI',
    status: true,
    isPin: index === 0,
    modelGroup: index % 2 === 0 ? 'free' : 'vip',
    inputPrice: 1,
    cachePrice: 0,
    outputPrice: 2,
  })),
}))

vi.mock('@/stores/modelList', () => ({
  useModelListStore: () => ({
    totalModelList: mocks.models,
    loadTotalModels: mocks.loadModels,
  }),
}))
vi.mock('@/stores/site', () => ({
  useSiteStore: () => ({ loadSiteInfo: mocks.loadSite }),
}))
vi.mock('@/stores/user', () => ({
  useUserStore: () => ({
    isLoggedIn: false,
    fetchUserInfo: mocks.fetchUser,
    openAuthDialog: mocks.openAuthDialog,
  }),
}))
vi.mock('@/utils/message', () => ({
  Message: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  },
  dialog: { create: vi.fn() },
  notification: {},
}))
vi.mock('@/router', async () => {
  const { ref } = await import('vue')
  return { routePending: ref(false) }
})
vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return {
    ...actual,
    useRouter: () => ({ push: mocks.push }),
  }
})

import App from '@/App.vue'
import Home from '@/views/home/index.vue'

describe('app bootstrap and home smoke', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((value) => {
      if (typeof value === 'function') value.mockReset()
    })
  })

  it('loads global model, site, and user data on app mount', async () => {
    shallowMount(App, {
      global: {
        stubs: {
          'a-config-provider': { template: '<div><slot /></div>' },
          'n-config-provider': { template: '<div><slot /></div>' },
          AppHeader: true,
          RouterView: { template: '<div data-test="router-view" />' },
        },
      },
    })

    await nextTick()

    expect(mocks.loadModels).toHaveBeenCalledTimes(1)
    expect(mocks.loadSite).toHaveBeenCalledTimes(1)
    expect(mocks.fetchUser).toHaveBeenCalledTimes(1)
  })

  it('renders the home page and ignores slide keys inside open dialogs', async () => {
    const wrapper = shallowMount(Home, {
      global: {
        stubs: {
          LobeIcon: true,
          LineChart: true,
          NButton: { template: '<button><slot name="icon" /><slot /></button>' },
          ChevronDownOutline: true,
          ChevronForwardOutline: true,
        },
      },
    })

    expect(wrapper.find('.home-page').exists()).toBe(true)
    expect(wrapper.findAll('.mock-model-card')).toHaveLength(8)
    expect(wrapper.text()).toContain('新一代智能 API 中转站')

    const dialog = document.createElement('div')
    dialog.className = 'n-modal'
    const closeButton = document.createElement('button')
    dialog.appendChild(closeButton)
    document.body.appendChild(dialog)
    closeButton.focus()
    closeButton.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await nextTick()

    expect(wrapper.find('.slide-counter').text().replace(/\s/g, '')).toBe('01/06')
    dialog.remove()
  })
})
