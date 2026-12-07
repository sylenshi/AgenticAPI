<!-- 站点设置（仅管理员）：监控记录阈值 / 维护 Agent 默认模型 / 注册与访客初始余额 -->

<template>
  <div class="settings-page">
    <header class="page-head workspace-head">
      <h2>设置</h2>
      <p class="page-head-desc">
        管理对话记录、维护 Agent 默认模型与新用户注册规则。
      </p>
    </header>

    <div class="settings-content">
      <!-- 监控配置 -->
      <div class="page-card settings-card">
        <h3 class="settings-card-title">监控配置</h3>
        <div class="settings-row">
          <span class="settings-label">对话记录阈值</span>
          <n-input-number
              :value="form.chatRecordMaxTokens" :min="100" :max="1000000" :step="500"
              @update:value="form.chatRecordMaxTokens = $event ?? snapshot.chatRecordMaxTokens"
              class="settings-control"
          />
          <span class="settings-tip">输入+输出 token 合计不超过该值的调用才记录对话内容（对所有开启日志的模型生效）</span>
        </div>
      </div>

      <!-- 维护 Agent 配置 -->
      <div class="page-card settings-card">
        <h3 class="settings-card-title">维护 Agent</h3>
        <div class="settings-row">
          <span class="settings-label">默认模型</span>
          <!-- 表单语义保持空串；Naive 需传 null 才会展示占位符，清除时回转空串 -->
          <n-select
              :value="form.agentDefaultModel || null" :options="modelOptions"
              placeholder="未指定（跟随默认解析链）" clearable filterable
              class="settings-control settings-control--wide"
              @update:value="form.agentDefaultModel = $event ?? ''"
          />
        </div>
        <p class="settings-tip settings-tip-block">
          新会话的默认驱动模型，会话中途仍可随时切换；未指定时按
          <template v-if="effectiveModel">.env → 站内首个启用模型解析，当前实际生效：<b>{{ effectiveModel }}</b></template>
          <template v-else>.env → 站内首个启用模型解析</template>
        </p>
        <div class="settings-row">
          <span class="settings-label">单任务成本上限</span>
          <n-input-number
              :value="form.agentTaskCostLimit" :min="0" :max="100000" :precision="2" :step="0.5"
              @update:value="form.agentTaskCostLimit = $event ?? snapshot.agentTaskCostLimit"
              class="settings-control"
          />
          <span class="settings-tip">一条指令触发的完整任务累计费用达到该值（元）后，Agent 自动小结收尾，可在对话中一键继续（0 = 不限）</span>
        </div>
      </div>

      <!-- 用户注册配置 -->
      <div class="page-card settings-card">
        <h3 class="settings-card-title">用户注册</h3>
        <div class="settings-row">
          <span class="settings-label">正式注册初始余额</span>
          <n-input-number
              :value="form.registerInitialBalance" :min="0" :max="100000" :precision="2" :step="1"
              @update:value="form.registerInitialBalance = $event ?? snapshot.registerInitialBalance"
              class="settings-control"
          />
        </div>
        <div class="settings-row">
          <span class="settings-label">正式注册用户分组</span>
          <n-select v-model:value="form.registerUserGroup" :options="registerGroupOptions" class="settings-control"/>
          <span class="settings-tip">新注册账号的默认模型分组；访客固定为 free 不受此项影响</span>
        </div>
        <div class="settings-row">
          <span class="settings-label">访客初始余额</span>
          <n-input-number
              :value="form.guestInitialBalance" :min="0" :max="100000" :precision="2" :step="1"
              @update:value="form.guestInitialBalance = $event ?? snapshot.guestInitialBalance"
              class="settings-control"
          />
          <span class="settings-tip">访客账号可被批量创建，金额过大有被刷风险，建议保持 0 或小额</span>
        </div>
        <p class="settings-tip settings-tip-block">仅对此后新创建的账号生效，存量用户余额与分组不变</p>
      </div>

      <div class="settings-footer">
        <n-button type="primary" :loading="saving" :disabled="!hasChanges" @click="save">保存设置</n-button>
        <span class="settings-tip" role="status">
          {{ saving ? '正在保存' : hasChanges ? '有未保存的修改' : '暂无未保存的修改' }}
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue'
import {NButton, NInputNumber, NSelect} from 'naive-ui'
import { Message } from '@/utils/message'
import {getModels} from '@/api/models'
import {getErrorMessage} from '@/api/request'
import {getSiteSettings, updateSiteSettings} from '@/api/settings'

const loading = ref(false)
const saving = ref(false)
// Agent 按解析链实际生效的模型（只读展示；configured 为空时它就是兜底结果）
const effectiveModel = ref('')

// 表单与初始快照（保存时对比快照，只提交变化的字段）
const form = reactive({
  chatRecordMaxTokens: 5000,
  agentDefaultModel: '',
  agentTaskCostLimit: 2,
  registerInitialBalance: 0,
  guestInitialBalance: 0,
  registerUserGroup: 'vip',
})
let snapshot = {...form}

