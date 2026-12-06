# Naive UI 迁移第 1 期：Arco → Naive UI 组件替换映射

> 盘点日期：2026-12-06
>
> 盘点范围：`frontend/src/**/*.vue`、`frontend/src/**/*.ts`、`frontend/src/**/*.css`
>
> 用途：作为第 2–6 期迁移时的对照清单，避免遗漏命令式 API、动态图标和样式覆写。

## 1. 基线统计

| 项目 | 数量 | 说明 |
|---|---:|---|
| Arco 组件标签种类 | 37 | 按 `<a-*>` 精确统计 |
| `a-button` | 93 | 与现有注释一致 |
| `a-tag` | 15 | 现有注释为 13，本期以检索结果 15 为准 |
| `Message.*` 调用 | 102 | 分布在 24 个文件 |
| 直接导入 Arco 的文件 | 26 | 含入口、页面、组件、store、router、工具函数 |
| 静态 Arco 图标 | 26 种 / 72 次 | 按 `<icon-*>` 精确统计 |
| 侧边栏字符串图标 | 8 个 | `constants/nav.ts` 的 `dashItems[].icon` |
| `.arco-*` CSS 类引用 | 120 次 / 61 个唯一类 | 全部位于 `styles/arco-overrides.css` |
| 自动化测试 | 0 | 当前仅 `type-check` 与 `build` 作为门禁 |

## 2. 组件标签映射

| Arco | 数量 | Naive UI 目标 | 迁移注意点 |
|---|---:|---|---|
| `a-avatar` | 2 | `n-avatar` | 图片裁切与首字母回退保持一致 |
| `a-button` | 93 | `n-button` | `type="text"` → `quaternary`；`status="danger"` → `type="error"` |
| `a-checkbox` | 1 | `n-checkbox` | 受控值改为 `checked-value` / `unchecked-value` |
| `a-config-provider` | 1 | `n-config-provider` | 注入 `zhCN`、`dateZhCN`、`themeOverrides` |
| `a-descriptions` | 3 | `n-descriptions` | 列数与 bordered 配置需转换 |
| `a-descriptions-item` | 23 | `n-descriptions-item` | 标签/内容插槽保持一致 |
| `a-divider` | 7 | `n-divider` | 垂直分割线方向写法不同 |
| `a-doption` | 5 | `n-dropdown` 的 `options` / `render-option` | Naive 无对应独立 option 组件 |
| `a-drawer` | 5 | `n-drawer` | `v-model:visible` → `v-model:show` |
| `a-dropdown` | 2 | `n-dropdown` | `@select` → `@select`，触发与选项 API 需调整 |
| `a-empty` | 4 | `n-empty` | 保留描述与恢复动作 |
| `a-form` | 8 | `n-form` | `model` → `model`，rules 结构基本兼容但需验证 |
| `a-form-item` | 36 | `n-form-item` | `validator(value, cb)` → Promise/校验函数返回值 |
| `a-image` | 1 | `n-image` | 预览与失败回退配置需对齐 |
| `a-input` | 29 | `n-input` | `allow-clear` → `clearable` |
| `a-input-number` | 14 | `n-input-number` | 步进器、precision、min/max API 需核对 |
| `a-input-password` | 6 | `n-input` + `type="password"` | 使用 `show-password-on` 控制显隐 |
| `a-link` | 1 | 原生 `<a>` + 公共链接样式 | Naive 无直接等价 Link 组件 |
| `a-modal` | 6 | `n-modal` | `visible` → `show`；preset 与内容插槽需转换 |
| `a-optgroup` | 1 | `n-select` 的 `options[].group` | Naive 使用分组 options 数据 |
| `a-option` | 23 | `n-select` 的 `options` | 统一改为数据驱动 |
| `a-pagination` | 6 | `n-pagination` | `current` / `pageSize` 与 Arco 基本一致，需核对受控事件 |
| `a-progress` | 1 | `n-progress` | 百分比与状态色映射 |
| `a-radio` | 2 | `n-radio` | 分组值受控方式调整 |
| `a-radio-group` | 1 | `n-radio-group` | 选项可继续使用子组件或数据源 |
| `a-range-picker` | 2 | `n-date-picker` + `type="daterange"` | 值格式与快捷选项需核对 |
| `a-select` | 14 | `n-select` | 过滤、远程加载、分组和清除 API 需逐页验证 |
| `a-space` | 3 | `n-space` | 间距与换行行为对齐 |
| `a-switch` | 11 | `n-switch` | `checked-value` / `unchecked-value` 与 loading 态 |
| `a-tab-pane` | 6 | `n-tab-pane` | `title` 与 name 绑定方式调整 |
| `a-table` | 7 | `n-data-table` | **最大工作量**：columns render 替代 Arco slotName 插槽 |
| `a-tabs` | 2 | `n-tabs` | 激活值与面板联动方式调整 |
| `a-tag` | 15 | `n-tag` | `color="arcoblue"` → `type="info"`；`closable` 与事件对齐 |
| `a-textarea` | 1 | `n-input` + `type="textarea"` | `autosize` 配置需转换 |
| `a-tooltip` | 10 | `n-tooltip` | 触发方式与延迟配置对齐 |
| `a-typography-text` | 4 | `n-text` | 省略、复制、类型属性需核对 |

