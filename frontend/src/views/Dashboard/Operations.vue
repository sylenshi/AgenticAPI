<!-- 上游 TokenPlan 用量监控 -->

<template>
  <div class="operations-page">
    <!-- 页面标题与操作 -->
    <header class="page-head workspace-head">
      <h2>上游 <span class="highlight">TokenPlan</span> 用量监控</h2>
      <div class="action-bar">
        <n-button :loading="loading" :disabled="refreshingPlan !== null" @click="refreshUsage('all')">
          <template #icon><RefreshOutline/></template>
          全部刷新
        </n-button>
        <n-button @click="settingsVisible = true">
          <template #icon><SettingsOutline/></template>
          设置凭证
        </n-button>
      </div>
    </header>

    <div class="data-sections">
      <article v-for="plan in plans" :key="plan.key" class="plan-card"
               :style="{ '--plan-accent': plan.accent }" :aria-busy="loading || refreshingPlan === plan.key">
        <div class="plan-card-head">
          <div class="plan-card-title">
            <span class="plan-brand-dot" aria-hidden="true"/>
            <h3>{{ plan.name }}</h3>
            <n-tag size="small">{{ plan.tier }}</n-tag>
          </div>
          <n-button quaternary size="small" :loading="refreshingPlan === plan.key"
                    :disabled="loading || refreshingPlan !== null" @click="refreshUsage(plan.key)">
            <template #icon><SyncOutline/></template>
            刷新
          </n-button>
        </div>
        <div class="plan-meta">
          <a class="plan-link" :href="plan.url" target="_blank" rel="noopener noreferrer">官方订阅<OpenOutline/></a>
          <span v-if="lastUpdated[plan.key]">更新于 {{ lastUpdated[plan.key] }}</span>
        </div>
        <div v-if="plan.usage.status !== 'ok'" class="plan-state"
             :class="{ 'plan-state-error': plan.usage.status !== idleStatus && !(loading || refreshingPlan === plan.key) }"
             role="status">
          {{ loading || refreshingPlan === plan.key ? '正在获取用量…' : plan.usage.status }}
        </div>
        <div v-else class="plan-windows">
          <div v-if="refreshingPlan === plan.key || loading" class="plan-notice">正在刷新，以下为上次用量</div>
          <div v-else-if="refreshNotice[plan.key]" class="plan-notice">{{ refreshNotice[plan.key] }}，以下为上次用量</div>
          <plan-window-row label="5 小时" :window="plan.usage.fiveHour"/>
          <plan-window-row label="周度" :window="plan.usage.weekly"/>
          <plan-window-row v-if="'monthly' in plan.usage" label="月度" :window="plan.usage.monthly"/>
        </div>
      </article>
    </div>

    <!-- 设置凭证抽屉（固定头部 / 滚动正文 / 固定底部，与 ModelDetailDrawer 同构） -->
    <n-drawer
        v-model:show="settingsVisible"
        :width="440"
        display-directive="if"
        aria-label="设置凭证"
        :content-style="{ maxWidth: 'calc(100vw - 32px)' }"
    >
      <div class="drawer-layout">
        <header class="drawer-header">
          <span class="drawer-title">设置凭证</span>
          <n-button quaternary size="tiny" aria-label="关闭凭证设置" @click="settingsVisible = false">
            <template #icon><CloseOutline/></template>
          </n-button>
        </header>

        <div class="drawer-body">
          <n-form :model="settings" label-placement="top">
            <!-- 火山方舟 -->
            <div class="settings-section">
              <h4>火山方舟 BohrClaw</h4>
              <n-form-item label="brmToken">
                <n-input
                    v-model:value="settings.brmToken"
                    type="password"
                    show-password-on="click"
                    placeholder="粘贴 brmToken（JWT）"
                    @update:value="saveSettings"
                />
              </n-form-item>
              <n-form-item label="实例 ID">
                <n-input
                    v-model:value="settings.instanceId"
                    placeholder="粘贴 ArkClaw Seat 实例 ID（如 ci-xxx）"
                    @update:value="saveSettings"
                />
              </n-form-item>
            </div>

            <n-divider/>

            <!-- 阶跃星辰 -->
            <div class="settings-section">
              <h4>阶跃星辰 Step Plan</h4>
              <n-form-item label="Oasis-Token">
                <n-input
                    v-model:value="settings.stepToken"
                    type="password"
                    show-password-on="click"
                    placeholder="浏览器 Cookie 里的 Oasis-Token 值"
                    @update:value="saveSettings"
                />
              </n-form-item>
              <n-form-item label="Oasis-Webid">
                <n-input
                    v-model:value="settings.stepWebid"
                    placeholder="可不填"
                    @update:value="saveSettings"
                />
              </n-form-item>
            </div>

            <n-divider/>

            <!-- 智谱 -->
            <div class="settings-section">
              <h4>智谱 Coding Plan</h4>
              <n-form-item label="API Key">
                <n-input
                    v-model:value="settings.zaiApiKey"
                    type="password"
                    show-password-on="click"
                    placeholder="粘贴 v2 套餐 API Key（换号后上传即生效，优先于 .env 兜底）"
                    @update:value="saveSettings"
                />
              </n-form-item>
            </div>
          </n-form>
        </div>

        <footer class="drawer-footer">
          <n-button @click="settingsVisible = false">关闭</n-button>
          <n-button type="primary" @click="uploadSettings">保存到服务器</n-button>
        </footer>
      </div>
    </n-drawer>
  </div>
