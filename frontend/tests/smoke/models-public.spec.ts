import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import { flushPromises, shallowMount } from '@vue/test-utils'
import type { modelInfoSchema } from '@/types'

const mocks = vi.hoisted(() => ({
  models: [] as modelInfoSchema[],
  isAdmin: true,
  isLoggedIn: true,
  userInfo: { userGroup: 'vip' } as { userGroup: string } | null,
  loadModels: vi.fn(),
  loadChannels: vi.fn(),
  loadSite: vi.fn(),
  fetchUser: vi.fn(),
  openAuthDialog: vi.fn(),
  addModel: vi.fn(),
  updateModel: vi.fn(),
  deleteModel: vi.fn(),
  testModel: vi.fn(),
  adminTestModel: vi.fn(),
  getKeys: vi.fn(),
  confirmDialog: vi.fn(),
  copyText: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
}))

vi.mock('pinia', async (importOriginal) => {
  const actual = await importOriginal<typeof import('pinia')>()
  return { ...actual, storeToRefs: (store: unknown) => store }
})

vi.mock('@/stores/modelList', async () => {
  const { computed, ref } = await import('vue')
  return {
    useModelListStore: () => {
      const totalModelList = ref(mocks.models)
      return {
        totalModelList,
        totalModelNumber: computed(() => totalModelList.value.length),
        freeModelNumber: computed(() => totalModelList.value.filter((model) => model.modelGroup === 'free').length),
        loadTotalModels: mocks.loadModels,
      }
    },
  }
})

vi.mock('@/stores/channelList', async () => {
  const { ref } = await import('vue')
  return {
    useChannelListStore: () => ({
      channelNameList: ref(['channel-a', 'channel-b']),
      loadTotalChannels: mocks.loadChannels,
    }),
  }
})

vi.mock('@/stores/site', () => ({
  useSiteStore: () => ({
    relayBaseUrl: 'https://relay.example.com/v1',
    loadSiteInfo: mocks.loadSite,
  }),
}))

vi.mock('@/stores/user', () => ({
  useUserStore: () => ({
    isAdmin: mocks.isAdmin,
    isLoggedIn: mocks.isLoggedIn,
    userInfo: mocks.userInfo,
    fetchUserInfo: mocks.fetchUser,
    openAuthDialog: mocks.openAuthDialog,
  }),
}))

vi.mock('@/api/models', () => ({
  addModel: mocks.addModel,
  updateModel: mocks.updateModel,
  deleteModel: mocks.deleteModel,
  testModel: mocks.testModel,
  adminTestModel: mocks.adminTestModel,
}))

vi.mock('@/api/keys', () => ({ getKeys: mocks.getKeys }))
vi.mock('@/api/request', () => ({
  getErrorMessage: (_error: unknown, fallback: string) => fallback,
}))
vi.mock('@/utils/feedback', () => ({
  confirmDialog: mocks.confirmDialog,
  copyText: mocks.copyText,
}))
vi.mock('@/utils/message', () => ({
  Message: {
    success: mocks.success,
    error: mocks.error,
    info: mocks.info,
  },
}))

import Models from '@/views/models/index.vue'
import ModelCard from '@/components/models/ModelCard.vue'
import ModelDetailDrawer from '@/components/models/ModelDetailDrawer.vue'
import ModelAddDrawer from '@/components/models/ModelAddDrawer.vue'
import ModelExamplePanel from '@/components/models/ModelExamplePanel.vue'

const NButtonStub = defineComponent({
  props: ['type', 'secondary', 'quaternary', 'ghost', 'size', 'disabled', 'loading'],
  emits: ['click'],
  template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>',
})

const NTagStub = defineComponent({
  props: ['type', 'size', 'closable', 'title'],
  emits: ['close'],
  template: '<span :data-type="type"><slot /><button v-if="closable" class="tag-close" @click="$emit(\'close\')">x</button></span>',
})

const NTooltipStub = defineComponent({
  props: ['placement', 'content'],
  template: '<div><slot name="trigger" /><slot /></div>',
})

