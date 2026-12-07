<!-- 站点维护 Agent 对话页（仅管理员）：对话窗口（复用工坊消息组件）+ 右侧合并面板（会话/设置/帮助） -->
<template>
  <div class="agent-page">
    <!-- 对话窗口（主区） -->
    <section class="agent-chat">
      <template v-if="agentStore.currentSession">
        <header class="chat-header">
          <div class="chat-title">
            <div class="session-heading">
              <p class="page-head-desc">维护 Agent</p>
              <h3>{{ agentStore.currentSession.title }}</h3>
            </div>
          </div>
          <div class="chat-header-actions">
            <n-tooltip placement="top">
              <template #trigger>
                <n-button size="small" :loading="exporting" @click="exportSession()">
                  <template #icon><DownloadOutline/></template>
                  导出会话
                </n-button>
              </template>
              导出当前会话记录（Markdown，含工具调用与审批轨迹），任务执行中也可导出
            </n-tooltip>
            <n-select :value="agentStore.currentModel" size="small"
                      class="model-select" placeholder="切换驱动模型（下一轮生效）"
                      :disabled="busy"
                      :options="availableModels.map(model => ({ label: model.name, value: model.name }))"
                      @update:value="(value: string) => agentStore.patchSession({modelName: value})">
            </n-select>
          </div>
        </header>

        <!-- 有会话但还没有消息：给引导空态，会话区不再整块留白 -->
        <ChatMessages v-if="agentStore.messages.length" :messages="agentStore.messages"
                      :is-streaming="agentStore.isStreaming" :show-regenerate="false" class="agent-messages"
                      @approve-tool="onApprove"/>
        <div v-else class="chat-empty chat-empty-session">
          <HardwareChipOutline class="empty-icon"/>
          <h3>新会话已就绪</h3>
          <p>在下方描述运维目标，例如「检查启用渠道的可用性并汇总结果」。</p>
        </div>
        <!-- 护栏叫停后的断点续跑入口（Agent 已输出小结，一键以预置指令继续） -->
        <div v-if="continueOffer" class="continue-bar">
          <span class="continue-text">
            {{ agentStore.pausedReason === 'cost_limit' ? '任务已达成本上限，Agent 已小结收尾' : '任务已达轮数上限，Agent 已小结收尾' }}
          </span>
          <n-button type="primary" size="small" @click="continueTask">继续任务</n-button>
        </div>
        <div class="chat-composer">
          <AgentInput ref="inputRef" :is-streaming="busy"
                      @send="onSend" @stop="agentStore.stop()"/>
        </div>
      </template>

      <!-- 无会话时的空态引导 -->
      <div v-else class="chat-empty">
        <HardwareChipOutline class="empty-icon"/>
        <h3>站点维护 Agent</h3>
        <p>用一句话完成复合运维：测渠道、巡检模型、查额度水位、统计并清理数据表。<br>
          写操作是否需要你确认由右侧「审批档位」决定，删除类高危操作默认必弹。</p>
        <n-button type="primary" @click="agentStore.createSession()">开始新会话</n-button>
      </div>
    </section>

    <!-- 右栏：会话 / 设置 / 说明（原左栏会话栏合并至此，整页保持三列：导航 + 对话 + 本面板） -->
    <aside class="agent-panel" aria-label="维护 Agent 工作区设置">
      <div class="panel-section sessions-panel">
        <div class="session-section-head">
          <div class="panel-title">会话</div>
          <n-button type="primary" secondary size="small" aria-label="新建会话" @click="agentStore.createSession()">
            <template #icon><AddOutline/></template>
            新建
          </n-button>
        </div>
        <!-- 列表直接融入侧栏，不再增加内层边框。 -->
        <div class="session-list-scroll">
          <div v-if="loading" class="session-empty" role="status">正在加载会话</div>
          <div v-else class="session-list">
            <div v-for="s in agentStore.sessions" :key="s.sessionId"
                 class="session-item" :class="{active: s.sessionId === agentStore.currentSessionId}">
              <button type="button" class="session-title"
                      :aria-current="s.sessionId === agentStore.currentSessionId ? 'true' : undefined"
                      :title="s.title" @click="agentStore.selectSession(s.sessionId)">
                <ChatbubbleOutline class="session-icon" aria-hidden="true"/>
                <span class="session-title-text">{{ s.title }}</span>
                <span v-if="s.running" class="running-dot" title="任务执行中"></span>
              </button>
              <n-dropdown trigger="click" :options="sessionMenuOptions" @select="(key: string) => handleSessionAction(key, s.sessionId)">
                <n-button quaternary size="tiny" class="session-menu" :aria-label="`会话操作 ${s.title}`">
                  <template #icon><EllipsisHorizontalOutline/></template>
                </n-button>
              </n-dropdown>
            </div>
            <div v-if="!agentStore.sessions.length && !loading" class="session-empty">
              暂无会话，点击上方新建
            </div>
          </div>
        </div>
        <div class="session-section-footer">
          <n-button quaternary size="tiny" :disabled="loading || !agentStore.sessions.length" @click="confirmClear">
            <template #icon><TrashOutline/></template>
            清空
          </n-button>
        </div>
      </div>

      <div class="panel-section approval-panel">
        <div class="panel-title">审批档位</div>
        <n-select :value="agentStore.currentSession?.approvalMode || 'confirm_all'" size="small" :input-props="{ 'aria-label': '审批档位' }"
                  :options="approvalModeOptions"
                  @update:value="(value: string) => agentStore.patchSession({approvalMode: value})">
        </n-select>
        <div class="panel-desc approval-mode-desc">{{ approvalModeDesc }}</div>
      </div>

      <div class="panel-section">
        <div class="panel-title">上下文水位</div>
        <template v-if="contextLength">
          <n-progress :percentage="contextPercent * 100" size="small" :show-indicator="false" :status="contextStatus"/>
          <div class="context-text">
            {{ formatTokens(agentStore.contextTokens || 0) }} / {{ formatTokens(contextLength) }} tokens
            （{{ Math.round(contextPercent * 100) }}%）
          </div>
        </template>
        <div v-else class="panel-desc">当前驱动模型未配置上下文窗口长度，暂无水位读数</div>
      </div>

      <div class="panel-section">
        <div class="panel-title">提示</div>
        <div class="help-actions">
          <n-button size="small" @click="usageVisible = true">
            <template #icon><BulbOutline/></template>
            使用提示
          </n-button>
          <n-button size="small" @click="safetyVisible = true">
            <template #icon><ShieldCheckmarkOutline/></template>
            安全说明
          </n-button>
        </div>
      </div>
    </aside>

    <!-- 使用提示 / 安全提示弹窗（markdown 渲染） -->
    <n-modal v-model:show="usageVisible" preset="card" title="使用提示"
             :style="{ width: '560px', maxWidth: 'calc(100vw - 32px)' }">
      <div class="help-md" v-html="usageHtml"></div>
    </n-modal>
    <n-modal v-model:show="safetyVisible" preset="card" title="安全提示"
             :style="{ width: '560px', maxWidth: 'calc(100vw - 32px)' }">
      <div class="help-md" v-html="safetyHtml"></div>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import {computed, h, onBeforeUnmount, onMounted, ref} from 'vue'
