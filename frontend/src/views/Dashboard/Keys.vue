<!-- 控制台-密钥：用户管理自己的中转 API 密钥 -->

<template>
  <div class="keys-page">
    <header class="page-head workspace-head">
      <h2>API 密钥</h2>
      <p class="page-head-desc">为应用创建和管理中转接口凭证。</p>
    </header>

    <div class="page-card">
      <div class="section-heading">
        <h3>我的密钥</h3>
        <span class="key-slots">剩余 {{ Math.max(0, MAX_KEYS - keys.length) }} 个创建名额</span>
      </div>
      <div class="create-row">
        <n-input v-model:value="newName" placeholder="密钥备注名，如：我的测试脚本" :maxlength="50" clearable
                 :style="{width: '320px'}" @keyup.enter="handleCreate"/>
        <n-button type="primary" :loading="creating" :disabled="keys.length >= MAX_KEYS" @click="handleCreate">
          <template #icon>
            <AddOutline/>
          </template>
          创建密钥
        </n-button>
      </div>

      <!-- 密钥列表 -->
      <n-data-table
          v-if="keys.length"
          :data="keys"
          :columns="columns"
          :row-key="(row: apiKeyItem) => row.id"
          :bordered="true"
          :pagination="false"
          :scroll-x="720"
          class="keys-table"
          size="small"
      />
      <n-empty v-else description="还没有 API 密钥，可在上方创建" class="keys-empty"/>
    </div>
    <section class="page-card key-access">
      <div class="section-heading">
        <h3>接口接入</h3>
        <n-button size="small" @click="copyText(siteStore.chatCompletionsUrl, '接口地址已复制')">复制接口地址</n-button>
      </div>
      <div><strong>POST</strong> <code>{{ siteStore.chatCompletionsUrl }}</code></div>
      <div><code>Authorization: Bearer sk-你的密钥</code></div>
    </section>
  </div>
</template>

<script setup lang="ts">
import {h, onMounted, ref} from 'vue'
import {NButton, NDataTable, NEmpty, NInput, NSwitch, NTooltip} from 'naive-ui'
import type {DataTableColumns} from 'naive-ui'
import {AddOutline, CopyOutline} from '@vicons/ionicons5'
import {Message} from '@/utils/message'
import {getKeys, createKey, updateKey, deleteKey} from '@/api/keys'
import type {apiKeyItem} from '@/api/keys'
import {getErrorMessage} from '@/api/request'
import {useSiteStore} from '@/stores/site'
import {confirmDialog, copyText} from '@/utils/feedback'

// 对外中转接口地址（来自站点配置，随部署地址自动变化）
const siteStore = useSiteStore()

const MAX_KEYS = 5
const keys = ref<apiKeyItem[]>([])
const newName = ref('')
const creating = ref(false)

function maskKey(key: string) {
  return key.length > 11 ? `${key.slice(0, 6)}••••••••${key.slice(-4)}` : '••••••••'
}

const columns: DataTableColumns<apiKeyItem> = [
  {title: 'ID', key: 'id', width: 80, resizable: true, render: (row) => String(row.id)},
  {title: '备注名', key: 'name', minWidth: 100, resizable: true},
  {
    title: '密钥',
    key: 'key',
    minWidth: 240,
    resizable: true,
    // 密钥展示：code 等宽内衬 + 复制按钮（NButton 为原生 button，可键盘操作）
    render: (row) =>
        h('span', {class: 'key-cell'}, [
          h('code', null, maskKey(row.key)),
          h(NButton, {
            quaternary: true,
            size: 'tiny',
            title: '复制',
            'aria-label': `复制密钥 ${row.name}`,
            onClick: () => copyText(row.key),
          }, {icon: () => h(CopyOutline)}),
        ]),
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    align: 'center',
    resizable: true,
    // 单向绑定，切换时调接口，成功后才重新拉取列表
    render: (row) =>
        h(NTooltip, {placement: 'top'}, {
          trigger: () => h(NSwitch, {
            size: 'small',
            value: !!row.status,
            'onUpdate:value': () => handleToggle(row),
          }),
          default: () => (row.status ? '点击禁用' : '点击启用'),
        }),
  },
  {title: '创建时间', key: 'createTime', width: 170, resizable: true, render: (row) => formatTime(row.createTime)},
  {
    title: '最后使用',
    key: 'lastUsedTime',
    width: 170,
    resizable: true,
    render: (row) => (row.lastUsedTime ? formatTime(row.lastUsedTime) : '未使用'),
  },
  {
    title: '操作',
    key: 'operations',
    width: 130,
    render: (row) =>
        h(NButton, {
          quaternary: true,
          type: 'error',
          size: 'small',
          onClick: () => handleDelete(row),
        }, {default: () => '删除'}),
  },
]

const formatTime = (time: string | null) => (time ? time.slice(0, 10) : '-')

async function load() {
  try {
    const res = await getKeys()
    keys.value = res.data
  } catch (err) {
    Message.error(getErrorMessage(err, '获取密钥列表失败'))
  }
}

async function handleCreate() {
  const name = newName.value.trim()
  if (!name) {
    Message.warning('请填写密钥备注名')
    return
  }
  creating.value = true
  try {
    await createKey({name})
    Message.success('密钥创建成功')
    newName.value = ''
    await load()
  } catch (err) {
    Message.error(getErrorMessage(err, '密钥创建失败'))
  } finally {
    creating.value = false
  }
}

async function handleToggle(item: apiKeyItem) {
  try {
    await updateKey(item.id, {status: !item.status})
    Message.success(item.status ? '已禁用' : '已启用')
    await load()
  } catch (err) {
    Message.error(getErrorMessage(err, '操作失败'))
  }
}

async function handleDelete(item: apiKeyItem) {
  const confirmed = await confirmDialog(
      `确定删除密钥「${item.name}」吗？删除后使用该密钥的调用会立即失效。`,
      '删除密钥', '删除', true,
  )
  if (!confirmed) return
  try {
    await deleteKey(item.id)
    Message.success('密钥已删除')
    await load()
  } catch (err) {
    Message.error(getErrorMessage(err, '删除失败'))
  }
}

onMounted(load)
</script>

<style scoped>
.key-slots {
  color: var(--color-text-secondary);
  font-size: var(--text-xs);
}

.key-access {
  margin-top: var(--space-4);
  color: var(--color-text-secondary);
  line-height: 1.9;
}

.key-access code {
  color: var(--color-text);
  overflow-wrap: anywhere;
}

.keys-page {
  padding: var(--space-5) var(--space-6);
}

.create-row {
  display: flex;
  gap: var(--space-3);
  margin-bottom: var(--space-4);
}

.keys-table {
  margin-top: var(--space-2);
}

/* 密钥展示：mono 等宽 + 圆角灰底内衬，padding 与全局表格密度对齐，避免撑高行 */
.keys-table :deep(code) {
  font-family: var(--font-mono);
  font-size: 12px;
  padding: 1px 6px;
  background-color: var(--color-gray-50);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

/* 密钥单元格：code 文本 + 复制按钮（键盘可达）排成一行 */
.keys-table :deep(.key-cell) {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
}

/* ID 等短字段列不折行：列宽被压缩时 "12" 会在数字中间断成两行 */
.keys-table :deep(.n-data-table-tr > .n-data-table-td:first-child) {
  white-space: nowrap;
}

.keys-empty {
  padding: var(--space-6) 0;
}
</style>
