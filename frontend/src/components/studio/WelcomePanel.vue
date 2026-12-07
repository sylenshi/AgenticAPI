<!-- 工坊空会话欢迎页：品牌化标题 + 提问建议（点击直接发送） -->
<template>
    <div class="welcome-panel">
        <div class="welcome-inner">
            <div class="welcome-banner">
                <div>
                    <h1 class="welcome-title">模型工坊</h1>
                    <p class="welcome-desc">选择模型，发送第一条消息。工坊调用不计费。</p>
                </div>
                <img class="welcome-art" :src="studioSpark" width="156" height="156" alt="" />
            </div>

            <h2 class="suggest-head">试试这样问</h2>
            <div class="suggest-list">
                <button v-for="item in suggestions" :key="item" class="suggest-row"
                        @click="emit('select', item)">
                    <span class="suggest-text">{{ item }}</span>
                    <span class="suggest-arrow">→</span>
                </button>
            </div>

        </div>
    </div>
</template>

<script setup lang="ts">
import studioSpark from '@/assets/illustrations/studio-spark.webp'

const emit = defineEmits<{
    select: [prompt: string]
}>()

// 静态提问建议（不做 LLM 动态生成，避免额外开销）；每条都可独立作为首条消息发送
const suggestions = [
    '用 Python 写一个批量重命名文件的脚本',
    '用通俗的例子解释大模型中的 Token',
    '解释 HTTP 401 和 403 状态码的区别',
    '制定一份三个月英语学习计划',
]
</script>

<style scoped>
.welcome-panel {
    height: 100%;
    overflow-y: auto;
    display: flex;
    align-items: safe center;
    justify-content: center;
    padding: var(--space-5) var(--space-5);
}

.welcome-inner {
    width: 100%;
    max-width: var(--layout-studio-content);
}

.welcome-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    padding: var(--space-3) var(--space-6);
    border: 1px solid var(--color-panel-border);
    border-radius: var(--radius-panel);
    background: linear-gradient(105deg, var(--color-white) 40%, var(--color-violet-lighter));
}

.welcome-art {
    flex: none;
    width: min(156px, 24%);
    height: auto;
    mix-blend-mode: multiply;
    border-radius: var(--radius-full);
    mask-image: radial-gradient(ellipse, black 62%, transparent 74%);
}

.welcome-title {
    margin: 0 0 var(--space-2);
    font-size: var(--text-3xl);
    font-weight: var(--font-bold);
    color: var(--color-text);
    line-height: 1.25;
    letter-spacing: -0.02em;
}

.welcome-desc {
    max-width: 560px;
    margin: 0;
    font-size: var(--text-base);
    line-height: 1.7;
    color: var(--color-text-secondary);
}

.suggest-head {
    margin: var(--space-5) 0 var(--space-2);
    font-size: var(--text-sm);
    font-weight: var(--font-semibold);
    color: var(--color-text);
}

.suggest-list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3);
}

.suggest-row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 56px;
    padding: var(--space-3) var(--space-4);
    text-align: left;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    background: var(--color-white);
    font-family: inherit;
    cursor: pointer;
    transition: border-color var(--transition-fast), background-color var(--transition-fast), box-shadow var(--transition-fast);
}

.suggest-row:hover {
    border-color: var(--color-violet);
    background: var(--color-bg-subtle);
    box-shadow: var(--shadow-sm);
}

.suggest-row:focus-visible {
    outline: 2px solid var(--color-violet);
    outline-offset: 2px;
}

.suggest-text {
    flex: 1;
    min-width: 0;
    font-size: var(--text-sm);
    line-height: 1.5;
    color: var(--color-text);
}

.suggest-arrow {
    flex-shrink: 0;
    color: var(--color-text-muted);
    transition: transform var(--transition-fast), color var(--transition-fast);
}

.suggest-row:hover .suggest-arrow {
    color: var(--color-violet);
    transform: translateX(3px);
}

@media (max-width: 960px) {
    .suggest-list {
        grid-template-columns: 1fr;
    }
}

@media (max-width: 768px) {
    .welcome-panel { padding: var(--space-6) var(--space-4); }
    .welcome-title { font-size: var(--text-2xl); }
    .welcome-desc { font-size: var(--text-sm); }
    .suggest-head { margin-top: var(--space-6); }
    .suggest-row { min-height: 52px; }
}

@media (max-width: 560px) {
    .welcome-panel { align-items: flex-start; }
    .welcome-title { font-size: var(--text-xl); }
    .suggest-row { padding: var(--space-3); }
    .suggest-arrow { display: none; }
}
</style>