import type {Component} from 'vue'
import {NButton, NDropdown, NIcon, NModal, NProgress, NSelect, NTooltip} from 'naive-ui'
import {
  AddOutline,
  BulbOutline,
  ChatbubbleOutline,
  DownloadOutline,
  EllipsisHorizontalOutline,
  HardwareChipOutline,
  ShieldCheckmarkOutline,
  TrashOutline,
} from '@vicons/ionicons5'
import { Message } from '@/utils/message'
import MarkdownIt from 'markdown-it'
import ChatMessages from '@/components/studio/ChatMessages.vue'
import AgentInput from '@/components/agent/AgentInput.vue'
import {useAgentStore} from '@/stores/agent'
import {useModelListStore} from '@/stores/modelList'
import {exportAgentSession} from '@/api/agent'
import {getErrorMessage} from '@/api/request'
import {confirmDialog} from '@/utils/feedback'

const agentStore = useAgentStore()
const modelListStore = useModelListStore()
const loading = ref(false)
/** 会话导出进行中（导出当前会话记录为 Markdown 下载） */
const exporting = ref(false)
const menuIcon = (icon: Component) => () => h(NIcon, {size: 16, component: icon})
const sessionMenuOptions = computed(() => [
  {label: '导出会话', key: 'export', disabled: exporting.value, icon: menuIcon(DownloadOutline)},
  {label: '删除会话', key: 'delete', icon: menuIcon(TrashOutline)},
])

function handleSessionAction(key: string, sessionId: number) {
  if (key === 'export') exportSession(sessionId)
  if (key === 'delete') confirmRemove(sessionId)
}
/** 使用提示 / 安全提示弹窗开关 */
const usageVisible = ref(false)
const safetyVisible = ref(false)
/** 输入框组件引用（发送确认成功后才清空输入，失败保留便于重试） */
const inputRef = ref<InstanceType<typeof AgentInput>>()

