import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, nextTick } from 'vue'
import type { VNode } from 'vue'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { NIcon } from 'naive-ui'
import { DownloadOutline, TrashOutline } from '@vicons/ionicons5'
import type { agentConfirmState, agentSession, modelInfoSchema } from '@/types'

const mocks = vi.hoisted(() => ({
  listSessions: vi.fn(),
  listMessages: vi.fn(),
  createSession: vi.fn(),
  updateSession: vi.fn(),
  deleteSession: vi.fn(),
  clearSessions: vi.fn(),
  startChat: vi.fn(),
  stopTask: vi.fn(),
  streamEvents: vi.fn(),
  exportSession: vi.fn(),
  resolveApproval: vi.fn(),
  title: vi.fn(),
  clearInput: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  confirmDialog: vi.fn(),
}))

vi.mock('@/api/agent', () => ({
  listAgentSessions: mocks.listSessions,
  listAgentMessages: mocks.listMessages,
  createAgentSession: mocks.createSession,
  updateAgentSession: mocks.updateSession,
  deleteAgentSession: mocks.deleteSession,
  clearAgentSessions: mocks.clearSessions,
  startAgentChat: mocks.startChat,
  stopAgentTask: mocks.stopTask,
  streamAgentEvents: mocks.streamEvents,
  exportAgentSession: mocks.exportSession,
  resolveApproval: mocks.resolveApproval,
}))

vi.mock('@/api/studio', () => ({ studioTitle: mocks.title }))
vi.mock('@/stores/modelList', () => ({
  useModelListStore: () => ({
    totalModelList: [
      { name: 'model-a', status: true, contextLength: 1000 },
      { name: 'model-b', status: true, contextLength: 2000 },
    ] as modelInfoSchema[],
  }),
}))
vi.mock('@/api/request', () => ({
  getErrorMessage: (_error: unknown, fallback: string) => fallback,
}))
vi.mock('@/utils/message', () => ({
  Message: { success: mocks.success, error: mocks.error, info: mocks.info, warning: vi.fn() },
}))
vi.mock('@/utils/feedback', () => ({
  confirmDialog: mocks.confirmDialog,
  errToast: vi.fn(),
}))

import AgentChat from '@/views/Dashboard/AgentChat.vue'
import AgentInput from '@/components/agent/AgentInput.vue'
import ApprovalCard from '@/components/agent/ApprovalCard.vue'
import { useAgentStore } from '@/stores/agent'

const ChatMessagesStub = defineComponent({
  props: ['messages', 'isStreaming', 'showRegenerate'],
  emits: ['approve-tool'],
  template: '<section class="chat-messages-stub" />',
})
const AgentInputStub = defineComponent({
  emits: ['send', 'stop'],
  setup(_props, { expose }) {
    expose({ clear: mocks.clearInput })
  },
  template: '<div class="agent-input-stub" />',
})
const NButtonStub = defineComponent({
  props: ['type', 'size', 'quaternary', 'loading', 'disabled'],
  emits: ['click'],
  template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>',
})
const NSelectStub = defineComponent({
  props: ['value', 'options', 'size', 'disabled', 'placeholder'],
  emits: ['update:value'],
  template: '<div class="select-stub" />',
})
const NDropdownStub = defineComponent({
  props: ['options', 'trigger'],
  emits: ['select'],
  template: '<div><slot /></div>',
})
const NTooltipStub = defineComponent({
  props: ['placement'],
  template: '<div><slot name="trigger" /><slot /></div>',
})
const NProgressStub = defineComponent({
  props: ['percentage', 'size', 'showIndicator', 'status'],
  template: '<div class="progress-stub" />',
})
const NModalStub = defineComponent({
  props: ['show', 'title', 'preset'],
  emits: ['update:show'],
  template: '<div v-if="show" class="modal-stub"><h2>{{ title }}</h2><slot /></div>',
})
const NTagStub = defineComponent({
  props: ['type', 'size', 'bordered'],
  template: '<span><slot /></span>',
})

const globalStubs = {
  ChatMessages: ChatMessagesStub,
  AgentInput: AgentInputStub,
  Button: NButtonStub,
  Select: NSelectStub,
  Dropdown: NDropdownStub,
  Tooltip: NTooltipStub,
  Progress: NProgressStub,
  Modal: NModalStub,
  Tag: NTagStub,
  AddOutline: true,
  BulbOutline: true,
  ChatbubbleOutline: true,
  EllipsisHorizontalOutline: true,
  DownloadOutline: true,
  HardwareChipOutline: true,
  ShieldCheckmarkOutline: true,
  TrashOutline: true,
  SendOutline: true,
  StopCircleOutline: true,
}

const session: agentSession = {
  sessionId: 1,
  title: '现有会话',
  modelName: 'model-a',
  approvalMode: 'confirm_all',
  running: false,
}

