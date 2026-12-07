# AgenticAPI 开发协作说明

AgenticAPI 是一个 OpenAI 兼容的大模型 API 中转平台，包含模型广场、模型工坊、用户控制台和管理员维护 Agent。前端使用 Vue 3、TypeScript、Vite、Pinia 和 Naive UI，后端使用 FastAPI、异步 SQLAlchemy 和 MySQL。

## 本地开发与部署

- [本地开发文档](docs/开发运维/本地开发文档.md) 提供 Windows 和 macOS 的启动流程，并说明如何通过 SSH 隧道连接云端生产 MySQL。
- [生产部署文档](docs/开发运维/生产部署文档.md) 说明本地部署脚本 [`deploy.bat`](docs/开发运维/deploy.bat) 的发布流程、数据库升级、验证和回滚。

日常开发连接云端生产库 `agenticapi`。先用 `sehwin` 建立 SSH 隧道，将本机 `127.0.0.1:13306` 转发到服务器的 `127.0.0.1:3306`，再启动后端。确认后端实际使用 `MYSQL_HOST=127.0.0.1` 和 `MYSQL_PORT=13306`。应用启动会创建缺失的表，已有表的结构变更按生产部署文档处理。

`docs/开发运维/` 由 Git 忽略，两份文档和部署脚本随本地工作区维护，不纳入版本控制。没有生产库访问权限的独立环境可用 [README 快速开始](README.md#快速开始) 和 [后端环境变量模板](backend/.env.example) 连接本地或测试 MySQL。

## 代码导航

| 任务 | 代码入口 |
| --- | --- |
| 后端启动、配置、数据库连接 | [`backend/app/main.py`](backend/app/main.py)、[`backend/app/core/`](backend/app/core/) |
| 后端路由、请求和响应类型 | [`backend/app/router/`](backend/app/router/)、[`backend/app/schemas/`](backend/app/schemas/) |
| 持久化逻辑和表定义 | [`backend/app/crud/`](backend/app/crud/)、[`backend/app/models/`](backend/app/models/) |
| OpenAI 中转、渠道轮询和计费 | [`relay.py`](backend/app/router/relay.py)、[`relay_service.py`](backend/app/services/relay_service.py) |
| 模型工坊、流式对话和联网搜索 | [`studio.py`](backend/app/router/studio.py)、[`studio_agent_service.py`](backend/app/services/studio_agent_service.py)、[`frontend/src/views/studio/`](frontend/src/views/studio/) |
| 维护 Agent、审批与沙箱 | [`maintain_agent.py`](backend/app/router/maintain_agent.py)、[`agent_service.py`](backend/app/services/agent_service.py)、[`backend/app/services/agent/`](backend/app/services/agent/)、[`sandbox_service.py`](backend/app/services/sandbox_service.py) |
| 维护 Agent 内置技能和容器镜像 | [`backend/app/agent_skills/`](backend/app/agent_skills/)、[`backend/sandbox/Dockerfile`](backend/sandbox/Dockerfile) |
| 前端路由、页面、布局和可复用组件 | [`frontend/src/router/`](frontend/src/router/)、[`frontend/src/views/`](frontend/src/views/)、[`frontend/src/layouts/`](frontend/src/layouts/)、[`frontend/src/components/`](frontend/src/components/) |
| 前端请求、状态与类型 | [`frontend/src/api/`](frontend/src/api/)、[`frontend/src/stores/`](frontend/src/stores/)、[`frontend/src/types/`](frontend/src/types/) |
| 前端主题、样式与反馈 | [`theme/naive.ts`](frontend/src/theme/naive.ts)、[`frontend/src/styles/`](frontend/src/styles/)、[`utils/feedback.ts`](frontend/src/utils/feedback.ts) |

## 修改时需要保留的行为

- **接口和鉴权。** 站内接口使用 `{code, message, data}`，前端 axios 封装负责解包和附加登录令牌。普通请求遇到 `401` 会清理失效登录态，`403` 保留登录态。`/v1/chat/completions`、`/v1/models` 和 `/studio/chat` 使用 OpenAI 风格的响应或错误格式。开发时 Vite 代理 `/api` 并去掉该前缀，调用 `/v1` 则直接访问后端。
- **中转与计费。** 中转接口先校验 `sk-` 密钥和用户状态，再检查模型是否启用、用户分组权限及适用的余额门槛。上游渠道的尝试顺序从轮询游标开始，可用渠道失败后按顺序尝试其余渠道。`upstream_name` 只用于上游请求，客户端响应和调用日志使用对外模型名。按量价格以每百万 token 为单位并区分缓存用量，按次模型用固定单价。流式调用默认请求 `include_usage`，并在流结束后处理计费和日志。
- **工坊、访客与维护 Agent。** 工坊调用免扣费，仍受用户分组权限约束。访客固定使用 `free` 分组，正式注册的默认分组由站点设置决定。维护 Agent 的任务由后端运行，页面通过 SSE 回放和订阅进度。涉及审批、工具或沙箱的修改应保留现有的权限、配额、密钥脱敏和审计行为。上游密钥由后端代持。

## 验证与文档

- **浏览器自动化测试。** 开展浏览器自动化测试或界面验收前，先询问用户本次是否需要执行，并在用户明确同意后再进行。用户已在本次任务中明确要求或同意浏览器自动化测试时，无需重复询问；未获同意时不自动执行。此限制不影响命令行单元测试、类型检查和构建验证。
- **页面适配范围。** 当前以桌面端页面为开发和验收目标，暂不主动进行移动端适配或移动端浏览器测试；用户明确要求时再开展相关工作。
- 在 `frontend/` 下使用 `npm ci` 安装锁定依赖。`npm test` 运行 Vitest 冒烟测试，`npm run build` 执行 TypeScript 检查和生产构建。可用 `npm test -- tests/smoke/agent.spec.ts` 运行单个测试文件。
- 涉及 API、数据库、维护 Agent 或 UI 时，可分别查阅 [后端 API 接口规范](docs/后端API接口规范.md)、[数据库设计文档](docs/数据库设计文档.md)、[维护 Agent 设计文档](docs/维护Agent设计文档.md) 和 [前端 UI 构建规范](docs/前端UI构建规范.md)。影响站内文档内容时，也检查 `frontend/public/docs/` 中对应的展示版本。
