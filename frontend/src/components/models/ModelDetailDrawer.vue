<!-- 模型详情抽屉：详情（只读）/ 示例 / 配置（仅管理员）三个标签 -->
<!-- 保存与删除只抛事件，接口调用与列表刷新由父级（模型广场页面）处理 -->

<template>
  <n-drawer
      v-model:show="show"
      :width="620"
      :mask-closable="true"
      display-directive="if"
      :aria-label="`模型详情：${model?.name || ''}`"
      :content-style="{ maxWidth: 'calc(100vw - 32px)' }"
  >
    <div class="drawer-layout">
      <header class="drawer-header">
        <span class="drawer-title">模型详情：{{ model?.name || '' }}</span>
        <n-button quaternary size="tiny" aria-label="关闭模型详情" @click="show = false">
          <template #icon><CloseOutline/></template>
        </n-button>
      </header>

      <div class="drawer-body">
        <n-tabs v-model:value="activeDetailTab">
      <!-- ═══════════ 标签1：详情（只读展示，所有用户可见） ═══════════ -->
      <n-tab-pane name="detail" tab="详情">
        <n-descriptions :column="2" bordered size="medium" label-placement="left">
          <n-descriptions-item label="模型名称" :span="2">
            <span class="detail-model-name">
              <LobeIcon :name="model?.icon" :fallback="model?.name" :size="18"/>
              {{ model?.name }}
            </span>
          </n-descriptions-item>
          <n-descriptions-item label="标签">{{ model?.label || '-' }}</n-descriptions-item>
          <n-descriptions-item label="分组">{{ model?.modelGroup }}</n-descriptions-item>
          <n-descriptions-item label="状态">
            <n-tag :type="model?.status ? 'success' : 'error'" size="small">
              {{ model?.status ? '启用' : '停用' }}
            </n-tag>
          </n-descriptions-item>
          <n-descriptions-item label="支持视觉">
            <n-tag :type="model?.supportVision ? 'success' : 'default'" size="small">
              {{ model?.supportVision ? '支持' : '不支持' }}
            </n-tag>
          </n-descriptions-item>
          <n-descriptions-item label="上下文长度">{{ formatNumber(model?.contextLength) }}</n-descriptions-item>
          <n-descriptions-item label="最大输出">{{ formatNumber(model?.maxTokens) }}</n-descriptions-item>
          <n-descriptions-item label="计费模式" :span="2">
            {{ model?.isRequestMode ? '按次计费' : '按 Token 计费' }}
          </n-descriptions-item>
          <!-- 按计费模式展示价格 -->
          <n-descriptions-item v-if="model?.isRequestMode" label="每请求价格" :span="2">
            {{ model?.perRequestPrice }} 元/次
          </n-descriptions-item>
          <template v-else>
            <n-descriptions-item label="输入价格">{{ model?.inputPrice }} 元/1M</n-descriptions-item>
            <n-descriptions-item label="缓存价格">{{ model?.cachePrice }} 元/1M</n-descriptions-item>
            <n-descriptions-item label="输出价格" :span="2">{{ model?.outputPrice }} 元/1M
            </n-descriptions-item>
          </template>
          <n-descriptions-item label="模型描述" :span="2">{{ model?.description || '-' }}</n-descriptions-item>
        </n-descriptions>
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

      <!-- 底部操作按钮（保存/删除针对的是"配置"标签，仅管理员可见） -->
      <footer v-if="userStore.isAdmin" class="drawer-footer">
        <n-button type="error" @click="emit('delete', model?.name || '')">删除模型</n-button>
        <div class="drawer-footer-spacer"></div>
        <n-button @click="show = false">取消更改</n-button>
        <n-button type="primary" @click="handleSave">保存配置</n-button>
      </footer>
    </div>
  </n-drawer>
</template>

<script setup lang="ts">
import {reactive, ref, watch} from 'vue'
import {NButton, NDescriptions, NDescriptionsItem, NDrawer, NTabPane, NTabs, NTag} from 'naive-ui'
import {CloseOutline} from '@vicons/ionicons5'
import { Message } from '@/utils/message'
import {useUserStore} from '@/stores/user'
import {createEmptyModelForm} from '@/utils/model'
import LobeIcon from '@/components/common/LobeIcon.vue'
import ModelExamplePanel from '@/components/models/ModelExamplePanel.vue'
import ModelConfigForm from '@/components/models/ModelConfigForm.vue'
import type {modelInfoSchema} from '@/types'

const props = defineProps<{
  model: modelInfoSchema | null
  channelNameList: string[]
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
})

// 保存配置：表单快照抛给父级调接口（父级按模型名定位更新）
function handleSave() {
  if (!configForm.name) {
    Message.error('未选择模型')
    return
  }
  emit('save', {...configForm})
}

// 数字加千分位（上下文长度、最大输出这类大数字更易读）
const formatNumber = (value: any) => {
  const num = parseInt(value)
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
  padding: 16px 20px;
  border-bottom: 1px solid var(--color-border);
}

.drawer-title {
  font-size: 16px;
  font-weight: var(--font-semibold);
  color: var(--color-text);
}

.drawer-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 20px;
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

/* 详情里的模型名（图标 + 名称） */
.detail-model-name {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  font-weight: var(--font-medium);
}
</style>
