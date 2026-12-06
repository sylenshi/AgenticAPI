<!-- 添加模型抽屉：复用模型配置表单（含"模型名称"输入），提交校验后把表单数据抛给父级调接口 -->

<template>
  <n-drawer
      v-model:show="show"
      :width="620"
      :mask-closable="true"
      display-directive="if"
      aria-label="添加新模型"
      :content-style="{ maxWidth: 'calc(100vw - 32px)' }"
  >
    <div class="drawer-layout">
      <header class="drawer-header">
        <span class="drawer-title">添加新模型</span>
        <n-button quaternary size="tiny" aria-label="关闭添加模型抽屉" @click="show = false">
          <template #icon><CloseOutline/></template>
        </n-button>
      </header>

      <div class="drawer-body">
        <ModelConfigForm :form="addModelForm" :channel-name-list="channelNameList" show-name/>
      </div>

      <!-- 底部操作按钮 -->
      <footer class="drawer-footer">
        <n-button @click="show = false">取消</n-button>
        <n-button type="primary" @click="handleAdd">添加模型</n-button>
      </footer>
    </div>
  </n-drawer>
</template>

<script setup lang="ts">
import {reactive, watch} from 'vue'
import {NButton, NDrawer} from 'naive-ui'
import {CloseOutline} from '@vicons/ionicons5'
import { Message } from '@/utils/message'
import {createEmptyModelForm} from '@/utils/model'
import ModelConfigForm from '@/components/models/ModelConfigForm.vue'
import type {modelInfoSchema} from '@/types'

defineProps<{
  channelNameList: string[]
}>()

const emit = defineEmits<{ add: [form: modelInfoSchema] }>()

const show = defineModel<boolean>('show', {default: false})

// 添加模型表单数据（每次打开抽屉时重置）
const addModelForm = reactive<modelInfoSchema>(createEmptyModelForm())

watch(show, (opened) => {
  if (opened) Object.assign(addModelForm, createEmptyModelForm())
})

// 添加模型：名称必填，表单快照抛给父级调接口
const handleAdd = () => {
  if (!addModelForm.name) {
    Message.error('模型名称不能为空')
    return
  }
  emit('add', {...addModelForm})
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
</style>