// 帮助弹窗内容（markdown）：html:false 转义原文标签防 XSS，与工坊消息渲染同一配置
const md = new MarkdownIt({breaks: true})
const usageHtml = md.render(`
### 对话与计费
- **大脑模型**：由当前会话选定的模型驱动，每次调用按站点定价计入**你的管理员余额**（免费模型不扣费）；调用流水可在「监控面板 → 调用日志」按关键字 *维护Agent* 对账
- **随时换脑**：右上角选择器可切换站内任意启用模型，**下一轮生效**，上下文不丢失
- **成本护栏**：一条指令触发的完整任务累计费用达到「设置页 → 单任务成本上限」（默认 2 元）后，Agent 自动小结收尾，对话下方出现**继续任务**按钮，一键接着跑（轮数、成本均按任务重新计算）

### 怎么下达任务
- 一句话描述目标即可，无需拆步骤：\`出一份巡检报告\`、\`测一遍所有渠道\`、\`统计 logs 表占用并清理 90 天前的日志\`
- 复合任务它会自己规划多步：\`检查所有模型可用性，然后告诉我哪些渠道有问题\`
- **模型发现**：让它拉上游模型清单对照差集（\`看看火山方舟上游还有哪些模型可以接入\`）；上游没有清单接口时，它会逐名试拨验证候选模型；上游凭证到期，把新密钥发到对话里让它轮换即可

### 内置技能（SOP）
- 已内置六个运维 SOP：**站点巡检 / 数据治理 / 渠道排障 / 额度水位研判 / 新模型上线 / 故障复盘**，自然语言即可触发
- **教它新技能**：口述内容让它保存（"记住一个叫 xxx 的技能：……"）；保存前会弹审批卡展示完整草稿

### 数据治理（沙箱连库）
- 数据统计 / 清理由它在**容器沙箱**内跑数据库脚本完成（技能：data-governance）；先统计与预览，你确认后才分批删除
- 大数据全量导出沙箱拿不出来（输出上限 64KB），需要时登服务器用 mysqldump
`)
const safetyHtml = md.render(`
### 操作确认（共 25 个白名单工具）
| 类型 | 范围 | 执行方式 |
| --- | --- | --- |
| **只读**（15 个） | 巡检 / 统计 / 拨测 / 查询 / 上游模型发现 | 直接执行，不打扰 |
| **普通写**（3 个） | 修改渠道 / 模型配置、保存技能 | 按审批档位确认或直行 |
| **关键操作**（7 个） | 删除渠道 / 模型 / 技能、新增渠道 / 模型、沙箱命令、密钥轮换 | 默认必弹确认卡 |

### 审批档位（右侧面板可切换）
- **需要审批**（默认）：所有写操作都弹审批卡
- **部分审批**：仅关键操作（删除、新增渠道/模型、沙箱命令）弹卡，普通配置修改直行
- **完全权限**：全部直接执行（风险自担，审计照常）

### 硬性护栏
- 删除渠道 / 模型 / 技能每会话**最多 10 次**、沙箱命令每会话**最多 30 次**（任何档位都生效）；审批卡片 **300 秒**未操作自动按拒绝处理
- 删除渠道 / 模型走**两段式**：先预览影响 → 你批准后才真删
- 单任务上限 40 轮工具调用、成本达到设置页上限（默认 2 元）自动小结收尾，可一键继续

### 密钥与审计
- 渠道密钥**全程递归脱敏**：界面与对话记录只显示掩码（如 \`sk-1****wxyz\`），密钥仅存于渠道配置本体，日志 / 消息 / 审计全掩码；需要密钥的上游操作由后端代持密钥执行，密钥不进入对话上下文
- **双轨留痕**：每次工具调用（参数 + 结果摘要）与每次审批决定（批准 / 拒绝 / 超时）均写入审计日志，可在「监控面板 → 调用日志」按管理员筛选追溯
- 宿主机侧没有 shell 与通用文件访问；唯一例外是容器沙箱 \`sandbox_exec\`（隔离加固，数据库凭证以环境变量注入，输出经脱敏）
`)

/** 模型选择器数据：站内启用中的出站模型（管理员 vip 全量可用） */
const availableModels = computed(() =>
    (modelListStore.totalModelList || []).filter(m => (m as any).status !== 0))