beforeEach(() => {
  setActivePinia(createPinia())
  Object.values(mocks).forEach((value) => {
    if (typeof value === 'function') value.mockReset()
  })
  mocks.listSessions.mockResolvedValue({ data: { list: [session] } })
  mocks.listMessages.mockResolvedValue({
    data: {
      list: [{
        id: 10,
        role: 'assistant',
        content: '历史回复',
        toolCalls: null,
        toolCallId: null,
        riskLevel: null,
        approvalStatus: null,
        promptTokens: 800,
        completionTokens: 100,
        createTime: '2026-12-06T10:00:00',
      }],
    },
  })
  mocks.updateSession.mockResolvedValue({ data: { updatedFields: ['modelName'] } })
  mocks.startChat.mockResolvedValue({ data: { sessionId: 1 } })
  mocks.streamEvents.mockResolvedValue(undefined)
  mocks.exportSession.mockResolvedValue({ data: { filename: 'session.md', content: '# session' } })
  mocks.resolveApproval.mockResolvedValue({ data: { approvalId: 'approval-1', result: 'approved' } })
  mocks.confirmDialog.mockResolvedValue(true)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('AgentChat (Naive UI)', () => {
  it('loads the latest session and renders model, approval, and context state', async () => {
    const wrapper = shallowMount(AgentChat, { global: { stubs: globalStubs } })
    await flushPromises()

    expect(mocks.listSessions).toHaveBeenCalledTimes(1)
    expect(mocks.listMessages).toHaveBeenCalledWith(1)
    expect(wrapper.get('.chat-title h3').text()).toBe('现有会话')
    expect(wrapper.getComponent(NProgressStub).props()).toMatchObject({ percentage: 80, status: 'warning' })
    expect(wrapper.findAllComponents(NSelectStub)[0].props('options')).toEqual([
      { label: 'model-a', value: 'model-a' },
      { label: 'model-b', value: 'model-b' },
    ])
    expect(wrapper.findAllComponents(NSelectStub)[1].props('options')).toEqual([
      { label: '需要审批', value: 'confirm_all' },
      { label: '部分审批', value: 'confirm_critical' },
      { label: '完全权限', value: 'full' },
    ])
  })

  it('renders session menu icons through NIcon at a consistent size', async () => {
    const wrapper = shallowMount(AgentChat, { global: { stubs: globalStubs } })
    await flushPromises()

    const options = wrapper.getComponent(NDropdownStub).props('options') as Array<{ icon: () => VNode }>
    const [exportIcon, deleteIcon] = options.map((option) => option.icon())

    expect(exportIcon.type).toBe(NIcon)
    expect(exportIcon.props).toMatchObject({ size: 16, component: DownloadOutline })
    expect(deleteIcon.type).toBe(NIcon)
    expect(deleteIcon.props).toMatchObject({ size: 16, component: TrashOutline })
  })

  it('patches model and approval mode through the existing store actions', async () => {
    const wrapper = shallowMount(AgentChat, { global: { stubs: globalStubs } })
    await flushPromises()

    wrapper.findAllComponents(NSelectStub)[0].vm.$emit('update:value', 'model-b')
    await flushPromises()
    expect(mocks.updateSession).toHaveBeenCalledWith(1, { modelName: 'model-b' })

    wrapper.findAllComponents(NSelectStub)[1].vm.$emit('update:value', 'full')
    await flushPromises()
    expect(mocks.updateSession).toHaveBeenCalledWith(1, { approvalMode: 'full' })
  })

  it('opens help and safety content in Naive modals', async () => {
    const wrapper = shallowMount(AgentChat, { global: { stubs: globalStubs } })
    await flushPromises()

    await wrapper.findAllComponents(NButtonStub).find((button) => button.text() === '使用提示')!.trigger('click')
    expect(wrapper.findAllComponents(NModalStub)[0].props('show')).toBe(true)
    expect(wrapper.findAllComponents(NModalStub)[0].text()).toContain('对话与计费')

    await wrapper.findAllComponents(NButtonStub).find((button) => button.text() === '安全说明')!.trigger('click')
    expect(wrapper.findAllComponents(NModalStub)[1].props('show')).toBe(true)
    expect(wrapper.findAllComponents(NModalStub)[1].text()).toContain('操作确认')
  })

  it('clears input only after the server accepts the task', async () => {
    const wrapper = shallowMount(AgentChat, { global: { stubs: globalStubs } })
    await flushPromises()

    wrapper.getComponent(AgentInputStub).vm.$emit('send', '巡检渠道')
    await flushPromises()
    expect(mocks.startChat).toHaveBeenCalledWith(1, '巡检渠道')
    expect(mocks.clearInput).toHaveBeenCalledTimes(1)

    mocks.startChat.mockRejectedValue(new Error('failed'))
    wrapper.getComponent(AgentInputStub).vm.$emit('send', '重试指令')
    await flushPromises()
    expect(mocks.clearInput).toHaveBeenCalledTimes(1)
  })

  it('forwards approval decisions and exports the current session', async () => {
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:test') })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    const wrapper = shallowMount(AgentChat, { global: { stubs: globalStubs } })
    await flushPromises()

    wrapper.getComponent(ChatMessagesStub).vm.$emit('approve-tool', { approvalId: 'approval-1', approved: true })
    await flushPromises()
    expect(mocks.resolveApproval).toHaveBeenCalledWith('approval-1', true)
    expect(mocks.success).toHaveBeenCalledWith('已批准，工具继续执行')

    await wrapper.findAllComponents(NButtonStub).find((button) => button.text().includes('导出会话'))!.trigger('click')
    await flushPromises()
    expect(mocks.exportSession).toHaveBeenCalledWith(1)
    expect(mocks.success).toHaveBeenCalledWith('会话记录已导出')
  })

  it('disconnects the event subscription without stopping the server task on unmount', async () => {
    const wrapper = shallowMount(AgentChat, { global: { stubs: globalStubs } })
    await flushPromises()
    const store = useAgentStore()
    const disconnect = vi.spyOn(store, 'disconnect')

    wrapper.unmount()
    expect(disconnect).toHaveBeenCalledTimes(1)
    expect(mocks.stopTask).not.toHaveBeenCalled()
  })

  it('requires confirmation before deleting a session from its menu', async () => {
    mocks.confirmDialog.mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    const wrapper = shallowMount(AgentChat, { global: { stubs: globalStubs } })
    await flushPromises()

    wrapper.getComponent(NDropdownStub).vm.$emit('select', 'delete')
    await flushPromises()
    expect(mocks.confirmDialog).toHaveBeenCalledWith(expect.stringContaining('不可恢复'), '删除会话', '删除', true)
    expect(mocks.deleteSession).not.toHaveBeenCalled()

    wrapper.getComponent(NDropdownStub).vm.$emit('select', 'delete')
    await flushPromises()
    expect(mocks.deleteSession).toHaveBeenCalledWith(1)
  })

  it('exports the session chosen in the menu without switching the active conversation', async () => {
    mocks.listSessions.mockResolvedValue({ data: { list: [session, { ...session, sessionId: 2, title: '另一会话' }] } })
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:test') })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    const wrapper = shallowMount(AgentChat, { global: { stubs: globalStubs } })
    await flushPromises()

    wrapper.findAllComponents(NDropdownStub)[1].vm.$emit('select', 'export')
    await flushPromises()
    expect(mocks.exportSession).toHaveBeenCalledWith(2)
    expect(useAgentStore().currentSessionId).toBe(1)
  })
})

describe('ApprovalCard (Naive UI)', () => {
  it('keeps countdown, submit locking, and terminal reset behavior', async () => {
    vi.useFakeTimers()
    const confirm: agentConfirmState = {
      approvalId: 'approval-1',
      tool: 'delete_channel',
      args: { id: 1 },
      impact: '将删除 1 个渠道',
      riskLevel: 'L2',
      status: 'pending',
      expiresIn: 300,
    }
    const wrapper = shallowMount(ApprovalCard, {
      props: { confirm },
      global: { stubs: { Button: NButtonStub, Tag: NTagStub } },
    })

    expect(wrapper.text()).toContain('300s 后自动拒绝')
    vi.advanceTimersByTime(1000)
    await nextTick()
    expect(wrapper.text()).toContain('299s 后自动拒绝')

    await wrapper.findAll('button').find((button) => button.text() === '批准执行')!.trigger('click')
    expect(wrapper.emitted('resolve')).toEqual([[true]])
    expect(wrapper.findAllComponents(NButtonStub).find((button) => button.text() === '批准执行')!.props('loading')).toBe(true)

    await wrapper.setProps({ confirm: { ...confirm, status: 'approved' } })
    expect(wrapper.findAll('button')).toHaveLength(0)
    expect(wrapper.text()).toContain('已批准')
  })
})

describe('AgentInput (Naive UI)', () => {
  it('preserves IME protection, stop, and explicit clear behavior', async () => {
    const wrapper = shallowMount(AgentInput, {
      props: { isStreaming: false },
      global: { stubs: { Button: NButtonStub, SendOutline: true, StopCircleOutline: true } },
    })
    const textarea = wrapper.get('textarea')

    await textarea.setValue('巡检渠道')
    await textarea.trigger('compositionstart')
    await textarea.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('send')).toBeUndefined()
    await textarea.trigger('compositionend')
    await textarea.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('send')).toEqual([['巡检渠道']])

    ;(wrapper.vm as unknown as { clear: () => void }).clear()
    await nextTick()
    expect((textarea.element as HTMLTextAreaElement).value).toBe('')

    await wrapper.setProps({ isStreaming: true })
    await wrapper.findAll('button').find((button) => button.text() === '停止')!.trigger('click')
    expect(wrapper.emitted('stop')).toEqual([[]])
  })
})
