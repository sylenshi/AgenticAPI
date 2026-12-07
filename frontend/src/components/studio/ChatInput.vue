<!-- 工坊底部输入区：模型切换 + 上下文预览 + 文本/图片/联网搜索 + 发送/停止 -->
<template>
  <div class="chat-input" @dragover.prevent @drop.prevent="handleDrop">
    <div class="composer-shell">
      <ComposerMeta/>

      <!-- 图片附件预览 -->
      <div v-if="images.length" class="attachment-row">
        <div v-for="img in images" :key="img.id" class="attachment-item">
          <img :src="img.dataUrl" :alt="img.fileName"/>
          <button class="attachment-remove" title="移除" @click="removeImage(img.id)">×</button>
        </div>
      </div>

      <!-- 文本输入区 -->
      <textarea ref="textareaRef" v-model="text" class="input-textarea"
                :placeholder="placeholder" rows="2"
                :disabled="studioStore.isStreaming"
                @input="autoResize" @keydown="handleKeydown" @paste="handlePaste"
                @compositionstart="handleCompositionStart" @compositionend="handleCompositionEnd"/>

      <!-- 工具栏 -->
      <div class="toolbar-row">
        <div class="toolbar-left">
          <n-tooltip placement="top">
            <template #trigger>
              <n-button quaternary size="small" class="tool-btn" :disabled="!supportVision || studioStore.isStreaming"
                        aria-label="上传图片" @click="fileInputRef?.click()">
                <template #icon><ImageOutline/></template>
                <span class="tool-label">上传图片</span>
              </n-button>
            </template>
            {{ supportVision ? '上传图片（最多3张，不超过1MB）' : '当前模型不支持视觉输入，请切换到视觉模型' }}
          </n-tooltip>
          <input ref="fileInputRef" type="file" accept="image/*" multiple hidden @change="handleFileChange"/>

          <n-tooltip placement="top">
            <template #trigger>
              <n-button quaternary size="small" class="tool-btn search-toggle" :class="{active: studioStore.enableSearch}"
                        :disabled="studioStore.isStreaming"
                        @click="studioStore.enableSearch = !studioStore.enableSearch">
                <template #icon><SearchOutline/></template>
                <span class="tool-label">联网搜索</span>
                <span v-if="studioStore.enableSearch" class="search-label">已开启</span>
              </n-button>
            </template>
            联网搜索
          </n-tooltip>
        </div>

        <div class="toolbar-right">
          <span class="input-hint">Enter 发送 · Shift + Enter 换行</span>
          <n-button v-if="!studioStore.isStreaming" type="primary" size="small" class="send-btn" :disabled="!canSend"
                    @click="trySend">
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
  </div>
</template>

<script setup lang="ts">
import {ref, computed} from 'vue'
import {NButton, NTooltip} from 'naive-ui'
import {ImageOutline, SearchOutline, SendOutline, StopCircleOutline} from '@vicons/ionicons5'
import { Message } from '@/utils/message'
import ComposerMeta from '@/components/studio/ComposerMeta.vue'
import {useStudioStore, genStudioId} from '@/stores/studio'
import type {studioImage} from '@/types'

const props = defineProps<{
  /** 当前所选模型是否支持图片输入 */
  supportVision: boolean
}>()

const emit = defineEmits<{
  send: [payload: { text: string; images: studioImage[] }]
  stop: []
}>()

const studioStore = useStudioStore()

const text = ref('')
const images = ref<studioImage[]>([])
const textareaRef = ref<HTMLTextAreaElement>()
const fileInputRef = ref<HTMLInputElement>()

const placeholder = computed(() =>
    props.supportVision ? '输入消息，Shift + Enter 换行…（可附图）' : '输入消息，Shift + Enter 换行…',
)

const canSend = computed(() =>
    !studioStore.isStreaming && (!!text.value.trim() || images.value.length > 0),
)

/** ═══════════ 文本输入：自适应高度 + 快捷键（含输入法组词保护） ═══════════ */

let composing = false

function autoResize() {
  const el = textareaRef.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = Math.min(el.scrollHeight, 200) + 'px'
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
  emit('send', {text: text.value, images: [...images.value]})
  text.value = ''
  images.value = []
  nextTickResize()
}

function nextTickResize() {
  requestAnimationFrame(() => {
    const el = textareaRef.value
    if (el) el.style.height = 'auto'
  })
}

/** ═══════════ 图片附件：选择 / 粘贴 / 拖入，最多 3 张、单张 ≤ 1MB（与 tooltip 文案一致） ═══════════ */

const MAX_IMAGE_SIZE = 1 * 1024 * 1024
// 会话含图片 dataUrl 会全量落 localStorage，多图/大图会把 5MB 存储配额撑爆
const MAX_IMAGE_COUNT = 3

