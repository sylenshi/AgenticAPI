# Naive UI 迁移第 5 期

> 状态：已完成
>
> 方向：浅色专业控制台
>
> 日期：2026-12-06

## 本期目标

将模型工坊、监控面板和站点维护 Agent 迁移到 Naive UI，统一实时对话、数据监控与审批交互的视觉和可访问性行为，同时保持现有路由、权限、Pinia 状态结构、API/SSE、后端契约、静态资源和数据库行为不变。

本期继续保留 Arco 全局注册、中文 Provider、`arco-overrides.css` 和双库焦点规则，相关清理留到第 6 期。

## 交付内容

### 1. 公共主题与共用组件

- 在 `frontend/src/theme/naive.ts` 增加 Progress、DatePicker 主题覆写，复用现有品牌色、控件高度、圆角和面板样式。
- `frontend/src/components/studio/ChatMessages.vue`：
  - `a-image/a-button/icon-*` 替换为 `NImage/NButton` 与显式 Ionicons 5 图标。
  - 保留 Markdown、代码复制、思维链折叠、搜索状态、用量、错误、自动吸底和审批事件。
- `frontend/src/components/agent/ApprovalCard.vue`：
  - 风险与终态标签迁移为 `NTag`，操作迁移为 `NButton`。
  - 保留 300 秒倒计时、防连点、批准/拒绝语义和终态复位。

### 2. 模型工坊

涉及 `frontend/src/views/studio/index.vue`、`SessionSidebar.vue`、`ComposerMeta.vue`、`ChatInput.vue`。

- 按钮、输入、Select、Tooltip、Modal/Form 和图标迁移为 Naive UI 与显式图标组件。
- 模型下拉使用分组 `options` 与 `render-label`，保留免费/VIP 分组、模型图标、无效模型回落和上下文提示。
- 修复 Naive Select `v-model` 与额外 `@update:value` 并存时模型选择未写回 Pinia 的问题，改为显式 `handleModelChange()` 后再持久化，并新增回归测试。
- 会话重命名弹窗使用 `NModal` 与明确确认/取消按钮；纯空白标题会提示且不关闭，非空标题支持 Enter 提交。
- 保留原生 textarea 的输入法保护、自适应高度、图片选择/粘贴/拖入、最多 3 张且单张不超过 1MB、发送/停止/重新生成行为。
- 保留 `runGeneration()`、`streamStudioChat()` 调用方式、AbortController 和 store 写入逻辑。

### 3. 监控面板

涉及 `frontend/src/views/monitor/index.vue`、`frontend/src/components/monitor/LineChart.vue`。

- Tabs、Input、Select、DatePicker、Checkbox、DataTable、Pagination、Drawer、Descriptions、Empty、Spin、Tag 迁移为 Naive UI。
- 表格列改为 `DataTableColumns`，自定义列使用 render 函数，保留固定列、横向滚动、加载态、分页和管理员动态“用户”列。
- 日期范围使用时间戳，最终仍按 `YYYY-MM-DD HH:mm:ss` 传给现有 API。
- 分页前缀使用 Naive 的 `itemCount`。
- 保留 `loadedTabs` 懒加载、筛选重置页码、日志/对话请求参数、统计刷新和 `buildSeries()`。
- `LineChart.vue` 继续使用 ECharts，仅更新配色注释，保留 renderer 能力和现有色板。
- 详情抽屉保留 Escape、遮罩关闭和焦点归还；稳定状态下 390px 宽度为 358px。

### 4. 站点维护 Agent

涉及 `frontend/src/views/Dashboard/AgentChat.vue`、`frontend/src/components/agent/AgentInput.vue`。

- 按钮、Select、Tooltip、Progress、Modal 和图标迁移为 Naive UI。
- 上下文水位从 0–1 转换为 Naive Progress 的 0–100，保留 70%/90% 警告与危险阈值。
- 保留会话列表、运行标记、模型下一轮生效、审批档位、帮助 Markdown、断点续跑、导出、删除/清空确认及离开页面仅断开订阅的行为。
- `AgentInput.vue` 保留发送成功后才清空、失败保留原文、输入法保护和停止任务语义。

