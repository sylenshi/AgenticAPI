<!-- 模型广场筛选面板：搜索 / 排序 / 分组 / 标签 / 能力；仅保留筛选职责，管理操作由页头承担。 -->
<template>
  <aside id="model-filter-aside" class="filter-aside" :class="{collapsed}"
         :inert="collapsed" :aria-hidden="collapsed" aria-label="模型筛选"
         :role="isNarrow ? 'dialog' : undefined" :aria-modal="isNarrow ? true : undefined">
    <div class="filter-aside-inner">
      <div class="panel-head">
        <div class="panel-head-left">
          <span class="panel-icon"><FilterOutline/></span>
          <div class="panel-heading">
            <span class="panel-title">筛选模型</span>
            <span class="panel-subtitle">{{ activeFilterCount ? `${activeFilterCount} 项筛选生效` : '搜索与筛选' }}</span>
          </div>
        </div>
        <n-button ref="closeButtonRef" quaternary size="tiny" class="panel-close" title="关闭筛选"
                  aria-label="关闭筛选" @click="emit('close')">
          <template #icon><CloseOutline/></template>
        </n-button>
      </div>

      <div class="filter-body">
        <div class="filter-section">
          <label class="filter-section-title" for="model-filter-search">搜索</label>
          <n-input id="model-filter-search" v-model:value="keyword" class="filter-select" placeholder="搜索模型名称" clearable>
            <template #prefix><SearchOutline/></template>
          </n-input>
        </div>

        <div class="filter-section">
          <label class="filter-section-title" for="model-filter-sort">排序</label>
          <n-select id="model-filter-sort" v-model:value="sortOption" class="filter-select" :options="sortSelectOptions"/>
          <p class="filter-hint">置顶模型始终优先，其余按所选规则排列</p>
        </div>

        <div class="filter-section">
          <label class="filter-section-title" for="model-filter-group">分组</label>
          <n-select id="model-filter-group" v-model:value="group" class="filter-select" :options="groupOptions"/>
        </div>

        <div class="filter-section">
          <label class="filter-section-title" for="model-filter-labels">标签</label>
          <n-select
              id="model-filter-labels"
              v-model:value="labels"
              class="filter-select"
              multiple
              clearable
              :max-tag-count="3"
              placeholder="选择标签"
              :options="labelSelectOptions"
          />
          <p class="filter-hint">选中多个标签时，命中任意一个即可</p>
        </div>

        <div class="filter-section filter-section-last">
          <div class="filter-section-title">能力</div>
          <div class="ability-row">
            <div class="ability-copy">
              <span class="ability-label">仅视觉模型</span>
              <span class="ability-desc">只看支持图片输入的模型</span>
            </div>
            <n-switch v-model:value="visionOnly" size="small"/>
          </div>
        </div>
      </div>

      <div class="filter-footer">
        <div class="filter-result">
          <span>找到</span>
          <strong>{{ resultCount }}</strong>
          <span>/ {{ totalCount }} 个模型</span>
        </div>
        <n-button block secondary :disabled="!hasActiveFilter" @click="resetFilters">
          <template #icon><RefreshOutline/></template>
          清空筛选{{ activeFilterCount ? `（${activeFilterCount}）` : '' }}
        </n-button>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import {computed, ref} from 'vue'
import {NButton, NInput, NSelect, NSwitch} from 'naive-ui'
import {CloseOutline, FilterOutline, RefreshOutline, SearchOutline} from '@vicons/ionicons5'
import type {modelSortField, modelSortOrder} from '@/types'

const props = defineProps<{
  isNarrow: boolean
  groupOptions: Array<{ value: string; label: string }>
  labelOptions: string[]
  resultCount: number
  totalCount: number
}>()

const emit = defineEmits<{ close: [] }>()

/** ═══════════ 筛选状态：全部 defineModel，父级持有并用于过滤计算 ═══════════ */
const collapsed = defineModel<boolean>('collapsed', {default: false})
const keyword = defineModel<string>('keyword', {default: ''})
const group = defineModel<string>('group', {default: 'all'})
const labels = defineModel<string[]>('labels', {default: () => []})
const visionOnly = defineModel<boolean>('visionOnly', {default: false})
const sortField = defineModel<modelSortField>('sortField', {default: 'name'})
const sortOrder = defineModel<modelSortOrder>('sortOrder', {default: 'asc'})

const closeButtonRef = ref<{ $el: HTMLElement } | null>(null)

const sortOptions: Array<{ value: string; label: string; field: modelSortField; order: modelSortOrder }> = [
  {value: 'name-asc', label: '名称 A → Z', field: 'name', order: 'asc'},
  {value: 'name-desc', label: '名称 Z → A', field: 'name', order: 'desc'},
  {value: 'inputPrice-asc', label: '输入价格 低 → 高', field: 'inputPrice', order: 'asc'},
  {value: 'inputPrice-desc', label: '输入价格 高 → 低', field: 'inputPrice', order: 'desc'},
  {value: 'outputPrice-asc', label: '输出价格 低 → 高', field: 'outputPrice', order: 'asc'},
  {value: 'outputPrice-desc', label: '输出价格 高 → 低', field: 'outputPrice', order: 'desc'},
  {value: 'cachePrice-asc', label: '缓存价格 低 → 高', field: 'cachePrice', order: 'asc'},
  {value: 'cachePrice-desc', label: '缓存价格 高 → 低', field: 'cachePrice', order: 'desc'},
]
const sortSelectOptions = computed(() => sortOptions.map(({value, label}) => ({value, label})))
const labelSelectOptions = computed(() => props.labelOptions.map(label => ({label, value: label})))