</template>

<script setup lang="ts">
import {ref, reactive, onMounted, defineComponent, h} from 'vue'
import {NButton, NDivider, NDrawer, NForm, NFormItem, NInput, NProgress, NTag} from 'naive-ui'
import {CloseOutline, OpenOutline, RefreshOutline, SettingsOutline, SyncOutline} from '@vicons/ionicons5'
import { Message } from '@/utils/message'
import {errToast} from '@/utils/feedback'
import {getOperations, uploadOperations, type operationsData} from '@/api/operations'
import {getErrorMessage} from '@/api/request'
import {cssVar} from '@/utils/colors'
import type {
  cookieSettings,
  volUsageData,
  stepfunUsageData,
  zai2UsageData,
  antigravityUsageData
} from '@/types'

/* ═══════════════════════ 用量卡片公共部分（5小时/周/月进度条） ═══════════════════════ */

interface planWindow {
  used: number
  quota: number
  resetAt?: string | null
}

/** 单个时间窗的用量进度条：统一按百分比展示（保留 1 位小数），无限额时显示提示文字 */
const planWindowRow = defineComponent({
  props: {
    label: {type: String, required: true},
    window: {type: Object as () => planWindow, required: true},
  },
  setup(props) {
    return () => {
      if (!props.window.quota) {
        return h('div', {class: 'plan-row plan-row-none'}, `无${props.label}限额`)
      }
      // v2 套餐后端给 百分比/100，其余给绝对值，used/quota 比值公式对两者通用
      const percentText = ((props.window.used / props.window.quota) * 100).toFixed(1)
      // NProgress 以 0-100 表示水位（Arco 是 0-1），超出按满格截断
      const percent = Math.min(100, (props.window.used / props.window.quota) * 100)
      return h('div', {class: 'plan-row'}, [
        h('div', {class: 'plan-row-head'}, [
          // 左侧：窗口标签 + 重置时间（上游给了才显示）；右侧：用量百分比统一对齐
          h('div', {class: 'plan-row-meta'}, [
            h('span', {class: 'plan-row-label'}, props.label),
            ...(props.window.resetAt
                ? [h('span', {class: 'plan-row-reset'}, `${props.window.resetAt} 重置`)]
                : []),
          ]),
          h('span', {class: 'plan-row-value'}, `已用 ${percentText}%`),
        ]),
        h(NProgress, {
          percentage: percent,
          showIndicator: false,
          // 用量超过 80% 转橙色、95% 转红色预警（color 经 cssVar() 取设计令牌实值，
          // 与"已用 x%"阈值语义保持一致）
          color: percent >= 95 ? cssVar('--color-error') : percent >= 80 ? cssVar('--color-warning') : undefined,
        }),
      ])
    }
  },
})

