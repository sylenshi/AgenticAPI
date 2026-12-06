# Naive UI 迁移第 6 期

> 状态：已完成
>
> 方向：浅色专业控制台
>
> 日期：2026-12-06

## 本期目标

将控制台概览、密钥、渠道、用户、兑换码、运营和设置页面迁移到 Naive UI，移除 Arco 运行时依赖、全局注册、中文 Provider 和过渡样式，完成全站构建与回归验收。

本期保持路由、权限、Pinia 状态结构、API/SSE、后端契约、静态资源和数据库行为不变。

## 交付内容

### 1. 控制台页面

- `frontend/src/views/Dashboard/Overview.vue`
- `frontend/src/views/Dashboard/Keys.vue`
- `frontend/src/views/Dashboard/Channels.vue`
- `frontend/src/views/Dashboard/UserList.vue`
- `frontend/src/views/Dashboard/RedemptionCodes.vue`
- `frontend/src/views/Dashboard/Operations.vue`
- `frontend/src/views/Dashboard/Settings.vue`

表格统一使用 `NDataTable` + `DataTableColumns<T>` 和独立 `NPagination`；密钥、渠道、用户、兑换码页面保留列宽调整、横向滚动、固定操作列、批量选择和危险操作确认。运营页进度条使用 0–100，并保留 80%/95% 阈值色。

### 2. 公共收尾

- 删除 Arco 全局注册、中文 Provider、CSS 和 npm 依赖。
- 删除 `frontend/src/styles/arco-overrides.css`，焦点规则只保留 Naive 分支。
- 保留 Naive UI 主题、中文配置、统一 Message/Dialog/Notification 反馈层。
- 清理无调用的 Arco 色名工具与源码中的过渡兼容注释。

### 3. 测试与文档

- 新增 5 个控制台冒烟测试文件，共 17 个用例，覆盖表格、分页、表单、勾选、确认和权限分支。
- 新增 `arco-free.spec.ts`，静态检查源码、`package.json` 和 lock 文件无 Arco 运行时残留。
- 更新两份前端 UI 构建规范、根 README 和本地 `plan.md`。
- 验收清单见 `acceptance-checklist.md`。

## 迁移前基线

- `npm test`：16 个测试文件、101 个用例全部通过。
- `npm run type-check`：通过。
- `npm run build`：通过，构建耗时约 3.00s，仅有既有 chunk 体积提示。
- 浏览器回归使用本地 Vite + `temp/mock-api-server.mjs`，不连接生产数据库。

## 验证结果

### 自动化门禁

- `npm test`：22 个测试文件、120 个用例全部通过。
- `npm run type-check`：通过。
- `npm run build`：通过，构建耗时约 2.40s，仅有既有 chunk 体积提示。
- `git -c core.whitespace=cr-at-eol diff --check`：通过。
- `arco-free.spec.ts`：通过；`frontend/src`、`package.json` 和 lock 文件无 Arco 运行时残留。

### 浏览器回归

使用本地 Vite + `temp/mock-api-server.mjs`，覆盖管理员、普通用户和访客三种角色，以及 1440 / 768 / 390 三种屏宽：

- 管理员可访问全部 7 个页面；普通用户仅可见概览、密钥和兑换页，直接访问管理页会被拦截。
- 访客兑换按钮禁用，并显示访客兑换限制说明。
- 密钥创建、复制入口、状态开关和删除确认正常。
- 渠道编辑抽屉正常，编辑时渠道名不可修改；Escape、遮罩关闭和焦点归还正常。
- 用户搜索、分页、行内编辑和批量操作入口正常。
- 兑换码已核销行不可选中，未使用行可勾选并显示批量操作条；生成弹窗两态流程正常。
- 运营页 11 个进度条正常显示，凭证抽屉和设置表单正常渲染。
- 三种屏宽下页面无横向溢出；设置页表单在手机宽度下改为纵向排列并填满可用宽度。
- 首页 6 屏结构、导航和已有滚动交互无回归。

## 迁移中修复

- 兑换码生成弹窗补充 `preset="card"`。Naive UI 无预设模式要求默认插槽只有一个根节点，而该弹窗包含两个条件分支；补充预设后弹窗正常挂载，并增加回归断言。
- 设置页控件改为语义化 class，并在窄屏下纵向排列、宽度填满容器，修复长分组选项造成的横向溢出。

## 已知问题与边界

- 当前首页滚动与无障碍改动为独立变更，第 6 期保留并纳入回归，不混入控制台迁移。
- 主 chunk 大于 500 kB 为既有包体积提示，不视为本期新增回归。
- 浏览器验证只使用本地 mock 数据，未执行真实生产数据写操作。
- 未自动提交或推送 Git。
