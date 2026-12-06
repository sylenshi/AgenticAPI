import { describe, expect, it } from 'vitest'
import { defineComponent, reactive } from 'vue'
import { flushPromises, shallowMount } from '@vue/test-utils'
import ModelConfigForm from '@/components/models/ModelConfigForm.vue'
import ModelFilterAside from '@/components/models/ModelFilterAside.vue'
import { createEmptyModelForm } from '@/utils/model'

const NInputStub = defineComponent({
  props: ['value', 'placeholder', 'id', 'clearable', 'type', 'inputProps'],
  emits: ['update:value'],
  template: '<div><input :id="id" :value="value" :placeholder="placeholder" @input="$emit(\'update:value\', $event.target.value)"><slot name="prefix" /></div>',
})

const NInputNumberStub = defineComponent({
  props: ['value', 'min', 'step', 'precision', 'showButton', 'placeholder'],
  emits: ['update:value'],
  template: '<input class="number-stub" :value="value" @input="$emit(\'update:value\', Number($event.target.value))">',
})

const NSelectStub = defineComponent({
  props: ['value', 'options', 'multiple', 'clearable', 'maxTagCount', 'placeholder', 'id'],
  emits: ['update:value'],
  template: '<div class="select-stub" />',
})

const NSwitchStub = defineComponent({
  props: ['value', 'size'],
  emits: ['update:value'],
  template: '<button class="switch-stub" @click="$emit(\'update:value\', !value)" />',
})

const NButtonStub = defineComponent({
  props: ['type', 'size', 'quaternary', 'secondary', 'block', 'disabled', 'loading'],
  emits: ['click'],
  template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>',
})

const NFormStub = defineComponent({
  props: ['model', 'rules', 'labelPlacement'],
  template: '<form><slot /></form>',
})

const NFormItemStub = defineComponent({
  props: ['label', 'required', 'path'],
  template: '<div class="form-item" :data-label="label"><slot /></div>',
})

const NDividerStub = defineComponent({
  template: '<hr />',
})

const globalStubs = {
  Input: NInputStub,
  InputNumber: NInputNumberStub,
  Select: NSelectStub,
  Switch: NSwitchStub,
  Button: NButtonStub,
  Form: NFormStub,
  FormItem: NFormItemStub,
  Divider: NDividerStub,
  LobeIcon: true,
  RouterLink: { props: ['to'], template: '<a><slot /></a>' },
}

describe('ModelConfigForm (Naive UI)', () => {
  it('keeps the optional model name controlled by showName', () => {
    const form = reactive(createEmptyModelForm())
    const withName = shallowMount(ModelConfigForm, {
      props: { form, channelNameList: ['channel-a'], showName: true },
      global: { stubs: globalStubs },
    })
    const withoutName = shallowMount(ModelConfigForm, {
      props: { form, channelNameList: ['channel-a'] },
      global: { stubs: globalStubs },
    })

    expect(withName.findAllComponents(NInputStub)).toHaveLength(6)
    expect(withoutName.findAllComponents(NInputStub)).toHaveLength(5)
  })

  it('writes input and channel values back into the parent form object', async () => {
    const form = reactive(createEmptyModelForm())
    const wrapper = shallowMount(ModelConfigForm, {
      props: { form, channelNameList: ['channel-a', 'channel-b'], showName: true },
      global: { stubs: globalStubs },
    })
    const nameInput = wrapper.findAllComponents(NInputStub)
      .find((input) => input.props('placeholder')?.includes('gpt-4'))!
    const channelSelect = wrapper.findComponent(NSelectStub)

    nameInput.vm.$emit('update:value', 'gpt-4')
    channelSelect.vm.$emit('update:value', ['channel-a'])
    await flushPromises()

    expect(form.name).toBe('gpt-4')
    expect(form.channels).toEqual(['channel-a'])
    expect(channelSelect.props('options')).toEqual([
      { label: 'channel-a', value: 'channel-a' },
      { label: 'channel-b', value: 'channel-b' },
    ])
  })

  it('uses minimum fallback values when numeric inputs are cleared', async () => {
    const form = reactive(createEmptyModelForm())
    const wrapper = shallowMount(ModelConfigForm, {
      props: { form, channelNameList: [] },
      global: { stubs: globalStubs },
    })
    const numbers = wrapper.findAllComponents(NInputNumberStub)

    numbers[0].vm.$emit('update:value', null)
    numbers[1].vm.$emit('update:value', null)
    numbers[2].vm.$emit('update:value', null)
    await flushPromises()

    expect(form.contextLength).toBe(1)
    expect(form.maxTokens).toBe(1)
    expect(form.inputPrice).toBe(0)
  })

  it('switches between per-request and token pricing without losing the form', async () => {
    const form = reactive(createEmptyModelForm())
    const wrapper = shallowMount(ModelConfigForm, {
      props: { form, channelNameList: [] },
      global: { stubs: globalStubs },
    })
    const billingSwitch = wrapper.findAllComponents(NSwitchStub)[0]

    expect(wrapper.find('[data-label="输入价格"]').exists()).toBe(true)
    billingSwitch.vm.$emit('update:value', true)
    await flushPromises()

    expect(form.isRequestMode).toBe(true)
    expect(wrapper.find('[data-label="每请求价格"]').exists()).toBe(true)
    expect(wrapper.find('[data-label="输入价格"]').exists()).toBe(false)
  })
})

