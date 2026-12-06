<!-- 模型工坊：对话式 Playground
     布局：左侧会话侧边栏 + 中间对话窗口与集成输入区，左侧可折叠。
     ≥769px 两栏常驻；≤768px 会话侧栏改抽屉、由顶部工具条唤出。
     模型切换与上下文预览集中在输入区，对话走站内 /studio/chat 接口（登录、不计费），会话本地存储。 -->
<template>
    <div class="studio-page">
        <!-- 左：会话侧边栏 -->
        <div class="studio-aside left" :class="{collapsed: !sidebarOpen}">
            <SessionSidebar @close="sidebarOpen = false" />
        </div>

        <!-- 抽屉遮罩：仅窄屏会话侧栏以覆盖层形式出现时生效 -->
        <div v-if="isNarrow && sidebarOpen" class="studio-mask" @click="closeDrawers"/>

        <!-- 中：对话区 -->
        <div class="studio-center">
            <!-- 会话标题条：折叠入口并入标题栏，取代原先贴在内容边缘的悬浮细条 -->
            <div class="studio-bar">
                <div class="bar-left">
                    <n-button quaternary size="tiny" class="bar-icon-btn"
                             :title="sidebarOpen ? '收起会话列表' : '展开会话列表'"
                             :aria-label="sidebarOpen ? '收起会话列表' : '展开会话列表'"
                             @click="sidebarOpen = !sidebarOpen">
                        <template #icon><MenuOutline/></template>
                        <span class="bar-nav-label">会话</span>
                    </n-button>
                    <span class="bar-divider"></span>
                    <span class="bar-session" :title="studioStore.currentSession?.title">
                        {{ studioStore.currentSession?.title || '未命名会话' }}
                    </span>
                </div>
            </div>

            <div class="studio-main">
                <WelcomePanel v-if="!studioStore.currentMessages.length"
                              @select="sendPrompt" />
                <ChatMessages v-else :messages="studioStore.currentMessages"
                              :model-name="studioStore.selectedModelName"
                              :model-icon="selectedModelIcon"
                              :is-streaming="studioStore.isStreaming" @regenerate="handleRegenerate" />
            </div>

            <ChatInput :support-vision="supportVision" @send="handleSend" @stop="handleStop" />
        </div>
    </div>
</template>

<script setup lang="ts">
import {computed, ref, onMounted, onBeforeUnmount} from 'vue'
import {NButton} from 'naive-ui'
import {MenuOutline} from '@vicons/ionicons5'
import { Message } from '@/utils/message'
import SessionSidebar from '@/components/studio/SessionSidebar.vue'
import ChatMessages from '@/components/studio/ChatMessages.vue'
import ChatInput from '@/components/studio/ChatInput.vue'
import WelcomePanel from '@/components/studio/WelcomePanel.vue'
import {useStudioStore, genStudioId} from '@/stores/studio'
import {useModelListStore} from '@/stores/modelList'
import {streamStudioChat} from '@/api/studio'
import type {studioChatMessage, studioContentPart} from '@/api/studio'
import type {studioImage} from '@/types'

const studioStore = useStudioStore()
const modelListStore = useModelListStore()

const sidebarOpen = ref(true)
const isNarrow = ref(false)

/** ═══════════ 视口自适应：窄屏把会话侧栏变抽屉 ═══════════ */
let narrowQuery: MediaQueryList | null = null
let viewportReady = false

function syncViewport() {
    const narrow = narrowQuery?.matches ?? false
    const crossing = narrow !== isNarrow.value
    // 首屏必须按视口初始化一次；此后只在断点跨越时重置，避免打断用户手动展开的状态
    const shouldReset = !viewportReady || crossing
    viewportReady = true
    isNarrow.value = narrow
    if (shouldReset) sidebarOpen.value = !narrow
}

function closeDrawers() {
    sidebarOpen.value = false
}

onMounted(() => {
    narrowQuery = window.matchMedia('(max-width: 768px)')
    syncViewport()
    narrowQuery.addEventListener('change', syncViewport)
})

onBeforeUnmount(() => {
    narrowQuery?.removeEventListener('change', syncViewport)
})

// 当前所选模型是否支持图片输入（不支持时输入框禁用图片相关功能）
const supportVision = computed(() => {
    const model = modelListStore.totalModelList.find(m => m.name === studioStore.selectedModelName)
    return !!model?.supportVision
})

const selectedModelIcon = computed(() =>
    modelListStore.totalModelList.find(m => m.name === studioStore.selectedModelName)?.icon || '',
)

let abortController: AbortController | null = null

/** 组装发给后端的上下文：当前会话全部消息，带图用户消息转 OpenAI 多模态 parts（图片在前文本在后） */
function buildContextMessages(): studioChatMessage[] {
    const messages: studioChatMessage[] = []
    for (const msg of studioStore.currentMessages) {
        if (msg.role === 'user') {
            if (!msg.content.trim() && !msg.images?.length) continue
            if (msg.images?.length) {
                const parts: studioContentPart[] = msg.images.map(img => (
                    {type: 'image_url', image_url: {url: img.dataUrl}}
                ))
                if (msg.content.trim()) parts.push({type: 'text', text: msg.content})
                messages.push({role: 'user', content: parts})
            } else {
                messages.push({role: 'user', content: msg.content})
            }
        } else if (msg.content.trim()) {
            // 跳过空回复（生成中的占位、失败的空消息）
            messages.push({role: 'assistant', content: msg.content})
        }
    }
    return messages
}

