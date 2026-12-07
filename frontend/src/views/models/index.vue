<!-- 模型广场页面：筛选侧栏 + 卡片网格 + 详情/添加抽屉的编排层 -->
<!-- 各区块的实现拆分在 components/models/ 下：ModelFilterAside / ModelCard / ModelDetailDrawer / ModelAddDrawer -->
<!-- 改版：页头左对齐、已选筛选条件显示在主内容区、网格不再硬封顶 4 列；≤768px 筛选侧栏改抽屉。 -->

<template>
  <div class="models-page">
    <!-- 排序、分组、标签和能力筛选 -->
    <ModelFilterAside
        id="model-filter-aside"
        ref="filterAsideRef"
        v-model:collapsed="filterCollapsed"
        v-model:sort-field="sortField"
        v-model:sort-order="sortOrder"
        v-model:keyword="pageInfo.currentModelName"
        v-model:group="filterState.group"
        v-model:labels="filterState.labels"
        v-model:vision-only="filterState.visionOnly"
        :is-narrow="isNarrow"
        :group-options="groupOptions"
        :label-options="labelOptions"
        :result-count="filteredModelNumber"
        :total-count="totalModelNumber"
        @close="closeFilters"
    />

    <!-- 抽屉遮罩：仅窄屏筛选面板以覆盖层形式出现时生效 -->
    <div v-if="isNarrow && !filterCollapsed" class="models-mask" @click="filterCollapsed = true"/>

    <!-- 【右侧主内容】标题、筛选状态、卡片网格、翻页器 -->
    <div class="models-content">
      <header class="page-head workspace-head models-head">
        <div class="models-heading">
          <div class="models-heading-copy">
            <h1>模型广场</h1>
            <p class="page-head-desc">
              本站已启用 <span class="models-count">{{ totalModelNumber }}</span> 个模型，含
              <span class="models-count models-count-free">{{ freeModelNumber }}</span> 个免费模型
            </p>
          </div>
          <n-button v-if="userStore.isAdmin" type="primary" @click="addModelDrawerVisible = true">
            <template #icon><AddOutline/></template>
            添加模型
          </n-button>
        </div>
      </header>

      <!-- 筛选状态条：结果数与已选条件始终可见，侧栏收起也不丢失筛选上下文 -->
      <div class="models-toolbar">
        <n-input v-model:value="pageInfo.currentModelName" class="model-search"
                 placeholder="搜索模型名称" :input-props="{ 'aria-label': '搜索模型名称' }" clearable>
          <template #prefix><n-icon :component="SearchOutline" /></template>
        </n-input>
        <div class="toolbar-summary">
          <span class="toolbar-count">{{ filteredModelNumber }} 个结果</span>
          <span v-if="activeFilterCount" class="toolbar-active-count">{{ activeFilterCount }} 项筛选生效</span>
          <span v-if="sortField !== 'name' || sortOrder !== 'asc'" class="toolbar-sort">{{ sortSummary }}</span>
        </div>
        <div v-if="activeFilterChips.length" class="active-chips">
          <n-tag v-for="chip in activeFilterChips" :key="chip.key" class="filter-chip" size="small" closable
                 :title="`清除「${chip.label}」`" @close="chip.clear()">
            {{ chip.label }}
          </n-tag>
          <n-button v-if="activeFilterCount > 1" class="clear-all-filters" quaternary size="tiny" @click="clearAllFilters">
            清除全部
          </n-button>
        </div>
        <n-button id="filter-entry" class="filter-entry" secondary size="small"
                  :aria-expanded="!filterCollapsed" aria-controls="model-filter-aside"
                  @click="toggleFilters">
          <template #icon><FilterOutline/></template>
          {{ filterCollapsed ? '展开筛选' : '筛选条件' }}
          <span v-if="activeFilterCount" class="filter-entry-count">{{ activeFilterCount }}</span>
        </n-button>
        <n-button v-if="userStore.isAdmin" class="probe-all-entry" secondary size="small"
                  :disabled="!enabledProbeModels.length" @click="probeAllVisible = true">
          <template #icon><FlashOutline/></template>
          一键拨测
        </n-button>
      </div>

      <!-- 【页面主体】模型卡片网格 -->
      <div class="model-list">
        <ModelCard
            v-for="model in currentPageModels"
            :key="model.name"
            :model="model"
            @detail="openModelDetail"
        />
      </div>

      <!-- 【翻页器】过滤结果分页展示 -->
      <div v-if="filteredModelNumber > 0" class="models-pagination">
        <n-pagination
            :item-count="filteredModelNumber"
            v-model:page="pageInfo.currentPageNum"
            v-model:page-size="pageInfo.currentPageSize"
            :page-sizes="[12, 16, 20, 24]"
            show-size-picker
        />
      </div>
      <n-empty v-else class="models-empty" description="没有匹配的模型">
        <template #extra>
          <n-button v-if="activeFilterCount" size="small" @click="clearAllFilters">清除筛选</n-button>
        </template>
      </n-empty>


      <!-- 模型详情侧边栏：详情 / 示例 / 配置（保存与删除事件由本页面处理） -->
      <ModelDetailDrawer
          v-model:show="configDrawerVisible"
          :model="currentModel"
          :saving="savingConfig"
          :channel-name-list="channelNameList"
          @save="handleSaveConfig"
          @delete="handleDeleteModel"
      />

      <!-- 添加模型侧边栏 -->
      <ModelAddDrawer
          v-model:show="addModelDrawerVisible"
          :channel-name-list="channelNameList"
          @add="handleAddModel"
      />

      <ModelProbeModal v-model:show="probeAllVisible" :models="enabledProbeModels"/>
    </div>
  </div>
