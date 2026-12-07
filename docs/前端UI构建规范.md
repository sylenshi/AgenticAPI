# 前端 UI构建规范文档

> 适用范围：`frontend/` 目录下所有页面与组件。本规范是全局约定，新增页面、改造旧页面、以及让 AI 生成界面时，都应以本文档为准。
>
> 风格定位：**企业级 SaaS 控制台**（浅色专业控制台方向，视觉规格见 `docs/naive-ui-migration/phase-1/visual-direction.md`），整体追求"工程产品的精确感"，克制、紧凑、信息密度优先，**避免"AI 生成感"的营销页套路**（详见第 12 节）。
>
> **2026-12 改版**：组件库全面迁移到 Naive UI（第 6 期收尾），Arco 运行时依赖与 `arco-overrides.css` 已移除；视觉令牌、紧凑密度、布局与字体体系保持不变，组件默认外观统一由 `theme/naive.ts` 的 `themeOverrides` 注入。本文档已同步代码现状。

---

## 1. 基本原则

1. **只用 Naive UI 一个组件库**。禁止引入 Element Plus、Ant Design、Arco Design Vue 等其他组件库；禁止用原生 HTML 元素复刻已有组件（不要手写下拉框、弹窗、分页器）。组件按需显式 `import { NButton } from 'naive-ui'`，不做全局注册。
2. **只做亮色主题**，不考虑暗色切换。颜色一律引用 CSS 变量（见第 3 节），禁止在页面里写死十六进制色值（阴影 rgba、装饰性渐变除外）。
3. **紧凑密度基调**。控制台类页面以信息密度优先：表格 13px、控件默认 32px 高、卡片内边距 12–20px。不要为了"透气"放大留白。
4. **主色只承载交互语义**。蓝色（`--color-primary`）只用于可点击/可操作的元素；数据的区分度靠扩展强调色与中性色完成（见第 4 节），避免整页一片蓝。
5. **三层 CSS 架构**：全局令牌（`styles/variables.css` + `theme/naive.ts`）→ 共享页面模式 → 页面局部 scoped 样式。哪层写什么见第 10 节。
6. **字体只用三个角色令牌**（`--font-sans` / `--font-display` / `--font-mono`），规则见第 3 节字体系统。

---

## 2. 技术栈与组件约定

| 项 | 约定 |
| --- | --- |
| 组件库 | `naive-ui`（按需显式 import，不做全局注册）；`zhCN` / `dateZhCN` 中文 locale 与 `themeOverrides` 由 `App.vue` 的 `NConfigProvider` 挂 `@/theme/naive.ts` 的 `naiveConfigProviderProps` 统一提供，全站只此一份 |
| 图标 | 通用图标用 `@vicons/ionicons5` **显式导入组件**（`<SearchOutline/>`、`<PlusOutline/>`…，禁止字符串图标与整包注册）；**模型品牌图标用 `@/components/common/LobeIcon.vue`**（见第 8 节） |
| 字体 | `@fontsource-variable/public-sans`、`@fontsource-variable/manrope`、`@fontsource-variable/jetbrains-mono` 自托管（见第 3 节） |
| 提示反馈 | 轻提示用 `Message.success/error/warning`（**从 `@/utils/message` 导入**——内部是 `createDiscreteApi` 单例，与 `NConfigProvider` 同源主题与中文配置；不要直接从 `naive-ui` 引 `useMessage` 另建容器）；确认弹窗用 `confirmDialog()`（`@/utils/feedback`），**不要**自己拼 NModal 做确认框 |
| 表格 | 一律 `NDataTable` + 独立 `NPagination`（详见 2.1 节） |
| 弹层 | 对话框 `NModal`（内容型用 `preset="card"`；纯确认一律走 `confirmDialog()`）；侧边详情/配置用 `NDrawer`（`v-model:show`、`display-directive="if"`，自绘固定头部/滚动正文/固定底部，详见 2.2 节） |
| 表单 | `NForm` + `label-placement="top"`；实例类型 `FormInst`；校验用 Naive（async-validator）规则（`{required, trigger, message}` / `validator` 返回 boolean/Promise）；Naive 没有 `resetFields()`，重置 = 手动还原字段值 + `restoreValidation()` |