const hasChanges = computed(() =>
    form.chatRecordMaxTokens !== snapshot.chatRecordMaxTokens
    || (form.agentDefaultModel ?? '') !== snapshot.agentDefaultModel
    || form.agentTaskCostLimit !== snapshot.agentTaskCostLimit
    || form.registerInitialBalance !== snapshot.registerInitialBalance
    || form.guestInitialBalance !== snapshot.guestInitialBalance
    || form.registerUserGroup !== snapshot.registerUserGroup,
)

// 默认模型下拉：站内启用模型（管理员视角全量列表，按名称排序）
// 展示模型名（name）——label 字段存的是供应商名，不适合在这里当选项文本
const modelOptions = ref<{ label: string; value: string }[]>([])

// 正式注册用户分组选项
const registerGroupOptions = [
  {label: 'vip（可调用全部分组模型）', value: 'vip'},
  {label: 'free（仅免费分组模型）', value: 'free'},
]

async function loadModels() {
  try {
    const res = await getModels()
    modelOptions.value = res.data
        .filter(m => m.status)
        .map(m => ({label: m.name, value: m.name}))
        .sort((a, b) => a.label.localeCompare(b.label))
  } catch {
    // 模型列表加载失败不阻塞设置页（下拉为空仍可保存其他配置项）
  }
}

async function loadSettings() {
  loading.value = true
  try {
    const res = await getSiteSettings()
    form.chatRecordMaxTokens = res.data.chatRecordMaxTokens
    form.agentDefaultModel = res.data.agentDefaultModel
    form.agentTaskCostLimit = res.data.agentTaskCostLimit
    form.registerInitialBalance = res.data.registerInitialBalance
    form.guestInitialBalance = res.data.guestInitialBalance
    form.registerUserGroup = res.data.registerUserGroup === 'free' ? 'free' : 'vip'
    effectiveModel.value = res.data.agentEffectiveModel
    snapshot = {...form}
  } catch (err) {
    Message.error(getErrorMessage(err, '获取设置失败'))
  } finally {
    loading.value = false
  }
}

async function save() {
  saving.value = true
  try {
    // 只提交变化字段（下拉清除后已转为空串 = 清除指定恢复默认链）
    const payload: Record<string, string | number> = {}
    if (form.chatRecordMaxTokens !== snapshot.chatRecordMaxTokens) payload.chatRecordMaxTokens = form.chatRecordMaxTokens
    if ((form.agentDefaultModel ?? '') !== snapshot.agentDefaultModel) payload.agentDefaultModel = form.agentDefaultModel ?? ''
    if (form.agentTaskCostLimit !== snapshot.agentTaskCostLimit) payload.agentTaskCostLimit = form.agentTaskCostLimit
    if (form.registerInitialBalance !== snapshot.registerInitialBalance) payload.registerInitialBalance = form.registerInitialBalance
    if (form.guestInitialBalance !== snapshot.guestInitialBalance) payload.guestInitialBalance = form.guestInitialBalance
    if (form.registerUserGroup !== snapshot.registerUserGroup) payload.registerUserGroup = form.registerUserGroup
    await updateSiteSettings(payload)
    Message.success('已保存。阈值适用于后续调用，默认模型适用于新会话，注册设置适用于新账号。')
    await loadSettings()
  } catch (err) {
    Message.error(getErrorMessage(err, '设置保存失败'))
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  loadSettings()
  loadModels()
})
</script>

<style scoped>
.settings-page {
  padding: var(--space-5) var(--space-6);
}

.settings-content {
  max-width: 860px;
}

.settings-card {
  padding: var(--space-5) var(--space-6);
  margin-bottom: var(--space-4);
}

.settings-card-title {
  font-size: var(--text-base);
  font-weight: var(--font-semibold);
  color: var(--color-text);
  margin: 0 0 var(--space-4);
}

.settings-row {
  display: grid;
  grid-template-columns: 164px minmax(0, 1fr);
  align-items: center;
  column-gap: var(--space-3);
  row-gap: var(--space-1);
  margin-bottom: var(--space-4);
}

.settings-row .settings-tip {
  grid-column: 2;
  max-width: 52ch;
}

.settings-row:last-of-type {
  margin-bottom: 0;
}

.settings-label {
  flex-shrink: 0;
  min-width: 140px;
  font-size: var(--text-sm);
  color: var(--color-text);
}

.settings-control {
  width: 160px;
}

.settings-control--wide {
  width: 300px;
}

.settings-tip {
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
}

.settings-tip-block {
  margin: var(--space-2) 0 var(--space-4);
  max-width: 62ch;
}

.settings-footer {
  position: sticky;
  bottom: 0;
  padding: var(--space-3);
  border: 1px solid var(--color-panel-border);
  border-radius: var(--radius-lg);
  background: var(--color-white);
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

@media (max-width: 640px) {
  .settings-page {
    padding: var(--space-4);
  }

  .settings-card {
    padding: var(--space-4);
  }

  .settings-row {
    grid-template-columns: 1fr;
    align-items: stretch;
    gap: var(--space-2);
  }

  .settings-row .settings-tip { grid-column: 1; }

  .settings-label {
    min-width: 0;
  }

  .settings-row :deep(.settings-control) {
    width: 100%;
    max-width: 100%;
  }
}
</style>