</template>

<script setup lang="ts">

import {reactive, ref, computed, watch, nextTick, onMounted, onBeforeUnmount} from 'vue'
import {NButton, NEmpty, NIcon, NInput, NPagination, NTag} from 'naive-ui'
import {AddOutline, FilterOutline, FlashOutline, SearchOutline} from '@vicons/ionicons5'
import { Message } from '@/utils/message'
import {addModel, updateModel, deleteModel} from '@/api/models'
import {getErrorMessage} from '@/api/request'
import {useModelListStore} from '@/stores/modelList'
import {useChannelListStore} from '@/stores/channelList'
import {useUserStore} from '@/stores/user'
import {confirmDialog} from '@/utils/feedback'
import {splitLabel} from '@/utils/model'
import {storeToRefs} from 'pinia'
import ModelFilterAside from '@/components/models/ModelFilterAside.vue'
import ModelCard from '@/components/models/ModelCard.vue'
import ModelDetailDrawer from '@/components/models/ModelDetailDrawer.vue'
import ModelAddDrawer from '@/components/models/ModelAddDrawer.vue'
import ModelProbeModal from '@/components/models/ModelProbeModal.vue'
import type {modelInfoSchema, modelSortField, modelSortOrder} from '@/types'

/** ═══════════ 从pinia中获取全量的模型状态 ═══════════ */
const modelList = useModelListStore()
const {totalModelList, totalModelNumber, freeModelNumber} = storeToRefs(modelList)

/** ═══════════ 从pinia中获取全量的渠道状态 ═══════════ */
const channelList = useChannelListStore()
const {channelNameList} = storeToRefs(channelList)

/** ═══════════ 当前登录用户状态（区分管理员/普通用户） ═══════════ */
const userStore = useUserStore()

// 一键拨测始终覆盖全部启用模型，不受当前筛选与分页影响
const enabledProbeModels = computed(() => totalModelList.value.filter(model => model.status))
const probeAllVisible = ref(false)

/** ═══════════ 筛选与分页状态（侧栏组件通过 v-model 双向绑定这些状态） ═══════════ */

// 当前页面的模型信息
const pageInfo = reactive({
  currentPageNum: 1,
  currentPageSize: 12,
  currentModelName: ""
})

// 侧栏折叠开关：setup 阶段同步窄屏状态，避免首帧按桌面布局渲染后跳变
const initialNarrow = typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches
const isNarrow = ref(initialNarrow)
const filterCollapsed = ref(initialNarrow)
const desktopCollapsed = ref(false)
const filterAsideRef = ref<{ focusClose: () => void } | null>(null)
let narrowQuery: MediaQueryList | null = null

function focusFilterEntry() {
  nextTick(() => document.getElementById('filter-entry')?.focus())
}

function closeFilters() {
  filterCollapsed.value = true
  focusFilterEntry()
}

function toggleFilters() {
  if (filterCollapsed.value) {
    filterCollapsed.value = false
    if (isNarrow.value) nextTick(() => filterAsideRef.value?.focusClose())
  } else {
    closeFilters()
  }
}

function handleEscape(e: KeyboardEvent) {
  if (e.key === 'Escape' && isNarrow.value && !filterCollapsed.value) closeFilters()
}

