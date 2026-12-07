<!-- 模型详情抽屉：详情（只读）/ 示例 / 配置（仅管理员）三个标签 -->
<!-- 保存与删除只抛事件，接口调用与列表刷新由父级（模型广场页面）处理 -->

<template>
  <n-drawer
      v-model:show="show"
      :width="620"
      :mask-closable="!saving"
      :close-on-esc="!saving"
      display-directive="if"
      :aria-label="`模型详情：${model?.name || ''}`"
      :content-style="{ maxWidth: 'calc(100vw - 32px)' }"
  >
    <div class="drawer-layout">
      <header class="drawer-header">
        <div class="drawer-identity">
          <LobeIcon :name="model?.icon" :fallback="model?.name" :size="36"/>
          <div>
            <div class="drawer-kicker">模型详情</div>
            <h2 class="drawer-title">{{ model?.name }}</h2>
          </div>
        </div>
        <n-button quaternary size="tiny" aria-label="关闭模型详情" :disabled="saving" @click="show = false">
          <template #icon><CloseOutline/></template>
        </n-button>
      </header>

      <div class="drawer-body">
        <n-tabs v-model:value="activeDetailTab">
      <!-- ═══════════ 标签1：详情（只读展示，所有用户可见） ═══════════ -->
      <n-tab-pane name="detail" tab="详情">
        <template v-if="model">
          <section class="detail-section">
            <h3>模型与能力</h3>
            <div class="detail-tags">
              <n-tag :type="groupTagColor(model.modelGroup)" size="small">{{ groupTagName(model.modelGroup) }}</n-tag>
              <n-tag :type="model.status ? 'success' : 'error'" size="small">{{ model.status ? '启用' : '停用' }}</n-tag>
              <n-tag size="small">{{ model.supportVision ? '支持视觉输入' : '文本输入' }}</n-tag>
              <n-tag v-for="tag in splitLabel(model.label)" :key="tag" size="small">{{ tag }}</n-tag>
            </div>
            <p v-if="model.description" class="detail-description">{{ model.description }}</p>
          </section>
          <section class="detail-section">
            <h3>上下文与输出限制</h3>
            <dl class="detail-grid">
              <div><dt>上下文长度</dt><dd class="numeric">{{ formatNumber(model.contextLength) }}</dd></div>
              <div><dt>最大输出</dt><dd class="numeric">{{ formatNumber(model.maxTokens) }}</dd></div>
            </dl>
          </section>
          <section class="detail-section">
            <div class="section-heading">
              <h3>价格</h3>
              <span class="detail-unit">{{ model.isRequestMode ? '元 / 次' : '元 / 百万 Token' }}</span>
            </div>
            <dl v-if="model.isRequestMode" class="detail-grid">
              <div><dt>每次请求</dt><dd class="numeric">¥{{ model.perRequestPrice }}</dd></div>
            </dl>
            <dl v-else class="detail-grid detail-price">
              <div><dt>输入</dt><dd class="numeric">¥{{ model.inputPrice }}</dd></div>
              <div><dt>缓存</dt><dd class="numeric">¥{{ model.cachePrice }}</dd></div>
              <div><dt>输出</dt><dd class="numeric">¥{{ model.outputPrice }}</dd></div>
            </dl>
          </section>
        </template>
      </n-tab-pane>

      <!-- ═══════════ 标签2：示例（接入信息 + curl/Python 调用示例，所有用户可见） ═══════════ -->
      <n-tab-pane name="example" tab="示例">
        <ModelExamplePanel :model="model"/>
      </n-tab-pane>

      <!-- ═══════════ 标签3：配置（仅管理员可见） ═══════════ -->
      <n-tab-pane v-if="userStore.isAdmin" name="config" tab="配置">
        <ModelConfigForm :form="configForm" :channel-name-list="channelNameList"/>
      </n-tab-pane>
        </n-tabs>
      </div>

      <footer v-if="userStore.isAdmin && activeDetailTab === 'config'" class="drawer-footer">
        <div role="group" aria-label="危险操作">
          <n-button type="error" :disabled="saving" @click="emit('delete', model?.name || '')">删除模型</n-button>
        </div>
        <div class="drawer-footer-spacer"></div>
        <n-button :disabled="saving" @click="show = false">取消更改</n-button>
        <n-button type="primary" :disabled="!hasChanges || saving" :loading="saving" @click="handleSave">保存配置</n-button>
      </footer>
    </div>
  </n-drawer>
