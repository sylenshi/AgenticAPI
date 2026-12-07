<!-- 渠道配置管理 -->

<template>
  <div class="channels-page">
    <!-- 【页面标题】标题与渠道数量 -->
    <header class="page-head workspace-head">
      <h2>渠道配置</h2>
      <p class="page-head-desc">{{ filteredChannels.length }} 个渠道</p>
    </header>

    <!-- 【渠道列表】表格展示：白卡容器与其他控制台页统一 -->
    <div class="page-card">
      <div class="filter-bar filter-bar--plain action-bar">
        <n-input v-model:value="searchKeyword" placeholder="搜索渠道名称" clearable class="search-box">
          <template #prefix>
            <SearchOutline/>
          </template>
        </n-input>
        <div class="action-buttons">
          <n-button :loading="loading" @click="fetchChannels">
            <template #icon>
              <RefreshOutline/>
            </template>
            刷新
          </n-button>
          <n-button type="primary" @click="openAddDrawer">
            <template #icon>
              <AddOutline/>
            </template>
            添加渠道
          </n-button>
        </div>
      </div>
      <n-data-table
          :data="filteredChannels"
          :loading="loading"
          :columns="columns"
          :row-key="(row: channelInfoSchema) => row.channelName"
          :bordered="false"
          :pagination="false"
          :scroll-x="980"
          size="small"
      />
    </div>

    <!-- 【新增/编辑抽屉】复用同一表单，通过 dialogMode 区分 -->
    <!-- 结构复用 ModelDetailDrawer：固定头部 / 滚动正文 / 固定底部 -->
    <n-drawer
        v-model:show="drawerVisible"
        :width="520"
        :mask-closable="true"
        display-directive="if"
        :aria-label="drawerTitle"
        :content-style="{ maxWidth: 'calc(100vw - 32px)' }"
    >
      <div class="drawer-layout">
        <header class="drawer-header">
          <span class="drawer-title">{{ drawerTitle }}</span>
          <n-button quaternary size="tiny" aria-label="关闭抽屉" @click="drawerVisible = false">
            <template #icon><CloseOutline/></template>
          </n-button>
        </header>

        <div class="drawer-body">
          <n-form :model="channelForm" label-placement="top">
            <!-- 基本信息 -->
            <div class="detail-section">
              <h3>连接与凭证</h3>
              <n-form-item label="渠道名称">
                <!-- 编辑模式下渠道名称不可修改（后端不允许更新 channel_name） -->
                <n-input
                    v-model:value="channelForm.channelName"
                    :disabled="dialogMode === 'edit'"
                    placeholder="例如: openai-main"
                />
              </n-form-item>
              <n-form-item label="Base URL">
                <n-input v-model:value="channelForm.baseUrl" placeholder="例如: https://api.openai.com/v1"/>
              </n-form-item>
              <n-form-item label="API Key">
                <n-input
                    v-model:value="channelForm.apiKey"
                    type="password"
                    show-password-on="click"
                    placeholder="sk-..."
                    clearable
                />
              </n-form-item>
            </div>
            <div class="detail-section">
              <h3>模型</h3>
              <n-form-item label="支持模型">
                <div class="tag-input-wrap">
                  <n-tag
                      v-for="(m, i) in channelForm.supportModels"
                      :key="i"
                      closable
                      size="small"
                      @close="channelForm.supportModels.splice(i, 1)"
                  >{{ m }}
                  </n-tag>
                  <div class="tag-input-row">
                    <n-input
                        v-model:value="newModelInput"
                        size="small"
                        placeholder="输入模型名后回车或点 + 添加"
                        :style="{width: '220px'}"
                        @keyup.enter="addModelTag"
                    />
                    <n-button size="small" @click="addModelTag">
                      <template #icon>
                        <AddOutline/>
                      </template>
                    </n-button>
                  </div>
                </div>
              </n-form-item>
              <n-form-item label="描述">
                <n-input v-model:value="channelForm.description" type="textarea" placeholder="渠道备注信息"
                         :maxlength="200" :autosize="{minRows: 2, maxRows: 4}"/>
              </n-form-item>
            </div>

            <!-- 运行参数 -->
            <div class="detail-section">
              <h3>运行参数</h3>
              <n-form-item label="状态">
                <n-switch v-model:value="channelForm.status"/>
                <span class="switch-hint">{{ channelForm.status ? '启用' : '禁用' }}</span>
              </n-form-item>
              <n-form-item label="超时（秒）">
                <!-- NInputNumber 清空后会抛 null，这里兜底回默认值，避免把 null 提交给后端 -->
                <n-input-number
                    :value="channelForm.timeout"
                    :min="1"
                    :max="600"
                    :step="5"
                    @update:value="channelForm.timeout = $event ?? 30"
                />
              </n-form-item>
            </div>
          </n-form>
        </div>

        <!-- 底部操作按钮 -->
        <footer class="drawer-footer">
          <n-button
              v-if="dialogMode === 'edit'"
              quaternary
              type="error"
              @click="handleDelete(channelForm)"
          >删除渠道
          </n-button>
          <div class="drawer-footer-actions">
            <n-button @click="drawerVisible = false">取消</n-button>
            <n-button type="primary" :loading="submitting" @click="handleSubmit">
              {{ dialogMode === 'add' ? '添加' : '保存' }}
            </n-button>
          </div>
        </footer>
      </div>
    </n-drawer>
  </div>
