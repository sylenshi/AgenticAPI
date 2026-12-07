import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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
  return { routePending: ref(false), routeError: ref(null) }
})
vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return {
    ...actual,
    useRoute: () => ({ matched: [] }),
    useRouter: () => ({ push: mocks.push }),
  }
})

function mockMatchMedia(desktop: boolean, reducedMotion = false) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? reducedMotion : desktop,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

function mountHome() {
  return shallowMount(Home, {
    global: {
      stubs: {
        LobeIcon: true,
        LineChart: true,
        NButton: { template: '<button><slot name="icon" /><slot /></button>' },
        ChevronDownOutline: true,
        ChevronForwardOutline: true,
        SparklesOutline: true,
      },
    },
  })
}

function setSlideLayout(wrapper: ReturnType<typeof mountHome>, offsets = [0, 800, 1600, 2400, 3200, 4000]) {
  const container = wrapper.get('.home-page').element as HTMLElement
  Object.defineProperty(container, 'clientHeight', { configurable: true, value: 800 })
  Object.defineProperty(container, 'scrollTop', { configurable: true, writable: true, value: 0 })
  wrapper.findAll('.slide').forEach((slide, index) => {
    Object.defineProperty(slide.element, 'offsetTop', { configurable: true, value: offsets[index] })
  })
  return container
}

import App from '@/App.vue'
import Home from '@/views/home/index.vue'

describe('app bootstrap and home smoke', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((value) => {
      if (typeof value === 'function') value.mockReset()
    })
    mockMatchMedia(false)
    vi.mocked(requestAnimationFrame).mockImplementation(() => 1)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('loads global model, site, and user data on app mount', async () => {
    shallowMount(App, {
      global: {
        stubs: {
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
    const wrapper = mountHome()

    expect(wrapper.find('.home-page').exists()).toBe(true)
    expect(wrapper.findAll('.mock-model-card')).toHaveLength(3)
    expect(wrapper.get('.mock-model-feature').text()).toContain('免费')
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

  it('syncs the active slide from the real scroll position', async () => {
    const wrapper = mountHome()
    const container = setSlideLayout(wrapper)
    vi.mocked(requestAnimationFrame).mockImplementation((callback) => {
      callback(0)
      return 1
    })

    container.scrollTop = 1600
    container.dispatchEvent(new Event('scroll'))
    await nextTick()

    expect(wrapper.find('.slide-counter').text().replace(/\s/g, '')).toBe('03/06')
    expect(wrapper.findAll('.slide')[2].classes()).toContain('is-active')
    expect(wrapper.findAll('.slide-dot')[2].attributes('aria-current')).toBe('true')
  })

  it('queues navigation during a smooth scroll and releases on scrollend', async () => {
    mockMatchMedia(true)
    const wrapper = mountHome()
    const container = setSlideLayout(wrapper)
    const scrollTo = vi.mocked(container.scrollTo)

    container.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true }))
    expect(scrollTo).toHaveBeenCalledWith({ top: 800, behavior: 'smooth' })

    await wrapper.findAll('.slide-dot')[2].trigger('click')
    container.dispatchEvent(new Event('scrollend'))

    expect(scrollTo).toHaveBeenCalledTimes(2)
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 1600, behavior: 'smooth' })
  })

  it('releases the scroll lock after the fallback timeout', async () => {
    vi.useFakeTimers()
    mockMatchMedia(true)
    const wrapper = mountHome()
    const container = setSlideLayout(wrapper)
    const scrollTo = vi.mocked(container.scrollTo)

    container.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true }))
    vi.advanceTimersByTime(1200)
    await wrapper.findAll('.slide-dot')[2].trigger('click')

    expect(scrollTo).toHaveBeenCalledTimes(2)
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 1600, behavior: 'smooth' })
  })

  it('does not hijack horizontal wheel scrolling', () => {
    mockMatchMedia(true)
    const wrapper = mountHome()
    const container = setSlideLayout(wrapper)
    const event = new WheelEvent('wheel', { deltaX: 120, deltaY: 5, bubbles: true, cancelable: true })

    container.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(false)
    expect(container.scrollTo).not.toHaveBeenCalled()
  })

  it('uses instant scrolling when reduced motion is requested', () => {
    mockMatchMedia(true, true)
    const wrapper = mountHome()
    const container = setSlideLayout(wrapper)

    container.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true }))

    expect(container.scrollTo).toHaveBeenCalledWith({ top: 800, behavior: 'auto' })
  })

  it('scrolls to the slide offset instead of assuming equal page heights', async () => {
    mockMatchMedia(true)
    const wrapper = mountHome()
    const container = setSlideLayout(wrapper, [0, 800, 1750, 2600, 3450, 4300])

    await wrapper.findAll('.slide-dot')[2].trigger('click')

    expect(container.scrollTo).toHaveBeenCalledWith({ top: 1750, behavior: 'smooth' })
  })

  it('supports Home and End keyboard navigation', () => {
    mockMatchMedia(true)
    const wrapper = mountHome()
    const container = setSlideLayout(wrapper)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'End' }))

    expect(container.scrollTo).toHaveBeenCalledWith({ top: 4000, behavior: 'smooth' })
  })

  it('leaves mobile touch scrolling to the browser', () => {
    const wrapper = mountHome()
    const container = setSlideLayout(wrapper)

    container.dispatchEvent(new Event('touchstart'))
    container.dispatchEvent(new Event('touchmove'))

    expect(container.scrollTo).not.toHaveBeenCalled()
  })
})