// 筛选状态
const filterState = reactive({
  group: 'all' as string,     // all / free / vip / 其他分组
  labels: [] as string[],     // 多选标签
  visionOnly: false,          // 仅视觉模型
})

// 当前激活的筛选条件数（含关键字搜索，决定入口角标）
const activeFilterCount = computed(() => {
  let n = 0
  if (pageInfo.currentModelName.trim()) n++
  if (filterState.group !== 'all') n++
  n += filterState.labels.length
  if (filterState.visionOnly) n++
  return n
})

// 已选筛选条件：直接显示在主内容区，点击 chip 即清除对应条件
const activeFilterChips = computed(() => {
  const chips: Array<{key: string; label: string; clear: () => void}> = []
  const kw = pageInfo.currentModelName.trim()
  if (kw) {
    chips.push({key: 'keyword', label: `名称：${kw}`, clear: () => { pageInfo.currentModelName = '' }})
  }
  if (filterState.group !== 'all') {
    chips.push({key: 'group', label: `分组：${filterState.group}`, clear: () => { filterState.group = 'all' }})
  }
  filterState.labels.forEach(label => {
    chips.push({
      key: `label-${label}`,
      label,
      clear: () => { filterState.labels = filterState.labels.filter(l => l !== label) },
    })
  })
  if (filterState.visionOnly) {
    chips.push({key: 'vision', label: '仅视觉模型', clear: () => { filterState.visionOnly = false }})
  }
  return chips
})

// 主内容区提供一键清空，侧栏收起时也不必重新展开
function clearAllFilters() {
  pageInfo.currentModelName = ''
  filterState.group = 'all'
  filterState.labels = []
  filterState.visionOnly = false
}

/** ═══════════ 视口同步：窄屏临时收起，回到桌面恢复用户此前选择 ═══════════ */
function syncViewport() {
  const narrow = narrowQuery?.matches ?? false
  if (narrow !== isNarrow.value) {
    if (narrow) {
      desktopCollapsed.value = filterCollapsed.value
      filterCollapsed.value = true
    } else {
      filterCollapsed.value = desktopCollapsed.value
    }
    isNarrow.value = narrow
  }
}

// 根据筛选状态过滤后的模型列表
const filteredModelList = computed(() => {
  return totalModelList.value.filter(m => {
    // ① 名称关键字
    const kw = pageInfo.currentModelName.trim().toLowerCase()
    if (kw && !m.name.toLowerCase().includes(kw)) return false
    // ② 分组
    if (filterState.group !== 'all' && m.modelGroup !== filterState.group) return false
    // ③ 标签（选中的标签至少命中一个）
    if (filterState.labels.length > 0) {
      const tags = splitLabel(m.label)
      if (!filterState.labels.some(l => tags.includes(l))) return false
    }
    // ④ 能力
    if (filterState.visionOnly && !m.supportVision) return false
    return true
  })
})

// 分组/标签下拉选项从全量数据动态聚合，不写死
const groupOptions = computed(() => {
  const groups = [...new Set(totalModelList.value.map(m => m.modelGroup))]
  return [{value: 'all', label: '全部分组'}, ...groups.map(g => ({value: g, label: g}))]
})

const labelOptions = computed(() => {
  const set = new Set<string>()
  totalModelList.value.forEach(m => splitLabel(m.label).forEach(l => set.add(l)))
  return [...set]
})

/** ═══════════ 排序相关（置顶永远第一优先级，与排序规则无关） ═══════════ */

const sortField = ref<modelSortField>('name')
const sortOrder = ref<modelSortOrder>('asc')
const sortFieldLabels: Record<modelSortField, string> = {
  name: '名称',
  inputPrice: '输入价格',
  outputPrice: '输出价格',
  cachePrice: '缓存价格',
}
const sortSummary = computed(() => {
  const direction = sortField.value === 'name'
      ? (sortOrder.value === 'asc' ? 'A → Z' : 'Z → A')
      : (sortOrder.value === 'asc' ? '低 → 高' : '高 → 低')
  return `${sortFieldLabels[sortField.value]} ${direction}`
})

// 取指定维度的价格；按次计费模型没有分维度价格，统一以每次价格参与排序
function priceOf(m: modelInfoSchema, field: 'inputPrice' | 'outputPrice' | 'cachePrice'): number {
  // 如果是按次计费模型，返回每次价格
  if (m.isRequestMode) {
    return Number(m.perRequestPrice) || 0
  }
  return Number(m[field]) || 0
}