const approvalModeOptions = [
  {label: '需要审批', value: 'confirm_all'},
  {label: '部分审批', value: 'confirm_critical'},
  {label: '完全权限', value: 'full'},
]

/** ═══════════ 审批档位（三档位 × 只读/普通写/关键操作查表）═══════════ */
const approvalModeDesc = computed(() => ({
  confirm_all: '需要审批：所有写操作（含沙箱命令）都弹审批卡',
  confirm_critical: '部分审批：仅关键操作（删除、新增渠道/模型、沙箱命令）弹卡，普通配置修改直行',
  full: '完全权限：全部直接执行，无需确认（删除与沙箱命令仍受每会话次数上限约束）',
}[agentStore.currentSession?.approvalMode || 'confirm_all']))

/** ═══════════ 任务占用（本地订阅中，或该会话服务端有任务在跑）═══════════ */
const busy = computed(() => agentStore.isStreaming || !!agentStore.currentSession?.running)

/** ═══════════ 护栏叫停后的断点续跑 ═══════════ */
const continueOffer = computed(() => !!agentStore.pausedReason && !agentStore.isStreaming)
function continueTask() {
  agentStore.send('继续执行未完成的任务，从上次小结中的"建议的续作步骤"接着做。')
}

/** ═══════════ 上下文水位（17.1：窗口上限 × 最近一轮 prompt_tokens）═══════════ */
const currentModelInfo = computed(() =>
    availableModels.value.find(m => m.name === agentStore.currentModel))
const contextLength = computed(() => (currentModelInfo.value as any)?.contextLength || 0)
const contextPercent = computed(() => {
  const used = agentStore.contextTokens || 0
  return contextLength.value > 0 ? Math.min(1, used / contextLength.value) : 0
})
const contextStatus = computed<'error' | 'warning' | 'success'>(() => {
  if (contextPercent.value >= 0.9) return 'error'
  if (contextPercent.value >= 0.7) return 'warning'
  return 'success'
})
/** token 读数千分位（无读数时显示 0） */
function formatTokens(n: number): string {
  return Math.round(n || 0).toLocaleString()
}

onMounted(async () => {
  loading.value = true
  await agentStore.loadSessions()
  // 默认选中最近会话（没有则不自动创建，展示空态引导）
  const first = agentStore.sessions[0]
  if (first) {
    await agentStore.selectSession(first.sessionId)
  }
  loading.value = false
})

// 离开页面只断开事件订阅，服务端任务继续跑；重进经 running 标记自动续订
onBeforeUnmount(() => {
  agentStore.disconnect()
})

/** 发送：send 返回 true（任务已在服务端启动）才清空输入框，失败保留原文便于重试 */
async function onSend(text: string) {
  const ok = await agentStore.send(text)
  if (ok) inputRef.value?.clear()
}

async function onApprove(payload: { approvalId: string; approved: boolean }) {
  const ok = await agentStore.approve(payload.approvalId, payload.approved)
  if (!ok) return  // 提交失败时 store 已弹错误提示，这里不再误报成功
  Message[payload.approved ? 'success' : 'info'](
      payload.approved ? '已批准，工具继续执行' : '已拒绝本次操作')
}

async function confirmRemove(sessionId: number) {
  // 后端删除前会先停止执行中的任务（防孤儿消息）；running 时在弹窗文案中明确提示
  const target = agentStore.sessions.find(s => s.sessionId === sessionId)
  const runningNote = target?.running ? '（该会话的执行中任务将被自动停止）' : ''
  const ok = await confirmDialog(
      `删除该会话将联动删除全部消息记录${runningNote}，不可恢复。`, '删除会话', '删除', true)
  if (ok) agentStore.removeSession(sessionId)
}

/** 一键清空：任一会话有任务在执行时，弹窗文案注明任务将被自动停止 */
async function confirmClear() {
  if (!agentStore.sessions.length) {
    Message.info('当前没有可清空的会话')
    return
  }
  const runningCount = agentStore.sessions.filter(s => s.running).length
  const ok = await confirmDialog(
      `将删除全部 ${agentStore.sessions.length} 个会话及所有消息记录`
      + (runningCount ? `（${runningCount} 个执行中任务将被自动停止）` : '')
      + '，不可恢复。', '清空会话', '清空', true)
  if (ok) await agentStore.clearSessions()
}

