# Naive UI 迁移第 5 期：验收清单

> 约定：`[x]` 已执行并通过，`[!]` 已执行但存在已知问题或环境限制，`[ ]` 未执行。

## 1. 范围与兼容边界

- [x] 模型工坊、监控面板、站点维护 Agent 迁移为 Naive UI。
- [x] 共用消息组件、审批卡、模型选择、会话侧栏和输入区完成迁移。
- [x] 路由、权限、Pinia 状态结构、API/SSE、后端契约、静态资源和数据库行为保持。
- [x] Arco 全局注册、中文 Provider、`arco-overrides.css` 和双库焦点规则保留。
- [x] 本期迁移文件不再包含 Arco import、`<a-*` 标签、`.arco-*` 样式或 `<icon-*` 全局图标引用。
- [x] 未执行真实生产写操作，未创建 Git 提交。

## 2. 公共主题与共用组件

- [x] Progress、DatePicker 主题接入 `frontend/src/theme/naive.ts`。
- [x] Message/Dialog/Notification 继续复用 `utils/message.ts` 与 `utils/feedback.ts`。
- [x] `ChatMessages.vue` 保留 Markdown、代码复制、思维链、搜索、用量、错误和自动吸底。
- [x] `ChatMessages.vue` 在 Agent 场景隐藏重新生成入口。
- [x] `ApprovalCard.vue` 保留倒计时、防连点、批准/拒绝和终态复位。

## 3. 模型工坊

- [x] 模型下拉使用 Naive 分组 options 与 render-label，保留免费/VIP 分组和模型图标。
- [x] 无效模型回落到第一个可用模型。
- [x] 模型选择写回 Pinia 并持久化，文本模型禁用图片上传。
- [x] 发送、SSE 增量、思维链、搜索事件、用量和耗时正常。
- [x] 停止生成后保留部分正文，重新生成使用同一用户上下文。
- [x] 保留 Enter 发送、Shift+Enter 换行和输入法组词保护。
- [x] 保留图片选择/粘贴/拖入、最多 3 张和单张不超过 1MB 限制。
- [x] 会话搜索、分组、重命名、删除、清空和导出逻辑保持。
- [x] 重命名弹窗纯空白标题阻止关闭，非空标题支持 Enter 提交。
- [x] 390px 会话抽屉可展开、关闭并显示遮罩。

## 4. 监控面板

- [x] 三个标签保持懒加载。
- [x] 对话与日志表格使用 Naive DataTable 和 render 列。
- [x] 管理员动态“用户”列、固定列和横向滚动保持。
- [x] 筛选变化重置页码，分页前缀使用 `itemCount`。
- [x] 日期范围使用时间戳并转换为后端要求的 `YYYY-MM-DD HH:mm:ss`。
- [x] 详情抽屉显示描述、输入、输出和推理内容。
- [x] 详情抽屉 Escape 关闭后焦点回到“查看”按钮。
- [x] 详情抽屉支持遮罩关闭。
- [x] 统计页显示四张 ECharts 曲线，保留现有 renderer 和色板。
- [x] 统计空态显示中文“所选时间范围内暂无调用数据”。
- [x] API 失败继续使用共享 Message 层。

## 5. 站点维护 Agent

- [x] 会话列表、运行标记、模型下一轮生效和审批档位保持。
- [x] 上下文水位转换为 0–100，并保留 70%/90% 阈值。
- [x] 使用提示和安全说明使用 Naive Modal，Escape 可关闭。
- [x] 发送成功后清空输入，失败保留原文。
- [x] 保留输入法保护、停止任务和卸载仅断开订阅行为。
- [x] mock 任务正常显示工具状态、审批卡、影响预览和用量。
- [x] mock 批准后显示“已批准”并移除操作按钮。
- [x] mock 拒绝后显示“已拒绝”并移除操作按钮。
- [x] 导出生成 `mock-session.md` Blob 下载。
- [!] IAB 未暴露 download 事件，导出通过捕获实际 anchor 的 `download` 与 `href` 验证。

## 6. 自动化验证

- [x] `npm test`：16 个测试文件、101 个用例全部通过。
- [x] `npm run type-check`：通过。
- [x] `npm run build`：通过。
- [x] 新增 `streaming.spec.ts`、`chat-messages.spec.ts`、`studio.spec.ts`、`monitor.spec.ts`、`agent.spec.ts`。
- [x] 更新 `theme.spec.ts`。
- [x] `git -c core.whitespace=cr-at-eol diff --check` 通过。
- [x] 本期迁移文件 Arco/全局图标静态扫描为 0。

## 7. 浏览器回归

- [x] 1440px：工坊、监控、Agent 稳定后无横向溢出。
- [x] 768px：工坊、监控、Agent 稳定后无横向溢出。
- [x] 390px：工坊、监控、Agent 稳定后无横向溢出。
- [x] 工坊完整 SSE 渲染思维链、正文、搜索状态、用量和耗时。
- [x] 工坊停止后保留部分正文。
- [x] 工坊模型切换写回并更新视觉能力。
- [x] 工坊本地 PNG 附件可预览和移除。
- [x] 工坊 390px 重命名弹窗位于会话抽屉上方并可提交。
- [x] 监控三个标签、筛选、日期面板、曲线和空态正常。
- [x] 监控详情抽屉 Escape、遮罩关闭和焦点归还正常。
- [x] Agent 模型/审批切换、上下文水位和帮助弹窗正常。
- [x] Agent mock 批准/拒绝终态正常。
- [x] Agent 导出 Blob 文件名正确。
- [x] 浏览器测试仅使用本地 mock API/SSE 服务。

## 8. 已知问题与环境限制

- [x] 构建保留已有 chunk 大于 500 kB 提示，无新增类型或构建错误。
- [x] 动态缩放且 Naive 弹层重定位时可能短暂溢出，稳定后三种屏宽均通过。
- [!] IAB 不支持文件选择器上传，图片预览通过页面内 `DataTransfer` 注入验证。
- [!] 浏览器控制接口不提供 `emulateMedia`，`prefers-reduced-motion` 未做动态模拟验收。
- [x] 真实生产写路径未执行，相关编排由 mock 浏览器回归与自动化测试覆盖。

## 9. 范围控制

- [x] 未迁移其他控制台页面。
- [x] 未删除 Arco 依赖或全局兼容层。
- [x] 未修改后端、数据库、路由权限、Pinia 状态结构或 API/SSE 契约。
- [x] 未创建 Git 提交。
