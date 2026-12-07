import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, nextTick } from 'vue'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { NIcon } from 'naive-ui'
import type { modelInfoSchema } from '@/types'

const mocks = vi.hoisted(() => ({
  stream: vi.fn(),
  title: vi.fn(),
  models: [] as modelInfoSchema[],
  userInfo: { id: 'user-1', userGroup: 'vip' } as { id: string; userGroup: string },
  warning: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  confirmDialog: vi.fn(),
}))

vi.mock('@/api/studio', () => ({
  streamStudioChat: mocks.stream,
  studioTitle: mocks.title,
}))

vi.mock('@/stores/user', () => ({
  useUserStore: () => ({ userInfo: mocks.userInfo }),
}))

vi.mock('@/stores/modelList', () => ({
  useModelListStore: () => ({ totalModelList: mocks.models }),
}))

vi.mock('@/utils/message', () => ({
  Message: { success: mocks.success, error: mocks.error, warning: mocks.warning, info: vi.fn() },
}))

vi.mock('@/utils/feedback', () => ({
  confirmDialog: mocks.confirmDialog,
  copyText: vi.fn(),
}))

import Studio from '@/views/studio/index.vue'
import ComposerMeta from '@/components/studio/ComposerMeta.vue'
import ChatInput from '@/components/studio/ChatInput.vue'
import SessionSidebar from '@/components/studio/SessionSidebar.vue'
import { useStudioStore } from '@/stores/studio'

const SessionSidebarStub = defineComponent({
  emits: ['close'],
  template: '<aside class="session-sidebar-stub" />',
})
const ChatMessagesStub = defineComponent({
  props: ['messages', 'modelName', 'modelIcon', 'isStreaming', 'showRegenerate'],
  emits: ['regenerate'],
  template: '<section class="chat-messages-stub" />',
})
const ChatInputStub = defineComponent({
  props: ['supportVision'],
  emits: ['send', 'stop'],
  template: '<div class="chat-input-stub" />',
})
const WelcomePanelStub = defineComponent({
  emits: ['select'],
  template: '<div class="welcome-stub" />',
})

const NButtonStub = defineComponent({
  props: ['type', 'size', 'quaternary', 'block', 'disabled', 'loading'],
  emits: ['click'],
  template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>',
})
const NInputStub = defineComponent({
  props: ['value', 'placeholder', 'clearable'],
  emits: ['update:value'],
  template: '<input :value="value" :placeholder="placeholder" @input="$emit(\'update:value\', $event.target.value)" />',
})
const NSelectStub = defineComponent({
  props: ['value', 'options', 'disabled', 'filterable', 'renderLabel'],
  emits: ['update:value'],
  template: '<div class="select-stub" />',
})
const NTooltipStub = defineComponent({
  props: ['placement'],
  template: '<div><slot name="trigger" /><slot /></div>',
})
const NDropdownStub = defineComponent({
  props: ['options', 'trigger'],
  emits: ['select'],
  template: '<div class="dropdown-stub"><slot /></div>',
})
const NModalStub = defineComponent({
  props: ['show', 'title'],
  emits: ['update:show', 'after-leave'],
  template: '<div v-if="show" class="modal-stub"><h2>{{ title }}</h2><slot /></div>',
})
const NFormStub = defineComponent({ template: '<form><slot /></form>' })
const NFormItemStub = defineComponent({ props: ['label', 'required'], template: '<label><slot /></label>' })

const globalStubs = {
  SessionSidebar: SessionSidebarStub,
  ChatMessages: ChatMessagesStub,
  ChatInput: ChatInputStub,
  WelcomePanel: WelcomePanelStub,
  Button: NButtonStub,
  Input: NInputStub,
  Select: NSelectStub,
  Tooltip: NTooltipStub,
  Dropdown: NDropdownStub,
  Modal: NModalStub,
  Form: NFormStub,
  FormItem: NFormItemStub,
  LobeIcon: true,
  MenuOutline: true,
  AddOutline: true,
  CloseOutline: true,
  CreateOutline: true,
  DownloadOutline: true,
  SearchOutline: true,
  TrashOutline: true,
  ImageOutline: true,
  SendOutline: true,
  StopCircleOutline: true,
}

