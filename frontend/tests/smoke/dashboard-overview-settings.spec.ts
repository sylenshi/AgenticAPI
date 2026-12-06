import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick, reactive } from 'vue'
import { flushPromises, shallowMount } from '@vue/test-utils'

const mocks = vi.hoisted(() => ({
  updateProfile: vi.fn(),
  getModels: vi.fn(),
  getSiteSettings: vi.fn(),
  updateSiteSettings: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  push: vi.fn(),
  store: null as Record<string, unknown> | null,
}))

vi.mock('@/stores/user', () => ({
  useUserStore: () => mocks.store,
}))

vi.mock('@/api/user', () => ({
  updateProfile: mocks.updateProfile,
}))

vi.mock('@/api/models', () => ({
  getModels: mocks.getModels,
}))

vi.mock('@/api/settings', () => ({
  getSiteSettings: mocks.getSiteSettings,
  updateSiteSettings: mocks.updateSiteSettings,
}))

vi.mock('@/api/request', () => ({
  getErrorMessage: (_error: unknown, fallback: string) => fallback,
}))

vi.mock('@/utils/message', () => ({
  Message: { success: mocks.success, error: mocks.error, warning: vi.fn(), info: vi.fn() },
}))

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return { ...actual, useRouter: () => ({ push: mocks.push }) }
})

import Overview from '@/views/Dashboard/Overview.vue'
import Settings from '@/views/Dashboard/Settings.vue'

const NButtonStub = defineComponent({
  props: ['type', 'size', 'quaternary', 'loading', 'disabled'],
  emits: ['click'],
  template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>',
})
const NInputStub = defineComponent({
  props: ['value', 'placeholder', 'maxLength', 'clearable', 'disabled'],
  emits: ['update:value'],
  template: '<input :value="value" :placeholder="placeholder" />',
})
const NInputNumberStub = defineComponent({
  props: ['value', 'min', 'max', 'step', 'precision', 'size', 'buttonPlacement', 'showButton'],
  emits: ['update:value'],
  template: '<input class="number-stub" :value="value" />',
})
const NSelectStub = defineComponent({
  props: ['value', 'options', 'placeholder', 'clearable', 'filterable', 'size'],
  emits: ['update:value', 'clear'],
  template: '<div class="select-stub" />',
})
const NFormStub = defineComponent({ props: ['model', 'layout'], template: '<form><slot /></form>' })
const NFormItemStub = defineComponent({ props: ['label', 'path'], template: '<label><slot /></label>' })
const NDescriptionsStub = defineComponent({ props: ['column', 'bordered', 'size'], template: '<dl><slot /></dl>' })
const NDescriptionsItemStub = defineComponent({ props: ['label', 'span'], template: '<div><slot /></div>' })
const NTagStub = defineComponent({ props: ['type', 'size', 'bordered'], template: '<span><slot /></span>' })
const NDividerStub = defineComponent({ template: '<hr />' })

const globalStubs = {
  Button: NButtonStub,
  Input: NInputStub,
  InputNumber: NInputNumberStub,
  Select: NSelectStub,
  Form: NFormStub,
  FormItem: NFormItemStub,
  Descriptions: NDescriptionsStub,
  DescriptionsItem: NDescriptionsItemStub,
  Tag: NTagStub,
  Divider: NDividerStub,
  GiftOutline: true,
}

const settings = {
  chatRecordMaxTokens: 5000,
  agentDefaultModel: 'mock-chat',
  agentEffectiveModel: 'mock-chat',
  agentTaskCostLimit: 2,
  registerInitialBalance: 0,
  guestInitialBalance: 0,
  registerUserGroup: 'vip',
}

beforeEach(() => {
  Object.values(mocks).forEach((value) => {
    if (typeof value === 'function') value.mockReset()
  })
  const userInfo = {
    id: 9, username: 'mock-admin', nickname: '旧昵称', phone: '123', userGroup: 'vip',
    isAdmin: true, isGuest: false, balance: 88.8, avatar: null,
    createTime: '2026-12-01T00:00:00', lastLoginTime: '2026-12-05T00:00:00',
  }
  mocks.store = reactive({ userInfo, token: 'mock-token', fetchUserInfo: vi.fn() })
  mocks.updateProfile.mockResolvedValue({ data: { ...userInfo, nickname: '新昵称', phone: '' } })
  mocks.getModels.mockResolvedValue({ data: [
    { name: 'mock-chat', status: true },
    { name: 'mock-vision', status: true },
    { name: 'disabled-model', status: false },
  ] })
  mocks.getSiteSettings.mockResolvedValue({ data: { ...settings } })
  mocks.updateSiteSettings.mockResolvedValue({ data: null })
})

describe('dashboard overview and settings (Naive UI)', () => {
  it('saves the profile through the existing API and refreshes the store', async () => {
    const wrapper = shallowMount(Overview, { global: { stubs: globalStubs } })
    const inputs = wrapper.findAllComponents(NInputStub)
    inputs[0].vm.$emit('update:value', ' 新昵称 ')
    inputs[1].vm.$emit('update:value', '  ')
    await nextTick()

    await wrapper.findAllComponents(NButtonStub).find((button) => button.text() === '保存资料')!.trigger('click')
    await flushPromises()

    expect(mocks.updateProfile).toHaveBeenCalledWith({ nickname: '新昵称', phone: '' })
    expect(mocks.store!.userInfo).toEqual(expect.objectContaining({ nickname: '新昵称', phone: '' }))
    expect(mocks.success).toHaveBeenCalledWith('资料更新成功')
  })

  it('loads settings and only submits changed fields', async () => {
    const wrapper = shallowMount(Settings, { global: { stubs: globalStubs } })
    await flushPromises()

    expect(mocks.getSiteSettings).toHaveBeenCalledTimes(1)
    expect(mocks.getModels).toHaveBeenCalledTimes(1)
    expect(wrapper.findAllComponents(NInputNumberStub)).toHaveLength(4)
    expect(wrapper.findAllComponents(NSelectStub)[0].props('options')).toEqual([
      { label: 'mock-chat', value: 'mock-chat' },
      { label: 'mock-vision', value: 'mock-vision' },
    ])

    const save = wrapper.findAllComponents(NButtonStub).find((button) => button.text() === '保存设置')!
    expect(save.props('disabled')).toBe(true)
    wrapper.findAllComponents(NInputNumberStub)[0].vm.$emit('update:value', 8000)
    await nextTick()
    expect(save.props('disabled')).toBe(false)

    await save.trigger('click')
    await flushPromises()
    expect(mocks.updateSiteSettings).toHaveBeenCalledWith({ chatRecordMaxTokens: 8000 })
    expect(mocks.getSiteSettings).toHaveBeenCalledTimes(2)
  })

  it('serializes a cleared default model as an empty string', async () => {
    const wrapper = shallowMount(Settings, { global: { stubs: globalStubs } })
    await flushPromises()

    wrapper.findAllComponents(NSelectStub)[0].vm.$emit('update:value', null)
    await nextTick()
    await wrapper.findAllComponents(NButtonStub).find((button) => button.text() === '保存设置')!.trigger('click')
    await flushPromises()

    expect(mocks.updateSiteSettings).toHaveBeenCalledWith({ agentDefaultModel: '' })
  })
})
