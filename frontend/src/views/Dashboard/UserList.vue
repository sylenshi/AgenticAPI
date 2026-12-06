<!-- 控制台-用户：管理员管理所有用户（行内编辑 + 批量删除） -->

<template>
  <div class="userlist-page">
    <header class="page-head">
      <h2>用户管理</h2>
      <div class="filter-bar userlist-toolbar">
        <n-input v-model:value="keyword" placeholder="按用户名/昵称搜索" clearable :style="{width: '220px'}"
                 @keyup.enter="handleSearch" @clear="handleSearch"/>
        <n-button type="primary" @click="handleSearch">
          <template #icon>
            <SearchOutline/>
          </template>
          搜索
        </n-button>
        <n-button type="error" :disabled="!selectedKeys.length" @click="handleBatchDelete()">
          批量删除（{{ selectedKeys.length }}）
        </n-button>
        <span class="userlist-total">共 {{ total }} 个用户</span>
      </div>
    </header>

    <!-- 用户列表（行内编辑余额/分组/管理员/状态）：白卡容器与密钥页统一 -->
    <div class="page-card">
      <n-data-table
          :row-key="(row: adminUserItem) => row.id"
          :data="users"
          :columns="columns"
          :loading="loading"
          :bordered="true"
          :pagination="false"
          v-model:checked-row-keys="selectedKeys"
          :scroll-x="1600"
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
  </div>
</template>

<script setup lang="ts">
import {h, onMounted, ref} from 'vue'
import {
  NButton,
  NDataTable,
  NInput,
  NInputNumber,
  NPagination,
  NSelect,
  NSwitch,
  NTag,
  type DataTableColumns,
} from 'naive-ui'
import {SearchOutline} from '@vicons/ionicons5'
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

const userGroupOptions = [
  {label: 'free', value: 'free'},
  {label: 'vip', value: 'vip'},
]

const columns: DataTableColumns<adminUserItem> = [
  {type: 'selection'},
  {title: 'ID', key: 'id', width: 100, align: 'center'},
  {
    title: '用户名', key: 'username', width: 180, align: 'center',
    render: (row) => h('div', {class: 'username-cell'}, [
      h('span', {class: 'username-text'}, row.username),
      row.isGuest ? h(NTag, {size: 'small'}, {default: () => '访客'}) : null,
    ]),
  },
  {title: '昵称', key: 'nickname', width: 100, ellipsis: {tooltip: true}, align: 'center', render: (row) => row.nickname || '-'},
  {
    title: '分组', key: 'userGroup', width: 130, align: 'center',
    render: (row) => h(NSelect, {
      class: 'inline-select',
      size: 'small',
      value: row.userGroup,
      options: userGroupOptions,
      style: {width: '86px'},
      'onUpdate:value': (value: string) => { row.userGroup = value },
    }),
  },
  {
    title: '管理员', key: 'isAdmin', width: 100, align: 'center',
    render: (row) => h(NSwitch, {
      size: 'small',
      value: row.isAdmin,
      'onUpdate:value': (value: boolean) => { row.isAdmin = value },
    }),
  },
  {
    title: '余额', key: 'balance', width: 200, align: 'center',
    render: (row) => h(NInputNumber, {
      class: 'inline-number',
      size: 'small',
      value: row.balance,
      min: 0,
      step: 0.01,
      precision: 2,
      style: {width: '110px'},
      'onUpdate:value': (value: number | null) => { row.balance = value ?? 0 },
    }),
  },
  {title: '累计消费', key: 'usedQuota', width: 200, align: 'right', render: (row) => h('span', {title: row.usedQuota}, formatAmount(row.usedQuota))},
  {
    title: '状态', key: 'status', width: 100, align: 'center',
    render: (row) => h(NSwitch, {
      size: 'small',
      value: row.status,
      'onUpdate:value': (value: boolean) => { row.status = value },
    }),
  },
  {title: '注册时间', key: 'createTime', width: 170, align: 'center', render: (row) => formatTime(row.createTime)},
  {title: '最后登录', key: 'lastLoginTime', width: 170, align: 'center', render: (row) => formatTime(row.lastLoginTime)},
  {
    title: '操作', key: 'operations', width: 200, fixed: 'right', align: 'center',
    render: (row) => h('div', {class: 'row-actions'}, [
      h(NButton, {quaternary: true, size: 'small', onClick: () => handleSave(row)}, {default: () => '保存'}),
      h(NButton, {quaternary: true, type: 'error', size: 'small', onClick: () => handleBatchDelete([row.id])}, {default: () => '删除'}),
    ]),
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

// 保存单行修改（余额/分组/管理员/状态）
async function handleSave(row: adminUserItem) {
  if (row.balance < 0) {
    Message.warning('余额不能为负数')
    return
  }
  try {
    await updateAdminUser(row.id, {
      balance: row.balance,
      userGroup: row.userGroup,
      isAdmin: row.isAdmin,
      status: row.status,
    })
    Message.success(`用户 ${row.username} 信息已更新`)
    await load()
  } catch (err) {
    Message.error(getErrorMessage(err, '更新失败'))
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

.username-cell {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
}

/* 行内编辑降噪：下拉/数字输入平时隐去边框，悬停或聚焦时恢复控件形态 */
.userlist-page :deep(.inline-select .n-select__selection),
.userlist-page :deep(.inline-number .n-input__input-border) {
  border-color: transparent;
  background-color: transparent;
  transition: border-color var(--transition-fast), background-color var(--transition-fast);
}

.userlist-page :deep(.inline-select .n-select__selection:hover),
.userlist-page :deep(.inline-select.n-select--focus .n-select__selection),
.userlist-page :deep(.inline-number .n-input__input-border:hover),
.userlist-page :deep(.inline-number.n-input-number--focus .n-input__input-border) {
  border-color: var(--color-border);
  background-color: var(--color-white);
}

/* 访客行整行弱化 */
:deep(.guest-row) {
  color: var(--color-text-muted);
}

/* 用户名整体不折行，避免 guest_xxxxxxxx 这类长名在字符中间断开 */
:deep(.username-text) {
  white-space: nowrap;
}

.row-actions {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
}
</style>
