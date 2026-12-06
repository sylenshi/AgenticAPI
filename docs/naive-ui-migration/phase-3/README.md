# Naive UI 迁移第 3 期

> 状态：已完成
>
> 方向：浅色专业控制台
>
> 日期：2026-12-06

## 本期目标

将全局外壳、访问入口和已确认的模型共享组件迁移到 Naive UI，同时保留路由、权限、API、SSE 和双组件库共存策略。根据第 3 期范围确认，`ModelConfigForm.vue` 与 `ModelFilterAside.vue` 提前至本期完成，第 4 期不再重复迁移。

## 交付内容

### 1. 公共主题

- 在 `frontend/src/theme/naive.ts` 补充 Avatar、Dropdown、Popover、Tooltip、Switch、Divider 主题。
- 继续复用 `naiveConfigProviderProps`，保证 Provider 与离散 API 的中文和主题配置同源。
- 继续使用 `utils/message.ts` 的 Message/Dialog/Notification 单例，不引入第二套 `useMessage()` 消息容器。
- Naive 弹窗统一使用 `max-width: calc(100vw - 32px)`。

### 2. 顶部导航与用户菜单

- `frontend/src/layouts/AppHeader.vue` 的 `a-dropdown/a-doption/a-button/a-avatar` 替换为 `n-dropdown/n-button/n-avatar`。
- 窄屏导航和用户菜单改为数据驱动 options，静态图标改为显式 Ionicons 5 组件。
- 主导航继续使用原生 `RouterLink`，保留精确/前缀激活逻辑和 `/docs` 清除高亮行为。
- 保留 769px 断点、余额刷新、切换头像、文档跳转、退出登录确认和控制台返回首页逻辑。
- 用户菜单入口改为原生按钮，补充 `aria-haspopup` 与可访问名称。

### 3. 登录/注册与访客弹窗

- `AuthDialog.vue` 迁移到 `n-modal/n-form/n-form-item/n-input/n-button`。
- `FormInstance` 改为 `FormInst`，校验规则改为 Naive/async-validator 的 `min/max` 与返回值校验器。
- 由于 Naive 没有 `resetFields()`，使用手动还原字段值 + `restoreValidation()` 保持原重置行为。
- `GuestDialog.vue` 的对外模型从 `v-model:visible` 改为 `v-model:show`，父组件同步调整。
- 保留模式切换、Enter 提交、loading、登录成功回跳、失败保留输入和访客成功/失败反馈。

### 4. 模型共享组件

- `ModelConfigForm.vue` 迁移到 `n-form/n-input/n-select/n-input-number/n-switch/n-divider`。
- 保留 `form` 就地编辑、`channelNameList`、`showName`、计费模式切换和价格精度/步进。
- 数字输入清空时分别回落到长度 1、价格 0，避免 `null` 破坏父级表单类型。
- `ModelFilterAside.vue` 迁移到 `n-button/n-input/n-select/n-switch` 和显式图标。
- 保留全部 `defineModel`、`close` emit、`focusClose`、元素 id、窄屏 `role="dialog"`/`aria-modal`/`inert` 和自定义覆盖式抽屉。
- 删除组件自身的 Arco import、标签和 `:deep(.arco-*)` 样式。

### 5. 控制台侧边栏

- `DashboardLayout.vue` 原本已无 Arco，因此保留原生语义结构，不强行改写为 `n-menu/n-layout`。
- 补充 `aria-label` 和 `aria-current="page"`。
- 角色过滤、56px 图标栏和 Agent 全幅布局逻辑保持不变。

## 自动化测试

新增或扩展：

| 文件 | 覆盖内容 |
|---|---|
| `tests/smoke/app-header.spec.ts` | 登录/注册/访客入口、导航激活态、窄屏导航、用户菜单、头像回退、退出登录 |
| `tests/smoke/auth-dialogs.spec.ts` | 登录/注册校验、Enter 提交、成功回跳、失败保留、loading、访客成功/失败 |
| `tests/smoke/model-shared.spec.ts` | 模型表单受控更新、计费切换、数字兜底、筛选 options、重置、关闭与焦点 |
| `tests/smoke/dashboard-layout.spec.ts` | 普通用户/管理员菜单、aria-current、Agent 全幅布局 |
| `tests/smoke/theme.spec.ts` | 新增 Dropdown/Avatar/Tooltip/Switch/Divider 主题令牌 |

验证结果：

- `npm test`：9 个测试文件、48 个用例全部通过。
- `npm run type-check`：通过。
- `npm run build`：通过；无新增类型或构建错误。
- 本期 5 个迁移组件静态检查无 Arco import、`<a-*>` 标签或 `.arco-*` 样式引用。

## 浏览器回归记录

- 1440px、768px、390px 下首页/模型广场无横向溢出。
- 390px 顶栏汉堡菜单可展开并跳转模型广场。
- 使用本地测试 token 验证用户菜单可展开，余额、头像、文档和退出入口完整，ESC 关闭后焦点归还菜单按钮。
- Naive 登录弹窗在 390px 下宽 358px，ESC 关闭后焦点归还登录按钮。
- Naive 访客弹窗在 390px 下宽 358px，可正常取消关闭。
- 模型筛选侧栏在 1440px 下正常显示，排序下拉可打开并回写。
- 模型筛选侧栏在 390px 下可展开/收起，展开后焦点进入关闭按钮，`aria-hidden` 与 `inert` 同步。
- 窄屏筛选抽屉内的 Naive Select 弹层显示在抽屉之上。
- 未执行真实注册、登录、访客、头像等写操作。

## 已知问题与边界

- 本地后端未启动，`/models`、`/site/info`、`/channels/names` 等请求出现 `ECONNREFUSED`，页面按预期显示空态。
- 控制台 56px 图标栏和管理员模型配置抽屉未做浏览器实测；相关逻辑已由单元测试、类型检查和构建覆盖。
- Arco 依赖、全局注册、中文 Provider、`arco-overrides.css` 和双库焦点规则仍保留，属于第 6 期收尾内容。
- 未修改后端接口、路由权限、Pinia 状态结构、API/SSE 行为或数据库。

## 下一期

第 4 期迁移首页、模型广场容器、模型卡片、详情抽屉和文档页。`ModelFilterAside.vue` 与 `ModelConfigForm.vue` 已在第 3 期完成，不再重复迁移。
