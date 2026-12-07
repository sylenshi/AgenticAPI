<!-- 监控面板：对话数据 / 调用日志 / 数据看板 -->
<template>
  <div class="monitor-page">
    <!-- 【页面顶部】标题与说明 -->
    <header class="page-head workspace-head monitor-head">
      <h1>监控面板</h1>
      <p class="page-head-desc">全站用量、对话记录、调用日志与个人数据看板</p>
    </header>

    <div class="monitor-body">
      <n-tabs v-model:value="activeTab" @update:value="handleTabChange">
        <!-- ══════════ 标签一：对话数据 ══════════ -->
        <n-tab-pane name="chats" tab="对话数据" display-directive="show:lazy">
          <div class="section-heading"><h2>全站累计用量</h2></div>
          <div class="stat-cards">
            <div v-for="card in siteCards" :key="card.label" class="stat-card" :class="card.tone">
              <div class="stat-label">{{ card.label }}</div>
              <div class="stat-value">{{ formatNumber(card.value) }}</div>
            </div>

          </div>

          <!-- 对话记录筛选栏 -->
          <div class="filter-bar filter-bar--plain">
            <div class="filter-controls">
              <n-input
                  v-if="userStore.isAdmin"
                  v-model:value="chatFilter.username" placeholder="用户名筛选" clearable
                  class="control-160"
                  @keyup.enter="searchChats" @clear="searchChats"
              />
              <n-input
                  v-model:value="chatFilter.model" placeholder="模型名筛选" clearable
                  class="control-180"
                  @keyup.enter="searchChats" @clear="searchChats"
              />
              <n-button type="primary" @click="searchChats">
                <template #icon><SearchOutline/></template>
                查询
              </n-button>
            </div>
            <p class="filter-tip">注：由于部分上游渠道不返回缓存 tokens 数量，因此缓存 tokens 的统计数量存在偏差</p>
          </div>

          <!-- 对话记录表格（行展开查看全文） -->
          <n-data-table
              :data="chatList" :loading="chatLoading" :columns="chatColumns"
              :row-key="(row: chatRecordSchema) => row.id"
              :pagination="false" :scroll-x="920" :bordered="true"
          />
          <n-drawer
              v-model:show="chatDetailVisible"
              aria-label="对话详情"
              width="min(620px, calc(100vw - 32px))"
              :mask-closable="true"
              display-directive="if"
          >
            <div v-if="selectedChat" class="monitor-drawer">
              <header class="monitor-drawer-head">
                <div><div class="drawer-kicker">对话详情</div><h2>{{ selectedChat.modelName }}</h2></div>
                <n-button quaternary size="small" aria-label="关闭对话详情" @click="chatDetailVisible = false">
                  <template #icon><CloseOutline/></template>
                </n-button>
              </header>
              <div class="monitor-drawer-body">
                <section class="detail-section">
                  <h3>调用摘要</h3>
                  <dl class="detail-grid">
                    <div><dt>时间</dt><dd>{{ formatTime(selectedChat.createTime) }}</dd></div>
                    <div><dt>用户</dt><dd>{{ selectedChat.username }}</dd></div>
                    <div><dt>输入 / 输出 / 缓存</dt><dd>{{ selectedChat.promptTokens }} / {{ selectedChat.completionTokens }} / {{ selectedChat.cacheTokens }}</dd></div>
                    <div><dt>费用 · 耗时</dt><dd>{{ formatAmount(selectedChat.cost) }} · {{ formatDuration(selectedChat.durationMs) }}</dd></div>
                  </dl>
                </section>
                <section class="detail-section chat-block">
                  <h3>输入内容</h3>
                  <pre class="chat-block-text" tabindex="0">{{ formatMessages(selectedChat.inputContent) }}</pre>
                </section>
                <section v-if="selectedChat.reasoningContent" class="detail-section chat-block">
                  <h3>推理内容</h3>
                  <pre class="chat-block-text" tabindex="0">{{ selectedChat.reasoningContent }}</pre>
                </section>
                <section class="detail-section chat-block">
                  <h3>输出内容</h3>
                  <pre class="chat-block-text" tabindex="0">{{ selectedChat.outputContent || '（空）' }}</pre>
                </section>
              </div>
            </div>
          </n-drawer>
          <n-pagination
              v-model:page="chatPage"
              v-model:page-size="chatPageSize"
              :item-count="chatTotal" :page-sizes="[5, 10, 20]"
              show-size-picker show-quick-jumper class="table-pagination"
          >
            <template #prefix="{ itemCount }">共 {{ itemCount ?? 0 }} 条</template>
          </n-pagination>
        </n-tab-pane>

        <!-- ══════════ 标签二：调用日志 ══════════ -->
        <n-tab-pane name="logs" tab="调用日志" display-directive="show:lazy">
          <!-- 日志筛选栏 -->
          <div class="filter-bar filter-bar--plain">
            <div class="filter-controls">
              <n-select v-model:value="logFilter.type" placeholder="日志类型" clearable class="control-130"
                        :options="logTypeOptions" @update:value="searchLogs"/>
              <n-input
                  v-model:value="logFilter.keyword" placeholder="用户名 / 动作 / 详情" clearable class="control-200"
                  @keyup.enter="searchLogs" @clear="searchLogs"
              />
              <n-input
                  v-model:value="logFilter.model" placeholder="模型名" clearable class="control-150"
                  @keyup.enter="searchLogs" @clear="searchLogs"
              />
              <n-date-picker
                  v-model:value="logTimeRange" type="datetimerange" clearable
                  class="control-range"
              />
              <n-button type="primary" @click="searchLogs">查询</n-button>
              <n-button @click="resetLogFilter">重置</n-button>
            </div>
          </div>

          <n-data-table class="log-table"
              :data="logList" :loading="logLoading" :columns="logColumns"
              :row-key="(row: logItemSchema) => row.id"
              :pagination="false" :scroll-x="1180" :bordered="true"
          />
          <n-modal v-model:show="logDetailVisible" preset="card" title="调用日志详情" style="width: 600px">
            <template v-if="selectedLog">
              <dl class="detail-grid">
                <div><dt>时间</dt><dd>{{ formatTime(selectedLog.createTime) }}</dd></div>
                <div><dt>类型</dt><dd>{{ logTypeName[selectedLog.type] ?? selectedLog.type }}</dd></div>
                <div><dt>动作</dt><dd>{{ selectedLog.action || '—' }}</dd></div>
                <div><dt>模型</dt><dd>{{ selectedLog.modelName || '—' }}</dd></div>
              </dl>
              <div class="section-heading log-detail-actions">
                <h3>详情</h3>
                <n-button size="small" :disabled="!selectedLog.detail" @click="copyText(selectedLog.detail || '')">复制详情</n-button>
              </div>
              <pre class="chat-block-text" tabindex="0">{{ selectedLog.detail || '暂无详情' }}</pre>
            </template>
          </n-modal>
          <n-pagination
              v-model:page="logPage"
              v-model:page-size="logPageSize"
              :item-count="logTotal" :page-sizes="[10, 20, 50]"
              show-size-picker show-quick-jumper class="table-pagination"
          >
            <template #prefix="{ itemCount }">共 {{ itemCount ?? 0 }} 条</template>
          </n-pagination>
        </n-tab-pane>

        <!-- ══════════ 标签三：数据看板 ══════════ -->
        <n-tab-pane name="stats" tab="数据看板" display-directive="show:lazy">
          <!-- 时间范围 / 粒度 / 刷新 -->
          <div class="filter-bar filter-bar--plain">
            <div class="filter-controls">
              <n-date-picker
                  v-model:value="statsTimeRange" type="datetimerange" clearable
                  :shortcuts="rangeShortcuts" class="control-range"
              />
              <n-select v-model:value="granularity" class="control-110" :options="granularityOptions"/>
              <n-button type="primary" :loading="statsLoading" @click="loadStats">
                <template #icon><RefreshOutline/></template>
                刷新
              </n-button>
            </div>
            <p class="filter-tip">所选时间范围内的个人用量</p>
          </div>


          <!-- 范围累计卡片 -->
          <div class="stat-cards">
            <div v-for="card in userCards" :key="card.label" class="stat-card" :class="card.tone">
              <div class="stat-label">{{ card.label }}</div>
              <div class="stat-value">{{ formatNumber(card.value) }}</div>
            </div>
          </div>

          <template v-if="hasStatsData && !statsError">
            <!-- 曲线维度选择：按模型拆分 + 可选总计 -->
            <div class="filter-bar filter-bar--plain">
              <span class="model-filter-label">曲线维度：</span>
              <n-select
                  v-model:value="selectedModels" multiple clearable :max-tag-count="3"
                  placeholder="选择要对比的模型" class="control-280"
                  :options="availableModels.map(name => ({ label: name, value: name }))"
              />
              <n-checkbox v-model:checked="showTotal">显示总计曲线</n-checkbox>
            </div>

            <!-- 2×2 折线图 -->
            <div class="charts-grid" :aria-busy="statsLoading">
              <div v-for="chart in metricCharts" :key="chart.title" class="chart-cell">
                <div class="chart-title">{{ chart.title }}</div>
                <LineChart :x-data="chartTimes" :series="chart.series" :unit="chart.unit"/>
              </div>
            </div>
          </template>
          <div v-else class="charts-grid" :aria-busy="statsLoading">
            <div v-for="(chart, index) in metricCharts" :key="chart.title" class="chart-cell">
              <div class="chart-title">{{ chart.title }}</div>
              <div class="chart-placeholder" :role="index === 0 ? 'status' : undefined">
                {{ statsLoading ? '正在加载' : statsError ? '用量加载失败，请刷新重试' : '所选时间范围内暂无数据' }}
              </div>
            </div>
          </div>
        </n-tab-pane>
      </n-tabs>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed, h, onMounted, reactive, ref, watch} from 'vue'
