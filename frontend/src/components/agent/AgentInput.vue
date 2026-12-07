<!-- 维护 Agent 底部输入框：纯文本（无图片/语音）+ 发送/停止，输入法组词保护抄工坊 -->
<template>
  <div class="agent-input">
    <textarea ref="textareaRef" v-model="text" class="input-textarea"
              placeholder="向 Agent 下达运维指令…"
              rows="2" :disabled="isStreaming"
              @input="autoResize" @keydown="handleKeydown"
              @compositionstart="handleCompositionStart" @compositionend="handleCompositionEnd"/>
    <div class="toolbar-row">
      <span class="input-hint">Enter 发送 · Shift+Enter 换行</span>
      <div class="toolbar-right">
        <n-button v-if="!isStreaming" type="primary" size="small" :disabled="!canSend" @click="trySend">
          <template #icon><SendOutline/></template>
          发送
        </n-button>
        <n-button v-else type="error" size="small" @click="emit('stop')">
          <template #icon><StopCircleOutline/></template>
          停止
        </n-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed, ref} from 'vue'
import {NButton} from 'naive-ui'
import {SendOutline, StopCircleOutline} from '@vicons/ionicons5'

const props = defineProps<{ isStreaming: boolean }>()
const emit = defineEmits<{ send: [text: string]; stop: [] }>()

const text = ref('')
const textareaRef = ref<HTMLTextAreaElement>()
let composing = false

const canSend = computed(() => !props.isStreaming && !!text.value.trim())

function autoResize() {
  const el = textareaRef.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = Math.min(el.scrollHeight, 180) + 'px'
}

function handleKeydown(e: KeyboardEvent) {
  // 中文输入法组词中的 Enter 是选词，不触发发送
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !composing) {
    e.preventDefault()
    trySend()
  }
}

function handleCompositionStart() {
  composing = true
}

function handleCompositionEnd() {
  composing = false
}

function trySend() {
  if (!canSend.value) return
  emit('send', text.value)
  // 清空由父组件在发送确认成功（任务已在服务端启动）后调用 clear()：
  // 409 / 网络失败时保留输入原文，长指令无需重打
}

/** 清空输入并复位高度（父组件在 send 成功后调用） */
function clear() {
  text.value = ''
  requestAnimationFrame(() => {
    const el = textareaRef.value
    if (el) el.style.height = 'auto'
  })
}

defineExpose({clear})
</script>

<style scoped>
.agent-input {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-white);
  padding: var(--space-2) var(--space-3);
  transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
}

.agent-input:focus-within {
  border-color: var(--color-primary-light);
  box-shadow: 0 0 0 2px var(--color-primary-lighter);
}

.input-textarea {
  display: block;
  width: 100%;
  border: none;
  outline: none;
  resize: none;
  font-size: var(--text-sm);
  line-height: 1.7;
  color: var(--color-text);
  background: transparent;
  font-family: inherit;
}

.input-textarea::placeholder {
  color: var(--color-text-muted);
}

.toolbar-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: var(--space-1);
  gap: var(--space-2);
  flex-wrap: wrap;
}

.input-hint {
  font-size: var(--text-xs);
  color: var(--color-text-muted);
}
</style>
