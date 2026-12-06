import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/stores/user', () => ({
  useUserStore: () => ({ token: 'test-token', handleUnauthorized: vi.fn() }),
}))

vi.mock('@/api/request', () => ({
  default: { post: vi.fn(), get: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  API_BASE: '/api',
}))

import { streamStudioChat } from '@/api/studio'
import { streamAgentEvents } from '@/api/agent'
import type { agentStreamEvent } from '@/types'

function sseResponse(chunks: string[]): Response {
  const encoder = new TextEncoder()
  let index = 0
  const reader = {
    read: vi.fn(async () => {
      if (index >= chunks.length) return { done: true, value: undefined }
      const value = encoder.encode(chunks[index++])
      return { done: false, value }
    }),
  }
  return {
    ok: true,
    status: 200,
    headers: new Headers({ 'Content-Type': 'text/event-stream' }),
    body: { getReader: () => reader },
  } as unknown as Response
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('SSE stream contracts', () => {
  it('parses split studio frames for reasoning, content, search, and usage', async () => {
    const fetchMock = vi.fn().mockResolvedValue(sseResponse([
      'data: {"choices":[{"delta":{"reasoning_content":"think"}}]}\n\nda',
      'ta: {"choices":[{"delta":{"content":"hello"}}]}\n\n',
      'data: {"agenticapi_search":{"status":"start","query":"vue","round":1}}\n\n',
      'data: {"usage":{"prompt_tokens":3,"completion_tokens":2}}\n\n',
      'data: [DONE]\n\n',
    ]))
    vi.stubGlobal('fetch', fetchMock)

    const callbacks = {
      onChunk: vi.fn(),
      onReasoning: vi.fn(),
      onSearch: vi.fn(),
      onUsage: vi.fn(),
      onDone: vi.fn(),
      onError: vi.fn(),
    }
    await streamStudioChat({ model: 'model-a', messages: [{ role: 'user', content: 'hi' }] }, callbacks)

    expect(callbacks.onReasoning).toHaveBeenCalledWith('think')
    expect(callbacks.onChunk).toHaveBeenCalledWith('hello')
    expect(callbacks.onSearch).toHaveBeenCalledWith({ status: 'start', query: 'vue', round: 1 })
    expect(callbacks.onUsage).toHaveBeenCalledWith({ promptTokens: 3, completionTokens: 2 })
    expect(callbacks.onDone).toHaveBeenCalledTimes(1)
    expect(callbacks.onError).not.toHaveBeenCalled()
    expect(fetchMock).toHaveBeenCalledWith('/api/studio/chat', expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({ Authorization: 'Bearer test-token' }),
    }))
  })

  it('keeps studio abort as a clean done event', async () => {
    const error = new DOMException('Aborted', 'AbortError')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(error))
    const callbacks = { onDone: vi.fn(), onError: vi.fn() }

    await streamStudioChat({ model: 'model-a', messages: [] }, callbacks)

    expect(callbacks.onDone).toHaveBeenCalledTimes(1)
    expect(callbacks.onError).not.toHaveBeenCalled()
  })

  it('parses agent replay, tool, approval, usage, and pause events', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(sseResponse([
      'data: {"agenticapi_agent":{"type":"replay_start","baseMessages":2,"baseLastId":9}}\n\n',
      'data: {"agenticapi_agent":{"type":"tool_start","tool":"list_channels"}}\n\n',
      'data: {"agenticapi_agent":{"type":"confirm_required","approvalId":"a-1","tool":"delete_channel","args":{},"riskLevel":"L2","expiresIn":300}}\n\n',
      'data: {"agenticapi_agent":{"type":"confirm_resolved","approvalId":"a-1","result":"approved"}}\n\n',
      'data: {"agenticapi_agent":{"type":"round_end","usageSoFar":{"promptTokens":8,"completionTokens":5},"contextTokens":1200}}\n\n',
      'data: {"agenticapi_agent":{"type":"task_paused","reason":"cost_limit"}}\n\n',
      'data: {"choices":[{"delta":{"content":"done"}}]}\n\n',
      'data: {"usage":{"prompt_tokens":8,"completion_tokens":5}}\n\n',
    ])))

    const events: agentStreamEvent[] = []
    const callbacks = {
      onAgentEvent: vi.fn((event: agentStreamEvent) => events.push(event)),
      onChunk: vi.fn(),
      onUsage: vi.fn(),
      onDone: vi.fn(),
      onError: vi.fn(),
    }
    await streamAgentEvents(7, callbacks)

    expect(events.map((event) => event.type)).toEqual([
      'replay_start',
      'tool_start',
      'confirm_required',
      'confirm_resolved',
      'round_end',
      'task_paused',
    ])
    expect(callbacks.onChunk).toHaveBeenCalledWith('done')
    expect(callbacks.onUsage).toHaveBeenCalledWith({ promptTokens: 8, completionTokens: 5 })
    expect(callbacks.onDone).toHaveBeenCalledTimes(1)
    expect(callbacks.onError).not.toHaveBeenCalled()
  })
})