</template>

<script setup lang="ts">
import {computed, reactive, ref, watch} from 'vue'
import {NButton, NDrawer, NTabPane, NTabs, NTag} from 'naive-ui'
import {CloseOutline} from '@vicons/ionicons5'
import {useUserStore} from '@/stores/user'
import {createEmptyModelForm, groupTagColor, groupTagName, splitLabel} from '@/utils/model'
import LobeIcon from '@/components/common/LobeIcon.vue'
import ModelExamplePanel from '@/components/models/ModelExamplePanel.vue'
import ModelConfigForm from '@/components/models/ModelConfigForm.vue'
import type {modelInfoSchema} from '@/types'

const props = defineProps<{
  model: modelInfoSchema | null
  channelNameList: string[]
  saving?: boolean
}>()

const emit = defineEmits<{
  save: [form: modelInfoSchema]
  delete: [modelName: string]
}>()

const show = defineModel<boolean>('show', {default: false})

const userStore = useUserStore()

// 当前激活的标签页：detail / example / config
const activeDetailTab = ref('detail')

// 配置表单数据（"配置"标签使用）
const configForm = reactive<modelInfoSchema>(createEmptyModelForm())
const initialConfig = ref('')
const hasChanges = computed(() => !!props.model && JSON.stringify(configForm) !== initialConfig.value)

// 打开抽屉时：回到"详情"标签，并把当前模型配置回填到表单（确保数字字段类型正确）
watch(show, (opened) => {
  if (!opened) return
  activeDetailTab.value = 'detail'
  const model = props.model
  if (!model) return
  Object.assign(configForm, {
    name: model.name ?? '',
    upstreamName: model.upstreamName ?? '',
    modelGroup: model.modelGroup ?? '',
    label: model.label ?? '',
    icon: model.icon ?? '',
    channels: [...(model.channels ?? [])],
    isRequestMode: model.isRequestMode ?? false,
    perRequestPrice: Number(model.perRequestPrice) || 0,
    inputPrice: Number(model.inputPrice) || 0,
    cachePrice: Number(model.cachePrice) || 0,
    outputPrice: Number(model.outputPrice) || 0,
    isPin: model.isPin ?? false,
    isLog: model.isLog ?? false,
    status: model.status ?? false,
    supportVision: model.supportVision ?? false,
    contextLength: Number(model.contextLength) || 128,
    maxTokens: Number(model.maxTokens) || 4196,
    description: model.description ?? '',
  })
  initialConfig.value = JSON.stringify(configForm)
}, {immediate: true})

// 保存配置：表单快照抛给父级调接口（父级按模型名定位更新）
function handleSave() {
  if (!userStore.isAdmin || activeDetailTab.value !== 'config' || props.saving || !hasChanges.value || !configForm.name) return
  emit('save', {...configForm, channels: [...configForm.channels]})
}

// 数字加千分位（上下文长度、最大输出这类大数字更易读）
const formatNumber = (value?: number | string) => {
  const num = Number.parseInt(String(value ?? ''), 10)
  return Number.isFinite(num) ? num.toLocaleString() : '-'
}
</script>

<style scoped>
.drawer-layout {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  flex-shrink: 0;
  padding: var(--space-5) var(--space-6);
  background: var(--gradient-panel);
  border-bottom: 1px solid var(--color-border);
}

.drawer-identity {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
}

.drawer-kicker,
.detail-unit {
  font-size: var(--text-xs);
  color: var(--color-text-secondary);
}

.drawer-title {
  margin: 0;
  overflow-wrap: anywhere;
  font-size: var(--text-xl);
  font-weight: var(--font-semibold);
  color: var(--color-text);
}

.drawer-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: var(--space-3) var(--space-6) var(--space-5);
  background: var(--color-workspace);
}

.drawer-footer {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
  flex-shrink: 0;
  padding: 16px 20px;
  border-top: 1px solid var(--color-border);
}

.drawer-footer-spacer {
  flex: 1;
}

.detail-tags {
  display: flex;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.detail-description {
  margin: var(--space-3) 0 0;
  color: var(--color-text-secondary);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.section-heading h3 {
  margin: 0;
}

.detail-price {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
</style>
