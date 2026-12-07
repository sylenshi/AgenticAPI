import { describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import { flushPromises, shallowMount } from '@vue/test-utils'
import type { studioMessage } from '@/types'

const mocks = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
}))

vi.mock('@/utils/message', () => ({
  Message: { success: mocks.success, error: mocks.error },
}))

import ChatMessages from '@/components/studio/ChatMessages.vue'

const NButtonStub = defineComponent({
  props: ['type', 'size', 'quaternary', 'disabled', 'loading', 'title'],
  emits: ['click'],
  template: '<button :disabled="disabled" :title="title" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>',
})

const NImageStub = defineComponent({
  props: ['src', 'alt', 'width', 'height'],
  template: '<img class="image-stub" :src="src" :alt="alt" />',
})

const ApprovalCardStub = defineComponent({
  props: ['confirm'],
  emits: ['resolve'],
  template: '<div class="approval-stub"><button @click="$emit(\'resolve\', true)">approve</button></div>',
})

const globalStubs = {
  Button: NButtonStub,
  Image: NImageStub,
  ApprovalCard: ApprovalCardStub,
  ToolStatusBar: true,
  LobeIcon: true,
  SearchOutline: true,
  CopyOutline: true,
  RefreshOutline: true,
  ArrowDownOutline: true,
}

function assistant(overrides: Partial<studioMessage> = {}): studioMessage {
  return {
    id: 'assistant-1',
    role: 'assistant',
    content: 'Hello **world**',
    createTime: 1_700_000_000_000,
    ...overrides,
  }
}

describe('ChatMessages (Naive UI)', () => {
  it('renders markdown, reasoning, search status, usage, and model identity', async () => {
    const wrapper = shallowMount(ChatMessages, {
      props: {
        messages: [assistant({
          reasoning: 'thinking',
          searches: [{ query: 'vue', status: 'running' }],
          usage: { promptTokens: 3, completionTokens: 2, elapsedMs: 1500 },
        })],
        isStreaming: true,
        modelName: 'model-a',
        modelIcon: 'OpenAI',
      },
      global: { stubs: globalStubs },
    })

    expect(wrapper.get('.markdown-body').html()).toContain('<strong>world</strong>')
    expect(wrapper.get('.assistant-name').text()).toBe('model-a')
    expect(wrapper.get('.search-text').text()).toContain('正在联网搜索：vue')
    expect(wrapper.get('.message-usage').text()).toContain('输入 3 · 输出 2 Token · 1.5 秒')
    expect(wrapper.get('.reasoning-text').attributes('style')).toContain('display: none')
    expect(wrapper.get('button.reasoning-header').attributes('aria-expanded')).toBe('false')

    await wrapper.get('.reasoning-header').trigger('click')
    expect(wrapper.get('button.reasoning-header').attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('.reasoning-text').attributes('style') ?? '').not.toContain('display: none')
  })

  it('copies message text and fenced code through the shared feedback path', async () => {
    const wrapper = shallowMount(ChatMessages, {
      props: {
        messages: [assistant({ content: '```ts\nconst answer = 42\n```' })],
        isStreaming: false,
      },
      global: { stubs: globalStubs },
    })

    await wrapper.get('button[title="复制"]').trigger('click')
    await flushPromises()
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('```ts\nconst answer = 42\n```')

    await wrapper.get('.md-code-copy').trigger('click')
    await flushPromises()
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('const answer = 42\n')
    expect(mocks.success).toHaveBeenCalledWith('已复制')
  })

  it('forwards approval decisions and hides regenerate for agent messages', async () => {
    const wrapper = shallowMount(ChatMessages, {
      props: {
        messages: [assistant({
          confirm: {
            approvalId: 'approval-1',
            tool: 'delete_channel',
            args: { id: 1 },
            riskLevel: 'L2',
            status: 'pending',
            expiresIn: 300,
          },
        })],
        isStreaming: true,
        showRegenerate: false,
      },
      global: { stubs: globalStubs },
    })

    wrapper.getComponent(ApprovalCardStub).vm.$emit('resolve', true)
    expect(wrapper.emitted('approveTool')).toEqual([[{ approvalId: 'approval-1', approved: true }]])
    expect(wrapper.find('button[title="重新生成"]').exists()).toBe(false)
  })

  it('renders user images with NImage and scrolls to the latest message on mount', async () => {
    const wrapper = shallowMount(ChatMessages, {
      props: {
        messages: [{
          id: 'user-1',
          role: 'user',
          content: 'look',
          createTime: 1_700_000_000_000,
          images: [{ id: 'img-1', dataUrl: 'data:image/png;base64,abc', mimeType: 'image/png', fileName: 'demo.png' }],
        }],
        isStreaming: false,
        modelName: 'model-a',
      },
      global: { stubs: globalStubs },
    })

    expect(wrapper.getComponent(NImageStub).props()).toMatchObject({
      src: 'data:image/png;base64,abc',
      alt: 'demo.png',
      width: '96',
      height: '96',
    })
    await nextTick()
    expect(wrapper.get('.chat-scroll').element.scrollTo).toHaveBeenCalled()
  })
})