const NPaginationStub = defineComponent({
  props: {
    itemCount: Number,
    page: Number,
    pageSize: Number,
    pageSizes: Array,
    showSizePicker: Boolean,
  },
  emits: ['update:page', 'update:pageSize'],
  template: '<div class="pagination-stub" />',
})

const NEmptyStub = defineComponent({
  props: ['description'],
  template: '<div class="empty-stub"><span>{{ description }}</span><slot name="extra" /></div>',
})

const NDrawerStub = defineComponent({
  props: ['show', 'title', 'width', 'displayDirective', 'contentStyle'],
  emits: ['update:show'],
  template: '<div v-if="show" class="drawer-stub"><h2>{{ title }}</h2><slot /><slot name="footer" /></div>',
})

const NTabsStub = defineComponent({
  props: ['value'],
  emits: ['update:value'],
  template: '<div class="tabs-stub"><slot /></div>',
})

const NTabPaneStub = defineComponent({
  props: ['name', 'tab'],
  template: '<section :data-tab="name"><slot /></section>',
})

const NDescriptionsStub = defineComponent({
  props: ['column', 'bordered', 'size', 'labelPlacement'],
  template: '<dl><slot /></dl>',
})

const NDescriptionsItemStub = defineComponent({
  props: ['label', 'span'],
  template: '<div><dt>{{ label }}</dt><dd><slot /></dd></div>',
})

const NRadioGroupStub = defineComponent({
  props: ['value', 'size', 'name'],
  emits: ['update:value'],
  template: '<div class="radio-group-stub"><slot /></div>',
})

const NRadioButtonStub = defineComponent({
  props: ['value', 'size'],
  template: '<span><slot /></span>',
})

const ModelFilterAsideStub = defineComponent({
  props: ['collapsed', 'sortField', 'sortOrder', 'keyword', 'group', 'labels', 'visionOnly', 'isNarrow'],
  emits: ['update:collapsed', 'update:sortField', 'update:sortOrder', 'update:keyword', 'update:group', 'update:labels', 'update:visionOnly', 'close'],
  template: '<aside class="filter-stub" />',
})

const ModelCardStub = defineComponent({
  props: ['model'],
  emits: ['detail'],
  template: '<article class="model-card-stub" />',
})

const ModelDetailDrawerStub = defineComponent({
  props: ['show', 'model', 'channelNameList'],
  emits: ['update:show', 'save', 'delete'],
  template: '<aside class="detail-drawer-stub" />',
})

const ModelAddDrawerStub = defineComponent({
  props: ['show', 'channelNameList'],
  emits: ['update:show', 'add'],
  template: '<aside class="add-drawer-stub" />',
})

const ModelProbeModalStub = defineComponent({
  props: ['show', 'models'],
  emits: ['update:show'],
  template: '<section class="probe-modal-stub" />',
})

const ModelConfigFormStub = defineComponent({
  props: ['form', 'channelNameList', 'showName'],
  template: '<div class="config-form-stub" />',
})

const ModelExamplePanelStub = defineComponent({
  props: ['model'],
  template: '<div class="example-panel-stub" />',
})

const globalStubs = {
  Button: NButtonStub,
  Tag: NTagStub,
  Tooltip: NTooltipStub,
  Pagination: NPaginationStub,
  Empty: NEmptyStub,
  Drawer: NDrawerStub,
  Tabs: NTabsStub,
  TabPane: NTabPaneStub,
  Descriptions: NDescriptionsStub,
  DescriptionsItem: NDescriptionsItemStub,
  RadioGroup: NRadioGroupStub,
  RadioButton: NRadioButtonStub,
  AddOutline: true,
  FilterOutline: true,
  FlashOutline: true,
  CopyOutline: true,
  CloseOutline: true,
  ChevronForwardOutline: true,
  LobeIcon: true,
  ModelFilterAside: ModelFilterAsideStub,
  ModelCard: ModelCardStub,
  ModelDetailDrawer: ModelDetailDrawerStub,
  ModelAddDrawer: ModelAddDrawerStub,
  ModelProbeModal: ModelProbeModalStub,
  ModelConfigForm: ModelConfigFormStub,
  ModelExamplePanel: ModelExamplePanelStub,
}