## 3. 命令式 API 映射

### 3.1 `Message`

当前共有 102 处 `Message.*` 调用，分布如下：

| 文件 | 调用数 |
|---|---:|
| `views/Dashboard/RedemptionCodes.vue` | 19 |
| `stores/agent.ts` | 10 |
| `views/Dashboard/Channels.vue` | 10 |
| `views/Dashboard/Keys.vue` | 8 |
| `views/models/index.vue` | 8 |
| `views/Dashboard/UserList.vue` | 6 |
| `components/studio/ChatMessages.vue` | 4 |
| `views/monitor/index.vue` | 4 |
| `components/models/ModelCard.vue` | 3 |
| `components/studio/ChatInput.vue` | 3 |
| `components/studio/SessionSidebar.vue` | 3 |
| `views/Dashboard/AgentChat.vue` | 3 |
| `views/Dashboard/Operations.vue` | 3 |
| `views/Dashboard/Settings.vue` | 3 |
| `components/auth/AuthDialog.vue` | 2 |
| `components/auth/GuestDialog.vue` | 2 |
| `layouts/AppHeader.vue` | 2 |
| `views/Dashboard/Overview.vue` | 2 |
| `views/studio/index.vue` | 2 |
| `components/models/ModelAddDrawer.vue` | 1 |
| `components/models/ModelDetailDrawer.vue` | 1 |
| `router/index.ts` | 1 |
| `stores/user.ts` | 1 |
| `utils/feedback.ts` | 1 |

迁移规则：

- Vue 组件 setup 中：使用 `useMessage()`。
- router、store、工具函数等非组件上下文：使用 `createDiscreteApi('message')`，并在应用初始化后复用实例。
- 保留现有 `feedback.ts` 的 `copyText()` 单点封装，只替换内部实现。
- 当前未发现 `Notification` 调用；第 2 期仍按计划提供统一封装，供后续使用。

### 3.2 确认弹窗

`utils/feedback.ts` 中的 `confirmDialog()` 是唯一 `Modal.confirm` 调用点。迁移时：

1. 在组件内使用 `useDialog()`，非组件上下文使用 `createDiscreteApi('dialog')`。
2. 保持 `Promise<boolean>` 返回值不变。
3. 保留确认、取消、遮罩关闭、ESC 关闭都正确 resolve 的行为。
4. `danger` 映射为 Naive Dialog 的 `type="error"` 或危险按钮样式。

### 3.3 类型与命令式组件

| 现有引用 | Naive 目标 |
|---|---|
| `TableColumnData` | `DataTableColumns` |
| `FormInstance` | `FormInst` |
| `Progress`（Operations 命令式导入） | 改为 `n-progress` 组件或 `createDiscreteApi` 对应能力 |

## 4. 动态图标映射

### 4.1 侧边栏字符串图标

`frontend/src/constants/nav.ts` 当前有 8 个字符串图标名，消费于 `DashboardLayout.vue` 的 `<component :is="item.icon">`。

建议在第 2 期引入单一图标库 `@vicons/ionicons5`，并把 `dashItems[].icon` 从字符串改为显式组件引用：

| 当前字符串 | 建议组件 | 用途 |
|---|---|---|
| `icon-dashboard` | `GridOutline` | 概览 |
| `icon-safe` | `KeyOutline` | 密钥 |
| `icon-swap` | `SwapVerticalOutline` | 渠道 |
| `icon-computer` | `DesktopOutline` | 运营 |
| `icon-user-group` | `PeopleOutline` | 用户 |
| `icon-gift` | `GiftOutline` | 兑换 |
| `icon-settings` | `SettingsOutline` | 设置 |
| `icon-robot` | `CpuOutline` | Agent |

### 4.2 静态图标映射