</template>

<script setup lang="ts">
import {h, ref, reactive, computed, onMounted} from 'vue'
import {
  NButton,
  NDataTable,
  NDrawer,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSwitch,
  NTag,
} from 'naive-ui'
import type {DataTableColumns} from 'naive-ui'
import {AddOutline, CloseOutline, RefreshOutline, SearchOutline} from '@vicons/ionicons5'
import {getChannels, addChannel, updateChannel, deleteChannel} from '@/api/channels'
import {getErrorMessage} from '@/api/request'
import {confirmDialog} from '@/utils/feedback'
import {Message} from '@/utils/message'
import type {channelInfoSchema} from '@/types'

/** ═══════════ 列表与筛选 ═══════════ */

const columns: DataTableColumns<channelInfoSchema> = [
  {title: '渠道名称', key: 'channelName', width: 170, ellipsis: {tooltip: true},
    render: (row) => h('strong', row.channelName)},
  {
    title: '状态',
    key: 'status',
    width: 105,
    align: 'center',
    // 单向绑定，切换时调接口，成功后才更新本地状态
    render: (row) =>
        h(NSwitch, {
          value: row.status,
          size: 'small',
          'aria-label': `切换渠道 ${row.channelName} 状态`,
          'onUpdate:value': (val: boolean) => handleStatusChange(row, val),
        }),
  },
  {title: 'Base URL', key: 'baseUrl', width: 230, ellipsis: {tooltip: true},
    render: (row) => h('code', {class: 'channel-base-url'}, row.baseUrl)},
  {
    title: '支持模型',
    key: 'supportModels',
    width: 245,
    render: (row) => {
      const models = row.supportModels ?? []
      if (!models.length) return '—'
      return h('div', {class: 'channel-models', title: models.join('、')}, [
        ...models.slice(0, 2).map(name => h(NTag, {size: 'small', title: name}, {default: () => name})),
        models.length > 2 ? h('span', `+${models.length - 2}`) : null,
      ])
    },
  },
  {title: '超时(秒)', key: 'timeout', width: 100, align: 'center'},
  {
    title: '操作',
    key: 'operations',
    width: 130,
    align: 'center',
    render: (row) =>
        h(NButton, {
          quaternary: true,
          size: 'small',
          onClick: () => openEditDrawer(row),
        }, {default: () => '编辑'}),
  },
]

const loading = ref(false)              // 表格加载状态
const searchKeyword = ref('')           // 搜索关键字
const channels = ref<channelInfoSchema[]>([])  // 全量渠道列表

// 按渠道名称过滤
const filteredChannels = computed(() => {
  const kw = searchKeyword.value.trim().toLowerCase()
  if (!kw) return channels.value
  return channels.value.filter(c => c.channelName.toLowerCase().includes(kw))
})

// 获取全量渠道列表
const fetchChannels = () => {
  loading.value = true
  getChannels()
      .then(res => {
        channels.value = res.data
      })
      .catch(err => {
        console.error(err)
        Message.error(getErrorMessage(err, '获取渠道列表失败'))
      })
      .finally(() => {
        loading.value = false
      })
}


/** ═══════════ 新增 / 编辑 ═══════════ */

const drawerVisible = ref(false)                    // 抽屉是否可见
const dialogMode = ref<'add' | 'edit'>('add')       // 当前抽屉模式
const submitting = ref(false)                       // 提交中状态

// 表单数据（新增/编辑共用；描述在表单里按字符串处理，提交时一并传给后端）
type channelFormSchema = Omit<channelInfoSchema, 'description'> & { description: string }
const channelForm = reactive<channelFormSchema>({
  channelName: '',
  baseUrl: '',
  apiKey: '',
  supportModels: [],
  status: true,
  timeout: 30,
  usedRatio: 0,
  description: '',
})

// 抽屉标题随模式变化
const drawerTitle = computed(() =>
    dialogMode.value === 'add' ? '添加新渠道' : `编辑渠道：${channelForm.channelName}`
)

// 重置表单为默认值
const resetForm = () => {
  Object.assign(channelForm, {
    channelName: '',
    baseUrl: '',
    apiKey: '',
    supportModels: [],
    status: true,
    timeout: 30,
    usedRatio: 0,
    description: '',
  })
}

