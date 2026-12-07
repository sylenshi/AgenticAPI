<!-- 工坊左侧会话侧边栏：新建 / 搜索 / 时间分组 / 切换 / 重命名 / 导出 / 删除 / 清空
     视觉：中性会话列表、单一选中态、按需操作菜单；窄屏抽屉带标题栏。 -->
<template>
    <div class="session-sidebar">
        <!-- 窄屏抽屉标题栏：桌面隐藏，close 由父级用于收起抽屉 -->
        <div class="drawer-head">
            <div class="drawer-head-left">
                <span class="drawer-title">会话</span>
                <span class="drawer-count">{{ studioStore.sessions.length }}</span>
            </div>
            <n-button quaternary size="tiny" title="关闭会话列表" aria-label="关闭会话列表" @click="emit('close')">
                <template #icon><CloseOutline/></template>
            </n-button>
        </div>

        <div class="sidebar-header">
            <n-button type="primary" block :disabled="studioStore.isStreaming"
                      @click="studioStore.createSession()">
                <template #icon><AddOutline/></template>
                新对话
            </n-button>
            <n-input v-model:value="keyword" placeholder="搜索标题或内容"
                     :input-props="{ 'aria-label': '搜索会话' }" clearable>
                <template #prefix><SearchOutline/></template>
            </n-input>
        </div>

        <div class="session-list">
            <div v-if="!filteredSessions.length" class="session-empty">
                {{ keyword.trim() ? '没有匹配的会话' : '暂无会话' }}
            </div>

            <section v-for="group in sessionGroups" :key="group.key" class="session-group">
                <div class="group-head">
                    <span class="group-name">{{ group.label }}</span>
                </div>

                <div v-for="session in group.items" :key="session.id"
                     class="session-item" :class="{active: session.id === studioStore.currentSessionId}"
                     @click="studioStore.switchSession(session.id)">
                    <button type="button" class="session-info"
                            :aria-current="session.id === studioStore.currentSessionId ? 'true' : undefined"
                            @click.stop="studioStore.switchSession(session.id)">
                        <span class="session-title" :title="session.title">{{ session.title }}</span>
                        <span class="session-meta">
                            <span class="session-model">{{ session.modelName || '未选择模型' }}</span>
                            <span class="session-time">{{ formatTime(session.updateTime) }}</span>
                        </span>
                    </button>
                    <n-dropdown trigger="click" :options="sessionOptions" @select="handleSessionAction($event, session)">
                        <n-button class="session-actions" quaternary size="tiny"
                                  :aria-label="`会话操作：${session.title}`" @click.stop>
                            <template #icon><EllipsisHorizontalOutline/></template>
                        </n-button>
                    </n-dropdown>
                </div>
            </section>
        </div>

        <div class="sidebar-footer">
            <n-button class="footer-clear" quaternary size="small" :disabled="!studioStore.sessions.length"
                      @click="handleClearAll">清空</n-button>
        </div>

        <!-- 重命名弹窗：Naive Modal + 明确确认/取消，非空时才关闭 -->
        <n-modal v-model:show="renameVisible" preset="card" title="重命名"
                 :style="{ width: '380px', maxWidth: 'calc(100vw - 32px)' }"
                 :mask-closable="false" @after-leave="renameValue = ''">
            <n-form :model="{title: renameValue}" label-placement="top" @keyup.enter="confirmRename">
                <n-form-item label="会话标题" required>
                    <n-input v-model:value="renameValue" placeholder="输入新的会话标题"/>
                </n-form-item>
                <div class="modal-actions">
                    <n-button @click="renameVisible = false">取消</n-button>
                    <n-button type="primary" @click="confirmRename">确定</n-button>
                </div>
            </n-form>
        </n-modal>
    </div>
</template>

<script setup lang="ts">
import {ref, computed, h} from 'vue'
import type {Component} from 'vue'
import {NButton, NDropdown, NForm, NFormItem, NIcon, NInput, NModal} from 'naive-ui'
import {AddOutline, CloseOutline, CreateOutline, DownloadOutline, EllipsisHorizontalOutline, SearchOutline, TrashOutline} from '@vicons/ionicons5'
import { Message } from '@/utils/message'
import {useStudioStore} from '@/stores/studio'
import {confirmDialog} from '@/utils/feedback'
import type {studioSession} from '@/types'