import {
  NButton,
  NCheckbox,
  NDataTable,
  NDatePicker,
  NDrawer,
  NInput,
  NPagination,
  NSelect,
  NModal,
  NTabPane,
  NTabs,
  NTag,
  type DataTableColumns,
} from 'naive-ui'
import {CloseOutline, RefreshOutline, SearchOutline} from '@vicons/ionicons5'
import { Message } from '@/utils/message'
import LineChart from '@/components/monitor/LineChart.vue'
import {getErrorMessage} from '@/api/request'
import {formatAmount} from '@/utils/format'
import {copyText} from '@/utils/feedback'
import {
  getChatRecords, getMonitorLogs, getSiteSummary, getUserStats,
} from '@/api/monitor'
import {useUserStore} from '@/stores/user'
import type {chatRecordSchema, lineSeriesSchema, logItemSchema, siteSummarySchema, userStatsSchema} from '@/types'

const userStore = useUserStore()

// ══════════ 标签切换与懒加载 ══════════
const activeTab = ref('chats')
const loadedTabs = reactive(new Set<string>())

function handleTabChange(key: string | number | null) {
  if (key != null) loadTab(String(key))
}

function loadTab(name: string) {
  if (loadedTabs.has(name)) return
  loadedTabs.add(name)
  if (name === 'chats') {
    loadSummary()
    loadChats()
  } else if (name === 'logs') {
    loadLogs()
  } else if (name === 'stats') {
    loadStats()
  }
}

