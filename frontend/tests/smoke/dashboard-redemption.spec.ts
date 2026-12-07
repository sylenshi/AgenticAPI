import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick, reactive } from 'vue'
import { flushPromises, shallowMount } from '@vue/test-utils'
import type { DataTableColumns } from 'naive-ui'
import type { redeemCodeItem } from '@/api/redemption'

const mocks = vi.hoisted(() => ({
  getRedeemStats: vi.fn(),
  getRedeemCodes: vi.fn(),
  getRedeemRecords: vi.fn(),
  generateRedeemCodes: vi.fn(),
  disableRedeemCode: vi.fn(),
  disableRedeemCodes: vi.fn(),
  destroyRedeemCodes: vi.fn(),
  redeemCode: vi.fn(),
  confirmDialog: vi.fn(),
  copyText: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
  store: null as Record<string, unknown> | null,
}))

vi.mock('@/api/redemption', () => ({
  getRedeemStats: mocks.getRedeemStats,
  getRedeemCodes: mocks.getRedeemCodes,
  getRedeemRecords: mocks.getRedeemRecords,
  generateRedeemCodes: mocks.generateRedeemCodes,
  disableRedeemCode: mocks.disableRedeemCode,
  disableRedeemCodes: mocks.disableRedeemCodes,
  destroyRedeemCodes: mocks.destroyRedeemCodes,
  redeemCode: mocks.redeemCode,
}))

vi.mock('@/api/request', () => ({
  getErrorMessage: (_error: unknown, fallback: string) => fallback,
}))

vi.mock('@/utils/message', () => ({
  Message: { success: mocks.success, error: mocks.error, warning: mocks.warning, info: vi.fn() },
}))

vi.mock('@/utils/feedback', () => ({
  confirmDialog: mocks.confirmDialog,
  copyText: mocks.copyText,
}))

vi.mock('@/stores/user', () => ({
  useUserStore: () => mocks.store,
}))

import RedemptionCodes from '@/views/Dashboard/RedemptionCodes.vue'

const NButtonStub = defineComponent({
  props: ['type', 'size', 'quaternary', 'loading', 'disabled', 'text'],
  emits: ['click'],
  template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>',
})
const NInputStub = defineComponent({
  props: ['value', 'placeholder', 'maxLength', 'clearable', 'size'],
  emits: ['update:value', 'press-enter', 'clear'],
  template: '<input :value="value" :placeholder="placeholder" @keyup.enter="$emit(\'press-enter\')" />',
})
const NInputNumberStub = defineComponent({
  props: ['value', 'min', 'max', 'step', 'precision', 'size', 'buttonPlacement', 'showButton'],
  emits: ['update:value'],
  template: '<input class="number-stub" :value="value" />',
})
const NSelectStub = defineComponent({
  props: ['value', 'options', 'placeholder', 'clearable', 'size'],
  emits: ['update:value', 'clear'],
  template: '<div class="select-stub" />',
})
const NDataTableStub = defineComponent({
  props: ['data', 'loading', 'columns', 'rowKey', 'pagination', 'scrollX', 'bordered', 'size', 'checkedRowKeys', 'rowClassName'],
  emits: ['update:checkedRowKeys'],
  template: '<div class="data-table-stub" />',
})
const NPaginationStub = defineComponent({
  props: ['page', 'pageSize', 'itemCount', 'pageSizes', 'showSizePicker', 'showQuickJumper'],
  emits: ['update:page', 'update:pageSize'],
  template: '<div class="pagination-stub"><slot name="prefix" :item-count="itemCount" /></div>',
})
const NModalStub = defineComponent({
  props: ['show', 'preset', 'title', 'width', 'maskClosable', 'displayDirective'],
  emits: ['update:show', 'close', 'after-leave'],
  template: '<section v-if="show" class="modal-stub"><h2>{{ title }}</h2><slot /></section>',
})
const NFormStub = defineComponent({ props: ['model', 'layout'], template: '<form><slot /></form>' })
const NFormItemStub = defineComponent({ props: ['label', 'path'], template: '<label><slot /></label>' })
const NDividerStub = defineComponent({ template: '<hr />' })
const NEmptyStub = defineComponent({ props: ['description'], template: '<div>{{ description }}</div>' })
const SearchOutlineStub = defineComponent({ template: '<i />' })
const AddOutlineStub = defineComponent({ template: '<i />' })
const GiftOutlineStub = defineComponent({ template: '<i />' })
const CopyOutlineStub = defineComponent({ template: '<i />' })