/* ═══════════════════════ 状态 ═══════════════════════ */

const LS_SETTINGS = 'tokenplan_settings'
const settingsVisible = ref(false) // 凭证设置抽屉
const loading = ref(false)
const idleStatus = '等待刷新用量'
type PlanKey = keyof operationsData['status']
const refreshingPlan = ref<PlanKey | null>(null)
const lastUpdated = reactive<Partial<Record<PlanKey, string>>>({})
const refreshNotice = reactive<Partial<Record<PlanKey, string>>>({})
const settings = ref<cookieSettings>({
  brmToken: '',
  instanceId: '',
  stepToken: '',
  stepWebid: '',
  zaiApiKey: '',
})

/* ═══════════════════════ 下面存储用量数据 ═══════════════════════ */
const volUsage = reactive<volUsageData>({
  status: idleStatus,
  fiveHour: {
    used: 0,
    quota: 0,
  },
  weekly: {
    used: 0,
    quota: 0,
  },
  monthly: {
    used: 0,
    quota: 0,
  },
})
const stepUsage = reactive<stepfunUsageData>({
  status: idleStatus,
  fiveHour: {
    used: 0,
    quota: 0,
  },
  weekly: {
    used: 0,
    quota: 0,
  },
  monthly: {
    used: 0,
    quota: 0,
  },
})
const zai2Usage = reactive<zai2UsageData>({
  status: idleStatus,
  fiveHour: {
    used: 0,
    quota: 0,
  },
  weekly: {
    used: 0,
    quota: 0,
  },
  monthly: {
    used: 0,
    quota: 0,
  },
})
const agUsage = reactive<antigravityUsageData>({
  status: idleStatus,
  fiveHour: {used: 0, quota: 0},
  weekly: {used: 0, quota: 0},
})
const plans = [
  {key: 'vol', name: '火山方舟 Agent Plan', tier: 'Small × 2', url: 'https://www.volcengine.com/activity/agentplan', accent: 'var(--color-primary)', usage: volUsage},
  {key: 'stepfun', name: '阶跃星辰 Step Plan', tier: 'Mini', url: 'https://platform.stepfun.com/step-plan', accent: 'var(--color-violet)', usage: stepUsage},
  {key: 'zai2', name: '智谱 Coding Plan', tier: 'v2 Lite', url: 'https://open.bigmodel.cn', accent: 'var(--color-gold)', usage: zai2Usage},
  {key: 'antigravity', name: 'Gemini', tier: 'Gemini PRO', url: 'https://antigravity.google', accent: 'var(--color-success)', usage: agUsage},
] as const

/* ═══════════════════════ 初始化 ═══════════════════════ */

// 从 localStorage 加载设置
const loadSettings = () => {
  try {
    const raw = localStorage.getItem(LS_SETTINGS)
    if (raw) {
      const parsed = JSON.parse(raw)
      settings.value = {...settings.value, ...parsed}
    }
  } catch {
    // ignore
  }
}


/* ═══════════════════════ 设置面板 ═══════════════════════ */

// 输入过程中静默写入 localStorage，避免逐字符弹 Toast；提示统一在"保存到服务器"后给出
const saveSettings = () => {
  localStorage.setItem(LS_SETTINGS, JSON.stringify(settings.value))
}

// 将更新后的设置上传到后端
const uploadSettings = () => {
  uploadOperations({
    brmToken: settings.value.brmToken,
    instanceId: settings.value.instanceId,
    stepToken: settings.value.stepToken,
    stepWebid: settings.value.stepWebid,
    zaiApiKey: settings.value.zaiApiKey,
  }).then(() => {
    Message.success('设置已上传')
  }).catch(err => {
    console.error(err)
    errToast(err, '设置上传失败')
  })
}