// 筛选 + 排序后的展示列表
const displayModelList = computed(() => {
  const list = [...filteredModelList.value]  // 拷贝一份再排：sort 是原地操作，直接排会污染 store 里的数据
  return list.sort((a, b) => {
    if (a.isPin !== b.isPin) return a.isPin ? -1 : 1
    const field = sortField.value
    const dir = sortOrder.value === 'asc' ? 1 : -1
    if (field === 'name') return dir * a.name.localeCompare(b.name, 'zh-CN')
    return dir * (priceOf(a, field) - priceOf(b, field))
  })
})

// 当前页的模型数量（过滤后的总数）
const filteredModelNumber = computed(() => filteredModelList.value.length)

// 当前页的模型列表（分页切片，数据源是排好序的展示列表）
const currentPageModels = computed(() => {
  const start = (pageInfo.currentPageNum - 1) * pageInfo.currentPageSize
  const end = start + pageInfo.currentPageSize
  return displayModelList.value.slice(start, end)
})

// 过滤结果变少时收拢页码，避免停留在超出范围的空页
watch(filteredModelNumber, (total) => {
  const maxPage = Math.max(1, Math.ceil(total / pageInfo.currentPageSize))
  if (pageInfo.currentPageNum > maxPage) {
    pageInfo.currentPageNum = maxPage
  }
})

// 任何筛选/搜索/排序或每页数量变化时回到第一页
watch([sortField, sortOrder, () => pageInfo.currentModelName,
      () => pageInfo.currentPageSize,
      () => filterState.group, () => filterState.labels, () => filterState.visionOnly],
    () => {
      pageInfo.currentPageNum = 1
    })

/** ═══════════ 抽屉相关：状态在本页面，表单细节在抽屉组件内部 ═══════════ */

// 详情抽屉相关状态
const configDrawerVisible = ref(false)  // 详情抽屉是否可见
const currentModel = ref<modelInfoSchema | null>(null)  // 当前正在选中的模型是哪一个
const savingConfig = ref(false)

// 添加模型弹窗相关状态
const addModelDrawerVisible = ref(false)

// 打开模型详情抽屉
const openModelDetail = (model: modelInfoSchema) => {
  currentModel.value = model
  configDrawerVisible.value = true
}

// 保存配置：详情抽屉抛出的表单快照，按模型名调更新接口
const handleSaveConfig = async (form: modelInfoSchema) => {
  if (savingConfig.value) return
  const modelName = currentModel.value?.name
  if (!modelName) {
    Message.error('未选择模型')
    return
  }
  savingConfig.value = true
  try {
    await updateModel(modelName, form)
    configDrawerVisible.value = false
    modelList.loadTotalModels()
    Message.success('配置保存成功')
  } catch (err) {
    console.error(err)
    Message.error(getErrorMessage(err, '配置保存失败'))
  } finally {
    savingConfig.value = false
  }
}

// 添加模型：添加抽屉抛出的表单快照直接落库
const handleAddModel = (form: modelInfoSchema) => {
  addModel(form).then(
      () => {
        addModelDrawerVisible.value = false
        modelList.loadTotalModels()
        Message.success('模型添加成功')
      }
  ).catch(err => {
    console.error(err)
    Message.error(getErrorMessage(err, '模型添加失败'))
  })
}

// 删除模型（先确认再调接口）
const handleDeleteModel = async (modelName: string) => {
  if (!modelName) {
    Message.error('未选择模型')
    return
  }

  const confirmed = await confirmDialog(
      `确定要删除模型 "${modelName}" 吗？此操作不可恢复。`,
      '删除确认',
      '确定删除',
      true,
  )
  if (!confirmed) return

  try {
    await deleteModel(modelName)
    configDrawerVisible.value = false
    modelList.loadTotalModels()
    Message.success('模型删除成功')
  } catch (err) {
    console.error(err)
    Message.error(getErrorMessage(err, '模型删除失败'))
  }
}

// 页面加载时拉取渠道列表，供抽屉内渠道下拉多选使用；同时初始化视口状态
onMounted(() => {
  narrowQuery = window.matchMedia('(max-width: 768px)')
  syncViewport()
  narrowQuery.addEventListener('change', syncViewport)
  document.addEventListener('keydown', handleEscape)
  channelList.loadTotalChannels()
})