**组件尺寸规则**：默认尺寸（medium，32px）。工具栏/表格旁的次要操作可用 `size="small"`（28px），表格内图标/文字按钮用 `size="tiny"`（24px）；`size="large"` 只允许出现在首页 Hero 主行动点。

### 2.1 表格与批量操作

- **列定义**：`DataTableColumns<T>` 定义在 script（依赖权限/异步数据的列放进 `computed`），每列显式给 `width`；文本溢出用 `ellipsis: { tooltip: true }`；自定义内容（状态标签、操作按钮、格式化数字）一律 `render: (row) => h(NTag/NButton/…)`，不用插槽拼接。
- **渲染函数样式**：`h()` 创建的表格单元格节点不会自动带上页面的 scoped 属性；局部类使用页面容器限定的 `:deep()` 选择器，用户名与角色并排、昵称另起一行，避免信息粘连。
- **选择列与勾选**（批量操作页）：columns 首列放 `{ type: 'selection' }`，勾选集合用 `:checked-row-keys` + `@update:checked-row-keys` 受控持有，`:row-key` 返回业务主键；需禁选某类行时在 selection 列配 `disabled(row)`（如已核销的兑换码）。批量操作条在勾选后浮现，操作完成后清空 `checkedRowKeys`。
- **独立分页**：`NDataTable` 固定 `:pagination="false"`；表格下方放独立 `NPagination`（套 `.table-pagination` 类右对齐）：`v-model:page` + `v-model:page-size` + `:item-count`（总数）+ `:page-sizes`，需要时加 `show-size-picker` / `show-quick-jumper`，`#prefix` 槽显示"共 N 条"。筛选条件变化时把 page 重置为 1。
- **固定列与横向滚动**：列合计超出容器时必须给 `:scroll-x`（横向滚动而不是挤压换行）；操作列放最右并 `fixed: 'right'`（首列标识列可 `fixed: 'left'`），窄屏下关键列始终可见；需要用户自调列宽的列加 `resizable: true`。
- **表格内控件压到 mini 档**：`NButton size="tiny"`（24px 高）、`NTag size="small"`（18px 高），避免撑高 28px 行；行内数字依赖全局 `tabular-nums` 等宽对齐。

### 2.2 弹层（NModal / NDrawer）

- **NModal**：内容型弹窗用 `preset="card"` + `v-model:show` + `title`；表单提交类弹窗自绘底部按钮区（确认按钮带 `:loading`，失败保留输入）。确认类弹窗一律走 `confirmDialog()`，不要手写。
- **NDrawer**：侧边详情/配置抽屉统一 `v-model:show` + `display-directive="if"`（关闭即卸载、重置内部状态）；宽度用 `min(620px, calc(100vw - 32px))` 或 `:content-style="{ maxWidth: 'calc(100vw - 32px)' }"` 做窄屏兜底。Naive 的 `NDrawer` 不提供内置的 header/footer 插槽，抽屉内**复用固定三段布局**（`.drawer-layout` flex 纵向）：
  - `.drawer-header`：标题 + 右侧 `size="tiny"` 关闭按钮（`CloseOutline`，带 `aria-label`）；
  - `.drawer-body`：`flex: 1; overflow-y: auto` 滚动正文；
  - `.drawer-footer`：固定底部操作区（删除类红色按钮靠左、取消与主操作靠右）。
- **可访问性**：Escape 与遮罩可关闭，关闭后焦点归还触发按钮；抽屉/弹窗标题作为可访问名称暴露（`aria-label` 或对话框 title）。

---

## 3. 设计令牌（`src/styles/variables.css`）

### 颜色

| 令牌 | 值 | 用途 |
| --- | --- | --- |
| `--color-primary` | `#165dff` | 主操作：主按钮、链接、选中态、可交互强调 |
| `--color-primary-lighter` | `#e8f3ff` | 选中底色、Hover 浅底 |
| `--color-success` / `-light` | `#00b42a` / `#e8ffea` | 成功、启用、免费分组 |
| `--color-warning` / `-light` | `#ff7d00` / `#fff7e8` | 警告、阈值告警 |
| `--color-error` / `-light` | `#f53f3f` / `#ffece8` | 错误、停用、删除 |
| `--color-violet` / `-lighter` | `#722ed1` / `#f5e8ff` | 扩展强调色（工坊、次级区分） |
| `--color-cyan` / `-lighter` | `#14c9c9` / `#e8fffb` | 扩展强调色 |
| `--color-gold` / `-lighter` | `#f7ba1e` / `#fffce8` | 扩展强调色 |
| `--color-vermilion` / `-lighter` | `#f77234` / `#ffece8` | 扩展强调色（VIP 等） |