/* ═══════════════════════ 刷新数据 ═══════════════════════ */

const applyAgUsage = (u: operationsData['antigravity_usage']) => {
  agUsage.status = "ok"
  agUsage.fiveHour.used = u.agFiveHourUsed ?? 0
  agUsage.fiveHour.quota = u.agFiveHourTotal ?? 0
  agUsage.fiveHour.resetAt = u.agFiveHourResetAt ?? null
  agUsage.weekly.used = u.agWeeklyUsed ?? 0
  agUsage.weekly.quota = u.agWeeklyTotal ?? 0
  agUsage.weekly.resetAt = u.agWeeklyResetAt ?? null
}


function applyUsage(key: PlanKey, data: operationsData) {
  switch (key) {
    case 'vol':
      volUsage.status = "ok"
      volUsage.fiveHour.used = data.vol_usage.volFiveHourUsed
      volUsage.weekly.used = data.vol_usage.volWeeklyUsed
      volUsage.monthly.used = data.vol_usage.volMonthlyUsed
      volUsage.fiveHour.quota = data.vol_usage.volFiveHourTotal
      volUsage.weekly.quota = data.vol_usage.volWeeklyTotal
      volUsage.monthly.quota = data.vol_usage.volMonthlyTotal
      volUsage.fiveHour.resetAt = data.vol_usage.volFiveHourResetAt ?? null
      volUsage.weekly.resetAt = data.vol_usage.volWeeklyResetAt ?? null
      volUsage.monthly.resetAt = data.vol_usage.volMonthlyResetAt ?? null
      break
    case 'stepfun':
      stepUsage.status = "ok"
      stepUsage.fiveHour.used = data.stepfun_usage.stepfunFiveHourUsed
      stepUsage.weekly.used = data.stepfun_usage.stepfunWeeklyUsed
      stepUsage.monthly.used = data.stepfun_usage.stepfunMonthlyUsed
      stepUsage.fiveHour.quota = data.stepfun_usage.stepfunFiveHourTotal
      stepUsage.weekly.quota = data.stepfun_usage.stepfunWeeklyTotal
      stepUsage.monthly.quota = data.stepfun_usage.stepfunMonthlyTotal
      stepUsage.fiveHour.resetAt = data.stepfun_usage.stepfunFiveHourResetAt ?? null
      stepUsage.weekly.resetAt = data.stepfun_usage.stepfunWeeklyResetAt ?? null
      stepUsage.monthly.resetAt = data.stepfun_usage.stepfunMonthlyResetAt ?? null
      break
    case 'zai2':
      zai2Usage.status = "ok"
      zai2Usage.fiveHour.used = data.zai2_usage.zaiFiveHourUsed
      zai2Usage.weekly.used = data.zai2_usage.zaiWeeklyUsed
      zai2Usage.monthly.used = data.zai2_usage.zaiMonthlyUsed
      zai2Usage.fiveHour.quota = data.zai2_usage.zaiFiveHourTotal
      zai2Usage.weekly.quota = data.zai2_usage.zaiWeeklyTotal
      zai2Usage.monthly.quota = data.zai2_usage.zaiMonthlyTotal
      zai2Usage.fiveHour.resetAt = data.zai2_usage.zaiFiveHourResetAt ?? null
      zai2Usage.weekly.resetAt = data.zai2_usage.zaiWeeklyResetAt ?? null
      zai2Usage.monthly.resetAt = data.zai2_usage.zaiMonthlyResetAt ?? null
      break
    case 'antigravity':
      applyAgUsage(data.antigravity_usage)
      break
  }
}

function refreshFailure(key: PlanKey, status: string) {
  const plan = plans.find(plan => plan.key === key)!
  if (plan.usage.status === 'ok') {
    refreshNotice[key] = status
  } else {
    plan.usage.status = status
  }
}