| Arco 图标 | 建议 Ionicon | 出现次数 |
|---|---|---:|
| `icon-book` | `BookOutline` | 1 |
| `icon-bulb` | `BulbOutline` | 1 |
| `icon-close` | `CloseOutline` | 2 |
| `icon-copy` | `CopyOutline` | 7 |
| `icon-delete` | `TrashOutline` | 2 |
| `icon-down` | `ChevronDownOutline` | 3 |
| `icon-download` | `DownloadOutline` | 2 |
| `icon-edit` | `PencilOutline` | 1 |
| `icon-export` | `LogOutOutline` | 1 |
| `icon-filter` | `FilterOutline` | 2 |
| `icon-gift` | `GiftOutline` | 2 |
| `icon-image` | `ImageOutline` | 1 |
| `icon-launch` | `OpenOutline` | 4 |
| `icon-menu` | `MenuOutline` | 2 |
| `icon-plus` | `AddOutline` | 7 |
| `icon-record-stop` | `StopOutline` | 2 |
| `icon-refresh` | `RefreshOutline` | 5 |
| `icon-right` | `ChevronForwardOutline` | 6 |
| `icon-robot` | `CpuOutline` | 2 |
| `icon-safe` | `KeyOutline` | 2 |
| `icon-search` | `SearchOutline` | 8 |
| `icon-send` | `SendOutline` | 2 |
| `icon-settings` | `SettingsOutline` | 1 |
| `icon-swap` | `SwapVerticalOutline` | 1 |
| `icon-sync` | `SyncOutline` | 4 |
| `icon-thunderbolt` | `FlashOutline` | 1 |

模型品牌图标继续复用 `components/common/LobeIcon.vue` 与 `@lobehub/icons-static-svg`，不纳入本次通用图标替换。

## 5. 样式覆写映射

`frontend/src/styles/arco-overrides.css` 共 333 行，包含 120 次、61 个唯一 `.arco-*` 类引用。迁移策略不是逐条寻找 Naive 同名内部类，而是转换为：

1. Naive `themeOverrides.common` 与组件主题变量；
2. 项目公共布局类；
3. 少量页面 scoped 样式；
4. 删除不再需要的 Arco 内部类覆写。

| 现有区段 | 行号 | Naive 迁移目标 |
|---|---|---|
| 全局字体与数字 | 14–33 | `common.fontFamily`、数字 `tabular-nums` 公共类 |
| 表格 | 39–129 | `DataTable` 主题变量 + `size="small"` + 行内控件公共类 |
| 按钮 | 131–159 | `Button` 主题变量 + 主按钮阴影 + active 位移 |
| 标签 | 161–174 | `Tag` 主题变量 |
| 输入类控件 | 176–196 | `Input` / `InputNumber` / `Select` 主题变量 |
| 表单与描述列表 | 198–215 | `Form` / `FormItem` / `Descriptions` 主题变量 |
| 弹窗、抽屉、弹层 | 217–249 | `Modal` / `Drawer` / `Popover` / `Dropdown` 主题变量 |
| 分页、消息、标签页、开关 | 251–307 | `Pagination` / `Message` / `Tabs` / `Switch` 主题变量 |
| 空态与加载 | 309–317 | `Empty` / `Spin` 主题变量 |
| 窄屏表格 | 319–326 | 公共响应式类或 DataTable 容器样式 |
| 窄屏弹层 | 328–332 | Modal / Drawer 公共最大宽度规则 |

## 6. 直接导入 Arco 的文件

以下 26 个文件需要在第 2–6 期逐批清理：

```text
App.vue
components/auth/AuthDialog.vue
components/auth/GuestDialog.vue
components/models/ModelAddDrawer.vue
components/models/ModelCard.vue
components/models/ModelDetailDrawer.vue
components/studio/ChatInput.vue
components/studio/ChatMessages.vue
components/studio/SessionSidebar.vue
layouts/AppHeader.vue
main.ts
router/index.ts
stores/agent.ts
stores/user.ts
utils/feedback.ts
views/Dashboard/AgentChat.vue
views/Dashboard/Channels.vue
views/Dashboard/Keys.vue
views/Dashboard/Operations.vue
views/Dashboard/Overview.vue
views/Dashboard/RedemptionCodes.vue
views/Dashboard/Settings.vue
views/Dashboard/UserList.vue
views/models/index.vue
views/monitor/index.vue
views/studio/index.vue
```

## 7. 迁移顺序建议

1. **入口与主题**：`main.ts`、`App.vue`、`styles/index.css`、新建 Naive 主题配置。
2. **命令式 API**：`utils/feedback.ts`、router、stores，再收敛页面中的直接 `Message` 调用。
3. **公共布局**：`AppHeader.vue`、`DashboardLayout.vue`、`constants/nav.ts`。
4. **公开页面**：首页、模型广场及其组件。
5. **核心交互**：工坊、监控、维护 Agent。
6. **控制台**：概览、密钥、渠道、用户、兑换码、运营、设置。
7. **收尾**：删除 `arco-overrides.css`、Arco 依赖和全部 `.arco-*` 引用。