中性色用 `--color-gray-50…900`（gray 阶，见 variables.css）：文字 `--color-text`（gray-900）/ `--color-text-secondary`（gray-700）/ `--color-text-muted`（gray-500）；边框 `--color-border`（gray-200）；内容区底 `--color-bg-layout`（gray-100）。

### 字体系统（三角色）

网络字体在 `styles/index.css` 顶部通过 `@fontsource-variable/*` 包自托管引入——**随构建打包、不走 CDN（国内直连可用）**，按 unicode-range 子集切分，浏览器只下载实际用到的 latin 子集（三套合计约 89KB）。

| 令牌 | 字体链 | 用途 |
| --- | --- | --- |
| `--font-sans` | **Public Sans Variable**（拉丁）→ **MiSans VF**（中文，自托管）→ HarmonyOS Sans SC → MiSans → PingFang SC → Microsoft YaHei → system-ui | 控制台页正文、表单、表格、Naive 组件（首页/顶栏例外） |
| `--font-display` | **Playfair Display Variable**（拉丁）→ **Noto Serif SC / 思源宋体**（中文） | 品牌字（顶栏 "AgenticAPI"）、首页 Hero 与分屏大标题（保留改版前衬线气质） |
| `--font-mono` | **JetBrains Mono Variable** → ui-monospace → Consolas | 代码、API 密钥、模型价格、统计数值、眉题、屏码 |

规则：

- **控制台页中文统一走 MiSans VF**（`misans` 包，可变字重 150-700，56 个 unicode-range 分片按需加载）；**首页与顶栏品牌字例外**：在 `.home-page` 作用域重定义 `--font-sans` / `--font-display`，保留改版前的系统字体与衬线展示字。拉丁网络字体在前、中文字体在后，浏览器按字符逐个回落。
- **新增字体必须走 @fontsource 包 + variables.css 令牌**；禁止引 CDN 字体链接（Google Fonts 等）、禁止在页面里写裸 `font-family` 字符串。
- **所有数字加 `font-variant-numeric: tabular-nums`**（reset.css 已在 `body` 上全局开启，个别数字容器在样式里再显式声明），等宽对齐是控制台质感的关键。
- 展示字体（display）只用于品牌与落地页大标题；控制台内的页面标题（`.page-head h1`）用正文 sans，保持后台风。

### 字号

- 页面主标题 22px（`--text-page-title`）、卡片标题 14–16px、正文 14px、辅助 12–13px、表格 13px / 行高 20px / 单元格上下 padding 4px（≈28px 行高，已在 `theme/naive.ts` 的 DataTable 主题覆写）。

### 圆角 / 阴影 / 间距

- 圆角：控件圆角为 5px（`--radius-sm`）。内容面板采用 `--radius-panel`（8px）。
- 阴影克制：静止用 `--shadow-sm` 或不用（边框负责分隔），悬停最多 `--shadow-sm/md`。
- 间距一律用 `--space-*`（4px 步进）；页面容器水平 padding 24px、垂直 20px。

---

## 4. 配色使用规则（避免整页一蓝）

