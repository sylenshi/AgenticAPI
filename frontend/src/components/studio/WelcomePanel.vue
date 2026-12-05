<!-- 工坊空会话欢迎页：品牌化标题 + 提问建议（点击直接发送） -->
<template>
    <div class="welcome-panel">
        <div class="welcome-inner">
            <div class="welcome-eyebrow">
                <span class="eyebrow-mark"></span>
                MODEL STUDIO / PLAYGROUND
            </div>
            <h1 class="welcome-title">从一句提示词<span>开始</span></h1>
            <p class="welcome-desc">在下方选择模型，输入你的问题。请求内容与用量会记录在当前会话中。</p>

            <div class="suggest-head">
                <span>试试这样问</span>
                <span class="suggest-caption">从一个真实任务开始</span>
            </div>
            <div class="suggest-list">
                <button v-for="(item, index) in suggestions" :key="item" class="suggest-row"
                        @click="emit('select', item)">
                    <span class="suggest-index">{{ String(index + 1).padStart(2, '0') }}</span>
                    <span class="suggest-text">{{ item }}</span>
                    <span class="suggest-arrow">→</span>
                </button>
            </div>

            <div class="welcome-foot">会话仅保存在本机 · 工坊调用不计费</div>
        </div>
    </div>
</template>

<script setup lang="ts">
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
    align-items: center;
    justify-content: center;
    padding: var(--space-8) var(--space-5);
}

.welcome-inner {
    width: 100%;
    max-width: var(--layout-studio-content);
}

.welcome-eyebrow {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-family: var(--font-mono);
    font-size: var(--text-xs);
    letter-spacing: 1px;
    color: var(--color-violet);
}

.eyebrow-mark {
    width: 18px;
    height: 3px;
    border-radius: var(--radius-full);
    background: var(--color-violet);
}

.welcome-title {
    margin: var(--space-4) 0 var(--space-3);
    font-size: var(--text-3xl);
    font-weight: var(--font-bold);
    color: var(--color-text);
    line-height: 1.25;
    letter-spacing: -0.02em;
}

.welcome-title span {
    color: var(--color-violet);
}

.welcome-desc {
    max-width: 560px;
    margin: 0;
    font-size: var(--text-base);
    line-height: 1.7;
    color: var(--color-text-secondary);
}

.suggest-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
    margin: var(--space-8) 0 var(--space-3);
    font-size: var(--text-sm);
    font-weight: var(--font-medium);
    color: var(--color-text);
}

.suggest-caption {
    font-size: var(--text-xs);
    font-weight: var(--font-normal);
    color: var(--color-text-muted);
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

.suggest-index {
    flex-shrink: 0;
    font-family: var(--font-mono);
    font-size: var(--text-xs);
    color: var(--color-violet);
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

.welcome-foot {
    margin-top: var(--space-5);
    font-size: var(--text-xs);
    color: var(--color-text-muted);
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
    .suggest-caption { display: none; }
    .suggest-row { min-height: 52px; }
}

@media (max-width: 560px) {
    .welcome-panel { align-items: flex-start; }
    .welcome-title { font-size: var(--text-xl); }
    .suggest-row { padding: var(--space-3); }
    .suggest-arrow { display: none; }
}
</style>
