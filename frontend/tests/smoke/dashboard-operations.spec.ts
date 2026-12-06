import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'

const mocks = vi.hoisted(() => ({
  getOperations: vi.fn(),
  uploadOperations: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
}))

vi.mock('@/api/operations', () => ({
  getOperations: mocks.getOperations,
  uploadOperations: mocks.uploadOperations,
}))

vi.mock('@/api/request', () => ({
  getErrorMessage: (_error: unknown, fallback: string) => fallback,
}))

vi.mock('@/utils/message', () => ({
  Message: { success: mocks.success, error: mocks.error, warning: vi.fn(), info: vi.fn() },
}))

import Operations from '@/views/Dashboard/Operations.vue'

const NButtonStub = defineComponent({
  props: ['type', 'size', 'quaternary', 'loading', 'disabled', 'text'],
  emits: ['click'],
  template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>',
})
const NInputStub = defineComponent({
  props: ['value', 'placeholder', 'type', 'clearable', 'size'],
  emits: ['update:value', 'change'],
  template: '<input :value="value" :placeholder="placeholder" @change="$emit(\'change\')" />',
})
const NDrawerStub = defineComponent({
  props: ['show', 'width', 'maskClosable', 'displayDirective', 'ariaLabel', 'contentStyle'],
  emits: ['update:show'],
  template: '<aside v-if="show"><slot /></aside>',
})
const NFormStub = defineComponent({ props: ['model', 'layout'], template: '<form><slot /></form>' })
const NFormItemStub = defineComponent({ props: ['label', 'path'], template: '<label><slot /></label>' })
const NDividerStub = defineComponent({ template: '<hr />' })
const NTagStub = defineComponent({ props: ['type', 'size', 'bordered'], template: '<span><slot /></span>' })
const NProgressStub = defineComponent({
  props: ['type', 'percentage', 'status', 'color', 'showText', 'size'],
  template: '<div class="progress-stub" />',
})
const RefreshOutlineStub = defineComponent({ template: '<i />' })
const SettingsOutlineStub = defineComponent({ template: '<i />' })
const SyncOutlineStub = defineComponent({ template: '<i />' })
const OpenOutlineStub = defineComponent({ template: '<i />' })

const globalStubs = {
  Button: NButtonStub,
  Input: NInputStub,
  Drawer: NDrawerStub,
  Form: NFormStub,
  FormItem: NFormItemStub,
  Divider: NDividerStub,
  Tag: NTagStub,
  Progress: NProgressStub,
  RefreshOutline: RefreshOutlineStub,
  SettingsOutline: SettingsOutlineStub,
  SyncOutline: SyncOutlineStub,
  OpenOutline: OpenOutlineStub,
}

const operationsData = {
  status: { vol: '200', stepfun: '200', zai2: '200', antigravity: '200' },
  vol_usage: {
    volFiveHourUsed: 45, volFiveHourTotal: 100, volFiveHourResetAt: null,
    volWeeklyUsed: 320, volWeeklyTotal: 1000, volWeeklyResetAt: null,
    volMonthlyUsed: 1200, volMonthlyTotal: 5000, volMonthlyResetAt: null,
  },
  stepfun_usage: {
    stepfunFiveHourUsed: 82, stepfunFiveHourTotal: 100, stepfunFiveHourResetAt: null,
    stepfunWeeklyUsed: 500, stepfunWeeklyTotal: 1000, stepfunWeeklyResetAt: null,
    stepfunMonthlyUsed: 1500, stepfunMonthlyTotal: 3000, stepfunMonthlyResetAt: null,
  },
  zai2_usage: {
    zaiFiveHourUsed: 96, zaiFiveHourTotal: 100, zaiFiveHourResetAt: null,
    zaiWeeklyUsed: 700, zaiWeeklyTotal: 1000, zaiWeeklyResetAt: null,
    zaiMonthlyUsed: 1800, zaiMonthlyTotal: 2000, zaiMonthlyResetAt: null,
  },
  antigravity_usage: {
    agFiveHourUsed: 30, agFiveHourTotal: 100, agFiveHourResetAt: null,
    agWeeklyUsed: 450, agWeeklyTotal: 1000, agWeeklyResetAt: null,
  },
}

beforeEach(() => {
  Object.values(mocks).forEach((value) => {
    if (typeof value === 'function') value.mockReset()
  })
  localStorage.clear()
  mocks.getOperations.mockResolvedValue({ data: operationsData })
  mocks.uploadOperations.mockResolvedValue({ data: null })
})

describe('dashboard operations (Naive UI)', () => {
  it('renders all plan windows as 0-100 progress values and refreshes one channel', async () => {
    const wrapper = mount(Operations, { global: { stubs: globalStubs } })
    await flushPromises()

    expect(mocks.getOperations).toHaveBeenCalledWith('all')
    const percentages = wrapper.findAllComponents(NProgressStub).map((progress) => progress.props('percentage'))
    expect(percentages).toEqual([45, 32, 24, 82, 50, 50, 96, 70, 90, 30, 45])

    await wrapper.findAllComponents(NButtonStub).find((button) => button.text() === '刷新')!.trigger('click')
    await flushPromises()
    expect(mocks.getOperations).toHaveBeenLastCalledWith('vol')
  })

  it('persists credential edits locally and uploads the existing payload', async () => {
    const wrapper = mount(Operations, { global: { stubs: globalStubs } })
    await flushPromises()

    await wrapper.findAllComponents(NButtonStub).find((button) => button.text().includes('设置凭证'))!.trigger('click')
    await nextTick()
    expect(wrapper.getComponent(NDrawerStub).props('show')).toBe(true)
    expect(wrapper.findAllComponents(NInputStub)).toHaveLength(5)

    const token = wrapper.findAllComponents(NInputStub)[0]
    token.vm.$emit('update:value', 'mock-token')
    token.vm.$emit('change')
    await nextTick()
    expect(JSON.parse(localStorage.getItem('tokenplan_settings') ?? '{}')).toEqual(expect.objectContaining({ brmToken: 'mock-token' }))

    await wrapper.findAllComponents(NButtonStub).find((button) => button.text() === '保存到服务器')!.trigger('click')
    await flushPromises()
    expect(mocks.uploadOperations).toHaveBeenCalledWith(expect.objectContaining({ brmToken: 'mock-token' }))
  })
})