function createModel(index: number, overrides: Partial<modelInfoSchema> = {}): modelInfoSchema {
  return {
    name: `model-${index + 1}`,
    label: '旗舰,对话',
    modelGroup: index % 2 === 0 ? 'free' : 'vip',
    isRequestMode: false,
    perRequestPrice: 0,
    inputPrice: index + 1,
    cachePrice: 0,
    outputPrice: index + 2,
    isPin: index === 0,
    isLog: true,
    contextLength: 128000,
    maxTokens: 8192,
    supportVision: index === 1,
    status: true,
    channels: ['channel-a'],
    description: `模型 ${index + 1}`,
    icon: 'OpenAI',
    ...overrides,
  }
}

beforeEach(() => {
  mocks.models = Array.from({ length: 15 }, (_, index) => createModel(index))
  mocks.isAdmin = true
  mocks.isLoggedIn = true
  mocks.userInfo = { userGroup: 'vip' }
  Object.values(mocks).forEach((value) => {
    if (typeof value === 'function') value.mockReset()
  })
  mocks.addModel.mockResolvedValue({ data: { modelId: 1 } })
  mocks.updateModel.mockResolvedValue({ data: {} })
  mocks.deleteModel.mockResolvedValue({ data: {} })
  mocks.testModel.mockResolvedValue({ data: { latencyMs: 1200 } })
  mocks.getKeys.mockResolvedValue({ data: [{ key: 'sk-test', status: true }] })
  mocks.confirmDialog.mockResolvedValue(true)
})

describe('Models page (Naive UI)', () => {
  it('binds pagination to the existing page state and resets page on size change', async () => {
    const wrapper = shallowMount(Models, { global: { stubs: globalStubs } })
    const pagination = wrapper.findComponent(NPaginationStub)

    expect(wrapper.findAllComponents(ModelCardStub)).toHaveLength(12)
    expect(pagination.props()).toMatchObject({
      itemCount: 15,
      page: 1,
      pageSize: 12,
      pageSizes: [12, 16, 20, 24],
      showSizePicker: true,
    })

    pagination.vm.$emit('update:page', 2)
    await nextTick()
    expect(wrapper.findAllComponents(ModelCardStub)).toHaveLength(3)
    expect(pagination.props('page')).toBe(2)

    pagination.vm.$emit('update:pageSize', 16)
    await nextTick()
    expect(wrapper.findAllComponents(ModelCardStub)).toHaveLength(15)
    expect(pagination.props('page')).toBe(1)
    expect(pagination.props('pageSize')).toBe(16)
  })

  it('shows one-click probe only to admins and passes every enabled model', async () => {
    mocks.models = [
      createModel(0),
      createModel(1, {status: false}),
      createModel(2),
    ]
    const wrapper = shallowMount(Models, { global: { stubs: globalStubs } })
    const probeButton = wrapper.findAllComponents(NButtonStub).find((button) => button.text() === '一键拨测')!
    expect(probeButton.exists()).toBe(true)

    wrapper.findComponent(ModelFilterAsideStub).vm.$emit('update:keyword', 'model-1')
    await nextTick()
    await probeButton.trigger('click')

    const modal = wrapper.findComponent(ModelProbeModalStub)
    expect(modal.props('show')).toBe(true)
    expect((modal.props('models') as modelInfoSchema[]).map((model) => model.name)).toEqual(['model-1', 'model-3'])
  })

  it('hides one-click probe from non-admin users', () => {
    mocks.isAdmin = false
    const wrapper = shallowMount(Models, { global: { stubs: globalStubs } })

    expect(wrapper.findAllComponents(NButtonStub).some((button) => button.text() === '一键拨测')).toBe(false)
  })

  it('removes filter chips and offers a clear action from the empty state', async () => {
    const wrapper = shallowMount(Models, { global: { stubs: globalStubs } })
    const filter = wrapper.findComponent(ModelFilterAsideStub)

    filter.vm.$emit('update:keyword', 'missing')
    await nextTick()

    expect(wrapper.findComponent(NEmptyStub).exists()).toBe(true)
    expect(wrapper.findComponent(NTagStub).text()).toContain('名称：missing')

    wrapper.findComponent(NTagStub).vm.$emit('close')
    await nextTick()
    expect(filter.props('keyword')).toBe('')
    expect(wrapper.findComponent(NEmptyStub).exists()).toBe(false)

    filter.vm.$emit('update:keyword', 'missing')
    await nextTick()
    const clearButton = wrapper.findAllComponents(NButtonStub).find((button) => button.text() === '清除筛选')!
    await clearButton.trigger('click')
    expect(filter.props('keyword')).toBe('')
  })

  it('opens admin drawers and keeps save/delete API orchestration in the page', async () => {
    const wrapper = shallowMount(Models, { global: { stubs: globalStubs } })
    const addButton = wrapper.findAllComponents(NButtonStub).find((button) => button.text() === '添加模型')!
    await addButton.trigger('click')
    expect(wrapper.findComponent(ModelAddDrawerStub).props('show')).toBe(true)

    const model = mocks.models[0]
    wrapper.findComponent(ModelCardStub).vm.$emit('detail', model)
    await nextTick()
    const detail = wrapper.findComponent(ModelDetailDrawerStub)
    expect(detail.props('show')).toBe(true)
    expect(detail.props('model')).toEqual(model)

    detail.vm.$emit('save', model)
    await flushPromises()
    expect(mocks.updateModel).toHaveBeenCalledWith(model.name, model)
    expect(detail.props('show')).toBe(false)
    expect(mocks.loadModels).toHaveBeenCalledTimes(1)

    wrapper.findComponent(ModelCardStub).vm.$emit('detail', model)
    await nextTick()
    wrapper.findComponent(ModelDetailDrawerStub).vm.$emit('delete', model.name)
    await flushPromises()
    expect(mocks.confirmDialog).toHaveBeenCalled()
    expect(mocks.deleteModel).toHaveBeenCalledWith(model.name)
    expect(wrapper.findComponent(ModelDetailDrawerStub).props('show')).toBe(false)
  })
})

