<!-- 控制台-用户：管理员管理所有用户（用户详情 + 批量删除） -->

<template>
  <div class="userlist-page">
    <header class="page-head workspace-head">
      <h2>用户管理</h2>
    </header>


    <div class="page-card">
      <div class="filter-bar filter-bar--plain userlist-toolbar">
        <n-input v-model:value="keyword" placeholder="按用户名/昵称搜索" clearable :style="{width: '220px'}"
                 @keyup.enter="handleSearch" @clear="handleSearch"/>
        <n-button type="primary" @click="handleSearch">
          <template #icon>
            <SearchOutline/>
          </template>
          搜索
        </n-button>
        <span class="userlist-total">共 {{ total }} 个用户</span>
      </div>
      <div v-if="selectedKeys.length" class="filter-bar selection-bar">
        <span>已选 {{ selectedKeys.length }} 人</span>
        <n-button size="small" type="error" @click="handleBatchDelete()">批量删除</n-button>
        <n-button size="small" quaternary @click="selectedKeys = []">取消选择</n-button>
      </div>
      <n-data-table
          :row-key="(row: adminUserItem) => row.id"
          :data="users"
          :columns="columns"
          :loading="loading"
          :bordered="false"
          :pagination="false"
          v-model:checked-row-keys="selectedKeys"
          :scroll-x="785"
          :row-class-name="rowClassName"
      />

      <!-- 分页 -->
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
        <template #prefix="{ itemCount }">共 {{ itemCount ?? 0 }} 个用户</template>
      </n-pagination>
    </div>
    <n-drawer v-model:show="editVisible" :width="520" display-directive="if"
              :mask-closable="!saving" :close-on-esc="!saving" aria-label="用户详情">
      <div v-if="draft" class="user-drawer">
        <header class="user-drawer-head">
          <div>
            <p class="page-head-desc">用户详情</p>
            <h2>{{ draft.username }}</h2>
          </div>
          <n-button quaternary size="small" aria-label="关闭用户详情" :disabled="saving" @click="editVisible = false">
            <template #icon><CloseOutline/></template>
          </n-button>
        </header>
        <div class="user-drawer-body">
          <section class="detail-section">
            <h3>账户信息</h3>
            <dl class="detail-grid">
              <div><dt>ID</dt><dd>{{ draft.id }}</dd></div>
              <div><dt>昵称</dt><dd>{{ draft.nickname || '—' }}</dd></div>
              <div><dt>注册时间</dt><dd>{{ formatTime(draft.createTime) }}</dd></div>
              <div><dt>最后登录</dt><dd>{{ formatTime(draft.lastLoginTime) }}</dd></div>
              <div><dt>累计消费</dt><dd class="numeric">{{ formatAmount(draft.usedQuota) }}</dd></div>
            </dl>
          </section>
          <section class="detail-section">
            <h3>权限与余额</h3>
            <n-form :model="draft" label-placement="top">
              <n-form-item label="分组">
                <n-select v-model:value="draft.userGroup" :options="userGroupOptions"/>
              </n-form-item>
              <n-form-item label="余额（元）">
                <n-input-number :value="draft.balance" :min="0" :step="0.01" :precision="2"
                                @update:value="draft.balance = $event ?? 0"/>
              </n-form-item>
              <div class="detail-grid">
                <n-form-item label="账号状态"><n-switch v-model:value="draft.status" aria-label="账号状态"/></n-form-item>
                <n-form-item label="管理员"><n-switch v-model:value="draft.isAdmin" aria-label="管理员"/></n-form-item>
              </div>
            </n-form>
          </section>
        </div>
        <footer class="user-drawer-footer">
          <n-button quaternary type="error" :disabled="saving" @click="handleBatchDelete([draft.id])">删除用户</n-button>
          <div>
            <n-button :disabled="saving" @click="editVisible = false">取消</n-button>
            <n-button type="primary" :loading="saving" @click="handleSave">保存</n-button>
          </div>
        </footer>
      </div>
    </n-drawer>
  </div>
</template>

<script setup lang="ts">
import {h, onMounted, ref} from 'vue'
import {
  NButton,
  NDataTable,
  NDrawer,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NPagination,
  NSelect,
  NSwitch,
  NTag,
  type DataTableColumns,
} from 'naive-ui'
import {CloseOutline, SearchOutline} from '@vicons/ionicons5'
import {Message} from '@/utils/message'
import {getAdminUsers, updateAdminUser, deleteAdminUsers} from '@/api/admin'
import type {adminUserItem} from '@/api/admin'
import {getErrorMessage} from '@/api/request'
import {confirmDialog} from '@/utils/feedback'
import {formatAmount} from '@/utils/format'

const loading = ref(false)
const users = ref<adminUserItem[]>([])
const total = ref(0)
const keyword = ref('')
const page = ref(1)
const pageSize = ref(10)
const selectedKeys = ref<(string | number)[]>([])
const editVisible = ref(false)
const draft = ref<adminUserItem | null>(null)
const saving = ref(false)

function openUser(row: adminUserItem) {
  draft.value = {...row}
  editVisible.value = true
}

