import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { shallowMount } from '@vue/test-utils'

const mocks = vi.hoisted(() => ({
  route: { path: '/dashboard/overview' },
  store: null as Record<string, unknown> | null,
}))

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return {
    ...actual,
    useRoute: () => mocks.route,
  }
})

vi.mock('@/stores/user', () => ({
  useUserStore: () => mocks.store,
}))

import DashboardLayout from '@/layouts/DashboardLayout.vue'

function mountLayout() {
  return shallowMount(DashboardLayout, {
    global: {
      stubs: {
        RouterLink: { props: ['to'], template: '<a><slot /></a>' },
      },
    },
  })
}

describe('dashboard layout shell', () => {
  beforeEach(() => {
    mocks.route.path = '/dashboard/overview'
    mocks.store = reactive({ isAdmin: false })
  })

  it('shows only the three non-admin destinations for regular users', () => {
    const wrapper = mountLayout()
    expect(wrapper.findAll('.sidebar-nav-link').map((link) => link.text())).toEqual([
      '概览',
      '密钥',
      '兑换',
    ])
  })

  it('shows all eight destinations for administrators', () => {
    mocks.store!.isAdmin = true
    const wrapper = mountLayout()
    expect(wrapper.findAll('.sidebar-nav-link')).toHaveLength(8)
  })

  it('marks the active route for assistive technology', () => {
    mocks.route.path = '/dashboard/keys'
    const wrapper = mountLayout()
    const active = wrapper.find('.sidebar-nav-link.active')

    expect(active.text()).toBe('密钥')
    expect(active.attributes('aria-current')).toBe('page')
    expect(active.attributes('aria-label')).toBe('密钥')
  })

  it('keeps the maintenance agent page full bleed', () => {
    mocks.route.path = '/dashboard/agent'
    mocks.store!.isAdmin = true
    const wrapper = mountLayout()

    expect(wrapper.find('.dashboard-container--full').exists()).toBe(true)
  })
})