describe('ModelCard (Naive UI)', () => {
  it('maps group tags to Naive types and preserves probe/copy/detail actions', async () => {
    const wrapper = shallowMount(ModelCard, {
      props: { model: mocks.models[0] },
      global: { stubs: globalStubs },
    })

    const tags = wrapper.get('.model-tags').findAllComponents(NTagStub)
    expect(tags[0].props('type')).toBe('success')
    expect(tags.map(tag => tag.text())).toEqual(['免费使用', '旗舰', '对话'])
    expect(wrapper.get('.model-card').classes()).toContain('is-pin')
    const buttons = wrapper.findAllComponents(NButtonStub)
    await buttons[0].trigger('click')
    await flushPromises()
    expect(mocks.testModel).toHaveBeenCalledWith(mocks.models[0].name)
    expect(wrapper.find('.probe-ok').exists()).toBe(true)

    await buttons[1].trigger('click')
    expect(mocks.copyText).toHaveBeenCalledWith(mocks.models[0].name, '模型名称已复制')

    await buttons[2].trigger('click')
    expect(wrapper.emitted('detail')).toEqual([[mocks.models[0]]])

    expect(wrapper.get('.model-name').attributes('title')).toBe(mocks.models[0].name)
    expect(wrapper.findAll('.model-price dt').map(label => label.text())).toEqual(['输入', '缓存', '输出'])
    expect(wrapper.get('.model-price').text()).not.toContain('百万 Token')
    await wrapper.setProps({ model: { ...mocks.models[0], isRequestMode: true, perRequestPrice: 0.25 } })
    expect(wrapper.get('.model-price-single dt').text()).toBe('每次请求')
    expect(wrapper.get('.model-price-single dd').text()).toBe('¥0.25')
  })

  it('opens login when an anonymous visitor tries to probe', async () => {
    mocks.isLoggedIn = false
    mocks.userInfo = null
    const wrapper = shallowMount(ModelCard, {
      props: { model: mocks.models[0] },
      global: { stubs: globalStubs },
    })

    await wrapper.findAllComponents(NButtonStub)[0].trigger('click')
    expect(mocks.testModel).not.toHaveBeenCalled()
    expect(mocks.openAuthDialog).toHaveBeenCalledWith('login')
  })
})

