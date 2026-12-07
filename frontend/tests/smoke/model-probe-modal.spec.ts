import {describe, expect, it, vi} from 'vitest'
import {defineComponent} from 'vue'
import {flushPromises, shallowMount} from '@vue/test-utils'
import type {modelInfoSchema} from '@/types'

const mocks = vi.hoisted(() => ({
  adminTestModel: vi.fn(),
}))

vi.mock('@/api/models', () => ({
  adminTestModel: mocks.adminTestModel,
}))

vi.mock('@/api/request', () => ({
  getErrorMessage: (error: unknown, fallback: string) => error instanceof Error ? error.message : fallback,
}))

import ModelProbeModal from '@/components/models/ModelProbeModal.vue'

const NModalStub = defineComponent({
  props: ['show', 'closable', 'maskClosable', 'closeOnEsc'],
  emits: ['update:show'],
  template: '<section v-if="show" class="modal-stub"><slot /><slot name="footer" /></section>',
})
const NButtonStub = defineComponent({
  props: ['type', 'secondary', 'disabled', 'loading'],
  emits: ['click'],
  template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot /></button>',
})
const NTagStub = defineComponent({
  props: ['type', 'size', 'bordered'],
  template: '<span :data-type="type"><slot /></span>',
})

const globalStubs = {
  Modal: NModalStub,
  Button: NButtonStub,
  Tag: NTagStub,
}

function createModel(name: string, status = true): modelInfoSchema {
  return {
    name,
    label: '对话',
    modelGroup: 'free',
    isRequestMode: false,
    perRequestPrice: 0,
    inputPrice: 1,
    cachePrice: 0,
    outputPrice: 1,
    isPin: false,
    isLog: true,
    contextLength: 128000,
    maxTokens: 8192,
    supportVision: false,
    status,
    channels: ['channel-a'],
    description: '',
    icon: 'OpenAI',
  }
}

function result(model: string, latencyMs = 1200) {
  return {data: {ok: true, model, latencyMs, reply: 'OK'}}
}

describe('ModelProbeModal (Naive UI)', () => {
  it('probes models sequentially and updates each result', async () => {
    let resolveFirst!: (value: ReturnType<typeof result>) => void
    const firstRequest = new Promise<ReturnType<typeof result>>((resolve) => {
      resolveFirst = resolve
    })
    mocks.adminTestModel
        .mockReturnValueOnce(firstRequest)
        .mockResolvedValueOnce(result('model-2', 800))

    const wrapper = shallowMount(ModelProbeModal, {
      props: {show: true, models: [createModel('model-1'), createModel('model-2')]},
      global: {stubs: globalStubs},
    })

    expect(mocks.adminTestModel).toHaveBeenCalledTimes(1)
    expect(mocks.adminTestModel).toHaveBeenNthCalledWith(1, 'model-1', expect.any(AbortSignal))
    expect(wrapper.getComponent(NModalStub).props('closable')).toBe(false)
    expect(wrapper.text()).toContain('拨测中')

    resolveFirst(result('model-1'))
    await flushPromises()

    expect(mocks.adminTestModel).toHaveBeenCalledTimes(2)
    expect(mocks.adminTestModel).toHaveBeenNthCalledWith(2, 'model-2', expect.any(AbortSignal))
    expect(wrapper.text()).toContain('1.2s')
    expect(wrapper.text()).toContain('800ms')
    expect(wrapper.getComponent(NModalStub).props('closable')).toBe(true)
  })

  it('keeps later models running after one probe fails', async () => {
    mocks.adminTestModel
        .mockRejectedValueOnce(new Error('上游不可用'))
        .mockResolvedValueOnce(result('model-2'))

    const wrapper = shallowMount(ModelProbeModal, {
      props: {show: true, models: [createModel('model-1'), createModel('model-2')]},
      global: {stubs: globalStubs},
    })
    await flushPromises()

    expect(mocks.adminTestModel).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('失败')
    expect(wrapper.text()).toContain('上游不可用')
    expect(wrapper.text()).toContain('成功')
  })

  it('stops the active request and only then allows closing', async () => {
    let resolveFirst!: (value: ReturnType<typeof result>) => void
    mocks.adminTestModel.mockReturnValueOnce(new Promise<ReturnType<typeof result>>((resolve) => {
      resolveFirst = resolve
    }))

    const wrapper = shallowMount(ModelProbeModal, {
      props: {show: true, models: [createModel('model-1'), createModel('model-2'), createModel('model-3')]},
      global: {stubs: globalStubs},
    })
    const signal = mocks.adminTestModel.mock.calls[0][1] as AbortSignal
    expect(signal.aborted).toBe(false)

    await wrapper.findAllComponents(NButtonStub).find((button) => button.text() === '停止拨测')!.trigger('click')

    expect(signal.aborted).toBe(true)
    expect(mocks.adminTestModel).toHaveBeenCalledTimes(1)
    expect(wrapper.getComponent(NModalStub).props('closable')).toBe(true)
    expect(wrapper.text()).toContain('已停止拨测')
    expect(wrapper.text()).toContain('未执行')

    resolveFirst(result('model-1'))
    await flushPromises()
    expect(mocks.adminTestModel).toHaveBeenCalledTimes(1)
  })
})