/** 发起一轮生成：先插入 assistant 占位，再流式写入增量 */
async function runGeneration() {
    const session = studioStore.currentSession
    if (!session || studioStore.isStreaming) return

    // 兜底持久化：确保每次成功发起生成时，当前所选模型必然落盘
    // （模型下拉的 change 事件在个别交互路径下可能漏触发，刷新后模型选择会回落）
    studioStore.persistModel()

    studioStore.addMessage({
        id: genStudioId(), role: 'assistant', content: '', reasoning: '', createTime: Date.now(),
    })
    studioStore.isStreaming = true
    const startTime = Date.now()
    abortController = new AbortController()

    try {
        await streamStudioChat(
            {
                model: studioStore.selectedModelName,
                messages: buildContextMessages(),
                enable_search: studioStore.enableSearch,
            },
            {
                onChunk: t => studioStore.appendToLastAssistant('content', t),
                onReasoning: t => studioStore.appendToLastAssistant('reasoning', t),
                onSearch: s => studioStore.updateLastAssistantSearch(s.query, s.status === 'start'),
                onUsage: u => studioStore.setLastAssistantUsage(u.promptTokens, u.completionTokens, Date.now() - startTime),
                onError: msg => studioStore.setLastAssistantError(msg),
            },
            abortController.signal,
        )
    } finally {
        studioStore.isStreaming = false
        abortController = null
        studioStore.flushSave()
    }
}

/** 发送用户消息（来自输入框 / 欢迎页建议卡片） */
function handleSend({text, images}: {text: string; images: studioImage[]}) {
    if (studioStore.isStreaming) return
    if (!studioStore.selectedModelName) {
        Message.warning('请在输入框上方选择模型')
        return
    }
    if (!studioStore.currentSession) studioStore.createSession()
    const session = studioStore.currentSession!
    session.modelName = studioStore.selectedModelName

    studioStore.addMessage({
        id: genStudioId(),
        role: 'user',
        content: text,
        images: images.length ? images : undefined,
        createTime: Date.now(),
    })
    void runGeneration()
}

/** 欢迎页建议卡片：点击直接作为消息发送 */
function sendPrompt(prompt: string) {
    handleSend({text: prompt, images: []})
}

/** 停止生成：中断请求，已生成的部分内容保留 */
function handleStop() {
    abortController?.abort()
}

/** 重新生成：移除最后一条回复后，基于同一上下文重发 */
async function handleRegenerate() {
    if (studioStore.isStreaming) return
    if (!studioStore.removeLastAssistant()) {
        Message.warning('没有可重新生成的回复')
        return
    }
    await runGeneration()
}
</script>

<style scoped>
.studio-page {
    display: flex;
    height: 100%;
    position: relative;
    background: var(--color-bg-layout);
}

.studio-aside {
    flex-shrink: 0;
    overflow: hidden;
    background: var(--color-white);
    transition: width var(--transition-base);
}

/* 桌面两栏：左侧面板与广场筛选栏共用令牌，中间自适应 */
.studio-aside.left {
    width: var(--layout-panel-aside);
    border-right: 1px solid var(--color-border);
}

.studio-aside.collapsed {
    width: 0;
    border: none;
}

.studio-center {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    position: relative;
    background:
        radial-gradient(circle at 50% -18%, var(--color-violet-lighter) 0, transparent 46%),
        var(--color-bg-layout);
}

/* 会话标题条：把折叠入口、当前模型、参数入口收进同一行，去掉悬浮补丁感 */
.studio-bar {
    flex-shrink: 0;
    height: 44px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    padding: 0 var(--space-5);
    background: var(--color-white);
    border-bottom: 1px solid var(--color-border);
}

.bar-left {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
}

.bar-icon-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 0 6px;
    height: 28px;
    border: none;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--color-text-secondary);
    font-family: inherit;
    font-size: var(--text-xs);
    cursor: pointer;
    white-space: nowrap;
    transition: color var(--transition-fast), background-color var(--transition-fast);
}

.bar-icon-btn:hover {
    color: var(--color-primary);
    background: var(--color-primary-lighter);
}

.bar-nav-label {
    display: none;
}

.bar-divider {
    width: 1px;
    height: 14px;
    background: var(--color-border);
    margin: 0 var(--space-1);
}

.bar-session {
    max-width: 360px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--text-sm);
    font-weight: var(--font-medium);
    color: var(--color-text);
}

.studio-main {
    flex: 1;
    min-height: 0;
}

.studio-mask {
    position: absolute;
    inset: 0;
    z-index: 20;
    background: var(--color-black);
    opacity: 0.32;
}

/* 中屏：会话侧栏收窄，给对话与输入区更多空间 */
@media (max-width: 1200px) {
    .studio-aside.left { width: var(--layout-panel-aside-compact); }
    .bar-session { max-width: 220px; }
}

/* 窄屏：会话侧栏改覆盖式抽屉，中间只留一条主内容列 */
@media (max-width: 768px) {
    .studio-aside {
        position: absolute;
        top: 0;
        bottom: 0;
        z-index: 25;
        width: min(84vw, 300px);
        box-shadow: var(--shadow-lg);
        transition: transform var(--transition-base);
    }

    .studio-aside.left { left: 0; }

    .studio-aside.left.collapsed {
        width: min(84vw, 300px);
        border: none;
        transform: translateX(-100%);
    }

    .studio-bar { padding: 0 var(--space-3); }
    .bar-divider,
    .bar-session { display: none; }
    .bar-nav-label { display: inline; }
}
</style>