function model(index: number, overrides: Partial<modelInfoSchema> = {}): modelInfoSchema {
  return {
    name: `model-${index}`,
    label: `Model ${index}`,
    modelGroup: index % 2 === 0 ? 'free' : 'vip',
    isRequestMode: false,
    perRequestPrice: 0,
    inputPrice: 1,
    cachePrice: 0,
    outputPrice: 2,
    isPin: false,
    isLog: true,
    contextLength: 128000,
    maxTokens: 8192,
    supportVision: index === 1,
    status: true,
    channels: ['channel-a'],
    description: '',
    icon: 'OpenAI',
    ...overrides,
  }
}

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  mocks.models = [model(1), model(2), model(3, { status: false })]
  mocks.userInfo = { id: 'user-1', userGroup: 'vip' }
  Object.values(mocks).forEach((value) => {
    if (typeof value === 'function') value.mockReset()
  })
  mocks.title.mockResolvedValue({ data: { title: '测试会话', source: 'fallback' } })
  mocks.confirmDialog.mockResolvedValue(true)
  mocks.stream.mockImplementation(async (_body, callbacks) => {
    callbacks.onChunk?.('hello')
    callbacks.onReasoning?.('think')
    callbacks.onSearch?.({ status: 'start', query: 'vue', round: 1 })
    callbacks.onUsage?.({ promptTokens: 3, completionTokens: 2 })
    callbacks.onDone?.()
  })
})

describe('Studio page (Naive UI)', () => {
  it('keeps the existing send/SSE orchestration and store updates', async () => {
    const wrapper = shallowMount(Studio, { global: { stubs: globalStubs } })
    const store = useStudioStore()
    store.selectedModelName = 'model-1'

    wrapper.getComponent(WelcomePanelStub).vm.$emit('select', 'hi')
    await flushPromises()

    expect(mocks.stream).toHaveBeenCalledWith(expect.objectContaining({
      model: 'model-1',
      messages: [{ role: 'user', content: 'hi' }],
      enable_search: false,
    }), expect.any(Object), expect.any(AbortSignal))
    expect(store.currentMessages).toHaveLength(2)
    expect(store.currentMessages[1]).toMatchObject({
      role: 'assistant',
      content: 'hello',
      reasoning: 'think',
      searches: [{ query: 'vue', status: 'running' }],
      usage: { promptTokens: 3, completionTokens: 2 },
    })
    expect(store.isStreaming).toBe(false)
  })

  it('aborts the active stream on stop and preserves generated content', async () => {
    let signal: AbortSignal | undefined
    let finish: (() => void) | undefined
    mocks.stream.mockImplementation((_body, _callbacks, nextSignal: AbortSignal) => {
      signal = nextSignal
      return new Promise<void>((resolve) => { finish = resolve })
    })
    const wrapper = shallowMount(Studio, { global: { stubs: globalStubs } })
    const store = useStudioStore()
    store.selectedModelName = 'model-1'

    wrapper.getComponent(WelcomePanelStub).vm.$emit('select', 'hi')
    await nextTick()
    expect(store.isStreaming).toBe(true)

    wrapper.getComponent(ChatInputStub).vm.$emit('stop')
    expect(signal?.aborted).toBe(true)
    finish?.()
    await flushPromises()
    expect(store.isStreaming).toBe(false)
    expect(store.currentMessages[1]?.content).toBe('')
    expect(store.currentMessages[1]?.stopped).toBe(true)
  })

  it('regenerates from the same user context', async () => {
    const wrapper = shallowMount(Studio, { global: { stubs: globalStubs } })
    const store = useStudioStore()
    store.selectedModelName = 'model-1'

    wrapper.getComponent(WelcomePanelStub).vm.$emit('select', 'hi')
    await flushPromises()
    wrapper.getComponent(ChatMessagesStub).vm.$emit('regenerate')
    await flushPromises()

    expect(mocks.stream).toHaveBeenCalledTimes(2)
    expect(mocks.stream.mock.calls[1]?.[0].messages).toEqual([{ role: 'user', content: 'hi' }])
    expect(store.currentMessages).toHaveLength(2)
  })

})

describe('ComposerMeta (Naive UI)', () => {
  it('builds grouped model options and falls back to the first allowed model', async () => {
    const store = useStudioStore()
    store.selectedModelName = 'missing-model'
    const wrapper = shallowMount(ComposerMeta, { global: { stubs: globalStubs } })
    await nextTick()

    const select = wrapper.getComponent(NSelectStub)
    expect(wrapper.get('.context-value').text()).toBe(`0 / ${(128000).toLocaleString()}`)
    expect(select.props('options')).toEqual([
      { label: '免费模型', children: [{ label: 'model-2', value: 'model-2', icon: 'OpenAI' }] },
      { label: 'VIP 模型', children: [{ label: 'model-1', value: 'model-1', icon: 'OpenAI' }] },
    ])
    expect(store.selectedModelName).toBe('model-1')
  })

  it('writes model selection back to the store before persisting it', async () => {
    const store = useStudioStore()
    store.selectedModelName = 'model-1'
    const wrapper = shallowMount(ComposerMeta, { global: { stubs: globalStubs } })

    wrapper.getComponent(NSelectStub).vm.$emit('update:value', 'model-2')
    await nextTick()

    expect(store.selectedModelName).toBe('model-2')
    expect(JSON.parse(localStorage.getItem('agenticapi_studio_params_user-1') || '{}')).toEqual({ model: 'model-2' })
  })
})