/** ═══════════ 导出当前会话记录（Markdown：正文/工具调用/结果/审批轨迹，排查与归档用）═══════════ */
async function exportSession(sessionId = agentStore.currentSessionId) {
  if (!sessionId || exporting.value) return
  exporting.value = true
  try {
    const res = await exportAgentSession(sessionId)
    const {filename, content} = res.data
    const blob = new Blob([content], {type: 'text/markdown;charset=utf-8'})
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename || `维护Agent会话-${sessionId}.md`
    a.click()
    URL.revokeObjectURL(url)
    Message.success('会话记录已导出')
  } catch (err) {
    Message.error(getErrorMessage(err, '会话导出失败'))
  } finally {
    exporting.value = false
  }
}
</script>

<style scoped>
.agent-page {
  display: flex;
  gap: var(--space-4);
  background: var(--color-workspace);
  height: calc(100vh - var(--layout-header-height));
  padding: var(--space-4);
  box-sizing: border-box;
  min-width: 0;
}

/* ── 会话列表（右栏卡片内）：固定条目高度 + 滚轮容器，恰好露出最近 3 条，更早的滚动查找 ── */
.session-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-4);
}

.session-section-head .panel-title {
  margin: 0;
}

.session-list-scroll {
  margin: 0 var(--space-2) var(--space-2);
  max-height: calc(44px * 3 + 4px * 2);
  overflow-y: auto;
}

.session-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.session-item {
  position: relative;
  height: 44px;
  flex-shrink: 0;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  padding: 0 var(--space-2) 0 var(--space-3);
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  cursor: pointer;
  transition: all var(--transition-fast);
}

/* 会话列表项的任务执行中标记（running） */
.running-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--color-success);
  flex-shrink: 0;
  animation: running-pulse 1.2s ease-in-out infinite;
}

@keyframes running-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}

.session-item:hover {
  background: var(--color-bg-subtle);
}

.session-item.active {
  background: var(--color-primary-lighter);
}

.session-title {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
  font-size: var(--text-sm);
  color: var(--color-text);
}

.session-title-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.session-icon {
  width: 15px;
  height: 15px;
  flex-shrink: 0;
  color: var(--color-text-muted);
}

.session-item.active .session-title,
.session-item.active .session-icon {
  color: var(--color-primary);
}

.session-menu {
  flex-shrink: 0;
  color: var(--color-text-muted);
}

.session-section-footer {
  display: flex;
  align-items: center;
  min-height: 44px;
  padding: 0 var(--space-3);
  border-top: 1px solid var(--color-border-subtle);
  color: var(--color-text-muted);
}

.session-title:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: -2px;
  border-radius: var(--radius-md);
}

.session-empty {
  font-size: var(--text-xs);
  color: var(--color-text-muted);
  text-align: center;
  padding: var(--space-4) 0;
}

/* ── 中栏：对话窗口 ── */
.agent-chat {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: var(--color-white);
  overflow: hidden;
  padding: 0;
  border: 1px solid var(--color-panel-border);
  border-radius: var(--radius-panel);
  min-height: 0;
}

.chat-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-4) var(--space-5);
  background: var(--color-white);
  border-bottom: 1px solid var(--color-panel-border);
}

/* 头部右侧操作区：导出会话 + 模型选择器（导出不随任务占用禁用，执行中恰是排查导出场景） */
.chat-header-actions {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    flex-shrink: 0;
}

.model-select {
    width: 210px;
}


.chat-title {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
}

.chat-title h3 {
  margin: 0;
  font-size: var(--text-base);
  font-weight: var(--font-semibold);
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chat-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  color: var(--color-text-secondary);
  text-align: center;
  padding: var(--space-5);
}

.chat-empty h3 {
  margin: 0;
  font-size: var(--text-lg);
  color: var(--color-text);
}

.chat-empty p {
  margin: 0;
  font-size: var(--text-sm);
  line-height: 1.9;
}

.empty-icon {
  flex: none;
  width: 44px;
  height: 44px;
  color: var(--color-primary-light);
}

/* ── 右栏：设置面板 ── */
.agent-panel {
  width: 268px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 0;
  overflow-y: auto;
  align-self: flex-start;
  max-height: 100%;
  box-sizing: border-box;
  background: var(--color-white);
  border: 1px solid var(--color-panel-border);
  border-radius: var(--radius-panel);
}

.panel-section {
  padding: var(--space-4);
}

.sessions-panel {
  padding: 0;
}

.panel-section + .panel-section {
  border-top: 1px solid var(--color-border);
}

/* 工作区内直接阅读回复，工具状态与审批仍保留各自的语义样式。 */
.agent-messages {
  flex: 1;
}

