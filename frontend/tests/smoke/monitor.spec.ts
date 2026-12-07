import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import { flushPromises, shallowMount } from '@vue/test-utils'
import type { DataTableColumns } from 'naive-ui'
import type { chatRecordSchema, logItemSchema, userStatsSchema } from '@/types'

const mocks = vi.hoisted(() => ({
  isAdmin: true,
  summary: vi.fn(),
  chats: vi.fn(),
  logs: vi.fn(),
  stats: vi.fn(),
  error: vi.fn(),
}))

vi.mock('@/stores/user', () => ({
  useUserStore: () => ({ isAdmin: mocks.isAdmin }),
}))

vi.mock('@/api/monitor', () => ({
  getSiteSummary: mocks.summary,
  getChatRecords: mocks.chats,
  getMonitorLogs: mocks.logs,
  getUserStats: mocks.stats,
}))

vi.mock('@/api/request', () => ({
  getErrorMessage: (_error: unknown, fallback: string) => fallback,
}))

vi.mock('@/utils/message', () => ({
  Message: { error: mocks.error, success: vi.fn(), info: vi.fn(), warning: vi.fn() },
}))

import Monitor from '@/views/monitor/index.vue'

const NTabsStub = defineComponent({
  props: ['value'],
  emits: ['update:value'],
  template: '<div class="tabs-stub"><slot /></div>',
})
const NTabPaneStub = defineComponent({
  props: ['name', 'tab', 'displayDirective'],
  template: '<section :data-tab="name"><slot /></section>',
})
const NInputStub = defineComponent({
  props: ['value', 'placeholder', 'clearable'],
  emits: ['update:value', 'clear', 'keyup'],
  template: '<input :value="value" :placeholder="placeholder" />',
})
const NButtonStub = defineComponent({
  props: ['type', 'size', 'quaternary', 'loading', 'disabled'],
  emits: ['click'],
  template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>',
})
const NSelectStub = defineComponent({
  props: ['value', 'options', 'multiple', 'clearable', 'maxTagCount'],
  emits: ['update:value'],
  template: '<div class="select-stub" />',
})
const NDatePickerStub = defineComponent({
  props: ['value', 'type', 'clearable', 'shortcuts'],
  emits: ['update:value'],
  template: '<div class="date-picker-stub" />',
})
const NCheckboxStub = defineComponent({
  props: ['checked'],
  emits: ['update:checked'],
  template: '<label><input type="checkbox" /></label>',
})
const NDataTableStub = defineComponent({
  props: ['data', 'loading', 'columns', 'rowKey', 'pagination', 'scrollX', 'bordered'],
  template: '<div class="data-table-stub" />',
})
const NPaginationStub = defineComponent({
  props: ['page', 'pageSize', 'itemCount', 'pageSizes', 'showSizePicker', 'showQuickJumper'],
  emits: ['update:page', 'update:pageSize'],
  template: '<div class="pagination-stub"><slot name="prefix" :item-count="itemCount" /></div>',
})
const NDrawerStub = defineComponent({
  props: ['show', 'title', 'width', 'maskClosable', 'displayDirective'],
  emits: ['update:show'],
  template: '<aside v-if="show" class="drawer-stub"><h2>{{ title }}</h2><slot /></aside>',
})
const NDescriptionsStub = defineComponent({ props: ['column', 'size', 'bordered', 'labelPlacement'], template: '<dl><slot /></dl>' })
const NDescriptionsItemStub = defineComponent({ props: ['label'], template: '<div><dt>{{ label }}</dt><dd><slot /></dd></div>' })
const NEmptyStub = defineComponent({ props: ['description'], template: '<div class="empty-stub">{{ description }}</div>' })
const NSpinStub = defineComponent({ template: '<div class="spin-stub" />' })
const NTagStub = defineComponent({ props: ['type', 'size'], template: '<span><slot /></span>' })
const LineChartStub = defineComponent({
  props: ['xData', 'series', 'unit'],
  template: '<div class="line-chart-stub" />',
})

const globalStubs = {
  Tabs: NTabsStub,
  TabPane: NTabPaneStub,
  Input: NInputStub,
  Button: NButtonStub,
  Select: NSelectStub,
  DatePicker: NDatePickerStub,
  Checkbox: NCheckboxStub,
  DataTable: NDataTableStub,
  Pagination: NPaginationStub,
  Drawer: NDrawerStub,
  Descriptions: NDescriptionsStub,
  DescriptionsItem: NDescriptionsItemStub,
  Empty: NEmptyStub,
  Spin: NSpinStub,
  Tag: NTagStub,
  LineChart: LineChartStub,
  SearchOutline: true,
  RefreshOutline: true,
}

const chat: chatRecordSchema = {
  id: 1,
  userId: 9,
  username: 'alice',
  modelName: 'model-a',
  channelName: 'channel-a',
  inputContent: [{ role: 'user', content: 'hello' }],
  reasoningContent: null,
  outputContent: 'world',
  promptTokens: 3,
  completionTokens: 2,
  cacheTokens: 1,
  cost: 0.01,
  durationMs: 1200,
  createTime: '2026-12-06T10:00:00',
}