describe('Model drawers (Naive UI)', () => {
  it('resets detail state and emits configuration snapshots', async () => {
    const wrapper = shallowMount(ModelDetailDrawer, {
      props: { show: false, model: mocks.models[0], channelNameList: ['channel-a'] },
      global: { stubs: globalStubs },
    })

    await wrapper.setProps({ show: true })
    const form = wrapper.findComponent(ModelConfigFormStub).props('form') as modelInfoSchema
    expect(form).toMatchObject({
      name: mocks.models[0].name,
      contextLength: mocks.models[0].contextLength,
      maxTokens: mocks.models[0].maxTokens,
      channels: ['channel-a'],
    })
    expect(wrapper.get('.drawer-title').text()).toBe('model-1')
    expect(wrapper.find('.drawer-footer').exists()).toBe(false)
    expect(wrapper.findComponent(NTabPaneStub).attributes('data-tab')).toBe('detail')

    const tabs = wrapper.getComponent(NTabsStub)
    tabs.vm.$emit('update:value', 'example')
    await nextTick()
    expect(wrapper.find('.drawer-footer').exists()).toBe(false)
    tabs.vm.$emit('update:value', 'config')
    await nextTick()
    const buttons = wrapper.findAllComponents(NButtonStub)
    const deleteButton = buttons.find((button) => button.text() === '删除模型')!
    const saveButton = buttons.find((button) => button.text() === '保存配置')!
    expect(saveButton.props('disabled')).toBe(true)
    form.description = '已编辑的模型描述'
    await nextTick()
    expect(saveButton.props('disabled')).toBe(false)
    await wrapper.setProps({ saving: true })
    expect(saveButton.props('disabled')).toBe(true)
    await wrapper.setProps({ saving: false })
    await deleteButton.trigger('click')
    expect(wrapper.emitted('delete')).toEqual([[mocks.models[0].name]])
    await saveButton.trigger('click')
    expect(wrapper.emitted('save')).toEqual([[expect.objectContaining({
      name: mocks.models[0].name,
      description: '已编辑的模型描述',
    })]])
  })

  it('resets the add form on reopen and validates the model name', async () => {
    const wrapper = shallowMount(ModelAddDrawer, {
      props: { show: true, channelNameList: ['channel-a'] },
      global: { stubs: globalStubs },
    })
    expect(wrapper.find('.drawer-header').text()).toContain('添加新模型')
    expect(wrapper.find('.drawer-footer').exists()).toBe(true)
    const form = wrapper.findComponent(ModelConfigFormStub).props('form') as modelInfoSchema

    const addButton = wrapper.findAllComponents(NButtonStub).find((button) => button.text() === '添加模型')!
    await addButton.trigger('click')
    expect(mocks.error).toHaveBeenCalledWith('模型名称不能为空')
    expect(wrapper.emitted('add')).toBeUndefined()

    form.name = 'new-model'
    await addButton.trigger('click')
    expect(wrapper.emitted('add')).toEqual([[expect.objectContaining({ name: 'new-model' })]])

    await wrapper.setProps({ show: false })
    form.name = 'stale'
    await wrapper.setProps({ show: true })
    expect(wrapper.findComponent(ModelConfigFormStub).props('form').name).toBe('')
  })
})

describe('ModelExamplePanel (Naive UI)', () => {
  it('loads the first active key and switches example languages', async () => {
    const wrapper = shallowMount(ModelExamplePanel, {
      props: { model: mocks.models[1] },
      global: { stubs: globalStubs },
    })
    await flushPromises()

    expect(mocks.getKeys).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('https://relay.example.com/v1')
    expect(wrapper.text()).toContain('sk-test')
    expect(wrapper.find('.example-code').text()).toContain('curl')

    wrapper.findComponent(NRadioGroupStub).vm.$emit('update:value', 'python')
    await nextTick()
    expect(wrapper.find('.example-code').text()).toContain('from openai import OpenAI')
  })
})
