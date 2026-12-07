# AgenticAPI

> LLM API 中转站平台 ｜ 当前版本 v0.16.0（2026-12-07）｜ 持续迭代中

AgenticAPI 提供 OpenAI 兼容的大模型 API，以及用于浏览和试用模型的模型广场、模型工坊。用户可以在控制台管理密钥和查看用量，管理员可以维护上游渠道、用户及站点配置。

## 功能特性

- **API 中转**支持流式和非流式调用，按模型配置切换上游渠道，支持按 token 或按次计费。
- **模型广场和工坊**支持搜索模型、查看能力和定价，以及体验流式对话、图片输入和联网搜索。工坊调用免扣费。
- **用户控制台**支持登录和访客访问、API 密钥管理、兑换码充值，并提供调用日志和用量统计。
- **管理控制台**支持管理模型、渠道、用户和兑换码，查看站点和上游运行情况。维护 Agent 支持后台任务、操作审批、容器沙箱和会话导出。

## 快速开始

本地开发需要 Node.js 22.18+（22.x）或 24.12+、Python 3.12 和 MySQL。将 [`backend/.env.example`](backend/.env.example) 复制为 `backend/.env`，填写本地或测试数据库配置，再从仓库根目录启动后端。

```sh
cd backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 2027
```

另开一个终端，从仓库根目录启动前端。

```sh
cd frontend
npm ci
npm run dev
```

打开 Vite 打印的地址，默认是 `http://localhost:5173`。

## API 使用

在控制台创建 API 密钥，再用 OpenAI SDK 或 HTTP 客户端调用 `GET /v1/models` 查看可用模型，或调用 `POST /v1/chat/completions` 发起对话。本地开发时，SDK 的 Base URL 为 `http://127.0.0.1:2027/v1`。生产实例的 Base URL 可在该站点的控制台查看。[API 调用文档](frontend/public/docs/API调用文档.md)

## 文档索引

| 文档 | 内容 |
|---|---|
| [`AGENTS.md`](AGENTS.md) | 项目代码导航、开发验证和协作说明 |
| [`docs/后端API接口规范.md`](docs/后端API接口规范.md) | 全部接口请求 / 响应示例与前端对接约定 |
| [`docs/数据库设计文档.md`](docs/数据库设计文档.md) | 全部表结构与设计说明 |
| [`docs/维护Agent设计文档.md`](docs/维护Agent设计文档.md) | 维护 Agent 设计与功能：循环与护栏、审批三档位与脱敏机制、25 个工具清单 |
| [`docs/前端UI构建规范.md`](docs/前端UI构建规范.md) | 前端视觉与组件规范 |
| [`docs/版本记录.md`](docs/版本记录.md) | 历次发布的版本、日期与主要变更 |
