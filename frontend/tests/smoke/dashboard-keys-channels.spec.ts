import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import { flushPromises, shallowMount } from '@vue/test-utils'
import type { DataTableColumns } from 'naive-ui'
import type { apiKeyItem } from '@/api/keys'
import type { channelInfoSchema } from '@/types'

const mocks = vi.hoisted(() => ({
  getKeys: vi.fn(),
  createKey: vi.fn(),
  updateKey: vi.fn(),
  deleteKey: vi.fn(),
  getChannels: vi.fn(),
  addChannel: vi.fn(),
  updateChannel: vi.fn(),
  deleteChannel: vi.fn(),
  confirmDialog: vi.fn(),
  copyText: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('@/api/keys', () => ({
  getKeys: mocks.getKeys,
  createKey: mocks.createKey,
  updateKey: mocks.updateKey,
  deleteKey: mocks.deleteKey,
}))

vi.mock('@/api/channels', () => ({
  getChannels: mocks.getChannels,
  addChannel: mocks.addChannel,
  updateChannel: mocks.updateChannel,
  deleteChannel: mocks.deleteChannel,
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

vi.mock('@/stores/site', () => ({
  useSiteStore: () => ({ chatCompletionsUrl: 'http://localhost:2027/v1/chat/completions' }),
}))

import Keys from '@/views/Dashboard/Keys.vue'
import Channels from '@/views/Dashboard/Channels.vue'

const NButtonStub = defineComponent({
  props: ['type', 'size', 'quaternary', 'loading', 'disabled', 'text'],
  emits: ['click'],
  template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>',
})
const NInputStub = defineComponent({
  props: ['value', 'placeholder', 'maxLength', 'clearable', 'disabled', 'type', 'autosize', 'size'],
  emits: ['update:value', 'press-enter', 'keyup', 'clear'],
  template: '<input :value="value" :placeholder="placeholder" @keyup.enter="$emit(\'press-enter\')" />',
})
const NInputNumberStub = defineComponent({
  props: ['value', 'min', 'max', 'step', 'precision', 'size', 'buttonPlacement', 'showButton'],
  emits: ['update:value'],
  template: '<input class="number-stub" :value="value" />',
})
const NDataTableStub = defineComponent({
  props: ['data', 'loading', 'columns', 'rowKey', 'pagination', 'scrollX', 'bordered', 'size', 'checkedRowKeys', 'rowClassName'],
  template: '<div class="data-table-stub" />',
})
const NEmptyStub = defineComponent({ props: ['description'], template: '<div>{{ description }}</div>' })
const NTooltipStub = defineComponent({ props: ['content', 'placement'], template: '<div><slot /></div>' })
const NSwitchStub = defineComponent({
  props: ['value', 'size', 'loading', 'disabled'],
  emits: ['update:value', 'change'],
  template: '<button role="switch" @click="$emit(\'change\', !value)" />',
})
const NDrawerStub = defineComponent({
  props: ['show', 'width', 'maskClosable', 'displayDirective', 'ariaLabel', 'contentStyle'],
  emits: ['update:show'],
  template: '<aside v-if="show"><slot /></aside>',
})
const NFormStub = defineComponent({ props: ['model', 'layout'], template: '<form><slot /></form>' })
const NFormItemStub = defineComponent({ props: ['label', 'path'], template: '<label><slot /></label>' })
const NTagStub = defineComponent({ props: ['type', 'size', 'closable', 'bordered'], emits: ['close'], template: '<span @click="$emit(\'close\')"><slot /></span>' })
const NDividerStub = defineComponent({ template: '<hr />' })
const CloseOutlineStub = defineComponent({ template: '<i />' })

const globalStubs = {
  Button: NButtonStub,
  Input: NInputStub,
  InputNumber: NInputNumberStub,
  DataTable: NDataTableStub,
  Empty: NEmptyStub,
  Tooltip: NTooltipStub,
  Switch: NSwitchStub,
  Drawer: NDrawerStub,
  Form: NFormStub,
  FormItem: NFormItemStub,
  Tag: NTagStub,
  Divider: NDividerStub,
  PlusOutline: true,
  SearchOutline: true,
  RefreshOutline: true,
  CopyOutline: true,
  CloseOutline: CloseOutlineStub,
}

const key: apiKeyItem = {
  id: 1, name: '测试密钥', key: 'sk-test-key', status: true,
  createTime: '2026-12-01T00:00:00', lastUsedTime: null,
}

const channel: channelInfoSchema = {
  channelName: 'mock-channel', baseUrl: 'https://api.example.com/v1', apiKey: 'sk-channel',
  supportModels: ['mock-chat'], status: true, timeout: 30, usedRatio: 0, description: '测试渠道',
}

beforeEach(() => {
  Object.values(mocks).forEach((value) => {
    if (typeof value === 'function') value.mockReset()
  })
  mocks.getKeys.mockResolvedValue({ data: [key] })
  mocks.createKey.mockResolvedValue({ data: { ...key, id: 2, name: '新密钥' } })
  mocks.updateKey.mockResolvedValue({ data: null })
  mocks.deleteKey.mockResolvedValue({ data: null })
  mocks.getChannels.mockResolvedValue({ data: [channel] })
  mocks.addChannel.mockResolvedValue({ data: { channelId: 2 } })
  mocks.updateChannel.mockResolvedValue({ data: null })
  mocks.deleteChannel.mockResolvedValue({ data: null })
  mocks.confirmDialog.mockResolvedValue(true)
})

describe('dashboard keys and channels (Naive UI)', () => {
  it('masks the displayed key and keeps the table copy action on the shared feedback layer', async () => {
    const wrapper = shallowMount(Keys, { global: { stubs: globalStubs } })
    await flushPromises()

    const input = wrapper.getComponent(NInputStub)
    input.vm.$emit('update:value', ' 新密钥 ')
    await nextTick()
    await wrapper.findAllComponents(NButtonStub).find((button) => button.text().includes('创建密钥'))!.trigger('click')
    await flushPromises()
    expect(mocks.createKey).toHaveBeenCalledWith({ name: '新密钥' })

    const columns = wrapper.getComponent(NDataTableStub).props('columns') as DataTableColumns<apiKeyItem>
    const keyColumn = columns.find((column) => column.key === 'key') as { render: (row: apiKeyItem) => { children: { props: { onClick: () => void } }[] } }
    const renderedKey = keyColumn.render(key)
    expect(renderedKey.children[0]).toEqual(expect.objectContaining({children: '••••••••'}))
    renderedKey.children[1].props.onClick()
    expect(mocks.copyText).toHaveBeenCalledWith('sk-test-key')
  })

  it('deletes a key only after the shared confirmation resolves', async () => {
    const wrapper = shallowMount(Keys, { global: { stubs: globalStubs } })
    await flushPromises()

    const columns = wrapper.getComponent(NDataTableStub).props('columns') as DataTableColumns<apiKeyItem>
    const operations = columns.find((column) => column.key === 'operations') as { render: (row: apiKeyItem) => { props: { onClick: () => Promise<void> } } }
    await operations.render(key).props.onClick()
    await flushPromises()

    expect(mocks.confirmDialog).toHaveBeenCalled()
    expect(mocks.deleteKey).toHaveBeenCalledWith(1)
  })

  it('keeps channel switches text-free and renders base URLs as small tags', async () => {
    const wrapper = shallowMount(Channels, { global: { stubs: globalStubs } })
    await flushPromises()

    const columns = wrapper.getComponent(NDataTableStub).props('columns') as DataTableColumns<channelInfoSchema>
    const status = columns.find((column) => column.key === 'status') as { render: (row: channelInfoSchema) => { children: unknown } }
    const baseUrl = columns.find((column) => column.key === 'baseUrl') as {
      render: (row: channelInfoSchema) => {
        props: { size: string; title: string }
        children: { default: () => string }
      }
    }

    expect(status.render(channel).children).toBeNull()
    const tag = baseUrl.render(channel)
    expect(tag.props).toEqual(expect.objectContaining({size: 'small', title: channel.baseUrl}))
    expect(tag.children.default()).toBe(channel.baseUrl)
  })

  it('opens the channel edit drawer and preserves the disabled channel name', async () => {
    const wrapper = shallowMount(Channels, { global: { stubs: globalStubs } })
    await flushPromises()

    const columns = wrapper.getComponent(NDataTableStub).props('columns') as DataTableColumns<channelInfoSchema>
    const operations = columns.find((column) => column.key === 'operations') as { render: (row: channelInfoSchema) => { props: { onClick: () => void } } }
    operations.render(channel).props.onClick()
    await nextTick()

    expect(wrapper.getComponent(NDrawerStub).props('show')).toBe(true)
    const nameInput = wrapper.findAllComponents(NInputStub).find((input) => input.props('placeholder') === '例如: openai-main')!
    expect(nameInput.props('value')).toBe('mock-channel')
    expect(nameInput.props('disabled')).toBe(true)
  })

  it('opens an empty add drawer and submits the existing channel payload', async () => {
    const wrapper = shallowMount(Channels, { global: { stubs: globalStubs } })
    await flushPromises()

    await wrapper.findAllComponents(NButtonStub).find((button) => button.text().includes('添加渠道'))!.trigger('click')
    await nextTick()
    expect(wrapper.getComponent(NDrawerStub).props('show')).toBe(true)

    const nameInput = wrapper.findAllComponents(NInputStub).find((input) => input.props('placeholder') === '例如: openai-main')!
    nameInput.vm.$emit('update:value', 'new-channel')
    await nextTick()
    await wrapper.findAllComponents(NButtonStub).find((button) => button.text() === '添加')!.trigger('click')
    await flushPromises()

    expect(mocks.addChannel).toHaveBeenCalledWith(expect.objectContaining({ channelName: 'new-channel', status: true, timeout: 30 }))
  })
})