const log: logItemSchema = {
  id: 2,
  type: 'api',
  userId: 9,
  username: 'alice',
  action: 'chat',
  detail: 'ok',
  modelName: 'model-a',
  channelName: 'channel-a',
  promptTokens: 3,
  completionTokens: 2,
  cacheTokens: 1,
  cost: 0.01,
  durationMs: 1200,
  createTime: '2026-12-06T10:00:00',
}

const stats: userStatsSchema = {
  totals: { calls: 2, promptTokens: 6, completionTokens: 4, cacheTokens: 2 },
  buckets: [
    { time: '2026-12-05', modelName: 'model-a', calls: 1, promptTokens: 3, completionTokens: 2, cacheTokens: 1 },
    { time: '2026-12-06', modelName: 'model-a', calls: 1, promptTokens: 3, completionTokens: 2, cacheTokens: 1 },
  ],
}

beforeEach(() => {
  mocks.isAdmin = true
  Object.values(mocks).forEach((value) => {
    if (typeof value === 'function') value.mockReset()
  })
  mocks.summary.mockResolvedValue({ data: { calls: 2, promptTokens: 6, completionTokens: 4, cacheTokens: 2 } })
  mocks.chats.mockResolvedValue({ data: { list: [chat], total: 1 } })
  mocks.logs.mockResolvedValue({ data: { list: [log], total: 1 } })
  mocks.stats.mockResolvedValue({ data: stats })
})

describe('Monitor page (Naive UI)', () => {
  it('lazy-loads each tab through the existing API orchestration', async () => {
    const wrapper = shallowMount(Monitor, { global: { stubs: globalStubs } })
    await flushPromises()

    expect(mocks.summary).toHaveBeenCalledTimes(1)
    expect(mocks.chats).toHaveBeenCalledTimes(1)
    expect(mocks.logs).not.toHaveBeenCalled()
    expect(mocks.stats).not.toHaveBeenCalled()

    wrapper.getComponent(NTabsStub).vm.$emit('update:value', 'logs')
    await flushPromises()
    expect(mocks.logs).toHaveBeenCalledTimes(1)

    wrapper.getComponent(NTabsStub).vm.$emit('update:value', 'stats')
    await flushPromises()
    expect(mocks.stats).toHaveBeenCalledWith(expect.objectContaining({
      granularity: 'day',
      start: expect.stringMatching(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/),
      end: expect.stringMatching(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/),
    }))
  })

  it('keeps chat filters and pagination bound to the existing page state', async () => {
    const wrapper = shallowMount(Monitor, { global: { stubs: globalStubs } })
    await flushPromises()
    const modelInput = wrapper.findAllComponents(NInputStub).find((input) => input.props('placeholder') === '模型名筛选')!

    modelInput.vm.$emit('update:value', 'model-a')
    await wrapper.findAllComponents(NButtonStub).find((button) => button.text() === '查询')!.trigger('click')
    await flushPromises()
    expect(mocks.chats).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, model: 'model-a' }))

    wrapper.findAllComponents(NPaginationStub)[0].vm.$emit('update:page', 2)
    await flushPromises()
    expect(mocks.chats).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2, model: 'model-a' }))
  })

  it('renders admin columns and opens the detail drawer from the column renderer', async () => {
    const wrapper = shallowMount(Monitor, { global: { stubs: globalStubs } })
    await flushPromises()
    const table = wrapper.getComponent(NDataTableStub)
    const columns = table.props('columns') as DataTableColumns<chatRecordSchema>

    expect(columns.some((column) => column.key === 'username')).toBe(true)
    const detail = columns.find((column) => column.key === 'detail') as { render: (row: chatRecordSchema) => { props: { onClick: () => void } } }
    detail.render(chat).props.onClick()
    await nextTick()

    expect(wrapper.getComponent(NDrawerStub).props('show')).toBe(true)
    expect(wrapper.getComponent(NDrawerStub).text()).toContain('输入内容')
  })

  it('renders four charts for stats and a Chinese empty state when no buckets exist', async () => {
    const wrapper = shallowMount(Monitor, { global: { stubs: globalStubs } })
    await flushPromises()
    wrapper.getComponent(NTabsStub).vm.$emit('update:value', 'stats')
    await flushPromises()

    expect(wrapper.findAllComponents(LineChartStub)).toHaveLength(4)
    expect(wrapper.getComponent(LineChartStub).props('series')).toEqual([{ name: '总计', data: [1, 1] }])
    wrapper.unmount()

    mocks.stats.mockResolvedValue({ data: { totals: { calls: 0, promptTokens: 0, completionTokens: 0, cacheTokens: 0 }, buckets: [] } })
    const emptyWrapper = shallowMount(Monitor, { global: { stubs: globalStubs } })
    await flushPromises()
    emptyWrapper.getComponent(NTabsStub).vm.$emit('update:value', 'stats')
    await flushPromises()
    expect(emptyWrapper.findAll('.chart-placeholder').map(cell => cell.text())).toEqual(
      Array(4).fill('所选时间范围内暂无数据'),
    )
  })

  it('keeps API failures in the shared message layer', async () => {
    mocks.chats.mockRejectedValue(new Error('failed'))
    shallowMount(Monitor, { global: { stubs: globalStubs } })
    await flushPromises()

    expect(mocks.error).toHaveBeenCalledWith('获取对话记录失败')
  })
})
