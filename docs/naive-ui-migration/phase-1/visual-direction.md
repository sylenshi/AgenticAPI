# Naive UI 迁移第 1 期：视觉方向与主题规格

> 状态：第 1 期设计基线
>
> 方向：浅色专业控制台
>
> 适用范围：`frontend/` 全站，以及后续 Naive UI 主题接入
>
> 本期边界：只定义规格，不安装 Naive UI，不修改运行时组件

## 1. 设计目标

现有前端已经是亮色、紧凑、信息密度优先的企业级控制台。第一期不推翻现有布局，而是把已有 CSS 设计令牌完整映射到 Naive UI，使迁移前后的颜色、字体、密度、圆角和交互反馈保持一致。

核心目标：

1. 保留 `#165dff` 品牌蓝和现有功能色体系。
2. 保留 `#f5f7fa` 页面灰底、白色卡片和细分隔线的层级。
3. 保留控制台 32 / 28 / 24px 三档控件高度。
4. 保留 2px 控件圆角、4–8px 容器圆角和克制阴影。
5. 让首页保持品牌表达，让模型广场与控制台保持专业、紧凑、易扫描。

## 2. 视觉原则

### 2.1 颜色

- 主色 `#165dff` 只用于可交互元素：主按钮、链接、选中态、焦点态。
- 页面底色使用 `#f5f7fa`，卡片、弹窗、表格和输入框使用 `#ffffff`。
- 次级底色使用 `#f7f8fa`，边框使用 `#e5e6eb`，行分隔线使用 `#f2f3f5`。
- 扩展强调色只承担区分语义，不替代主交互色。
- 状态必须同时使用颜色、图标或文字表达，不能只靠红/绿区分。

### 2.2 字体

继续复用现有三个字体角色：

| 角色 | 令牌 | 用途 |
|---|---|---|
| 正文 | `--font-sans` | 控制台、表单、表格、Naive 组件默认字体 |
| 展示 | `--font-display` | 首页 Hero、品牌字、分屏大标题 |
| 等宽 | `--font-mono` | 密钥、价格、统计数值、代码、眉题 |

Naive UI 的 `fontFamily` 使用与 `--font-sans` 相同的字体链。数字继续启用 `tabular-nums`。

### 2.3 密度与圆角

| 项目 | 规格 |
|---|---|
| 默认控件高度 | 32px |
| 次要控件高度 | 28px |
| 表格内 mini 控件 | 24px |
| 控件圆角 | 2px |
| 小卡片圆角 | 4px |
| 卡片 / 弹层圆角 | 6–8px |
| 顶部导航高度 | 56px |
| 控制台侧栏宽度 | 176px |
| 模型广场筛选侧栏 | 240px，中屏 220px |
| 表格字号 / 行高 | 13px / 20px |
| 表格单元格上下 padding | 4px |
| 表头上下 padding | 6px |

### 2.4 暗色策略

沿用现行规范：**本期只做亮色主题，不提供暗色切换**。CSS 令牌与 Naive 主题配置按语义组织，未来如需暗色，只需补充 `darkTheme` 与对应令牌，不改变组件使用方式。

## 3. CSS 令牌到 Naive UI 的映射

Naive UI 通过 `NConfigProvider` 的 `themeOverrides` 接收主题覆盖。第 2 期应将现有 CSS 变量值写入 JavaScript 主题配置，避免继续依赖 Arco 内部类名。

### 3.1 `common` 基础变量

| Naive 变量 | 取值 | 来源 / 用途 |
|---|---|---|
| `primaryColor` | `#165dff` | `--color-primary` |
| `primaryColorHover` | `#4080ff` | `--color-primary-light` |
| `primaryColorPressed` | `#0e42d2` | `--color-primary-dark` |
| `primaryColorSuppl` | `#4080ff` | 主色辅助态 |
| `infoColor` | `#165dff` | `--color-info` |
| `successColor` | `#00b42a` | `--color-success` |
| `warningColor` | `#ff7d00` | `--color-warning` |
| `errorColor` | `#f53f3f` | `--color-error` |
| `bodyColor` | `#f5f7fa` | `--color-bg-layout` |
| `cardColor` | `#ffffff` | `--color-white` |
| `modalColor` | `#ffffff` | 弹窗白底 |
| `popoverColor` | `#ffffff` | 下拉 / 气泡白底 |
| `tableColor` | `#ffffff` | 表格底色 |
| `inputColor` | `#ffffff` | 输入框底色 |
| `tagColor` | `#f7f8fa` | 标签 / 次级容器底 |
| `textColorBase` | `#1d2129` | `--color-text` |
| `textColor1` | `#1d2129` | 一级文字 |
| `textColor2` | `#4e5969` | `--color-text-secondary` |
| `textColor3` | `#86909c` | `--color-text-muted` |
| `textColorDisabled` | `#a9aeb8` | `--color-text-disabled` |
| `placeholderColor` | `#a9aeb8` | 占位文字 |
| `borderColor` | `#e5e6eb` | `--color-border` |
| `dividerColor` | `#f2f3f5` | `--color-border-subtle` |
| `closeColor` | `#86909c` | 关闭图标默认态 |
| `closeColorHover` | `#4e5969` | 关闭图标悬停态 |
| `borderRadius` | `2px` | `--radius-control` |
| `borderRadiusSmall` | `2px` | `--radius-sm` |
| `fontFamily` | 现有 `--font-sans` 字体链 | Public Sans / MiSans / 系统中文回退 |
| `fontWeightStrong` | `600` | `--font-semibold` |
| `boxShadowFocus` | `0 0 0 2px rgba(22, 93, 255, 0.15)` | `--color-focus-ring` |

