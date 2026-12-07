<!-- 控制台兑换码：个人兑换与管理员发码、核销记录 -->

<template>
  <div class="redeem-page">
    <header class="page-head workspace-head">
      <h2>兑换码</h2>
      <p class="page-head-desc">
        输入兑换码即可充值余额，余额用于调用中转接口时按量计费（输入/缓存/输出 token 分别计价，详见模型广场各模型定价）。
      </p>
    </header>

    <!-- 兑换与我的记录（所有登录用户） -->
    <section class="page-card personal-redemption">
      <div class="section-heading"><h3>使用兑换码</h3></div>
      <div class="redeem-row">
        <n-input v-model:value="code" placeholder="输入兑换码，如 AGC-XXXXX-XXXXX-XXXXX" :maxlength="64" clearable
                 :style="{width: '340px'}" @keyup.enter="handleRedeem"/>
        <n-button type="primary" :loading="redeeming" :disabled="userStore.userInfo?.isGuest" @click="handleRedeem">
          <template #icon><GiftOutline/></template>
          兑换
        </n-button>
        <span class="redeem-balance">当前余额 <b :title="userStore.userInfo?.balance">{{ formatAmount(userStore.userInfo?.balance, 2, '-') }}</b> 元</span>
      </div>
      <p v-if="userStore.userInfo?.isGuest" class="redeem-tip">
        访客账号不支持兑换，请注册正式账号后再兑换充值。
      </p>
      <n-divider class="redeem-divider"/>
      <h3 class="card-title">我的兑换记录</h3>
      <n-data-table
          v-if="records.length"
          :data="records"
          :columns="recordColumns"
          :loading="recordsLoading"
          :bordered="true"
          :pagination="false"
          :scroll-x="900"
          size="small"
          class="redeem-table"
      />
      <n-empty v-else-if="!recordsLoading" description="还没有兑换记录，兑换后会展示在这里"/>
      <n-pagination
          v-if="recordsTotal > recordsPageSize"
          v-model:page="recordsPage"
          v-model:page-size="recordsPageSize"
          :item-count="recordsTotal"
          :page-sizes="[10, 20, 50]"
          show-size-picker
          class="table-pagination"
          @update:page="handleRecordsPageChange"
          @update:page-size="handleRecordsPageSizeChange"
      >
        <template #prefix="{ itemCount }">共 {{ itemCount ?? 0 }} 条</template>
      </n-pagination>
    </section>

    <!-- 管理员：兑换码监控统计 -->
    <div v-if="userStore.isAdmin" class="stat-cards">
      <div class="stat-card">
        <div class="stat-label">累计发行（张）</div>
        <div class="stat-value">{{ stats?.totalCount ?? '-' }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">未使用（张）</div>
        <div class="stat-value">{{ stats?.unusedCount ?? '-' }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">已使用（张）</div>
        <div class="stat-value">{{ stats?.usedCount ?? '-' }}</div>
      </div>
      <div class="stat-card stat-feature">
        <div class="stat-label">已核销金额（元）</div>
        <div class="stat-value">{{ stats ? stats.usedAmount.toFixed(2) : '-' }}</div>
      </div>
    </div>

    <!-- 管理员：兑换码管理 -->
    <div v-if="userStore.isAdmin" class="page-card">
      <h3 class="card-title">兑换码管理</h3>
      <div class="filter-bar manage-toolbar">
        <n-select
            :value="filterStatus ?? null"
            :options="statusOptions"
            placeholder="全部状态"
            clearable
            :style="{width: '120px'}"
            @update:value="handleStatusChange"
            @clear="handleSearch"
        />
        <n-input v-model:value="keyword" placeholder="按码值/使用人搜索" clearable :style="{width: '200px'}"
                 @keyup.enter="handleSearch" @clear="handleSearch"/>
        <n-input v-model:value="batchNo" placeholder="按批次筛选" clearable :style="{width: '170px'}"
                 @keyup.enter="handleSearch" @clear="handleSearch"/>
        <n-button @click="handleSearch">
          <template #icon><SearchOutline/></template>
          查询
        </n-button>
        <span class="manage-total">共 {{ total }} 张</span>
        <n-button type="primary" @click="openGenerate">
          <template #icon><AddOutline/></template>
          生成兑换码
        </n-button>
      </div>

      <!-- 批量操作条：勾选后浮现 -->
      <div v-if="selectedKeys.length" class="batch-bar">
        <span class="batch-count">已选 {{ selectedKeys.length }} 张</span>
        <n-button size="small" @click="handleBatchDisable">批量停用</n-button>
        <n-button size="small" type="error" @click="handleBatchDestroy">批量销毁</n-button>
        <n-button quaternary size="tiny" class="batch-clear" @click="selectedKeys = []">取消选择</n-button>
      </div>

      <n-data-table
          :row-key="(row: redeemCodeItem) => row.id"
          :data="codes"
          :columns="columns"
          :loading="loading"
          :bordered="true"
          :pagination="false"
          :checked-row-keys="selectedKeys"
          @update:checked-row-keys="onSelectionChange"
          :scroll-x="990"
          size="small"
          class="redeem-table management-table"
      />

      <n-pagination
          v-if="total > pageSize"
          v-model:page="page"
          v-model:page-size="pageSize"
          :item-count="total"
          :page-sizes="[10, 20, 50]"
          show-size-picker show-quick-jumper
          class="table-pagination"
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
      >
        <template #prefix="{ itemCount }">共 {{ itemCount ?? 0 }} 张</template>
      </n-pagination>
    </div>

    <n-modal v-model:show="detailVisible" preset="card" title="兑换码详情" style="width: 520px">
      <template v-if="selectedCode">
        <dl class="detail-grid">
          <div><dt>批次</dt><dd>{{ selectedCode.batchNo }}</dd></div>
          <div><dt>状态</dt><dd>{{ statusText(selectedCode.status) }}</dd></div>
          <div><dt>生成时间</dt><dd>{{ formatTime(selectedCode.createTime) }}</dd></div>
          <div><dt>核销时间</dt><dd>{{ formatTime(selectedCode.usedTime) }}</dd></div>
          <div><dt>使用人</dt><dd>{{ selectedCode.usedUsername || '—' }}</dd></div>
          <div><dt>备注</dt><dd>{{ selectedCode.remark || '—' }}</dd></div>
        </dl>
      </template>
    </n-modal>

    <!-- 生成兑换码弹窗（管理员）：表单 → 生成结果 -->
    <n-modal
        v-model:show="generateVisible"
        preset="card"
        :title="generateResult ? '生成成功' : '生成兑换码'"
        :width="480"
        :mask-closable="true"
        display-directive="if"
        :aria-label="generateResult ? '生成成功' : '生成兑换码'"
        @after-leave="closeGenerate"
    >
      <template v-if="!generateResult">
        <n-form :model="generateForm" label-placement="top" class="generate-form">
          <div class="generate-form-row">
            <n-form-item label="数量（张）" class="generate-form-item">
              <n-input-number :value="generateForm.count" :min="1" :max="100" :precision="0" :style="{width: '100%'}"
                             @update:value="generateForm.count = $event ?? 0"/>
            </n-form-item>
            <n-form-item label="每张面值（元）" class="generate-form-item">
              <n-input-number :value="generateForm.amount" :min="0.01" :step="1" :precision="2" :style="{width: '100%'}"
                             @update:value="generateForm.amount = $event ?? 0"/>
            </n-form-item>
          </div>
          <n-form-item label="批次号（选填，留空自动生成）">
            <n-input v-model:value="generateForm.batchNo" placeholder="如 ZZ20261001" :maxlength="32" clearable/>
          </n-form-item>
          <n-form-item label="备注（选填）">
            <n-input v-model:value="generateForm.remark" placeholder="如：十月活动发放" :maxlength="255" clearable/>
          </n-form-item>
        </n-form>
        <div class="generate-actions">
          <n-button @click="generateVisible = false">取消</n-button>
          <n-button type="primary" :loading="generating" @click="handleGenerate">
            生成（{{ generateForm.count || 0 }} 张 × {{ generateForm.amount || 0 }} 元）
          </n-button>
        </div>
      </template>
      <template v-else>
        <p class="generate-tip">
          批次 <b>{{ generateResult.batchNo }}</b>，共 {{ generateResult.codes.length }} 张，请妥善保存（仅本次展示，可稍后在列表中复制）。
        </p>
        <div class="generate-codes">
          <div v-for="item in generateResult.codes" :key="item" class="generate-code">
            <code>{{ item }}</code>
            <n-button quaternary size="tiny" :aria-label="`复制兑换码 ${item}`" @click="copyText(item)">
              <template #icon><CopyOutline/></template>
            </n-button>
          </div>
        </div>
        <div class="generate-actions">
          <n-button @click="copyAllCodes">
            <template #icon><CopyOutline/></template>
            复制全部
          </n-button>
          <n-button type="primary" @click="generateVisible = false">完成</n-button>
        </div>
      </template>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import {h, onMounted, reactive, ref} from 'vue'
import {
  NButton,
  NDataTable,
  NDivider,
  NEmpty,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NSelect,
  type DataTableColumns,
} from 'naive-ui'
import {AddOutline, CopyOutline, GiftOutline, SearchOutline} from '@vicons/ionicons5'
import {Message} from '@/utils/message'
import {
  destroyRedeemCodes,
  disableRedeemCode,
  disableRedeemCodes,
  generateRedeemCodes,
  getRedeemCodes,
  getRedeemRecords,
  getRedeemStats,
  redeemCode,
} from '@/api/redemption'
import type {redeemCodeItem, redeemRecordItem, redeemStats} from '@/api/redemption'
import {getErrorMessage} from '@/api/request'
import {useUserStore} from '@/stores/user'
import {confirmDialog, copyText} from '@/utils/feedback'
import {formatAmount} from '@/utils/format'

const userStore = useUserStore()

// ═══════════════ 兑换（所有登录用户） ═══════════════
const code = ref('')
const redeeming = ref(false)

async function handleRedeem() {
  const value = code.value.trim()
  if (!value) {
    Message.warning('请输入兑换码')
    return
  }
  redeeming.value = true
  try {
    const res = await redeemCode(value)
    if (userStore.userInfo) {
      userStore.userInfo.balance = res.data.balance
    }
    Message.success('兑换成功')
    code.value = ''
    recordsPage.value = 1
    await loadRecords()
  } catch (err) {
    Message.error(getErrorMessage(err, '兑换失败'))
  } finally {
    redeeming.value = false
  }
}

// ═══════════════ 我的兑换记录 ═══════════════
const records = ref<redeemRecordItem[]>([])
const recordsTotal = ref(0)
const recordsPage = ref(1)
const recordsPageSize = ref(10)
const recordsLoading = ref(false)

const renderCode = (value: string) => h('div', {class: 'code-cell'}, [
  h('code', null, value),
  h(NButton, {
    quaternary: true,
    size: 'tiny',
    title: '复制',
    'aria-label': `复制兑换码 ${value}`,
    onClick: () => copyText(value),
  }, {icon: () => h(CopyOutline)}),
])

const recordColumns: DataTableColumns<redeemRecordItem> = [
  {title: '兑换码', key: 'code', minWidth: 240, render: (row) => renderCode(row.code)},
  {title: '面值', key: 'amount', width: 140, align: 'right', render: (row) => `+${Number(row.amount).toFixed(2)} 元`},
  {title: '兑换时间', key: 'usedTime', width: 180, render: (row) => formatTime(row.usedTime)},
]

async function loadRecords() {
  recordsLoading.value = true
  try {
    const res = await getRedeemRecords({page: recordsPage.value, pageSize: recordsPageSize.value})
    records.value = res.data.list
    recordsTotal.value = res.data.total
  } catch (err) {
    Message.error(getErrorMessage(err, '获取兑换记录失败'))
  } finally {
    recordsLoading.value = false
  }
}

function handleRecordsPageChange(value: number) {
  recordsPage.value = value
  loadRecords()
}

function handleRecordsPageSizeChange(value: number) {
  recordsPageSize.value = value
  recordsPage.value = 1
  loadRecords()
}

// ═══════════════ 管理员：监控统计 + 码管理 ═══════════════
const stats = ref<redeemStats | null>(null)
const codes = ref<redeemCodeItem[]>([])
const detailVisible = ref(false)
const selectedCode = ref<redeemCodeItem | null>(null)

function openCodeDetail(row: redeemCodeItem) {
  selectedCode.value = row
  detailVisible.value = true
}
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const loading = ref(false)
const filterStatus = ref<number | undefined>(undefined)
const keyword = ref('')
const batchNo = ref('')

const statusOptions = [
  {label: '未使用', value: 1},
  {label: '已使用', value: 2},
  {label: '已停用', value: 0},
]

const columns: DataTableColumns<redeemCodeItem> = [
  {type: 'selection', disabled: (row) => row.status === 2},
  {title: '兑换码', key: 'code', width: 230, render: (row) => renderCode(row.code)},
  {title: '面值（元）', key: 'amount', width: 90, align: 'right', render: (row) => Number(row.amount).toFixed(2)},
  {
    title: '状态', key: 'status', width: 110, align: 'center',
    render: (row) => h('span', {class: ['status-cell', statusClass(row.status)]}, [
      h('span', {class: 'status-dot'}),
      statusText(row.status),
    ]),
  },
  {title: '批次', key: 'batchNo', width: 110, ellipsis: {tooltip: true}},
  {title: '核销时间', key: 'usedTime', width: 145, render: (row) => formatTime(row.usedTime)},
  {
    title: '操作', key: 'operations', width: 164, align: 'center', fixed: 'right',
    render: (row) => {
      const actions = [h(NButton, {
        quaternary: true, size: 'tiny', onClick: () => openCodeDetail(row),
      }, {default: () => '详情'})]
      if (row.status === 1) {
        actions.push(h(NButton, {quaternary: true, type: 'error', size: 'tiny', onClick: () => handleDisable(row)}, {default: () => '停用'}))
      }
      if (row.status !== 2) {
        actions.push(h(NButton, {quaternary: true, type: 'error', size: 'tiny', onClick: () => handleDestroy(row)}, {default: () => '销毁'}))
      }
      return h('div', {class: 'row-actions'}, actions)
    },
  },
]

const statusClass = (status: number) => (status === 1 ? 'is-on' : status === 2 ? 'is-used' : 'is-off')
const statusText = (status: number) => (status === 1 ? '未使用' : status === 2 ? '已使用' : '已停用')

const formatTime = (time: string | null) => (time ? time.replace('T', ' ').slice(0, 16) : '-')

async function loadStats() {
  try {
    const res = await getRedeemStats()
    stats.value = res.data
  } catch (err) {
    Message.error(getErrorMessage(err, '获取兑换码统计失败'))
  }
}

async function loadCodes() {
  loading.value = true
  try {
    const res = await getRedeemCodes({
      page: page.value,
      pageSize: pageSize.value,
      status: filterStatus.value,
      keyword: keyword.value.trim(),
      batchNo: batchNo.value.trim(),
    })
    codes.value = res.data.list
    total.value = res.data.total
  } catch (err) {
    Message.error(getErrorMessage(err, '获取兑换码列表失败'))
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  page.value = 1
  loadCodes()
}

function handleStatusChange(value: number | null) {
  filterStatus.value = value ?? undefined
  handleSearch()
}

function handlePageChange(value: number) {
  page.value = value
  loadCodes()
}

function handlePageSizeChange(value: number) {
  pageSize.value = value
  page.value = 1
  loadCodes()
}

async function handleDisable(item: redeemCodeItem) {
  const confirmed = await confirmDialog(
      `确定停用兑换码「${item.code}」吗？停用后不可再被兑换。`,
      '停用兑换码', '停用', true,
  )
  if (!confirmed) return
  try {
    await disableRedeemCode(item.id)
    Message.success('兑换码已停用')
    await Promise.all([loadCodes(), loadStats()])
  } catch (err) {
    Message.error(getErrorMessage(err, '停用失败'))
  }
}

// 勾选状态：已核销的码不可勾选，当前页以外的已勾选项保留（跨页批量）
const selectedKeys = ref<(string | number)[]>([])

function onSelectionChange(keys: (string | number)[]) {
  selectedKeys.value = keys.filter((key) => {
    const row = codes.value.find((item) => item.id === Number(key))
    return !row || row.status !== 2
  })
}

async function handleDestroy(item: redeemCodeItem) {
  const confirmed = await confirmDialog(
      `确定销毁兑换码「${item.code}」吗？销毁后该码从数据库移除、不可恢复，累计发行统计随之减少。`,
      '销毁兑换码', '销毁', true,
  )
  if (!confirmed) return
  try {
    await destroyRedeemCodes([item.id])
    Message.success('兑换码已销毁')
    await Promise.all([loadCodes(), loadStats()])
  } catch (err) {
    Message.error(getErrorMessage(err, '销毁失败'))
  }
}

async function handleBatchDisable() {
  const ids = selectedKeys.value.map(Number)
  if (!ids.length) return
  const unusedCount = codes.value.filter((item) => ids.includes(item.id) && item.status === 1).length
  if (!unusedCount) {
    Message.warning('所选兑换码中没有未使用状态的码，无需停用')
    return
  }
  const confirmed = await confirmDialog(
      `确定批量停用所选 ${ids.length} 张兑换码吗？仅其中 ${unusedCount} 张未使用的会被停用。`,
      '批量停用', '停用', true,
  )
  if (!confirmed) return
  try {
    const res = await disableRedeemCodes(ids)
    Message.success(`已停用 ${res.data.disabled} 张`)
    selectedKeys.value = []
    await Promise.all([loadCodes(), loadStats()])
  } catch (err) {
    Message.error(getErrorMessage(err, '批量停用失败'))
  }
}

async function handleBatchDestroy() {
  const ids = selectedKeys.value.map(Number)
  if (!ids.length) return
  const confirmed = await confirmDialog(
      `确定批量销毁所选 ${ids.length} 张兑换码吗？销毁后从数据库移除、不可恢复，累计发行统计随之减少（已核销的码不可勾选，不受影响）。`,
      '批量销毁', '销毁', true,
  )
  if (!confirmed) return
  try {
    const res = await destroyRedeemCodes(ids)
    Message.success(`已销毁 ${res.data.destroyed} 张`)
    selectedKeys.value = []
    await Promise.all([loadCodes(), loadStats()])
  } catch (err) {
    Message.error(getErrorMessage(err, '批量销毁失败'))
  }
}

// ═══════════════ 生成兑换码弹窗 ═══════════════
const generateVisible = ref(false)
const generating = ref(false)
const generateForm = reactive({count: 10, amount: 10, batchNo: '', remark: ''})
const generateResult = ref<{ codes: string[]; batchNo: string } | null>(null)

function openGenerate() {
  generateResult.value = null
  generateVisible.value = true
}

function closeGenerate() {
  if (generateResult.value) {
    handleSearch()
    loadStats()
  }
  generateResult.value = null
}

async function handleGenerate() {
  if (!generateForm.count || generateForm.count < 1) {
    Message.warning('请填写生成数量')
    return
  }
  if (!generateForm.amount || generateForm.amount <= 0) {
    Message.warning('请填写每张面值')
    return
  }
  generating.value = true
  try {
    const res = await generateRedeemCodes({
      count: generateForm.count,
      amount: generateForm.amount,
      batchNo: generateForm.batchNo.trim() || undefined,
      remark: generateForm.remark.trim() || undefined,
    })
    generateResult.value = res.data
    Message.success('兑换码生成成功')
  } catch (err) {
    Message.error(getErrorMessage(err, '生成失败'))
  } finally {
    generating.value = false
  }
}

function copyAllCodes() {
  if (generateResult.value) {
    copyText(generateResult.value.codes.join('\n'), '已复制全部兑换码')
  }
}

onMounted(() => {
  loadRecords()
  if (userStore.isAdmin) {
    loadStats()
    loadCodes()
  }
})
</script>

<style scoped>
.personal-redemption {
  margin-bottom: var(--space-5);
}

.personal-redemption .redeem-row {
  background: var(--color-panel-tint);
  border-radius: var(--radius-lg);
  padding: var(--space-3);
}

.redeem-page {
  padding: var(--space-5) var(--space-6);
}

.page-card + .page-card {
  margin-top: var(--space-4);
}

.card-title {
  margin: 0 0 var(--space-3);
  font-size: var(--text-base);
  font-weight: var(--font-semibold);
  color: var(--color-text);
}

.redeem-divider {
  margin: var(--space-4) 0;
}

.redeem-row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.redeem-balance {
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
}

.redeem-balance b {
  color: var(--color-success);
  font-weight: var(--font-semibold);
}

.redeem-tip {
  margin: var(--space-3) 0 0;
  color: var(--color-text-muted);
  font-size: var(--text-xs);
}

.manage-toolbar {
  margin-bottom: var(--space-4);
}

.manage-total {
  margin-left: auto;
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
}

.batch-bar {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  margin-bottom: var(--space-3);
  padding: var(--space-2) var(--space-3);
  background-color: var(--color-primary-lighter);
  border-radius: var(--radius-md);
}

.batch-count {
  color: var(--color-text);
  font-size: var(--text-sm);
  font-weight: var(--font-medium);
}

.batch-clear {
  margin-left: auto;
}

/* 表格单元格内容不折行，长文本列仍由 ellipsis 控制 */
.redeem-table :deep(.n-data-table-td) {
  white-space: nowrap;
}

.status-cell.is-used .status-dot {
  background-color: var(--color-gray-400);
}


.code-cell {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
}

.redeem-page :deep(code) {
  font-family: var(--font-mono);
  font-size: 12px;
  padding: 1px 6px;
  background-color: var(--color-gray-50);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  white-space: nowrap;
}

.generate-form-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-4);
}

.generate-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
  margin-top: var(--space-4);
}

.generate-tip {
  margin: 0 0 var(--space-3);
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
  line-height: 1.7;
}

.generate-codes {
  display: grid;
  gap: var(--space-2);
  max-height: 280px;
  overflow-y: auto;
}

.generate-code {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  padding: var(--space-1) var(--space-2);
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--color-gray-50);
}

.row-actions {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
}

@media (max-width: 768px) {
  .generate-form-row {
    grid-template-columns: 1fr;
  }
}
</style>