1. **蓝色 = 可交互**；**扩展色 = 区分**。同屏出现多张统计卡、多组标签、多条曲线时，用不同强调色区分，而不是全部 primary。
2. **卡片层级**。工作区采用浅灰画布，以独立白色模块区分内容。监控页不加整体外框，指标共用一条带分隔线的信息带，图表分别使用同级白色模块。维护 Agent 保留对话主容器与设置侧栏的细边框，回复不重复加框；侧栏按会话、审批、上下文、提示排列，分组之间使用分隔线。会话区采用标题栏小号新建按钮、无内层边框的列表与底部低强调清空入口。Token、费用、余额等数据卡片统一使用白底、细边框和深色等宽数字，`stat-feature` 不再附加渐变。仅 `.workspace-head` 页面标题与首页少量产品展示区域使用 `neon-glass-header.webp` 青紫霓虹玻璃背景，通过局部裁切与留白维持可读性；工具条、抽屉标题、会话列表和消息气泡不使用装饰背景。
3. **标签色按语义映射**（Naive `NTag` 类型色）：有语义的标签集中走 `groupTagColor()`（`@/utils/model`）——免费=`success`、VIP=`warning`、其他分组=`info`；状态类标签：启用=`success`、停用=`error`、访客/无类型=`default`。**无语义的标签**（模型自定义标签、渠道名等）一律用默认 `NTag size="small"` 中性灰，不做花色。
4. **图表色板**：`@/components/monitor/LineChart.vue` 的 `PALETTE`（蓝/绿/橙/红/青/紫…），新增图表直接复用，不要自造色板。
5. 状态优先用**小色点**（`.status-cell` + `.status-dot`，`components.css` 提供 on/off 两态）或 `NTag`，不要为大块信息加彩色背景。

---

## 5. 布局骨架

- 顶部导航 `AppHeader`：56px（`--layout-header-height`），白底 + 底部边框，吸顶。
- 控制台 `DashboardLayout`：左侧白底侧栏 176px（`--layout-sidebar-width`），菜单项 = Ionicons 显式图标组件 + 文字（`nav.ts` 的 `dashItems[].icon` 是显式组件引用；窄屏收为纯图标时保留 `title`），激活态 = `--color-primary-lighter` 底 + 主色文字；内容区底色 `--color-bg-layout`。
- 页面容器：`height: 100%; overflow-y: auto; padding: var(--space-5) var(--space-6);`。
- 新增控制台页面：在 `src/constants/nav.ts` 的 `dashItems` 注册（含 `icon` 字段，显式引用 `@vicons/ionicons5` 图标组件）。
- **断点约定**：`≤768px` 为窄屏、`≥769px` 为桌面（不再混用 767/768，避免导航展开与侧栏收起在 768px 同时生效）；抽屉/弹窗宽度不要写死大于 `calc(100vw - 32px)`。

---

## 6. 共享页面模式（`src/styles/components.css`）

这些类多页面复用，**优先使用而不是在页面里重写**：

| 类名 | 用途 |
| --- | --- |
| `.page-head` + `.page-head-desc` | 页面标题区（h1/h2 22px/bold + 一句描述，标题独占首行；搜索与批量操作工具栏放在下方内容区、表格上方） |
| `.stat-cards` / `.stat-card` / `.stat-label` / `.stat-value` | 统计卡（auto-fit 自适应列数，3/4 张都无需页面反写；`stat-feature` 兼容旧结构，保持白底；数值 24px 等宽） |
| `.filter-bar` / `.filter-bar--plain` | 独立工具条可用浅底边框；放入内容容器时用 plain 去掉底色、边框与内边距，避免嵌套卡片 |
| `.page-card` | 控制台白卡容器（边框 + 8px 圆角 + 16/20px 内边距 + 轻阴影） |
| `.table-pagination` | 表格下方独立 `NPagination`（右对齐） |

典型结构：

```vue
<header class="page-head">
  <h1>页面名</h1>
  <p class="page-head-desc">一句话说明</p>
</header>
<div class="filter-bar">…筛选控件 + 查询按钮…</div>
<n-data-table :columns="columns" :data="list" :row-key="(row) => row.id"
              :pagination="false" :scroll-x="1000" :bordered="true"/>
<n-pagination v-model:page="page" v-model:page-size="pageSize"
              :item-count="total" :page-sizes="[10, 20, 50]"
              show-size-picker show-quick-jumper class="table-pagination">
  <template #prefix="{ itemCount }">共 {{ itemCount ?? 0 }} 条</template>
</n-pagination>
```

---

## 7. 组件主题定制（`src/theme/naive.ts`）

组件库默认外观的调整集中在 `themeOverrides`（单一来源，`NConfigProvider` 与 `utils/message.ts` 的离散 API 共用同一份），**页面里不要再重复设置**。已覆盖的关键项：