// 支持模型的逐个添加：输入框 + 加号按钮，回车也可添加
const newModelInput = ref('')
const addModelTag = () => {
  const v = newModelInput.value.trim()
  if (!v) return
  // 去重，避免重复添加同一模型名
  if (!channelForm.supportModels.includes(v)) {
    channelForm.supportModels.push(v)
  }
  newModelInput.value = ''
}

// 打开新增抽屉
const openAddDrawer = () => {
  dialogMode.value = 'add'
  resetForm()
  drawerVisible.value = true
}

// 打开编辑抽屉，并回填当前行数据
const openEditDrawer = (row: channelInfoSchema) => {
  dialogMode.value = 'edit'
  Object.assign(channelForm, {
    channelName: row.channelName ?? '',
    baseUrl: row.baseUrl ?? '',
    apiKey: row.apiKey ?? '',
    // 拷贝数组：supportModels 直接引用行数据的话，抽屉里的增删会原地改到表格行
    supportModels: [...(row.supportModels ?? [])],
    status: row.status ?? true,
    timeout: Number(row.timeout) || 30,
    usedRatio: Number(row.usedRatio) || 0,
    description: row.description ?? '',
  })
  drawerVisible.value = true
}

// 提交表单：根据模式调用新增或更新接口
const handleSubmit = () => {
  if (!channelForm.channelName.trim()) {
    Message.error('渠道名称不能为空')
    return
  }
  submitting.value = true
  if (dialogMode.value === 'add') {
    // 新增：POST 全量字段
    addChannel({...channelForm})
        .then(() => {
          Message.success('添加渠道成功')
          drawerVisible.value = false
          fetchChannels()
        })
        .catch(err => {
          console.error(err)
          Message.error(getErrorMessage(err, '添加渠道失败'))
        })
        .finally(() => {
          submitting.value = false
        })
  } else {
    // 更新：PUT 全量字段（按 channelName 定位，且 channelName 不会被更新）
    updateChannel(channelForm.channelName, {...channelForm})
        .then(() => {
          Message.success('保存配置成功')
          drawerVisible.value = false
          fetchChannels()
        })
        .catch(err => {
          console.error(err)
          Message.error(getErrorMessage(err, '保存配置失败'))
        })
        .finally(() => {
          submitting.value = false
        })
  }
}

/** ═══════════ 状态快速切换 ═══════════ */

// 表格内 switch 切换状态：只更新 status 字段，失败时重新拉取列表以恢复真实状态
const handleStatusChange = (row: channelInfoSchema, val: boolean) => {
  updateChannel(row.channelName, {
    channelName: row.channelName,
    status: val,
  })
      .then(() => {
        row.status = val
        Message.success('状态已更新')
      })
      .catch(err => {
        console.error(err)
        Message.error(getErrorMessage(err, '状态更新失败'))
        fetchChannels()
      })
}

/** ═══════════ 删除 ═══════════ */

const handleDelete = async (row: channelInfoSchema) => {
  const confirmed = await confirmDialog(
      `确定要删除渠道 "${row.channelName}" 吗？此操作不可恢复。`,
      '删除确认', '确定删除', true,
  )
  if (!confirmed) return
  // 删除接口通过路径参数传渠道名
  try {
    await deleteChannel(row.channelName)
    Message.success('渠道删除成功')
    drawerVisible.value = false
    fetchChannels()
  } catch (err) {
    console.error(err)
    Message.error(getErrorMessage(err, '渠道删除失败'))
  }
}

/** ═══════════ 初始化 ═══════════ */

onMounted(() => {
  fetchChannels()
})
</script>

<style scoped>
.channel-models {
  display: flex;
  align-items: center;
  gap: var(--space-1);
}

.channel-models > * {
  max-width: 94px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.drawer-header {
  background: var(--color-white);
}

.drawer-body {
  background: var(--color-workspace);
}

.channels-page {
  padding: var(--space-5) var(--space-6);
}

.channel-base-url {
  font-family: 'Times New Roman', Times, serif;
}

/* 顶部操作栏 */
.action-bar {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.search-box {
  flex: 1;
  max-width: 320px;
  min-width: 160px;
}

.action-buttons {
  margin-left: auto;
  display: flex;
  gap: var(--space-2);
}

/* 抽屉布局：固定头部 / 滚动正文 / 固定底部（与 ModelDetailDrawer 结构一致） */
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
  justify-content: space-between;
  gap: var(--space-2);
  flex-shrink: 0;
  padding: 16px 20px;
  border-top: 1px solid var(--color-border);
}

.drawer-footer-actions {
  display: flex;
  gap: var(--space-2);
}

/* 抽屉表单 */


.unit {
  margin-left: var(--space-2);
  color: var(--color-text-muted);
  font-size: var(--text-xs);
}

.switch-hint {
  margin-left: var(--space-2);
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
}

.tag-input-wrap {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1);
  width: 100%;
}

.tag-input-row {
  display: flex;
  gap: var(--space-1);
  align-items: center;
}
</style>
