import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import { flushPromises, shallowMount } from '@vue/test-utils'
import type { DataTableColumns } from 'naive-ui'
import type { adminUserItem } from '@/api/admin'

const mocks = vi.hoisted(() => ({
  getAdminUsers: vi.fn(),
  updateAdminUser: vi.fn(),
  deleteAdminUsers: vi.fn(),
  confirmDialog: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('@/api/admin', () => ({
  getAdminUsers: mocks.getAdminUsers,
  updateAdminUser: mocks.updateAdminUser,
  deleteAdminUsers: mocks.deleteAdminUsers,
}))

vi.mock('@/api/request', () => ({
  getErrorMessage: (_error: unknown, fallback: string) => fallback,
}))

vi.mock('@/utils/message', () => ({
  Message: { success: mocks.success, error: mocks.error, warning: mocks.warning, info: vi.fn() },
}))

vi.mock('@/utils/feedback', () => ({
  confirmDialog: mocks.confirmDialog,
}))

import UserList from '@/views/Dashboard/UserList.vue'

const NButtonStub = defineComponent({
  props: ['type', 'size', 'quaternary', 'loading', 'disabled'],
  emits: ['click'],
  template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>',
})
const NInputStub = defineComponent({
  props: ['value', 'placeholder', 'clearable', 'size'],
  emits: ['update:value', 'press-enter', 'clear'],
  template: '<input :value="value" :placeholder="placeholder" @keyup.enter="$emit(\'press-enter\')" />',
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
const NInputNumberStub = defineComponent({
  props: ['value', 'min', 'max', 'step', 'precision', 'size', 'buttonPlacement', 'showButton'],
  emits: ['update:value'],
  template: '<input class="number-stub" :value="value" />',
})
const NSelectStub = defineComponent({
  props: ['value', 'options', 'size'],
  emits: ['update:value'],
  template: '<div class="select-stub" />',
})
const NSwitchStub = defineComponent({
  props: ['value', 'size'],
  emits: ['update:value', 'change'],
  template: '<button role="switch" />',
})
const NTagStub = defineComponent({ props: ['type', 'size', 'bordered'], template: '<span><slot /></span>' })
const SearchOutlineStub = defineComponent({ template: '<i />' })

const globalStubs = {
  Button: NButtonStub,
  Input: NInputStub,
  DataTable: NDataTableStub,
  Drawer: {props: ['show'], template: '<div v-if="show"><slot /></div>'},
  Form: {template: '<div><slot /></div>'},
  FormItem: {template: '<div><slot /></div>'},
  Pagination: NPaginationStub,
  InputNumber: NInputNumberStub,
  Select: NSelectStub,
  Switch: NSwitchStub,
  Tag: NTagStub,
  SearchOutline: SearchOutlineStub,
}

const user: adminUserItem = {
  id: 1, username: 'mock-admin', nickname: '管理员', phone: null, isGuest: false,
  isAdmin: true, balance: 88.8, usedQuota: 1.2, userGroup: 'vip', status: true,
  lastLoginTime: '2026-12-05T08:30:00', createTime: '2026-11-01T00:00:00',
}

beforeEach(() => {
  Object.values(mocks).forEach((value) => {
    if (typeof value === 'function') value.mockReset()
  })
  mocks.getAdminUsers.mockResolvedValue({ data: { list: [user], total: 23 } })
  mocks.updateAdminUser.mockResolvedValue({ data: user })
  mocks.deleteAdminUsers.mockResolvedValue({ data: { deleted: 1 } })
  mocks.confirmDialog.mockResolvedValue(true)
})

describe('dashboard user list (Naive UI)', () => {
  it('keeps search and pagination bound to the existing API parameters', async () => {
    const wrapper = shallowMount(UserList, { global: { stubs: globalStubs } })
    await flushPromises()
    expect(mocks.getAdminUsers).toHaveBeenCalledWith({ keyword: '', page: 1, pageSize: 10 })

    const input = wrapper.getComponent(NInputStub)
    input.vm.$emit('update:value', 'alice')
    await nextTick()
    await wrapper.findAllComponents(NButtonStub).find((button) => button.text() === '搜索')!.trigger('click')
    await flushPromises()
    expect(mocks.getAdminUsers).toHaveBeenLastCalledWith({ keyword: 'alice', page: 1, pageSize: 10 })

    wrapper.getComponent(NPaginationStub).vm.$emit('update:page', 2)
    await flushPromises()
    expect(mocks.getAdminUsers).toHaveBeenLastCalledWith({ keyword: 'alice', page: 2, pageSize: 10 })
  })

  it('saves drawer edits through the existing user payload', async () => {
    const wrapper = shallowMount(UserList, { global: { stubs: globalStubs } })
    await flushPromises()

    const columns = wrapper.getComponent(NDataTableStub).props('columns') as DataTableColumns<adminUserItem>
    expect(columns[0]).toEqual(expect.objectContaining({ type: 'selection' }))
    expect(columns.find((column) => column.key === 'operations')).toEqual(expect.objectContaining({ fixed: 'right' }))

    const operations = columns.find((column) => column.key === 'operations') as {
      render: (row: adminUserItem) => {props: {onClick: () => void}}
    }
    operations.render(user).props.onClick()
    await nextTick()
    wrapper.getComponent(NInputNumberStub).vm.$emit('update:value', 66.6)
    await nextTick()
    expect(user.balance).toBe(88.8)

    await wrapper.findAllComponents(NButtonStub).find(button => button.text() === '保存')!.trigger('click')
    await flushPromises()

    expect(mocks.updateAdminUser).toHaveBeenCalledWith(1, expect.objectContaining({ balance: 66.6, userGroup: 'vip', isAdmin: true, status: true }))
  })

  it('confirms and deletes the current row selection', async () => {
    const wrapper = shallowMount(UserList, { global: { stubs: globalStubs } })
    await flushPromises()

    wrapper.getComponent(NDataTableStub).vm.$emit('update:checkedRowKeys', [1, 2])
    await nextTick()
    await wrapper.findAllComponents(NButtonStub).find((button) => button.text().includes('批量删除'))!.trigger('click')
    await flushPromises()

    expect(mocks.confirmDialog).toHaveBeenCalled()
    expect(mocks.deleteAdminUsers).toHaveBeenCalledWith([1, 2])
  })
})