onMounted(() => loadTab(activeTab.value))

// ══════════ 通用格式化工具 ══════════
function formatNumber(n: number | null | undefined): string {
  return (n ?? 0).toLocaleString('zh-CN')
}

/** ISO 时间 → "YYYY-MM-DD HH:mm:ss" */
function formatTime(iso: string | null): string {
  return iso ? iso.replace('T', ' ').slice(0, 19) : '-'
}

function formatDuration(ms: number | null): string {
  if (ms == null) return '-'
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`
}

/** Date / 时间戳 / 选择器字符串 → 后端可解析的 "YYYY-MM-DD HH:mm:ss" 参数 */
function toParam(value: Date | string | number): string {
  if (typeof value === 'string') return value.replace('T', ' ').slice(0, 19)
  const d = typeof value === 'number' ? new Date(value) : value
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

/** messages 数组 → 可读文本（content 可能是非字符串的多模态结构，统一序列化） */
function formatMessages(messages: chatRecordSchema['inputContent']): string {
  if (!messages || !messages.length) return '（无输入内容）'
  return messages
      .map((m) => `[${m.role}] ${typeof m.content === 'string' ? m.content : JSON.stringify(m.content)}`)
      .join('\n\n')
}

// ══════════ 标签一：对话数据 ══════════
const siteSummary = ref<siteSummarySchema>({calls: 0, promptTokens: 0, completionTokens: 0, cacheTokens: 0})
const siteCards = computed(() => [
  {label: '输入 Token', value: siteSummary.value.promptTokens, tone: 'stat-feature'},
  {label: '缓存 Token', value: siteSummary.value.cacheTokens, tone: ''},
  {label: '输出 Token', value: siteSummary.value.completionTokens, tone: ''},

])

// 列定义放在 computed 里：管理员登录信息异步回填后"用户"列能正确出现
const chatColumns = computed<DataTableColumns<chatRecordSchema>>(() => [
  {title: '时间', key: 'time', width: 230, render: (row) => formatTime(row.createTime)},
  ...(userStore.isAdmin
      ? [{title: '用户', key: 'username', width: 110, ellipsis: {tooltip: true}}]
      : []),
  {title: '模型', key: 'modelName', width: 150, ellipsis: {tooltip: true}, align: 'center'},
  {title: '输入tokens', key: 'promptTokens', width: 100, align: 'center'},
  {title: '输出tokens', key: 'completionTokens', width: 100, align: 'center'},
  {title: '缓存tokens', key: 'cacheTokens', width: 100, align: 'center'},
  {
    title: '详情', key: 'detail', width: 80, align: 'center', fixed: 'right',
    render: (row) => h(NButton, {quaternary: true, size: 'tiny', onClick: () => openChatDetail(row)}, {default: () => '查看'}),
  },
]);

async function loadSummary() {
  try {
    const res = await getSiteSummary()
    siteSummary.value = res.data
  } catch (err) {
    Message.error(getErrorMessage(err, '获取全站用量失败'))
  }
}

// ── 对话记录列表（服务端分页） ──
const chatList = ref<chatRecordSchema[]>([])
const chatTotal = ref(0)
const chatPage = ref(1)
const chatPageSize = ref(5)
const chatLoading = ref(false)
const chatFilter = reactive({username: '', model: ''})

async function loadChats() {
  chatLoading.value = true
  try {
    const res = await getChatRecords({
      page: chatPage.value,
      pageSize: chatPageSize.value,
      model: chatFilter.model.trim() || undefined,
      username: chatFilter.username.trim() || undefined,
    })
    chatList.value = res.data.list
    chatTotal.value = res.data.total
  } catch (err) {
    Message.error(getErrorMessage(err, '获取对话记录失败'))
  } finally {
    chatLoading.value = false
  }
}

function searchChats() {
  chatPage.value = 1
  loadChats()
}

watch([chatPage, chatPageSize], loadChats)


const chatDetailVisible = ref(false)
const selectedChat = ref<chatRecordSchema | null>(null)

function openChatDetail(record: chatRecordSchema) {
  selectedChat.value = record
  chatDetailVisible.value = true
}

// ══════════ 标签二：调用日志 ══════════
const logList = ref<logItemSchema[]>([])
const logTotal = ref(0)
const logPage = ref(1)
const logPageSize = ref(10)
const logLoading = ref(false)
const logFilter = reactive({type: null as string | null, keyword: '', model: ''})
let logRequestId = 0
const logDetailVisible = ref(false)
const selectedLog = ref<logItemSchema | null>(null)

function openLogDetail(row: logItemSchema) {
  selectedLog.value = row
  logDetailVisible.value = true
}
// Naive DatePicker 回传时间戳，清空时为 null；请求前仍统一转后端字符串
const logTimeRange = ref<[number, number] | null>(null)

const logTypeName: Record<string, string> = {api: 'API调用', login: '登录注册', admin: '管理员操作', user: '用户操作'}
const logTypeOptions = Object.entries(logTypeName).map(([value, label]) => ({label, value}))
const logTypeTag: Record<string, 'info' | 'success' | 'warning' | 'default'> = {
  api: 'info', login: 'success', admin: 'warning', user: 'default',
}

const logColumns: DataTableColumns<logItemSchema> = [
  {title: '时间', key: 'time', width: 166, align: 'center', render: (row) => formatTime(row.createTime)},
  {
    title: '类型', key: 'type', width: 96, align: 'center',
    render: (row) => h(NTag, {type: logTypeTag[row.type] ?? 'default', size: 'small'}, {default: () => logTypeName[row.type] ?? row.type}),
  },
  {title: '用户', key: 'username', width: 100, ellipsis: {tooltip: true}, align: 'center'},
  {title: '动作', key: 'action', width: 125, ellipsis: {tooltip: true}, align: 'center'},
  {title: '模型', key: 'modelName', width: 130, ellipsis: {tooltip: true}, align: 'center'},
  {title: '渠道', key: 'channelName', width: 105, ellipsis: {tooltip: true}, align: 'center'},
  {
    title: '详情', key: 'detail', width: 85, align: 'center',
    render: (row) => row.detail ? h(NButton, {
      quaternary: true, size: 'tiny', onClick: () => openLogDetail(row),
      'aria-label': `查看日志详情 ${formatTime(row.createTime)}`,
    }, {default: () => '查看'}) : '—',
  },
  {
    title: '输入/输出/缓存', key: 'tokens', width: 140, align: 'center',
    render: (row) => `${row.promptTokens} / ${row.completionTokens} / ${row.cacheTokens}`,
  },
  {
    title: '费用', key: 'cost', width: 92, align: 'center', fixed: 'right',
    render: (row) => h('span', {title: row.cost}, formatAmount(row.cost)),
  },
  {title: '耗时', key: 'duration', width: 74, align: 'center', fixed: 'right', render: (row) => formatDuration(row.durationMs)},
]

async function loadLogs() {
  const requestId = ++logRequestId
  logLoading.value = true
  try {
    const res = await getMonitorLogs({
      page: logPage.value,
      pageSize: logPageSize.value,
      type: logFilter.type ?? undefined,
      keyword: logFilter.keyword.trim() || undefined,
      model: logFilter.model.trim() || undefined,
      start: logTimeRange.value ? toParam(logTimeRange.value[0]) : undefined,
      end: logTimeRange.value ? toParam(logTimeRange.value[1]) : undefined,
    })
    if (requestId !== logRequestId) return
    logList.value = res.data.list
    logTotal.value = res.data.total
  } catch (err) {
    if (requestId === logRequestId) Message.error(getErrorMessage(err, '获取日志失败'))
  } finally {
    if (requestId === logRequestId) logLoading.value = false
  }
}

function searchLogs() {
  if (logPage.value === 1) void loadLogs()
  else logPage.value = 1
}

function resetLogFilter() {
  logFilter.type = null
  logFilter.keyword = ''
  logFilter.model = ''
  logTimeRange.value = null
  searchLogs()
}

watch([logPage, logPageSize], loadLogs)

// ══════════ 标签三：数据看板 ══════════
type metricField = 'calls' | 'promptTokens' | 'completionTokens' | 'cacheTokens'

const statsData = ref<userStatsSchema | null>(null)
const statsLoading = ref(false)
const statsError = ref(false)
// 默认展示最近 7 天，按天聚合；Naive DatePicker 回传时间戳
const statsTimeRange = ref<[number, number]>([
  Date.now() - 7 * 24 * 3600 * 1000,
  Date.now(),
])
const granularity = ref('day')
const granularityOptions = [
  {label: '按小时', value: 'hour'},
  {label: '按天', value: 'day'},
  {label: '按周', value: 'week'},
  {label: '按月', value: 'month'},
]
const selectedModels = ref<string[]>([])
const showTotal = ref(true)

const rangeShortcuts: Record<string, () => [number, number]> = {
  '今天': () => {
    const end = new Date()
    const start = new Date(end)
    start.setHours(0, 0, 0, 0)
    return [start.getTime(), end.getTime()]
  },
  '近24小时': () => [Date.now() - 24 * 3600 * 1000, Date.now()],
  '近7天': () => [Date.now() - 7 * 24 * 3600 * 1000, Date.now()],
  '近30天': () => [Date.now() - 30 * 24 * 3600 * 1000, Date.now()],
}

const userCards = computed(() => [
  {label: '输入 tokens', value: statsData.value?.totals.promptTokens ?? 0, tone: 'stat-feature'},
  {label: '输出 tokens', value: statsData.value?.totals.completionTokens ?? 0, tone: ''},
  {label: '缓存 tokens', value: statsData.value?.totals.cacheTokens ?? 0, tone: ''},
])

const hasStatsData = computed(() => (statsData.value?.buckets.length ?? 0) > 0)

/** x 轴：全部桶时间的有序去重列表 */
const chartTimes = computed(() => {
  const times = [...new Set((statsData.value?.buckets ?? []).map((b) => b.time))]
  return times.sort()
})

/** 出现过用量的模型列表（供曲线维度选择） */
const availableModels = computed(() => [
  ...new Set((statsData.value?.buckets ?? []).map((b) => b.modelName)),
])

/** 组装某一指标的曲线：每个选中模型一条，可选总计一条（前端按桶求和） */
function buildSeries(field: metricField): lineSeriesSchema[] {
  const buckets = statsData.value?.buckets ?? []
  const series: lineSeriesSchema[] = []
  for (const modelName of selectedModels.value) {
    const valueByTime = new Map(
        buckets.filter((b) => b.modelName === modelName).map((b) => [b.time, b[field]]),
    )
    series.push({name: modelName, data: chartTimes.value.map((t) => valueByTime.get(t) ?? 0)})
  }
  if (showTotal.value) {
    const totals = new Map<string, number>()
    for (const b of buckets) totals.set(b.time, (totals.get(b.time) ?? 0) + b[field])
    series.push({name: '总计', data: chartTimes.value.map((t) => totals.get(t) ?? 0)})
  }
  return series
}

const metricCharts = computed(() => [
  {title: '调用次数', unit: '次', series: buildSeries('calls')},
  {title: '输入 token', unit: 'token', series: buildSeries('promptTokens')},
  {title: '输出 token', unit: 'token', series: buildSeries('completionTokens')},
  {title: '缓存 token', unit: 'token', series: buildSeries('cacheTokens')},
])

async function loadStats() {
  if (!statsTimeRange.value) return
  statsLoading.value = true
  statsError.value = false
  try {
    const res = await getUserStats({
      start: toParam(statsTimeRange.value[0]),
      end: toParam(statsTimeRange.value[1]),
      granularity: granularity.value,
    })
    statsData.value = res.data
  } catch (err) {
    statsError.value = true
    Message.error(getErrorMessage(err, '获取用量统计失败'))
  } finally {
    statsLoading.value = false
  }
}

// 时间范围或粒度变化后自动重新查询（手动刷新按钮用于获取最新数据）
watch([statsTimeRange, granularity], loadStats)
</script>

<style scoped>
.monitor-page {
  height: 100%;
  overflow-y: auto;
  padding: var(--space-5) var(--space-6) var(--space-6);
  background: var(--color-workspace);
  box-sizing: border-box;
}

.monitor-head,
.monitor-body {
  max-width: 1280px;
  margin-left: auto;
  margin-right: auto;
}

.monitor-head {
  margin-bottom: var(--space-4);
}

.monitor-body {
  padding: 0;
}

/* 指标共用一条白色信息带，图表作为同级模块置于浅灰画布。 */
.monitor-body .stat-cards {
  gap: 0;
  padding: var(--space-4) 0;
  background: var(--color-white);
  border: 1px solid var(--color-panel-border);
  border-radius: var(--radius-panel);
}

.monitor-body .stat-card {
  border: 0;
  border-radius: 0;
  box-shadow: none;
  padding: var(--space-2) var(--space-6);
}

.monitor-body .stat-card + .stat-card {
  border-left: 1px solid var(--color-border);
}

.monitor-body .filter-bar {
  margin-bottom: var(--space-4);
}

@media (max-width: 640px) {
  .monitor-page { padding: var(--space-3); }
  .monitor-body .stat-cards { grid-template-columns: 1fr; padding: 0 var(--space-4); }
  .monitor-body .stat-card { padding: var(--space-3) 0; }
  .monitor-body .stat-card + .stat-card {
    border-left: 0;
    border-top: 1px solid var(--color-border-subtle);
  }
}

.filter-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
}

.control-130 { width: 130px; }
.control-150 { width: 150px; }
.control-160 { width: 160px; }
.control-180 { width: 180px; }
.control-200 { width: 200px; }
.control-280 { width: 280px; }
.control-110 { width: 110px; }
.control-range { width: min(390px, 100%); }

.model-filter-label {
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
}

/* 筛选栏内的提示行：独占一行（filter-bar 是 flex 换行容器），底距交给 filter-bar 自身 */
.filter-bar .filter-tip {
  flex-basis: 100%;
  margin-bottom: 0;
}

.monitor-drawer {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--color-workspace);
}

.monitor-drawer-head {
  display: flex;
  flex: none;
  justify-content: space-between;
  align-items: center;
  padding: var(--space-4) var(--space-6);
  background: var(--color-white);
  border-bottom: 1px solid var(--color-panel-border);
}

.monitor-drawer-head h2 {
  margin: 0;
  overflow-wrap: anywhere;
  font-size: var(--text-lg);
}

.drawer-kicker {
  font-size: var(--text-xs);
  color: var(--color-text-secondary);
}

.monitor-drawer-body {
  min-height: 0;
  overflow-y: auto;
  padding: var(--space-4) var(--space-6);
}

.log-detail-actions {
  margin-top: var(--space-4);
}

.log-table :deep(tr:focus-within td) {
  background: var(--color-row-hover);
}

.chat-block-text {
  margin: 0;
  padding: var(--space-3);
  background: var(--color-gray-50);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 180px;
  overflow-y: auto;
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  line-height: 1.6;
}

/* ── 2×2 图表网格 ── */
.charts-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-4);
}

.chart-cell {
  min-width: 0;
  padding: var(--space-5) var(--space-5) var(--space-2);
  background: var(--color-white);
  border: 1px solid var(--color-panel-border);
  border-radius: var(--radius-panel);
}

.chart-title {
  font-weight: var(--font-semibold);
  margin-bottom: var(--space-2);
}

.chart-placeholder {
  min-height: 260px;
  display: grid;
  place-content: center;
  color: var(--color-text-secondary);
  background: var(--color-panel-tint);
  border-radius: var(--radius-lg);
}

@media (max-width: 900px) {
  .charts-grid {
    grid-template-columns: 1fr;
  }
}

</style>