const emit = defineEmits<{ close: [] }>()
const studioStore = useStudioStore()

// 搜索关键字：匹配会话标题或任意消息内容（不区分大小写）
const keyword = ref('')
const filteredSessions = computed(() => {
    const kw = keyword.value.trim().toLowerCase()
    if (!kw) return studioStore.sessions
    return studioStore.sessions.filter(s =>
        s.title.toLowerCase().includes(kw) ||
        s.messages.some(m => m.content.toLowerCase().includes(kw)),
    )
})

interface sessionGroup {
    key: string
    label: string
    items: studioSession[]
}

/** 按 今天 / 昨天 / 更早 分组；搜索结果不分组，避免分组标题与命中项对不上 */
const sessionGroups = computed<sessionGroup[]>(() => {
    const list = filteredSessions.value
    if (!list.length) return []
    if (keyword.value.trim()) return [{key: 'search', label: '搜索结果', items: list}]

    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const todayMs = today.getTime()
    const yesterdayMs = todayMs - 86400000
    const todayItems: studioSession[] = []
    const yesterdayItems: studioSession[] = []
    const earlierItems: studioSession[] = []
    for (const session of list) {
        const t = session.updateTime
        if (t >= todayMs) todayItems.push(session)
        else if (t >= yesterdayMs) yesterdayItems.push(session)
        else earlierItems.push(session)
    }
    const groups: sessionGroup[] = [
        {key: 'today', label: '今天', items: todayItems},
        {key: 'yesterday', label: '昨天', items: yesterdayItems},
        {key: 'earlier', label: '更早', items: earlierItems},
    ]
    return groups.filter(group => group.items.length > 0)
})

function formatTime(timestamp: number): string {
    const d = new Date(timestamp)
    const pad = (n: number) => String(n).padStart(2, '0')
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    if (timestamp >= today.getTime()) return `${pad(d.getHours())}:${pad(d.getMinutes())}`
    if (timestamp >= today.getTime() - 86400000) return '昨天'
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const menuIcon = (icon: Component) => () => h(NIcon, {size: 16, component: icon})
const sessionOptions = [
    {label: '重命名', key: 'rename', icon: menuIcon(CreateOutline)},
    {label: '导出 Markdown', key: 'export', icon: menuIcon(DownloadOutline)},
    {type: 'divider' as const, key: 'divider'},
    {label: '删除', key: 'delete', icon: menuIcon(TrashOutline)},
]

function handleSessionAction(key: string, session: studioSession) {
    if (key === 'rename') openRename(session)
    else if (key === 'export') handleExport(session)
    else if (key === 'delete') void handleDelete(session)
}

/** ═══════════ 重命名：小弹窗 + 校验非空 ═══════════ */
const renameVisible = ref(false)
const renameValue = ref('')
const renameTarget = ref<studioSession | null>(null)

function openRename(session: studioSession) {
    renameTarget.value = session
    renameValue.value = session.title
    renameVisible.value = true
}

// 空标题阻止关闭；成功时同步更新列表并关闭弹窗
function confirmRename(): boolean {
    const value = renameValue.value.trim()
    if (!value) {
        Message.warning('标题不能为空')
        return false
    }
    if (renameTarget.value) studioStore.renameSession(renameTarget.value.id, value)
    renameValue.value = ''
    renameVisible.value = false
    return true
}

async function handleDelete(session: studioSession) {
    const confirmed = await confirmDialog(`确定删除会话「${session.title}」吗？`, '删除会话', '删除', true)
    if (!confirmed) return
    studioStore.deleteSession(session.id)
    Message.success('会话已删除')
}

async function handleClearAll() {
    const confirmed = await confirmDialog('确定清空全部会话吗？该操作不可恢复', '清空会话', '清空', true)
    if (!confirmed) return
    studioStore.clearAllSessions()
    Message.success('已清空全部会话')
}

/** 导出会话为 Markdown 文件（本地生成，不请求后端） */
function handleExport(session: studioSession) {
    const lines = [`# ${session.title}`, '']
    for (const msg of session.messages) {
        if (msg.role === 'user') {
            lines.push(`## 用户`, '', msg.content, '')
            if (msg.images?.length) {
                lines.push(`（附图 ${msg.images.length} 张）`, '')
            }
        } else {
            if (msg.reasoning) {
                lines.push('<details><summary>思维过程</summary>', '', msg.reasoning, '', '</details>', '')
            }
            lines.push(`## 助手`, '', msg.content, '')
        }
    }
    const blob = new Blob([lines.join('\n')], {type: 'text/markdown;charset=utf-8'})
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${session.title.replace(/[\\/:*?"<>|]/g, '_')}.md`
    a.click()
    URL.revokeObjectURL(url)
}
</script>

<style scoped>
.session-sidebar {
    display: flex;
    flex-direction: column;
    height: 100%;
    background: var(--color-white);
}

/* ── 窄屏抽屉标题栏：桌面隐藏 ── */
.drawer-head {
    display: none;
}

.drawer-head-left {
    display: flex;
    align-items: center;
    gap: var(--space-2);
}

.drawer-title {
    font-size: var(--text-sm);
    font-weight: var(--font-semibold);
    color: var(--color-text);
}

.drawer-count {
    font-family: var(--font-mono);
    font-size: var(--text-xs);
    color: var(--color-text-muted);
    font-variant-numeric: tabular-nums;
}

.modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
    margin-top: var(--space-3);
}

/* ── 头部浅底区 ── */
.sidebar-header {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-3);
    background: var(--color-white);
    border-bottom: 1px solid var(--color-border);
}

/* ── 分组列表 ── */
.session-list {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: var(--space-2);
}

.session-empty {
    padding: var(--space-6) 0;
    text-align: center;
    color: var(--color-text-muted);
    font-size: var(--text-sm);
}

.session-group + .session-group {
    margin-top: var(--space-2);
    padding-top: var(--space-2);
    border-top: 1px solid var(--color-border);
}

.group-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 26px;
    padding: 0 var(--space-2);
}

.group-name {
    font-size: var(--text-xs);
    font-weight: var(--font-medium);
    letter-spacing: 0.6px;
    color: var(--color-text-secondary);
}

/* 会话标题与次级信息共用左缘；操作菜单固定占位，悬停时不挤压标题。 */
.session-item {
    display: flex;
    align-items: center;
    min-height: 64px;
    margin-bottom: var(--space-1);
    padding-right: var(--space-2);
    border-radius: var(--radius-lg);
    overflow: hidden;
    cursor: pointer;
    transition: background-color var(--transition-fast);
}

.session-item:hover {
    background: var(--color-gray-50);
}

.session-item.active {
    background: var(--color-gray-100);
}

.session-info {
    flex: 1;
    border: 0;
    background: transparent;
    cursor: pointer;
    text-align: left;
    min-width: 0;
    padding: var(--space-3);
    font-family: inherit;
}

.session-info:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: -2px;
}

