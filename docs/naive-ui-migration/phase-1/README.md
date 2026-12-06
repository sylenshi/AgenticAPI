# Naive UI 迁移第 1 期

> 状态：交付物已完成，待用户做最终视觉确认
>
> 方向：浅色专业控制台
>
> 日期：2026-12-06

## 本期目标

在正式替换组件库前，统一视觉方向、建立 Arco → Naive UI 替换映射，并形成可执行的验收基线。本期只交付设计规格、静态样稿和文档，不改变前端运行时。

## 交付物

| 交付物 | 内容 |
|---|---|
| [视觉方向与主题规格](visual-direction.md) | 浅色专业控制台方向、设计令牌、Naive `themeOverrides` 映射、暗色策略 |
| [组件替换映射](component-mapping.md) | 37 类 Arco 标签、102 处 Message、26 个导入文件、图标与 120 处 CSS 类引用映射 |
| [验收清单](acceptance-checklist.md) | 第 1 期验收项、后续五期回归基线、实际验证记录 |
| [样稿索引](prototypes/index.html) | 三页预览入口、令牌与公共组件状态 |
| [首页样稿](prototypes/home.html) | 品牌 Hero、模型、工坊、监控、控制台分屏 |
| [模型广场样稿](prototypes/models.html) | 筛选、卡片、分页、详情抽屉与状态切换 |
| [控制台样稿](prototypes/dashboard.html) | 侧边导航、概览、资料表单、密钥表格与状态切换 |

## 截图

| 页面 | 桌面 | 窄屏 |
|---|---|---|
| 索引 | [index-desktop.png](screenshots/index-desktop.png) | [index-mobile.png](screenshots/index-mobile.png) |
| 首页 | [home-desktop.png](screenshots/home-desktop.png) | [home-mobile.png](screenshots/home-mobile.png) |
| 模型广场 | [models-desktop.png](screenshots/models-desktop.png) | [models-mobile.png](screenshots/models-mobile.png) |
| 模型详情 | [models-drawer-desktop.png](screenshots/models-drawer-desktop.png) | — |
| 控制台 | [dashboard-desktop.png](screenshots/dashboard-desktop.png) | [dashboard-mobile.png](screenshots/dashboard-mobile.png) |
| 密钥表格 | [dashboard-keys-desktop.png](screenshots/dashboard-keys-desktop.png) | — |

## 使用方式

样稿为独立 HTML/CSS/JS，不依赖运行时组件库，也不请求外部资源。可以直接用浏览器打开 `prototypes/index.html`，或在本目录启动任意静态服务器。

模型广场和控制台顶部提供“正常 / 加载 / 空态 / 错误”状态切换，便于直接检查迁移后的反馈样式。

## 验证摘要

- `npm run build` 通过，无新增类型错误。
- 四个 HTML 页面完成 1440px、768px、390px 渲染检查。
- 窄屏无横向溢出，无外部资源请求，无图片加载失败。
- 搜索、筛选、抽屉、弹窗、表单反馈、页签和键盘焦点等交互检查通过。
- `audit.mjs` 因环境未提供 Playwright 未能直接运行；已使用浏览器工具完成等效检查。

## 边界

- 未安装 Naive UI。
- 未修改 `frontend/src/main.ts`、`App.vue` 或业务页面。
- 未删除 Arco 依赖、全局注册或样式。
- 未修改路由、权限、Pinia、API、SSE、后端或数据库。
- 现行 `docs/前端UI构建规范.md` 仍描述当前 Arco 运行时，待第 6 期迁移完成后再统一更新。