onBeforeUnmount(() => {
  narrowQuery?.removeEventListener('change', syncViewport)
  document.removeEventListener('keydown', handleEscape)
})


</script>

<style scoped>
/* ── 页面骨架：固定筛选侧栏 + 右侧内容区 ── */
.models-page {
  display: flex;
  height: 100%;
  overflow: hidden;
  position: relative;
  background: var(--color-workspace);
}

/* ── 右侧主内容列（滚动与内边距） ── */
.models-content {
  flex: 1;
  min-width: 0;
  height: 100%;
  overflow-y: auto;
  padding: var(--space-6);
}

/* ── 页面头：左对齐，与控制台其它页一致 ── */
.models-head {
  max-width: 1440px;
  margin: 0 auto var(--space-4);
  min-height: 152px;
  display: flex;
  align-items: center;
  position: relative;
  overflow: hidden;
}

.models-heading {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  width: 100%;
}

.models-head h1 {
  margin: 0;
  font-size: var(--text-3xl);
  font-weight: var(--font-bold);
  letter-spacing: -0.02em;
}

.models-head .page-head-desc {
  margin: var(--space-2) 0 0;
}

.models-count {
  color: var(--color-primary);
  font-weight: var(--font-semibold);
}

.models-count-free {
  color: var(--color-success);
}

/* ── 筛选状态条：轻量结果行，不再使用外层卡片 ── */
.models-toolbar {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex-wrap: wrap;
  max-width: 1440px;
  min-height: 40px;
  padding: 0 0 var(--space-3);
  margin: 0 auto var(--space-4);
  border-bottom: 1px solid var(--color-border);
}

.model-search {
  width: min(100%, 290px);
}

.toolbar-summary {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-shrink: 0;
}

.toolbar-count {
  font-size: var(--text-sm);
  font-weight: var(--font-medium);
  color: var(--color-text);
  white-space: nowrap;
}

.toolbar-active-count {
  padding-left: var(--space-2);
  border-left: 1px solid var(--color-border);
  font-size: var(--text-xs);
  color: var(--color-primary);
  white-space: nowrap;
}

.toolbar-sort {
  padding-left: var(--space-2);
  border-left: 1px solid var(--color-border);
  font-size: var(--text-xs);
  color: var(--color-text-muted);
  white-space: nowrap;
}

.active-chips {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  flex-wrap: wrap;
  flex: 1;
  min-width: 0;
}

.active-chips :deep(.filter-chip) {
  max-width: 180px;
  margin-right: 0;
}

.clear-all-filters {
  flex-shrink: 0;
  color: var(--color-text-muted);
}

.clear-all-filters:hover {
  color: var(--color-primary);
}

.filter-entry {
  flex-shrink: 0;
  margin-left: auto;
}

.filter-entry :deep(svg) {
  color: inherit;
}

.filter-entry-count {
  min-width: 16px;
  padding: 0 4px;
  border-radius: var(--radius-full);
  background: var(--color-primary);
  color: var(--color-on-primary);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  line-height: 16px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

/* ── 卡片网格：不再写死 1076px 四列封顶，大屏自然增列、窄屏自然降列 ── */
.model-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: var(--space-4);
  max-width: 1440px;
  margin-left: auto;
  margin-right: auto;
}

/* ── 翻页器 ── */
.models-pagination {
  display: flex;
  justify-content: center;
  max-width: 1440px;
  margin: var(--space-5) auto 0;
}

.models-empty {
  padding: var(--space-12) 0;
}

.models-mask {
  position: absolute;
  inset: 0;
  z-index: 20;
  background: var(--color-black);
  opacity: 0.32;
}

@media (max-width: 768px) {
  .models-page {
    gap: 0;
    padding: 0;
  }

  .models-content {
    padding: var(--space-4);
  }

  .models-heading {
    align-items: flex-start;
  }

  .models-head h1 {
    font-size: var(--text-lg);
  }

  .model-list {
    grid-template-columns: minmax(0, 1fr);
  }

  .toolbar-summary {
    flex-wrap: wrap;
  }

  .filter-entry {
    margin-left: auto;
  }
}

@media (max-width: 560px) {
  .models-heading {
    flex-direction: column;
    gap: var(--space-3);
  }

  .models-toolbar {
    align-items: flex-start;
  }

  .toolbar-summary {
    width: 100%;
  }

  .active-chips {
    flex-basis: 100%;
    order: 3;
  }
}
</style>