- **表格**：13px、表头 12px/600 浅灰底（`#f2f5fc`）+ 下边框、单元格 padding 4/12px + 行高 20px（≈28px 行高）、表头 padding 6/12px、行 hover 极浅蓝（`#edf4ff`，同 `--color-row-hover`）。
- **控件三档高度与圆角**：Button / Input / InputNumber / Select / DatePicker / Radio 默认 32px、small 28px、tiny 24px，5px 圆角、13px 字号、`boxShadowFocus` 统一焦点环（`0 0 0 2px rgba(22, 93, 255, 0.15)`）；Tag 高 20/18px、5px 圆角——表格内 mini 控件不撑行。
- **表单与描述列表**：表单标签 13px/500、反馈文案 12px；Descriptions 13px、`6px 10px` 紧凑内边距；Pagination 页码项 24/28px。
- **弹层**：Modal / Drawer / Dialog 8px 圆角、标题 16px/600、抽屉 body padding 16/20px、统一遮罩投影；Message 卡片化样式（8px 圆角、最大宽 380px）。
- **同源取值**：品牌色 `#165dff`（含 hover `#4080ff` / pressed `#0e42d2`）、成功/警告/错误色、字体链、body/卡片/表头底色全部对齐 variables.css，改令牌时两处同步。

需要新的全局组件外观调整 → 加到 `themeOverrides` 并注明原因；跨页面布局模式 → `components.css` 公共类；页面级微调 → scoped 样式引用令牌变量。

---

## 8. 模型图标（LobeIcon）

```vue
import LobeIcon from '@/components/common/LobeIcon.vue'
<LobeIcon :name="model.icon" :fallback="model.name" :size="24"/>
```

- `name` 取数据库 `models.icon` 字段：lobehub 图标名（`Qwen`、`OpenAI`、`Claude.Color` 点号语法取色版优先），也支持 http(s) 图片链接。
- 加载失败或为空时显示 `fallback` 首字母灰底圆标，**不会报错**。
- 图标按需懒加载（`import.meta.glob` 分包），不要整包引入。
- 模型卡片图标容器：40px 灰底方块（`--color-gray-50`），图标 32px。
- 管理端配置模型时提供"图标名输入 + 实时预览"（参考模型广场配置抽屉的 `icon-field`）。
- `llm_models.label` 是逗号分隔的模型标签，不是展示名；管理表单与 Agent 工具都应保持这一语义。

---

## 8.5 导航栏用户头像与下拉菜单（AppHeader）

- **主导航**（v0.15.2）：`navItems` 共 5 项（首页 / 模型广场 / 模型工坊 / 监控面板 / 控制台）；「文档」入口在用户下拉菜单而非主导航，未登录顶栏无文档入口（首页末屏 CTA 与 `/docs` 直链仍可达）。
- **头像**（v0.15.0）：已登录显示预设头像图（`userInfo.avatar`，前端静态资源 `/avatars/avatar-N.png` 共 6 张，`n-avatar` 32px 圆形 + `object-fit: cover` 裁剪，视觉高度与左侧 36px 品牌 logo 协调）；`avatar` 为 null（存量老账号）回退显示展示名首字符主色圆标，两种形态共用 `.user-avatar` 基础样式。
- **下拉菜单**（`n-dropdown trigger="click"`，`options` 数据驱动、图标 `h(组件)` 显式渲染）：四项 —— ①「余额 X.XX 元」（`KeyOutline`，数字 `tabular-nums`、`formatAmount` 两位小数，点击跳 `/dashboard/overview`）；②「切换头像」（`SwapVerticalOutline`，点击调 `PUT /user/avatar` 随机换一张，无需确认弹窗）；③「使用文档」（v0.15.2，`BookOutline`，跳 `/docs`）；④ 分隔线（`type: 'divider'`）+「退出登录」（`LogOutOutline`，保留红色确认弹窗）。菜单展开时调一次 `fetchUserInfo()` 刷新余额实时值。

---

## 9. 对话消息与 Markdown 排版（模型工坊）

工坊对话窗口（`components/studio/ChatMessages.vue`）是全站唯一的富 markdown 渲染场景，排版规则集中在其 `.markdown-body` 的 `:deep` 规则里，**新增渲染需求扩展这里，不要另起炉灶**：