.agent-messages :deep(.assistant-bubble) {
  border: 0;
  border-radius: 0;
  box-shadow: none;
  padding: 0;
  background: transparent;
}

.agent-messages :deep(.messages-inner) {
  width: calc(100% - 48px);
  max-width: 900px;
  padding: 0;
}

.agent-messages :deep(.message-footer) {
  border-top: 0;
  padding-top: var(--space-1);
}

.agent-messages :deep(.assistant-agent-icon) {
  color: var(--color-primary);
  background: var(--color-primary-lighter);
}

.chat-composer {
  padding: var(--space-4) var(--space-5);
  border-top: 1px solid var(--color-border-subtle);
  background: var(--color-bg-subtle);
}

.approval-panel {
  background: var(--color-white);
  border-color: var(--color-panel-border);
}

.session-heading {
  min-width: 0;
}

.session-heading .page-head-desc {
  font-size: var(--text-xs);
}

.panel-title {
  font-size: var(--text-sm);
  font-weight: var(--font-semibold);
  color: var(--color-text);
  margin-bottom: var(--space-3);
}

.panel-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--space-2) 0;
}

.panel-row + .panel-row {
  border-top: 1px solid var(--color-gray-100);
}

.panel-label {
  display: flex;
  flex-direction: column;
  gap: 1px;
  font-size: var(--text-sm);
  color: var(--color-text);
}

.panel-desc {
  font-size: 11px;
  color: var(--color-text-muted);
}

/* 审批档位说明：独占一行，与下拉拉开 6px 间距 */
.approval-mode-desc {
  margin-top: 6px;
  line-height: 1.5;
}

/* 上下文水位读数行：进度条下方的已用/上限明细 */
.context-text {
  margin-top: 4px;
  font-size: 11px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
}

/* ── 断点续跑入口条：护栏叫停后出现在输入框上方 ── */
.continue-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  padding: 8px 12px;
  border: 1px solid var(--color-warning);
  border-radius: var(--radius-md);
  background: var(--color-warning-light);
}

.continue-text {
  font-size: var(--text-xs);
  color: var(--color-text-secondary);
}

.help-actions {
  display: flex;
  flex-direction: row;
  gap: var(--space-2);
}

/* 两个按钮各占一半宽，恒一行排布（子组件根元素继承本组件 scope 属性） */
.help-actions > * {
  flex: 1 1 0;
  min-width: 0;
}

/* 帮助弹窗 markdown 渲染（v-html 内容不吃 scoped，需 :deep 穿透） */
.help-md {
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
  line-height: 1.8;
}

.help-md :deep(h3) {
  font-size: var(--text-sm);
  font-weight: var(--font-semibold);
  color: var(--color-text);
  margin: var(--space-4) 0 var(--space-2);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-lg);
  background: var(--color-panel-tint);
}

.help-md :deep(h3:first-child) {
  margin-top: 2px;
}

.help-md :deep(ul) {
  margin: 4px 0;
  padding-left: 1.3em;
  list-style: disc;
}

.help-md :deep(li) {
  margin: 4px 0;
}

.help-md :deep(code) {
  font-family: var(--font-mono);
  font-size: 12px;
  background: var(--color-gray-100);
  border-radius: var(--radius-sm);
  padding: 1px 5px;
}

.help-md :deep(strong) {
  color: var(--color-text);
}

.help-md :deep(em) {
  color: var(--color-text);
  font-style: normal;
  border-bottom: 1px dashed var(--color-border);
}

.help-md :deep(table) {
  border-collapse: collapse;
  margin: 8px 0;
  width: 100%;
}

.help-md :deep(th),
.help-md :deep(td) {
  border: 1px solid var(--color-border);
  padding: 5px 8px;
  font-size: 12px;
  text-align: left;
}

.help-md :deep(th) {
  background: var(--color-gray-100);
  color: var(--color-text);
  font-weight: var(--font-medium);
}

@media (max-width: 768px) {
    .agent-page { padding: var(--space-2); }

    .chat-header,
    .chat-composer { padding: var(--space-3); }

    .agent-messages :deep(.messages-inner) { width: calc(100% - 24px); }

    .chat-header {
        flex-wrap: wrap;
    }

    .chat-header-actions {
        width: 100%;
        flex-wrap: wrap;
    }

    .model-select {
        width: 100%;
    }
}

/* 窄屏：右侧合并面板整体收起，对话区独占（简单响应式） */
@media (max-width: 1100px) {
  .agent-panel { display: none; }
}
</style>