const globalStubs = {
  Button: NButtonStub,
  Input: NInputStub,
  InputNumber: NInputNumberStub,
  Select: NSelectStub,
  DataTable: NDataTableStub,
  Pagination: NPaginationStub,
  Modal: NModalStub,
  Form: NFormStub,
  FormItem: NFormItemStub,
  Divider: NDividerStub,
  Empty: NEmptyStub,
  SearchOutline: SearchOutlineStub,
  AddOutline: AddOutlineStub,
  GiftOutline: GiftOutlineStub,
  CopyOutline: CopyOutlineStub,
}

const codes: redeemCodeItem[] = [
  { id: 1, code: 'AGC-USED', amount: '10.00', status: 2, batchNo: 'A', remark: null, usedBy: 2, usedUsername: 'alice', usedTime: '2026-12-05T00:00:00', createTime: '2026-12-01T00:00:00' },
  { id: 2, code: 'AGC-UNUSED', amount: '20.00', status: 1, batchNo: 'A', remark: null, usedBy: null, usedUsername: null, usedTime: null, createTime: '2026-12-01T00:00:00' },
  { id: 3, code: 'AGC-DISABLED', amount: '30.00', status: 0, batchNo: 'B', remark: null, usedBy: null, usedUsername: null, usedTime: null, createTime: '2026-12-01T00:00:00' },
]

beforeEach(() => {
  Object.values(mocks).forEach((value) => {
    if (typeof value === 'function') value.mockReset()
  })
  mocks.store = reactive({
    isAdmin: true,
    userInfo: { isGuest: false, balance: 88.8 },
  })
  mocks.getRedeemStats.mockResolvedValue({ data: { totalCount: 3, unusedCount: 1, usedCount: 1, disabledCount: 1, usedAmount: 10 } })
  mocks.getRedeemCodes.mockResolvedValue({ data: { list: codes, total: 23 } })
  mocks.getRedeemRecords.mockResolvedValue({ data: { list: [{ id: 1, code: 'AGC-USED', amount: '10.00', usedTime: '2026-12-05T00:00:00' }], total: 1 } })
  mocks.generateRedeemCodes.mockResolvedValue({ data: { codes: ['AGC-NEW-1', 'AGC-NEW-2'], batchNo: 'NEW' } })
  mocks.disableRedeemCodes.mockResolvedValue({ data: { disabled: 1 } })
  mocks.destroyRedeemCodes.mockResolvedValue({ data: { destroyed: 1 } })
  mocks.redeemCode.mockResolvedValue({ data: { balance: '98.80' } })
  mocks.confirmDialog.mockResolvedValue(true)
})

