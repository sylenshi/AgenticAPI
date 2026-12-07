<!-- 管理员一键拨测进度弹窗：串行拨测全部启用模型，运行期间不可关闭 -->
<template>
  <n-modal
      :show="show"
      :closable="!running"
      :mask-closable="!running"
      :close-on-esc="!running"
      preset="card"
      title="一键拨测"
      :style="{width: '720px', maxWidth: 'calc(100vw - 32px)'}"
      @update:show="handleShowUpdate"
  >
    <div class="probe-summary">
      <span>共 {{ results.length }} 个启用模型</span>
      <span>已完成 {{ completedCount }} / {{ results.length }}</span>
    </div>

    <div class="probe-list">
      <div v-for="item in results" :key="item.name" class="probe-item">
        <div class="probe-item-main">
          <span class="probe-name" :title="item.name">{{ item.name }}</span>
          <n-tag :type="statusMeta[item.status].type" size="small" :bordered="false">
            {{ statusMeta[item.status].label }}
          </n-tag>
          <span v-if="item.latencyMs != null" class="probe-latency">{{ formatLatency(item.latencyMs) }}</span>
        </div>
        <p v-if="item.message" class="probe-message" :class="{'is-error': item.status === 'error'}">
          {{ item.message }}
        </p>
      </div>
      <div v-if="!results.length" class="probe-empty">没有启用模型</div>
    </div>

    <template #footer>
      <div class="probe-footer">
        <span class="probe-hint">
          {{ running ? '正在逐个拨测，请勿关闭页面' : stopped ? '已停止拨测' : '拨测完成' }}
        </span>
        <n-button v-if="running" type="error" secondary @click="stopProbe">停止拨测</n-button>
        <n-button v-else @click="close">关闭</n-button>
      </div>
    </template>
  </n-modal>
</template>

<script setup lang="ts">
import {computed, onBeforeUnmount, ref, watch} from 'vue'
import {NButton, NModal, NTag} from 'naive-ui'
import {adminTestModel} from '@/api/models'
import {getErrorMessage} from '@/api/request'
import type {modelInfoSchema} from '@/types'

const props = defineProps<{
  show: boolean
  models: modelInfoSchema[]
}>()
const emit = defineEmits<{ 'update:show': [show: boolean] }>()

type probeStatus = 'pending' | 'probing' | 'success' | 'error' | 'stopped'
interface probeItem {
  name: string
  status: probeStatus
  latencyMs?: number
  message?: string
}

const statusMeta: Record<probeStatus, {label: string; type: 'default' | 'info' | 'success' | 'error' | 'warning'}> = {
  pending: {label: '待拨测', type: 'default'},
  probing: {label: '拨测中', type: 'info'},
  success: {label: '成功', type: 'success'},
  error: {label: '失败', type: 'error'},
  stopped: {label: '已停止', type: 'warning'},
}

const results = ref<probeItem[]>([])
const running = ref(false)
const stopped = ref(false)
let controller: AbortController | null = null
let runId = 0

const completedCount = computed(() =>
    results.value.filter(item => item.status !== 'pending' && item.status !== 'probing').length,
)

watch(() => props.show, (show) => {
  if (show) void startProbe()
}, {immediate: true})

async function startProbe() {
  controller?.abort()
  const currentRun = ++runId
  results.value = props.models
      .filter(model => model.status)
      .map(model => ({name: model.name, status: 'pending'}))
  stopped.value = false

  if (!results.value.length) {
    running.value = false
    return
  }

  running.value = true
  controller = new AbortController()
  const activeController = controller

  for (const item of results.value) {
    if (currentRun !== runId || activeController.signal.aborted) break
    item.status = 'probing'
    try {
      const response = await adminTestModel(item.name, activeController.signal)
      if (currentRun !== runId) return
      item.status = 'success'
      item.latencyMs = response.data.latencyMs
      item.message = response.data.reply || undefined
    } catch (error) {
      if (currentRun !== runId) return
      if (activeController.signal.aborted) {
        item.status = 'stopped'
        item.message = '已停止拨测'
        break
      }
      item.status = 'error'
      item.message = getErrorMessage(error, '拨测失败')
    }
  }

  if (currentRun === runId) {
    running.value = false
    controller = null
  }
}

function stopProbe() {
  if (!running.value) return
  runId++
  controller?.abort()
  controller = null

  for (const item of results.value) {
    if (item.status === 'probing') {
      item.status = 'stopped'
      item.message = '已停止拨测'
    } else if (item.status === 'pending') {
      item.status = 'stopped'
      item.message = '未执行'
    }
  }
  running.value = false
  stopped.value = true
}

function handleShowUpdate(show: boolean) {
  if (!show && running.value) return
  emit('update:show', show)
}

function close() {
  emit('update:show', false)
}

function formatLatency(latencyMs: number) {
  return latencyMs >= 1000 ? `${(latencyMs / 1000).toFixed(1)}s` : `${latencyMs}ms`
}

onBeforeUnmount(() => {
  runId++
  controller?.abort()
})
</script>

<style scoped>
.probe-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--space-3);
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
}

.probe-list {
  max-height: 420px;
  overflow-y: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.probe-item {
  padding: var(--space-3);
  border-bottom: 1px solid var(--color-border-subtle);
}

.probe-item:last-child {
  border-bottom: none;
}

.probe-item-main {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
}

.probe-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--color-text);
  font-size: var(--text-sm);
  font-weight: var(--font-medium);
}

.probe-latency {
  flex-shrink: 0;
  color: var(--color-text-muted);
  font-family: var(--font-mono);
  font-size: var(--text-xs);
}

.probe-message {
  margin-top: var(--space-1);
  color: var(--color-text-secondary);
  font-size: var(--text-xs);
  line-height: var(--leading-normal);
  overflow-wrap: anywhere;
}

.probe-message.is-error {
  color: var(--color-error);
}

.probe-empty {
  padding: var(--space-6);
  text-align: center;
  color: var(--color-text-muted);
}

.probe-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.probe-hint {
  color: var(--color-text-muted);
  font-size: var(--text-xs);
}
</style>