.session-title {
    display: block;
    font-size: var(--text-sm);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--color-text);
}

.session-item.active .session-title {
    color: var(--color-text);
    font-weight: var(--font-medium);
}

.session-meta {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    margin-top: 4px;
}

.session-model {
    min-width: 0;
    font-size: var(--text-xs);
    color: var(--color-text-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.session-time {
    flex-shrink: 0;
    margin-left: auto;
    font-family: var(--font-mono);
    font-size: var(--text-2xs);
    color: var(--color-text-muted);
    font-variant-numeric: tabular-nums;
}

.session-actions {
    flex-shrink: 0;
    opacity: 0;
    color: var(--color-text-muted);
}

.session-item:hover .session-actions,
.session-item:focus-within .session-actions {
    opacity: 1;
}

@media (hover: none) {
    .session-actions { opacity: 1; }
}

/* 底部只保留清空入口。 */
.sidebar-footer {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    flex-shrink: 0;
    height: 40px;
    padding: 0 var(--space-3);
    background: var(--color-white);
    border-top: 1px solid var(--color-border);
}

.footer-clear {
    padding: 4px 0;
    border: none;
    background: transparent;
    color: var(--color-text-muted);
    font-family: inherit;
    font-size: var(--text-xs);
    cursor: pointer;
    transition: color var(--transition-fast);
}

.footer-clear:hover:not(:disabled) {
    color: var(--color-error);
}

.footer-clear:disabled {
    opacity: 0.5;
    cursor: not-allowed;
}

@media (max-width: 768px) {
    .drawer-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-shrink: 0;
        height: 44px;
        padding: 0 var(--space-4);
        border-bottom: 1px solid var(--color-border);
    }
}
</style>
