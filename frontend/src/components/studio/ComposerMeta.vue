<!-- 输入区顶部：模型切换 + 当前会话上下文预览 -->
<template>
    <div class="composer-meta">
        <div class="model-control">
            <span class="model-icon-wrap">
                <LobeIcon :name="selectedModel?.icon" :fallback="selectedModel?.name || selectedModel?.label" :size="18"/>
            </span>
            <n-select :value="studioStore.selectedModelName"
                      class="model-select"
                      placeholder="选择模型"
                      filterable
                      aria-label="选择模型"
                      :options="modelOptions"
                      :render-label="renderModelOption"
                      :disabled="!allowedModels.length"
                      @update:value="handleModelChange">
            </n-select>
        </div>

        <n-tooltip placement="top">
            <template #trigger>
                <div class="context-preview" :class="{warning: contextPercent >= 80}">
                    <div class="context-head">
                        <span class="context-label">上下文</span>
                        <span class="context-value">{{ sessionTotal.toLocaleString() }} / {{ maxTokensLimit.toLocaleString() }}</span>
                    </div>
                    <div class="context-track">
                        <span class="context-fill" :style="{width: contextPercent + '%'}"></span>
                    </div>
                </div>
            </template>
            {{ contextTooltip }}
        </n-tooltip>
    </div>
</template>

<script setup lang="ts">
import {computed, h, watch} from 'vue'
import {NSelect, NTooltip} from 'naive-ui'
import LobeIcon from '@/components/common/LobeIcon.vue'
import {useStudioStore} from '@/stores/studio'
import {useUserStore} from '@/stores/user'
import {useModelListStore} from '@/stores/modelList'

const studioStore = useStudioStore()
const userStore = useUserStore()
const modelListStore = useModelListStore()

// 可用模型：启用中 + 当前用户分组有权调用（与后端中转的分组校验一致）
const allowedModels = computed(() =>
    modelListStore.totalModelList.filter(m =>
        m.status && (m.modelGroup === 'free' || userStore.userInfo?.userGroup === 'vip'),
    ),
)

const selectedModel = computed(() =>
    allowedModels.value.find(m => m.name === studioStore.selectedModelName),
)

const modelGroups = computed(() => {
    const groups: Array<{label: string; models: typeof allowedModels.value}> = []
    for (const group of ['free', 'vip']) {
        const models = allowedModels.value.filter(m => m.modelGroup === group)
        if (models.length) groups.push({label: group === 'free' ? '免费模型' : 'VIP 模型', models})
    }
    return groups
})

const modelOptions = computed(() => modelGroups.value.map(group => ({
    label: group.label,
    children: group.models.map(model => ({
        label: model.name || model.label,
        value: model.name,
        icon: model.icon,
    })),
})))

function renderModelOption(option: { label: string; value: string; icon?: string }) {
    return h('div', { class: 'model-option' }, [
        h(LobeIcon, { name: option.icon, fallback: option.label, size: 18 }),
        h('span', { class: 'model-option-name' }, option.label),
    ])
}

function handleModelChange(value: string) {
    studioStore.selectedModelName = value
    studioStore.persistModel()
}

const maxTokensLimit = computed(() => {
    const limit = selectedModel.value?.maxTokens
    return limit && limit > 0 ? limit : 32768
})

const sessionMessages = computed(() => studioStore.currentSession?.messages ?? [])
const sessionIn = computed(() => sessionMessages.value.reduce((sum, m) => sum + (m.usage?.promptTokens ?? 0), 0))
const sessionOut = computed(() => sessionMessages.value.reduce((sum, m) => sum + (m.usage?.completionTokens ?? 0), 0))
const sessionElapsed = computed(() =>
    (sessionMessages.value.reduce((sum, m) => sum + (m.usage?.elapsedMs ?? 0), 0) / 1000).toFixed(1),
)
const sessionTotal = computed(() => sessionIn.value + sessionOut.value)
const contextPercent = computed(() => Math.min(100, Math.round(sessionTotal.value / maxTokensLimit.value * 100)))
const contextTooltip = computed(() =>
    `本次会话 ${sessionIn.value.toLocaleString()} in · ${sessionOut.value.toLocaleString()} out · ${sessionElapsed.value} s`,
)

// 模型列表加载后 / 切换用户后：当前选择无效时回落到第一个可用模型
watch(
    [allowedModels, () => userStore.userInfo?.id],
    () => {
        const first = allowedModels.value[0]?.name
        if (first && !allowedModels.value.some(m => m.name === studioStore.selectedModelName)) {
            studioStore.selectedModelName = first
            studioStore.persistModel()
        }
    },
    {immediate: true},
)
</script>

<style scoped>
.composer-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    padding: var(--space-2) var(--space-3);
    border-bottom: 1px solid var(--color-border-subtle);
    background: var(--color-bg-subtle);
    border-radius: var(--radius-lg) var(--radius-lg) 0 0;
}

.model-control {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    flex: 0 0 auto;
}

.model-icon-wrap {
    width: 28px;
    height: 28px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    border-radius: var(--radius-md);
    background: var(--color-violet-lighter);
}

.model-select {
    width: 210px;
    min-width: 0;
    flex: 0 0 210px;
}

.model-option {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
}

.model-option-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.context-preview {
    width: 190px;
    flex-shrink: 0;
    cursor: default;
}

.context-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    margin-bottom: 5px;
    font-size: var(--text-2xs);
    line-height: 1;
}

.context-label {
    color: var(--color-text-muted);
}

.context-value {
    color: var(--color-text-secondary);
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
}

.context-track {
    height: 3px;
    border-radius: var(--radius-full);
    background: var(--color-gray-200);
    overflow: hidden;
}

.context-fill {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--color-violet);
    transition: width var(--transition-base);
}

.context-preview.warning .context-fill {
    background: var(--color-warning);
}

@media (max-width: 960px) {
    .composer-meta {
        flex-wrap: wrap;
        gap: var(--space-2);
    }

    .model-control {
        flex: 1 1 180px;
    }

    .model-select {
        width: 100%;
        flex: 1 1 auto;
    }

    .context-preview {
        width: 160px;
    }
}

@media (max-width: 560px) {
    .composer-meta {
        align-items: stretch;
    }

    .model-control,
    .context-preview {
        width: 100%;
        flex-basis: 100%;
    }
}
</style>