// 用单一选项表达“字段 + 方向”，同步到父级现有排序状态
const sortOption = computed({
  get: () => `${sortField.value}-${sortOrder.value}`,
  set: (value: string) => {
    const option = sortOptions.find(item => item.value === value)
    if (!option) return
    sortField.value = option.field
    sortOrder.value = option.order
  },
})

// 当前激活的筛选条件数（排序不计入，决定清空按钮可用与角标）
const activeFilterCount = computed(() =>
    (keyword.value.trim() ? 1 : 0)
    + (group.value !== 'all' ? 1 : 0)
    + labels.value.length
    + (visionOnly.value ? 1 : 0),
)
const hasActiveFilter = computed(() => activeFilterCount.value > 0)

// 一键清空筛选（含搜索关键字），通过 defineModel 同步回父级
function resetFilters() {
  keyword.value = ''
  group.value = 'all'
  labels.value = []
  visionOnly.value = false
}

// 移动端抽屉打开时，由父级调用以接管焦点
function focusClose() {
  closeButtonRef.value?.$el?.focus()
}

defineExpose({focusClose})
</script>

<style scoped>
/* ── 侧栏：与页面一体的固定面板，折叠时只动画宽度 ── */
.filter-aside {
  flex-shrink: 0;
  box-sizing: border-box;
  width: var(--layout-panel-aside);
  height: 100%;
  border-right: 1px solid var(--color-border);
  background: var(--color-white);
  overflow: hidden;
  transition: width var(--transition-base), border-color var(--transition-base);
}

.filter-aside.collapsed {
  width: 0;
  border-right-color: transparent;
}

.filter-aside-inner {
  display: flex;
  flex-direction: column;
  width: var(--layout-panel-aside);
  height: 100%;
  overflow: hidden;
  box-sizing: border-box;
  background: var(--color-white);
}

/* ── 面板标题栏：唯一的侧栏关闭入口 ── */
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  flex-shrink: 0;
  min-height: 56px;
  padding: var(--space-3) var(--space-3) var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--color-border-subtle);
}

.panel-head-left {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
}

.panel-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  border-radius: var(--radius-md);
  background: var(--color-primary-lighter);
  color: var(--color-primary);
  font-size: var(--text-base);
}

.panel-heading {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.panel-title {
  font-size: var(--text-sm);
  font-weight: var(--font-semibold);
  color: var(--color-text);
}

.panel-subtitle {
  font-size: var(--text-2xs);
  color: var(--color-text-muted);
  white-space: nowrap;
}

.panel-close {
  flex-shrink: 0;
  color: var(--color-text-muted);
}

.panel-close:hover {
  background: var(--color-gray-100);
  color: var(--color-text);
}

/* ── 筛选主体：统一标签与控件节奏，去掉序号和重复徽标 ── */
.filter-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.filter-section {
  padding: var(--space-4);
  border-bottom: 1px solid var(--color-border-subtle);
}

.filter-section-last {
  border-bottom: none;
}

.filter-section-title {
  display: block;
  margin-bottom: var(--space-2);
  font-size: var(--text-xs);
  font-weight: var(--font-medium);
  color: var(--color-text-secondary);
}

.filter-select {
  width: 100%;
}

.filter-hint {
  margin: var(--space-2) 0 0;
  font-size: var(--text-2xs);
  line-height: 1.5;
  color: var(--color-text-muted);
}

.ability-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  min-height: 32px;
}

.ability-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ability-label {
  font-size: var(--text-xs);
  color: var(--color-text);
}

.ability-desc {
  font-size: var(--text-2xs);
  color: var(--color-text-muted);
}

/* ── 底部：结果统计与清空操作固定，不随表单滚动 ── */
.filter-footer {
  flex-shrink: 0;
  padding: var(--space-3) var(--space-4) var(--space-4);
  border-top: 1px solid var(--color-border);
  background: var(--color-white);
}

.filter-result {
  display: flex;
  align-items: baseline;
  gap: var(--space-1);
  margin-bottom: var(--space-3);
  font-size: var(--text-xs);
  color: var(--color-text-muted);
}

.filter-result strong {
  font-family: var(--font-mono);
  font-size: var(--text-lg);
  font-weight: var(--font-semibold);
  color: var(--color-text);
  font-variant-numeric: tabular-nums;
}

/* 中屏：侧栏略收窄，给卡片网格留出至少两列的宽度 */
@media (min-width: 769px) and (max-width: 1100px) {
  .filter-aside,
  .filter-aside-inner {
    width: var(--layout-panel-aside-compact);
  }
}

/* 窄屏：筛选侧栏改覆盖式抽屉，由主内容区的「展开筛选」按钮唤出 */
@media (max-width: 768px) {
  .filter-aside {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    z-index: 25;
    width: min(84vw, 300px);
    border-radius: 0 var(--radius-lg) var(--radius-lg) 0;
    box-shadow: var(--shadow-lg);
    transition: transform var(--transition-base);
  }

  .filter-aside.collapsed {
    width: min(84vw, 300px);
    transform: translateX(-100%);
    border-color: var(--color-border);
    box-shadow: none;
  }

  .filter-aside-inner {
    width: 100%;
  }
}
</style>