describe('dashboard redemption codes (Naive UI)', () => {
  it('loads admin stats, codes, and records through the existing APIs', async () => {
    const wrapper = shallowMount(RedemptionCodes, { global: { stubs: globalStubs } })
    await flushPromises()

    expect(mocks.getRedeemStats).toHaveBeenCalledTimes(1)
    expect(mocks.getRedeemCodes).toHaveBeenCalledWith({ page: 1, pageSize: 10, status: undefined, keyword: '', batchNo: '' })
    expect(mocks.getRedeemRecords).toHaveBeenCalledWith({ page: 1, pageSize: 10 })
    expect(wrapper.findAllComponents(NDataTableStub)).toHaveLength(2)

    const columns = wrapper.findAllComponents(NDataTableStub).find(table => table.classes('management-table'))!.props('columns') as DataTableColumns<redeemCodeItem>
    const selection = columns.find((column) => column.type === 'selection') as { disabled: (row: redeemCodeItem) => boolean }
    expect(selection.disabled(codes[0])).toBe(true)
    expect(selection.disabled(codes[1])).toBe(false)
  })

  it('keeps cross-page selection and confirms batch disable', async () => {
    const wrapper = shallowMount(RedemptionCodes, { global: { stubs: globalStubs } })
    await flushPromises()

    wrapper.findAllComponents(NDataTableStub).find(table => table.classes('management-table'))!.vm.$emit('update:checkedRowKeys', [2, 3])
    await nextTick()
    expect(wrapper.text()).toContain('已选 2 张')
    await wrapper.findAllComponents(NButtonStub).find((button) => button.text() === '批量停用')!.trigger('click')
    await flushPromises()

    expect(mocks.confirmDialog).toHaveBeenCalled()
    expect(mocks.disableRedeemCodes).toHaveBeenCalledWith([2, 3])
  })

  it('shows the generated codes and copies them through the shared helper', async () => {
    const wrapper = shallowMount(RedemptionCodes, { global: { stubs: globalStubs } })
    await flushPromises()

    await wrapper.findAllComponents(NButtonStub).find((button) => button.text().includes('生成兑换码'))!.trigger('click')
    await nextTick()
    expect(wrapper.findAllComponents(NModalStub).find(modal => ['生成兑换码', '生成成功'].includes(modal.props('title')))!.props('show')).toBe(true)
    expect(wrapper.findAllComponents(NModalStub).find(modal => ['生成兑换码', '生成成功'].includes(modal.props('title')))!.props('preset')).toBe('card')

    await wrapper.findAllComponents(NButtonStub).find((button) => button.text().startsWith('生成（'))!.trigger('click')
    await flushPromises()
    expect(mocks.generateRedeemCodes).toHaveBeenCalledWith(expect.objectContaining({ count: 10, amount: 10 }))
    expect(wrapper.findAllComponents(NModalStub).find(modal => ['生成兑换码', '生成成功'].includes(modal.props('title')))!.text()).toContain('AGC-NEW-1')

    await wrapper.findAllComponents(NButtonStub).find((button) => button.text().includes('复制全部'))!.trigger('click')
    expect(mocks.copyText).toHaveBeenCalledWith('AGC-NEW-1\nAGC-NEW-2', '已复制全部兑换码')
  })

  it('updates the store balance after redeeming a code', async () => {
    const wrapper = shallowMount(RedemptionCodes, { global: { stubs: globalStubs } })
    await flushPromises()

    const input = wrapper.findAllComponents(NInputStub).find((item) => item.props('placeholder')?.includes('AGC-XXXXX'))!
    input.vm.$emit('update:value', ' AGC-UNUSED ')
    await nextTick()
    await wrapper.findAllComponents(NButtonStub).find((button) => button.text() === '兑换')!.trigger('click')
    await flushPromises()

    expect(mocks.redeemCode).toHaveBeenCalledWith('AGC-UNUSED')
    expect(mocks.store!.userInfo).toEqual(expect.objectContaining({ balance: '98.80' }))
  })

  it('hides admin tools and disables redemption for guests', async () => {
    mocks.store = reactive({ isAdmin: false, userInfo: { isGuest: true, balance: 0 } })
    const wrapper = shallowMount(RedemptionCodes, { global: { stubs: globalStubs } })
    await flushPromises()

    expect(wrapper.findAllComponents(NDataTableStub)).toHaveLength(1)
    expect(mocks.getRedeemStats).not.toHaveBeenCalled()
    expect(mocks.getRedeemCodes).not.toHaveBeenCalled()
    expect(wrapper.findAllComponents(NButtonStub).find((button) => button.text() === '兑换')!.props('disabled')).toBe(true)
  })
})