async function refreshUsage(target: PlanKey | 'all') {
  if (loading.value || refreshingPlan.value) return
  const keys = target === 'all' ? plans.map(plan => plan.key) : [target]
  if (target === 'all') loading.value = true
  else refreshingPlan.value = target

  try {
    const {data} = await getOperations(target)
    const time = new Date().toLocaleTimeString('zh-CN', {hour12: false})
    for (const key of keys) {
      const status = data.status[key]
      if (status === '200') {
        applyUsage(key, data)
        lastUpdated[key] = time
        delete refreshNotice[key]
      } else {
        const detail = /凭证|token|cookie|api.?key|401|403/i.test(status)
            ? '缺少凭证或凭证无效'
            : status && status !== '0' ? `获取用量失败 · ${status}` : '获取用量失败'
        refreshFailure(key, detail)
      }
    }
  } catch (err) {
    for (const key of keys) refreshFailure(key, '获取用量失败')
    if (target === 'all') errToast(err, '数据刷新失败')
  } finally {
    loading.value = false
    refreshingPlan.value = null
  }
}

// 页面刚加载的时候刷新全部数据（含 Antigravity：sub2api 服务端自带 3 分钟缓存，通常秒级返回）
onMounted(() => {
  refreshUsage('all')
  loadSettings()
})

</script>

<style scoped>
.operations-page {
  padding: var(--space-5) var(--space-6);
}

.highlight {
  color: var(--color-primary);
}

.action-bar {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-top: var(--space-3);
}

/* 四家供应商按同一结构展示用量与更新状态 */
.data-sections {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-4);
}

.plan-card {
  min-height: 178px;
  padding: var(--space-4) var(--space-5);
  border: 1px solid var(--color-panel-border);
  border-radius: var(--radius-panel);
  background: var(--color-white);
  box-shadow: var(--shadow-card);
}

.plan-card-head,
.plan-meta,
.plan-card-title {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.plan-card-head,
.plan-meta {
  justify-content: space-between;
}

.plan-card-title h3 {
  margin: 0;
  font-size: var(--text-base);
  font-weight: var(--font-semibold);
}

.plan-brand-dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: var(--radius-full);
  background: var(--plan-accent);
}

.plan-meta,
.plan-notice {
  font-size: var(--text-xs);
  color: var(--color-text-secondary);
}

.plan-meta {
  border-bottom: 1px solid var(--color-panel-border);
  margin-bottom: var(--space-3);
}

.plan-state {
  display: grid;
  place-content: center;
  min-height: 72px;
  padding: var(--space-2);
  border-radius: var(--radius-lg);
  background: var(--color-panel-tint);
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
}

.plan-state-error {
  color: var(--color-error);
}
.plan-link {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: var(--text-xs);
  color: var(--color-primary);
  text-decoration: none;
  margin: var(--space-1) 0 var(--space-2);
}

.plan-link:hover {
  text-decoration: underline;
}

.plan-link svg {
  flex: none;
  width: 13px;
  height: 13px;
}

/* 用量行（进度条），由渲染函数生成 */
.plan-windows {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin-top: var(--space-2);
}

:deep(.plan-row-head) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--space-1);
}

:deep(.plan-row-meta) {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
}

:deep(.plan-row-reset) {
  font-size: var(--text-xs);
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
}

:deep(.plan-row-label) {
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
}

:deep(.plan-row-value) {
  font-size: var(--text-xs);
  color: var(--color-text);
  font-variant-numeric: tabular-nums;
}

:deep(.plan-row-none) {
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}

/* 凭证设置抽屉：固定头部 / 滚动正文 / 固定底部（与 ModelDetailDrawer 同构） */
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

.settings-section h4 {
  margin: 0 0 var(--space-3);
  font-size: var(--text-sm);
  font-weight: var(--font-semibold);
  color: var(--color-text-secondary);
}

</style>
