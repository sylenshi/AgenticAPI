# Naive UI 迁移第 2 期

> 状态：已完成
>
> 方向：浅色专业控制台
>
> 日期：2026-12-06

## 本期目标

在业务页面仍使用 Arco 的过渡期，建立 Naive UI 的主题、中文配置、全局反馈、动态图标和自动化测试基础。Naive UI 成为新代码默认组件库，Arco 保留为兼容层，到第 6 期再彻底移除。

## 交付内容

### 1. 依赖与测试基础

- 新增 `naive-ui`、`@vicons/ionicons5`。
- 新增 Vitest、Vue Test Utils、happy-dom。
- `frontend/package.json` 增加 `test` 与 `test:watch` 脚本。
- 新增 `frontend/vitest.config.ts` 和 `frontend/tests/setup.ts`。
- 测试全部 mock API 层，不连接后端。

### 2. Naive 主题与中文配置

- 新增 `frontend/src/theme/naive.ts`：
  - 复用第 1 期视觉规格和现有 CSS 设计令牌。
  - 覆盖品牌色、字体、2px 圆角、32/28/24px 密度及 Button、Input、Form、DataTable、Modal、Drawer、Message、Tag、Tabs、Empty、Spin 等组件。
  - 导出统一的 `naiveConfigProviderProps`，包含 `zhCN`、`dateZhCN` 和 `themeOverrides`。
- `frontend/src/App.vue` 在 Arco Provider 内嵌套 `NConfigProvider`。
- `frontend/src/main.ts` 保持不变，Arco 全局注册继续服务未迁移页面。
- Message 的 success/error/warning/info/loading 类型阴影统一为项目令牌，避免 Naive 默认阴影覆盖主题。

### 3. 全局反馈层

- 新增 `frontend/src/utils/message.ts`：
  - 使用模块级 `createDiscreteApi(['message', 'dialog', 'notification'])`。
  - 与 `NConfigProvider` 共用同一份主题和中文配置。
  - 导出形状兼容的 `Message`，现有调用点只需替换 import。
- 重写 `frontend/src/utils/feedback.ts`：
  - `confirmDialog()` 保持原签名和 `Promise<boolean>` 契约。
  - 确认、取消、遮罩、ESC、关闭按钮均正确 resolve。
  - `copyText()` 增加剪贴板失败提示。
  - 新增 `errToast()`，复用 `getErrorMessage()`。
- 全站 Arco `Message` import 已替换为统一 Naive 封装。
- `stores/agent.ts` 的错误提示已改用 `errToast()`。
- Notification 当前无业务调用，仅提供统一出口。

### 4. 动态图标

- `frontend/src/constants/nav.ts` 的 8 个侧边栏图标从字符串改为显式 Vue 组件。
- 使用 Ionicons 5：`GridOutline`、`KeyOutline`、`SwapVerticalOutline`、`DesktopOutline`、`PeopleOutline`、`GiftOutline`、`SettingsOutline`、`HardwareChipOutline`。
- 第 1 期建议的 `CpuOutline` 在当前 Ionicons 版本中不存在，Agent 图标使用等价的 `HardwareChipOutline`。
- 静态 Arco 图标和 `LobeIcon` 模型图标保持不变，随后续页面迁移处理。

### 5. 双组件库共存样式

- `frontend/src/styles/reset.css` 的 `:focus-visible` 规则同时排除 Arco 和 Naive 控件，避免双重焦点框。
- `frontend/src/views/home/index.vue` 的键盘监听改为识别输入框、语义弹层及 `*-modal` / `*-drawer` 容器，兼容 Arco 和 Naive。
- `frontend/src/styles/arco-overrides.css` 冻结，作为过渡期兼容层。
- 首页 scoped 样式中的 `.arco-btn` 覆写登记到第 4 期处理。
- 未提前修改 `docs/前端UI构建规范.md`，第 6 期再统一更新。

## 自动化测试

| 文件 | 覆盖内容 |
|---|---|
| `tests/smoke/auth.spec.ts` | 登录成功持久化、登录失败保留未登录态、401 清理登录态并唤起登录 |
| `tests/smoke/router-guards.spec.ts` | 访客拦截、非管理员拦截、管理员放行、缺失用户信息回源、`routePending` 复位 |
| `tests/smoke/app-home.spec.ts` | App 挂载加载、首页 8 张模型卡、弹窗内方向键不翻页 |
| `tests/smoke/feedback.spec.ts` | 确认弹窗所有关闭路径、复制成功/失败、错误提示转换 |
| `tests/smoke/theme.spec.ts` | 核心主题令牌、Provider 配置同源、侧边栏显式图标 |

验证结果：

- `npm test`：5 个测试文件、19 个用例全部通过。
- `npm run type-check`：通过。
- `npm run build`：通过；仅有已有的 chunk 体积提示。

## 浏览器回归记录

- 首页在 1440px、768px、390px 下无横向溢出。
- 模型广场在 1440px、390px 下无横向溢出。
- 登录弹窗可正常打开、关闭；弹窗内方向键不会切换首页分屏。
- Naive Message 实际样式：内容 13px、8px 圆角、最大宽度 380px、项目阴影和字体生效。
- Naive 确认弹窗实际样式：8px 圆角、16px 标题；桌面宽 420px，390px 视口下宽 358px。
- 确认弹窗取消和 ESC 关闭正常，ESC 路径返回 `false`。
- 浏览器中直接导入 `constants/nav.ts`，确认 8 个图标均为真实组件对象。
- 文档页 Markdown 渲染正常。
- 未执行任何注册、登录、密钥、渠道等写操作。

## 已知问题与边界

- 本地后端未启动，浏览器回归期间 `/models`、`/site/info` 等请求出现 `ECONNREFUSED`，模型广场显示空态；这是环境问题，不是前端构建或运行错误。
- 当前 Node 为 v24.14.1，部分间接依赖声明需要 v24.15.0+，npm 给出 engine 警告；本期测试、类型检查和构建均实际通过。
- 未登录环境下无法直观检查控制台侧边栏渲染；图标组件映射已通过单元测试和浏览器模块导入验证。
- Arco 依赖、全局注册、中文 Provider 和 `arco-overrides.css` 仍保留，属于预期的过渡状态。
- 未修改后端接口、路由权限逻辑、Pinia 业务状态、API/SSE 行为或数据库。

## 后续 Arco 清理清单

以下 scoped 样式仍依赖 Arco 内部类，随对应页面迁移处理，第 6 期统一清除：

- `components/models/ModelFilterAside.vue`
- `components/studio/ChatInput.vue`、`components/studio/ComposerMeta.vue`
- `views/Dashboard/Keys.vue`、`RedemptionCodes.vue`、`UserList.vue`
- `views/home/index.vue`、`views/models/index.vue`
- `styles/arco-overrides.css`

## 下一期

第 3 期迁移顶部导航、登录/注册/访客弹窗、用户菜单、控制台侧边栏及公共表单/按钮/输入控件，并开始使用 Naive 组件内 Provider 和 `useMessage()` 等组件上下文 API。