### 3.2 组件级覆盖

| 组件 | 目标配置 |
|---|---|
| `Button` | 默认 32px、small 28px、mini 24px；2px 圆角；medium 字重 500；主按钮使用 `--shadow-primary` |
| `Input` / `InputNumber` / `Select` | 默认 32px；2px 圆角；13px 字号；焦点使用 `--color-focus-ring` |
| `Card` | 白底、`#e5e6eb` 边框、6px 圆角、`--shadow-card` |
| `DataTable` | 表头 `#f7f8fa`、12px/600；正文 13px/20px；单元格 padding 4px 12px；表头 padding 6px 12px；hover `#f4f8ff` |
| `Form` / `FormItem` | 垂直布局；表单项间距 12px；标签 13px、二级文字色 |
| `Descriptions` | 13px；label/value padding 6px 10px |
| `Modal` / `Drawer` | 8px 圆角；标题 16px/600；抽屉 body padding 16px 20px；遮罩 3px 模糊；窄屏最大宽度 `calc(100vw - 32px)` |
| `Pagination` | 13px；2px 圆角；当前页 semibold；跳页输入框保留可见边框 |
| `Message` | 13px；6–8px 圆角；`--shadow-md`；宽度约 380px |
| `Tag` | 2px 圆角；12px/18px；small 11px/16px |
| `Tabs` | 13px；激活标题 semibold |
| `Empty` / `Spin` | 13px；空态说明使用 `--color-text-muted` |

## 4. 页面级方向

### 4.1 首页

- 保留衬线展示字体和品牌 Hero。
- 首页以品牌表达为主，不使用控制台的高密度表格样式。
- 模型、工坊、监控、控制台四个分屏继续使用真实产品 UI 模拟，不使用抽象占位图。
- 主行动点保持清晰，辅助信息退到次级层级。

### 4.2 模型广场

- 桌面保持左侧 240px 筛选面板与右侧卡片网格。
- 页头、筛选状态条、卡片网格和分页器共用内容宽度。
- 已选筛选条件使用可单独移除的 chip。
- 卡片保持 40px 模型图标、16px 名称、浅灰价格面板和细分隔线。
- 窄屏筛选改为覆盖式抽屉，支持 Escape、遮罩关闭和焦点归还。

### 4.3 控制台

- 保持 176px 白色侧栏和浅灰内容区。
- 激活菜单使用浅蓝底 + 主色文字。
- 概览页保持三张统计卡、基本信息卡、资料表单和充值入口。
- 表格、表单和操作按钮保持紧凑密度，避免迁移后变得松散。

## 5. 交互与状态

- Hover / focus / active 使用 150–200ms 过渡。
- 按钮按压位移 1px，抽屉和弹窗进入使用 200–300ms。
- 所有 transform 动画必须响应 `prefers-reduced-motion`。
- 列表、表格、卡片和表单必须覆盖 populated、loading、empty、error、edge 五类状态。
- 错误提示必须说明发生了什么、可能原因和可执行的恢复动作。
- 表单校验在 blur 时触发；提交失败保留用户输入。

## 6. 第 2 期接入约束

1. 使用 `NConfigProvider` 统一注入 `zhCN`、`dateZhCN` 和 `themeOverrides`。
2. 组件内使用 `useMessage()` / `useDialog()` / `useNotification()`；router、store 等非组件上下文使用 `createDiscreteApi()`。
3. 不再依赖 `.arco-*` 内部类名；能由主题覆盖的样式写入 `themeOverrides`，剩余少量布局样式使用项目公共类。
4. `variables.css` 中与组件库无关的令牌继续保留。
5. 在运行时仍使用 Arco 的过渡期，暂不修改现行 `docs/前端UI构建规范.md` 的组件库约定；第 6 期完成迁移后再统一更新。