describe('ChatInput (Naive UI)', () => {
  it('sends on Enter but not during composition or Shift+Enter', async () => {
    const wrapper = shallowMount(ChatInput, {
      props: { supportVision: true },
      global: { stubs: globalStubs },
    })
    const textarea = wrapper.get('textarea')

    await textarea.setValue('hello')
    await textarea.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('send')).toEqual([[{ text: 'hello', images: [] }]])

    await textarea.setValue('line')
    await textarea.trigger('keydown', { key: 'Enter', shiftKey: true })
    await textarea.trigger('compositionstart')
    await textarea.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('send')).toHaveLength(1)
  })

  it('enforces the three-image limit from pasted files', async () => {
    const wrapper = shallowMount(ChatInput, {
      props: { supportVision: true },
      global: { stubs: globalStubs },
    })
    const files = Array.from({ length: 4 }, (_, index) => new File(['x'], `image-${index}.png`, { type: 'image/png' }))

    const input = wrapper.get('input[type="file"]')
    Object.defineProperty(input.element, 'files', { configurable: true, value: files })
    await input.trigger('change')

    expect(mocks.warning).toHaveBeenCalledWith('最多上传 3 张图片，多余的已跳过')
  })
})

describe('SessionSidebar (Naive UI)', () => {
  it('renders dropdown icons through a sized NIcon', () => {
    useStudioStore().createSession()
    const wrapper = shallowMount(SessionSidebar, { global: { stubs: globalStubs } })
    const options = wrapper.getComponent(NDropdownStub).props('options') as Array<{
      key: string
      icon?: () => { type: unknown; props: { size: number; component: unknown } }
    }>

    for (const key of ['rename', 'export', 'delete']) {
      const icon = options.find((option) => option.key === key)!.icon!()
      expect(icon.type).toBe(NIcon)
      expect(icon.props.size).toBe(16)
      expect(icon.props.component).toBeDefined()
    }
  })

  it('filters sessions and validates rename before closing the modal', async () => {
    const store = useStudioStore()
    const first = store.createSession()
    const second = store.createSession()
    store.renameSession(first.id, 'Alpha')
    store.renameSession(second.id, 'Beta')
    const wrapper = shallowMount(SessionSidebar, { global: { stubs: globalStubs } })

    wrapper.findAllComponents(NInputStub)[0].vm.$emit('update:value', 'beta')
    await nextTick()
    expect(wrapper.text()).toContain('Beta')
    expect(wrapper.text()).not.toContain('Alpha')
    wrapper.findAllComponents(NInputStub)[0].vm.$emit('update:value', '')
    await nextTick()

    wrapper.findAllComponents(NDropdownStub)[1].vm.$emit('select', 'rename')
    await nextTick()
    expect(wrapper.getComponent(NModalStub).props('show')).toBe(true)
    wrapper.findAllComponents(NInputStub)[1].vm.$emit('update:value', '   ')
    await wrapper.findAll('button').find((button) => button.text() === '确定')!.trigger('click')
    expect(mocks.warning).toHaveBeenCalledWith('标题不能为空')
    expect(wrapper.getComponent(NModalStub).props('show')).toBe(true)

    wrapper.findAllComponents(NInputStub)[1].vm.$emit('update:value', 'Renamed')
    await wrapper.findAll('button').find((button) => button.text() === '确定')!.trigger('click')
    expect(store.sessions.find((session) => session.id === first.id)?.title).toBe('Renamed')
    expect(wrapper.getComponent(NModalStub).props('show')).toBe(false)
  })

  it('keeps delete confirmation in the shared feedback layer', async () => {
    const store = useStudioStore()
    const session = store.createSession()
    store.renameSession(session.id, 'Delete me')
    const wrapper = shallowMount(SessionSidebar, { global: { stubs: globalStubs } })

    wrapper.getComponent(NDropdownStub).vm.$emit('select', 'delete')
    await flushPromises()

    expect(mocks.confirmDialog).toHaveBeenCalledWith('确定删除会话「Delete me」吗？', '删除会话', '删除', true)
    expect(store.sessions).toHaveLength(0)
  })
})