- **气泡基调**：正文 13–14px、行高 1.7–1.8；用户气泡 `--color-primary-lighter` 底、右下角收小圆角。AI 回复采用白底、细边框和轻阴影，桌面内边距 20px，窄屏收紧为 10–12px；模型身份行与推理折叠区使用中性底色。
- **标题不做层级跳跃**：AI 输出的 `# ~ ######` 统一压在 14–17px、semibold——绝不让浏览器默认的 2em 大标题出现。
- **统一垂直节奏**：段落/列表/代码块/表格/引用块一律 10px 上下间距；`:first-child` / `:last-child` 清零外边距，避免气泡首尾出现空隙。
- **列表**：去掉浏览器默认 1em 边距，缩进 1.5em、行间距 3px。
- **表格**：`display: block` 使宽表可横向滚动；表头浅灰底，数字 `tabular-nums`。
- **代码**：代码块 12px 等宽、深色底（gray-800）；行内代码 12px、浅灰底（gray-200）。
- **思维链块**：淡蓝灰底、细描边与可聚焦的折叠按钮，正文 12px/1.8 行高，限高 220px 内部滚动。
- **消息底部**：token 用量行用 `--font-mono` 11px，与正文之间加细分割线；复制和重新生成入口常驻。

### 9.1 工坊布局与输入区

- **两栏布局**：`views/studio/index.vue` 采用「左侧会话栏 + 右侧对话工作区」，不再保留独立右侧参数栏；窄屏会话栏收进抽屉，顶栏不再重复展示当前模型。
- **输入卡片**：`ChatInput.vue` 用白色卡片统合 `ComposerMeta.vue`、附件区、文本输入与工具栏，`:focus-within` 显示焦点环；卡片位于内容轴底部，内容轴由 `--layout-studio-content`（824px）约束。
- **模型与上下文**：模型切换和当前会话上下文水位放在输入卡片顶部。模型选择按 free / VIP 分组并使用 `LobeIcon`，无效模型回落到首个可用模型；模型选择按用户隔离保存到 localStorage。
- **品牌表达**：工坊工作区使用纯浅灰画布，保留模型品牌图标；侧栏统一中性色，选中项用浅灰底与加粗标题区分。列表移除彩色色点和分组计数，重命名、导出和删除统一收进会话操作菜单，底部只显示“清空”。
- **快速开始**：欢迎页固定展示 4 条自包含的真实任务，点击后逐字作为首条消息发送；不使用"这段 / 两个模型 / 一份表"等缺失上下文，不依赖用户先开启联网搜索。
- **能力边界**：输入工具栏只保留文本、图片上传/粘贴/拖入、联网搜索与发送/停止；**不再提供语音输入和高级参数面板**。工坊对话接口只发送 `model`、`messages`、`enable_search`，温度、Top P、最大输出和系统提示词由上游默认值决定。

### 9.2 模型广场筛选侧栏

- **职责分离**：搜索位于结果栏。筛选侧栏负责排序、分组、标签和能力筛选。管理员使用页头的「添加模型」。
- **容器与层级**：桌面侧栏为贴齐页面左侧、全高的固定白色面板，仅保留右侧分隔线，不使用悬浮卡片的外边距、圆角或阴影；标题栏集中展示标题、生效条件和唯一关闭按钮，不用 01–05 序号与重复徽标制造噪音。窄屏才使用覆盖式抽屉。
- **排序规则**：排序使用"字段 + 方向"合并的单一控件（如名称 A→Z / Z→A、输入价格低→高 / 高→低），不再拆成字段下拉与升降序单选组；置顶模型始终优先，清空筛选不改变排序。
- **状态可见**：结果数、可单独移除的筛选 chip、一键清空和非默认排序始终显示在主内容区；侧栏收起后筛选仍然生效且状态不丢失。
- **筛选语义**：多选标签按"命中任意一个"过滤，必须在控件下明示；清空筛选不改变排序。
- **响应式与键盘**：≤768px 改为覆盖式抽屉，打开时聚焦关闭按钮，支持 Escape / 遮罩关闭并归还焦点；入口具备 `aria-expanded` / `aria-controls`，收起面板设置 `inert`。桌面折叠选择跨断点往返后保留。
- **内容对齐**：页头、筛选状态条、卡片网格和分页器共用 1440px 最大内容宽度，超宽屏保持左边缘与节奏一致；状态条采用轻量结果行与底部分隔线，不再使用外层白卡。
- **模型卡片**：图标 40px、名称 16px；价格区使用浅灰信息面板与等宽数字，底部用细分隔线区分能力标识和详情入口；置顶保留金色脊线，悬停只提亮边框与轻阴影。

