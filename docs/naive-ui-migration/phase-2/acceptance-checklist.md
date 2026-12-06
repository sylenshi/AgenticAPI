# Naive UI 迁移第 2 期：验收清单

> 约定：`[x]` 已执行并通过，`[!]` 已执行但存在已知问题，`[ ]` 未执行。

## 1. 依赖与工程基础

- [x] `frontend/package.json` 新增 `naive-ui`、`@vicons/ionicons5`。
- [x] 新增 Vitest、Vue Test Utils、happy-dom 开发依赖。
- [x] 新增 `test` 与 `test:watch` 脚本。
- [x] `frontend/package-lock.json` 同步更新。
- [x] 新增 `vitest.config.ts` 与测试 setup。
- [x] 测试不复用真实后端，不产生数据库写操作。
- [!] npm 提示部分间接依赖需要 Node v24.15.0+，当前 v24.14.1；实际测试与构建通过。

## 2. 主题与 Provider

- [x] 新增 `frontend/src/theme/naive.ts`。
- [x] 品牌色、字体、圆角、密度与第 1 期视觉规格一致。
- [x] Button、Input、Form、DataTable、Modal、Drawer、Message、Tag、Tabs、Empty、Spin 主题已覆盖。
- [x] `zhCN` 与 `dateZhCN` 已接入。
- [x] `NConfigProvider` 与 `createDiscreteApi` 共用 `naiveConfigProviderProps`。
- [x] 只提供亮色主题，未引入暗色切换。
- [x] `main.ts` 未删除 Arco 全局注册。
- [x] `arco-overrides.css` 未新增或删除规则。

## 3. 全局反馈

- [x] 新增模块级 Message/Dialog/Notification 离散 API 单例。
- [x] `Message` 保留 `success/error/warning/info/loading` 调用形状。
- [x] 全站 Arco `Message` import 已替换为统一封装。
- [x] `confirmDialog()` 签名与 `Promise<boolean>` 契约保持不变。
- [x] 确认操作返回 `true`。
- [x] 取消、遮罩、ESC、关闭按钮返回 `false`。
- [x] `copyText()` 成功与失败均有反馈。
- [x] 新增 `errToast()` 并复用 `getErrorMessage()`。
- [x] Agent store 错误提示已使用 `errToast()`。
- [x] Notification 统一出口已提供。

## 4. 动态图标

- [x] 8 个侧边栏字符串图标改为显式组件引用。
- [x] `dashItem.icon` 类型改为 Vue `Component`。
- [x] Agent 图标使用当前版本可用的 `HardwareChipOutline`。
- [x] 静态 Arco 图标未提前迁移。
- [x] `LobeIcon` 与模型品牌图标保持不变。

## 5. 共存样式与键盘行为

- [x] `reset.css` 焦点规则兼容 Arco 与 Naive。
- [x] 首页键盘监听兼容 Arco 与 Naive 弹层。
- [x] 弹窗打开时方向键不会切换首页分屏。
- [x] 首页 `.arco-btn` scoped 覆写已登记到第 4 期。
- [x] 未提前修改现行 UI 构建规范。

## 6. 自动化验证

- [x] `npm test`：5 个文件、19 个用例全部通过。
- [x] `npm run type-check`：通过。
- [x] `npm run build`：通过。
- [!] 构建仍有已有的 chunk 体积提示，无新增类型或构建错误。

## 7. 浏览器回归

- [x] 首页 1440px：无横向溢出。
- [x] 首页 768px：无横向溢出。
- [x] 首页 390px：无横向溢出。
- [x] 模型广场 1440px：无横向溢出。
- [x] 模型广场 390px：无横向溢出。
- [x] 登录弹窗打开、关闭正常。
- [x] Naive Message 内容字号 13px、圆角 8px、最大宽度 380px。
- [x] Naive Message 字体与项目阴影生效。
- [x] Naive Dialog 标题 16px、圆角 8px。
- [x] Dialog 桌面宽度 420px，390px 视口下宽度 358px。
- [x] Dialog 取消与 ESC 关闭正常，ESC 返回 `false`。
- [x] 8 个侧边栏图标在浏览器中均为真实组件对象。
- [x] 文档页 Markdown 渲染正常。
- [!] 本地后端未启动，模型与站点请求出现 `ECONNREFUSED`，页面按预期显示空态/回退。
- [ ] 登录后的控制台侧边栏视觉检查留到具备测试账号时执行。

## 8. 范围控制

- [x] 未修改后端接口契约。
- [x] 未修改路由权限逻辑。
- [x] 未修改 Pinia 业务状态结构。
- [x] 未修改 API/SSE 行为。
- [x] 未修改数据库。
- [x] 未执行真实写操作。
- [x] 无新增 Arco 用法。
- [x] Arco 仅作为过渡兼容层保留。