function addImageFiles(files: Iterable<File>) {
  const valid = [...files].filter(f => f.type.startsWith('image/'))
  let slots = MAX_IMAGE_COUNT - images.value.length
  if (slots <= 0) {
    Message.warning(`最多上传 ${MAX_IMAGE_COUNT} 张图片`)
    return
  }
  for (const file of valid) {
    if (slots <= 0) {
      Message.warning(`最多上传 ${MAX_IMAGE_COUNT} 张图片，多余的已跳过`)
      break
    }
    if (file.size > MAX_IMAGE_SIZE) {
      Message.warning(`图片 ${file.name} 超过 1MB，已跳过`)
      continue
    }
    slots -= 1
    const reader = new FileReader()
    reader.onload = () => {
      images.value.push({
        id: genStudioId(),
        dataUrl: String(reader.result),
        mimeType: file.type,
        fileName: file.name,
      })
    }
    reader.readAsDataURL(file)
  }
}

function handleFileChange(e: Event) {
  const input = e.target as HTMLInputElement
  if (input.files) addImageFiles(input.files)
  input.value = '' // 允许重复选择同一文件
}

function handlePaste(e: ClipboardEvent) {
  const files: File[] = []
  for (const item of e.clipboardData?.items || []) {
    if (item.kind === 'file') {
      const file = item.getAsFile()
      if (file) files.push(file)
    }
  }
  if (files.length) {
    e.preventDefault()
    addImageFiles(files)
  }
}

function handleDrop(e: DragEvent) {
  if (e.dataTransfer?.files?.length) addImageFiles(e.dataTransfer.files)
}

function removeImage(id: string) {
  images.value = images.value.filter(img => img.id !== id)
}
</script>

<style scoped>
.chat-input {
  flex-shrink: 0;
  padding: var(--space-3) var(--space-5) var(--space-4);
  background: transparent;
}

.composer-shell {
  width: 100%;
  max-width: var(--layout-studio-content);
  margin: 0 auto;
  overflow: hidden;
  border: 1px solid var(--color-panel-border);
  border-radius: var(--radius-panel);
  background: var(--color-white);
  box-shadow: var(--shadow-panel);
  transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
}

.composer-shell:focus-within {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px var(--color-focus-ring), var(--shadow-card);
}

/* 附件预览 */
.attachment-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-3) 0;
}

.attachment-item {
  position: relative;
  width: 64px;
  height: 64px;
}

.attachment-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border);
}

.attachment-remove {
  position: absolute;
  top: -6px;
  right: -6px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: none;
  background: var(--color-error);
  color: var(--color-white);
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;
}

/* 文本输入区：与欢迎页、消息列共用内容轴，外层卡片负责边框与焦点态 */
.input-textarea {
  display: block;
  width: 100%;
  box-sizing: border-box;
  border: none;
  border-radius: 0;
  padding: var(--space-3);
  background: transparent;
  font-size: var(--text-sm);
  font-family: inherit;
  line-height: 1.65;
  resize: none;
  outline: none;
  max-height: 200px;
  transition: background-color var(--transition-fast);
}

.input-textarea:focus {
  background: var(--color-white);
}

.input-textarea:disabled {
  background: var(--color-gray-50);
  cursor: not-allowed;
}

/* 工具栏：工具组文字降权，发送按钮是这一行唯一的实心主色 */
.toolbar-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-1) var(--space-3) var(--space-2);
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
}

.tool-btn {
    padding: 0 6px;
    color: var(--color-text-secondary);
    font-size: var(--text-xs);
}

.search-toggle.active {
  color: var(--color-primary);
}

.search-label {
  margin-left: var(--space-1);
  font-size: var(--text-xs);
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-shrink: 0;
}

.send-btn {
  min-width: 72px;
}

.input-hint {
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  color: var(--color-text-muted);
  white-space: nowrap;
}

/* 窄屏兜底：工具栏允许换行，隐藏快捷键提示，避免与发送按钮互相挤压 */
@media (max-width: 960px) {
  .input-hint {
    display: none;
  }

  .toolbar-row {
    flex-wrap: wrap;
    row-gap: var(--space-1);
  }
}

@media (max-width: 768px) {
  .chat-input {
    padding: var(--space-2) var(--space-4) var(--space-3);
  }

  .toolbar-left {
    gap: 0;
  }

  /* 窄屏只保留图标，三个文字按钮不再与发送按钮抢一行宽度 */
  .tool-label {
    display: none;
  }

  .tool-btn {
    padding: 0 8px;
  }

  .input-textarea {
    padding: var(--space-2);
  }
}
</style>