describe('ModelFilterAside (Naive UI)', () => {
  it('keeps sort and label options data-driven', () => {
    const wrapper = shallowMount(ModelFilterAside, {
      props: {
        isNarrow: false,
        groupOptions: [{ value: 'all', label: '全部分组' }],
        labelOptions: ['旗舰', '对话'],
        resultCount: 2,
        totalCount: 5,
      },
      global: { stubs: globalStubs },
    })
    const selects = wrapper.findAllComponents(NSelectStub)

    expect(selects[0].props('options')).toHaveLength(8)
    expect(selects[2].props('options')).toEqual([
      { label: '旗舰', value: '旗舰' },
      { label: '对话', value: '对话' },
    ])
  })

  it('emits filter resets without changing the sort state', async () => {
    const wrapper = shallowMount(ModelFilterAside, {
      props: {
        isNarrow: false,
        groupOptions: [{ value: 'all', label: '全部分组' }],
        labelOptions: ['旗舰'],
        resultCount: 1,
        totalCount: 5,
        keyword: 'gpt',
        group: 'vip',
        labels: ['旗舰'],
        visionOnly: true,
        sortField: 'inputPrice',
        sortOrder: 'desc',
      },
      global: { stubs: globalStubs },
    })

    await wrapper.findAllComponents(NButtonStub).at(-1)!.trigger('click')

    expect(wrapper.emitted('update:keyword')).toEqual([['']])
    expect(wrapper.emitted('update:group')).toEqual([['all']])
    expect(wrapper.emitted('update:labels')).toEqual([[[]]])
    expect(wrapper.emitted('update:visionOnly')).toEqual([[false]])
    expect(wrapper.emitted('update:sortField')).toBeUndefined()
    expect(wrapper.emitted('update:sortOrder')).toBeUndefined()
  })

  it('preserves the close event and focusClose API', async () => {
    const wrapper = shallowMount(ModelFilterAside, {
      attachTo: document.body,
      props: {
        isNarrow: true,
        groupOptions: [{ value: 'all', label: '全部分组' }],
        labelOptions: [],
        resultCount: 0,
        totalCount: 0,
      },
      global: { stubs: globalStubs },
    })

    expect(wrapper.attributes('role')).toBe('dialog')
    expect(wrapper.attributes('aria-modal')).toBe('true')
    await wrapper.findAllComponents(NButtonStub)[0].trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)

    ;(wrapper.vm as unknown as { focusClose: () => void }).focusClose()
    expect(document.activeElement).toBe(wrapper.find('button').element)
  })
})