---

## 10. CSS 三层架构

```
src/styles/
├── variables.css      # 第 1 层：设计令牌（颜色/字体/字号/间距，只放变量不放规则）
├── reset.css / layout.css / typography.css
├── components.css     # 第 2 层：通用组件类 + 跨页面共享模式（.page-head/.stat-cards/…）
└── index.css          # 汇总入口：顶部先 @fontsource 网络字体，再按序引上述模块
src/theme/
└── naive.ts           # 第 1 层的组件库侧：themeOverrides 单一来源（NConfigProvider 与离散 API 共用）
```

判断规则：

- **只在 ≥2 个页面出现的结构** → 提升到 `components.css` 共享模式。
- **只有本页面有的样式** → 组件内 `<style scoped>`，且必须引用令牌变量。
- **禁止**：页面里写死色值/字号 px（应引用变量）、复制另一页的大段 CSS、用 `!important` 或 `:deep(.n-*)` 覆盖组件默认外观（应调整 `themeOverrides` 或加公共类）。

---

## 11. 反馈与状态

- 操作结果：`Message.success/error(...)`（`@/utils/message`），文案说结果不说过程（"配置保存成功"）。
- 危险操作（删除、停用）：`confirmDialog(content, title, okText, true)` 红色确认。
- 加载中：表格用 `:loading`，按钮用 `:loading`；局部区块加载用 `NSpin`；不要用遮罩全屏 loading。
- 空状态：`NEmpty` + 一句引导文案放**默认插槽**（如"没有匹配的模型"）——Naive 默认英文 "No Data"，必须覆盖为中文。

---

## 12. 反"AI 味"守则（Do / Don't）

| Don't（AI 生成感） | Do（本站做法） |
| --- | --- |
| 渐变大标题、彩色 glow 文字 | 深色实字标题，最多一个关键词用主色（**首页 Hero 例外**：保留原有三色渐变关键词，按产品要求不动） |
| 胶囊徽章 + 火焰图标开场 | 小字号宽字距等宽眉题（`AGENTIC API · …`） |
| 三张一排的"功能卡 + 彩色圆角图标"网格 | 用真实产品 UI 模拟（模型卡、对话面板、图表、代码块）展示能力 |
| 大圆角 + 大阴影的浮空卡片 | 小圆角、边框分隔、几乎无阴影 |
| emoji / 装饰性图形 | Ionicons 线性图标、状态色点 |
| 全页同一种蓝色 | 主色交互 + 扩展色区分 + 语义标签色 |
| 假数据摆成完美三列 | 等宽数字、真实接口数据、未加载就空态 |
| 全站一种默认字体 | 三字体角色：正文 Public Sans / 展示 Playfair Display / 等宽 JetBrains Mono |

---

## 13. 首页特殊规范（六屏整页滑动）

首页 `src/views/home/index.vue` 是全站唯一的全屏滑动页面：

- 六屏结构：Hero → 模型广场 → 模型工坊 → 监控面板 → 控制台 → 开发文档。六屏沿用浅色画布和蓝、紫、青光晕，文档屏用深色代码窗口凸显接入示例。
- 字体：大标题（Hero/分屏）用 `--font-display`；眉题、屏码、指标数值用 `--font-mono`。
- 交互：滚轮 / 触摸滑动 / ↑↓与PageUp/PageDown 键 / 右侧圆点导航（悬停出名称）/ 左下角 `01 / 06` 屏码。翻页由 JS 劫持（700ms 锁防连触）。
- **≤768px 自动退化为普通纵向滚动**（桌面判定用 `min-width: 769px`，避免与侧栏 `max-width: 768px` 在 768px 同时生效），圆点与屏码隐藏；焦点在输入框/弹窗内时键盘不翻页（键盘监听识别语义弹层与 `*-modal` / `*-drawer` 容器）。
- 新增分屏：加一个 `.slide`（配 `slide-eyebrow/title/desc` + 产品 UI 模拟），并把标题加进 `sections` 数组即可，导航自动生效。

---

*本规范的对外展示版随文档站发布于 `frontend/public/docs/前端UI构建规范.md`（仅去引言与本尾注，技术约定与本文档一致）；对内改 UI 以本文档为准。*