## 自动化测试

新增或扩展：

| 文件 | 覆盖内容 |
|---|---|
| `tests/smoke/streaming.spec.ts` | 工坊/Agent SSE 分片、思维链、正文、搜索、用量、错误与 abort |
| `tests/smoke/chat-messages.spec.ts` | Markdown、代码复制、思维链、搜索、用量、自动吸底、审批与 Agent 重新生成隐藏 |
| `tests/smoke/studio.spec.ts` | 发送/停止/重新生成、模型分组与写回、Enter/IME、图片限制、会话筛选/重命名/删除 |
| `tests/smoke/monitor.spec.ts` | 标签懒加载、筛选/分页、管理员列、详情抽屉、统计曲线、空态与错误 |
| `tests/smoke/agent.spec.ts` | 会话/模型/审批/上下文、帮助弹窗、发送清空、审批、导出、卸载断开与输入法保护 |
| `tests/smoke/theme.spec.ts` | Progress、DatePicker 主题令牌 |

验证结果：

- `npm test`：16 个测试文件、101 个用例全部通过。
- `npm run type-check`：通过。
- `npm run build`：通过，构建耗时 3.74s；仅有已有的 chunk 大于 500 kB 提示。
- `git -c core.whitespace=cr-at-eol diff --check`：通过。
- 本期迁移文件静态扫描：Arco import、`<a-*`、`.arco-*`、`<icon-*` 均为 0 处。

## 浏览器回归记录

浏览器回归使用本地 Vite 与 `temp/mock-api-server.mjs`，未启动连接 `backend/.env` 生产数据库的后端。

- 模型工坊：完整 SSE 渲染思维链、流式正文、搜索完成状态、token 用量和耗时；停止后保留已生成的部分正文；重新生成入口正常。
- 模型工坊：模型下拉显示免费/VIP 分组；切换文本模型后写回 Pinia/localStorage，并禁用图片上传；切回视觉模型后可注入本地 PNG 并显示、移除附件预览。
- 模型工坊：390px 会话抽屉可展开/关闭；重命名弹窗位于抽屉上方，纯空白标题阻止关闭，Enter 可提交。
- 监控面板：三个标签按需加载；对话表显示管理员列，详情抽屉显示描述、输入和输出；Escape 与遮罩均可关闭，焦点回到“查看”按钮。
- 监控面板：日志筛选/重置、日期时间面板、统计曲线和中文空状态正常。
- 维护 Agent：模型与审批档位切换、上下文水位、使用提示和安全说明弹窗正常。
- 维护 Agent：mock 任务输出工具状态、审批卡和用量；批准与拒绝均显示正确终态并移除操作按钮。
- 维护 Agent：导出生成 `mock-session.md` Blob 下载；IAB 未暴露 download 事件，通过捕获实际 anchor 的 `download` 与 `href` 验证。
- 1440 / 768 / 390 三种屏宽稳定后均无页面横向溢出。

## 已知问题与边界

- 所有写路径均使用本地 mock 服务，未执行真实生产数据写操作。
- IAB 不支持文件选择器上传，图片预览通过页面内 `DataTransfer` 注入本地 PNG 验证；3 张限制与 1MB 限制由自动化测试覆盖。
- 当前浏览器控制接口不提供 `emulateMedia`，因此 `prefers-reduced-motion` 仅确认代码与样式保留，未做动态模拟验收。
- 动态缩放且 Naive 弹层处于重定位过程时可能短暂出现横向溢出，稳定后 1440 / 768 / 390 均通过。
- 构建仍提示主 chunk 大于 500 kB，属于既有包体积问题，本期未引入新的类型或构建错误。
- Arco 依赖、全局注册、中文 Provider、`arco-overrides.css` 和双库焦点规则仍保留，属于第 6 期收尾内容。
- 未修改后端接口、路由权限、Pinia 状态结构、API/SSE 行为或数据库。

## 下一期

第 6 期迁移概览、密钥、渠道、用户、兑换码、运营和设置页面，重点回归表格、分页、表单校验、批量操作、权限控制和状态提示，并清除 Arco 运行时依赖与残留样式。