const userGroupOptions = [
  {label: 'free', value: 'free'},
  {label: 'vip', value: 'vip'},
]

const columns: DataTableColumns<adminUserItem> = [
  {type: 'selection'},
  {
    title: '用户', key: 'username', width: 260,
    render: (row) => h('div', {class: 'username-cell'}, [
      h('div', {class: 'username-primary'}, [
        h('strong', {class: 'username-text'}, row.username),
        row.isGuest ? h(NTag, {size: 'small'}, {default: () => '访客'}) : null,
        row.isAdmin ? h(NTag, {type: 'info', size: 'small'}, {default: () => '管理员'}) : null,
      ]),
      row.nickname && row.nickname !== row.username ? h('span', {class: 'nickname'}, row.nickname) : null,
    ]),
  },
  {title: '分组', key: 'userGroup', width: 105},
  {
    title: '状态', key: 'status', width: 110,
    render: (row) => h('span', {class: ['status-cell', row.status ? 'is-on' : 'is-off']}, [
      h('span', {class: 'status-dot'}),
      row.status ? '启用' : '停用',
    ]),
  },
  {
    title: '余额（元）', key: 'balance', width: 150, align: 'right',
    render: (row) => h('span', {class: 'user-balance', title: String(row.balance)}, formatAmount(row.balance)),
  },
  {
    title: '操作', key: 'operations', width: 116, fixed: 'right', align: 'center',
    render: (row) => h(NButton, {
      quaternary: true, size: 'tiny', 'aria-label': `查看用户 ${row.username}`, onClick: () => openUser(row),
    }, {default: () => '查看详情'}),
  },
]

const formatTime = (time: string | null) => (time ? time.slice(0, 10) : '-')

const rowClassName = (row: adminUserItem) => row.isGuest ? 'guest-row' : ''

async function load() {
  loading.value = true
  try {
    const res = await getAdminUsers({keyword: keyword.value.trim(), page: page.value, pageSize: pageSize.value})
    users.value = res.data.list
    total.value = res.data.total
    selectedKeys.value = []
  } catch (err) {
    Message.error(getErrorMessage(err, '获取用户列表失败'))
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  page.value = 1
  load()
}

function handlePageChange(value: number) {
  page.value = value
  load()
}

function handlePageSizeChange(value: number) {
  pageSize.value = value
  page.value = 1
  load()
}

async function handleSave() {
  const row = draft.value
  if (!row || saving.value) return
  if (row.balance < 0) {
    Message.warning('余额不能为负数')
    return
  }
  saving.value = true
  try {
    await updateAdminUser(row.id, {
      balance: row.balance,
      userGroup: row.userGroup,
      isAdmin: row.isAdmin,
      status: row.status,
    })
    Message.success(`用户 ${row.username} 信息已更新`)
    editVisible.value = false
    await load()
  } catch (err) {
    Message.error(getErrorMessage(err, '更新失败'))
  } finally {
    saving.value = false
  }
}

async function handleBatchDelete(ids?: number[]) {
  const targetIds = ids ?? (selectedKeys.value as number[])
  if (!targetIds.length) return
  const confirmed = await confirmDialog(
      `确定删除选中的 ${targetIds.length} 个用户吗？其登录令牌与API密钥会一并删除。`,
      '删除用户', '删除', true,
  )
  if (!confirmed) return
  try {
    const res = await deleteAdminUsers(targetIds)
    Message.success(`已删除 ${res.data.deleted} 个用户`)
    if (draft.value && targetIds.includes(draft.value.id)) editVisible.value = false
    await load()
  } catch (err) {
    Message.error(getErrorMessage(err, '删除失败'))
  }
}

onMounted(load)
</script>

<style scoped>
.userlist-page {
  padding: var(--space-5) var(--space-6);
}

.userlist-toolbar {
  margin-bottom: var(--space-4);
}

.userlist-total {
  margin-left: auto;
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
}


/* NDataTable 的 render 回调创建的节点没有本页 scope 属性。 */
.userlist-page :deep(.username-cell) {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
  padding: var(--space-1) 0;
}

.userlist-page :deep(.username-primary) {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-2);
  max-width: 100%;
}

.userlist-page :deep(.username-text),
.userlist-page :deep(.nickname) {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.userlist-page :deep(.nickname) {
  color: var(--color-text-secondary);
  font-size: var(--text-xs);
}

.userlist-page :deep(.user-balance) {
  font-family: var(--font-mono);
}

.selection-bar {
  color: var(--color-primary);
  background: var(--color-primary-lighter);
}

.user-drawer {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--color-workspace);
}

.user-drawer-head,
.user-drawer-footer {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  padding: var(--space-4) var(--space-6);
}

.user-drawer-head {
  background: var(--color-white);
  border-bottom: 1px solid var(--color-panel-border);
}

.user-drawer-head h2 {
  margin: 0;
  font-size: var(--text-lg);
  overflow-wrap: anywhere;
}

.user-drawer-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: var(--space-4) var(--space-6);
}

.user-drawer-footer {
  background: var(--color-white);
  border-top: 1px solid var(--color-panel-border);
}

.user-drawer-footer > div {
  display: flex;
  gap: var(--space-2);
}
</style>
