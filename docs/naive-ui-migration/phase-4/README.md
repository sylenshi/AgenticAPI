# Naive UI 迁移第 4 期

> 状态：已完成
>
> 方向：浅色专业控制台
>
> 日期：2026-12-06

## 本期目标

将首页、模型广场、模型卡片、模型详情/添加抽屉、调用示例面板和文档页迁移到 Naive UI，统一公开页面的加载、空态与可访问性行为。`ModelFilterAside.vue` 与 `ModelConfigForm.vue` 已在第 3 期完成，本期不再重复迁移。

迁移只改变 UI 实现，不改变路由、权限、Pinia 状态结构、API/SSE、后端契约和数据库。

## 交付内容

### 1. 公共主题与标签映射

- 在 `frontend/src/theme/naive.ts` 增加 Radio/RadioButton 主题，保持 2px 圆角、28px 小尺寸和 `#165dff` 品牌选中态。
- 在 `frontend/src/utils/model.ts` 将分组标签配色从 Arco 色名改为 Naive `NTag` 类型：`free → success`、`vip → warning`、其他分组 → `info`。
- 继续复用 `naiveConfigProviderProps`、`utils/message.ts` 和 `utils/feedback.ts`，不引入第二套消息容器。

### 2. 首页

- `frontend/src/views/home/index.vue` 的 8 处 `a-button` 替换为 `n-button`。
- `icon-down`、`icon-right` 替换为显式导入的 `ChevronDownOutline`、`ChevronForwardOutline`。
- 删除 `.arco-btn`、`.arco-btn-primary` scoped 覆写，改用 `.home-action`、`.hero-primary` 项目 class 保持原字重、无默认阴影和 Hero 主按钮品牌外发光。
- 保留六屏结构、滚轮/触摸/键盘翻页、700ms 锁、圆点导航、Hero 视差、模型展示选卡规则和 `LineChart` 的 `renderer="svg"`。
- `prefers-reduced-motion` 降级逻辑和样式保留，未修改其实现。

### 3. 模型广场与模型组件

- `frontend/src/views/models/index.vue`：
  - `a-button/a-tag/a-pagination/a-empty` 替换为 `n-button/n-tag/n-pagination/n-empty`。
  - 分页改为 `v-model:page`、`v-model:page-size`、`:item-count`、`:page-sizes` 和 `show-size-picker`，继续绑定现有 `pageInfo`。
  - 空结果且存在筛选条件时增加“清除筛选”恢复动作。
  - 删除 `.arco-tag`、`.arco-btn-icon` 覆写，改用 `.filter-chip` 和项目按钮 class。
  - 保留搜索、分组、标签、视觉筛选、排序、置顶优先、分页收拢、筛选变化回第一页、窄屏抽屉、Escape、遮罩关闭和焦点归还逻辑。
- `frontend/src/components/models/ModelCard.vue`：
  - 迁移为 `n-tag/n-tooltip/n-button`，图标替换为 `FlashOutline`、`CopyOutline`、`ChevronForwardOutline`。
  - 文字按钮使用 `quaternary size="tiny"`，Tooltip 使用 `placement="top"`。
  - 保留拨测权限闸门、loading、成功/失败 2.5 秒高亮、复制模型名和详情 emit。
- `frontend/src/components/models/ModelDetailDrawer.vue`：
  - 迁移为 `n-drawer/n-tabs/n-tab-pane/n-descriptions/n-descriptions-item/n-tag/n-button`。
  - 对外模型由 `v-model:visible` 改为 `v-model:show`，使用 `display-directive="if"` 在关闭后卸载。
  - Naive `NDrawer` 不渲染 Arco 式 `header/footer` 插槽，因此在默认插槽内实现固定头部、滚动正文和固定底部，并补充关闭按钮与 `aria-label`。
  - 保留打开时重置到详情页、配置回填、管理员配置页签、保存/删除/取消行为。
- `frontend/src/components/models/ModelAddDrawer.vue`：
  - 使用相同的 `n-drawer` 布局和 `v-model:show`。
  - 保留每次打开重置表单、名称校验和 add emit。
- `frontend/src/components/models/ModelExamplePanel.vue`：
  - `a-button` 替换为 `n-button`，`a-radio-group/a-radio` 替换为 `n-radio-group/n-radio-button`，图标替换为 `CopyOutline`。
  - 保留 Base URL、API Key 自动获取、占位提示、curl/Python 示例切换和复制行为。

### 4. 文档页

- `frontend/src/views/docs/index.vue` 的自绘 spinner 替换为 `n-spin`，内联 SVG 空态替换为 `n-empty`。
- 中文空态标题和说明放入 `NEmpty` 默认插槽，避免显示默认英文 `No Data`。
- 左侧目录和右侧 TOC 的无 `href` 锚点改为原生 `button type="button"`。
- 当前文档增加 `aria-current="page"`，当前 TOC 项增加 `aria-current="location"`。
- 保留 Markdown fetch、DOCTYPE 检测、`.table-scroll`、TOC 生成、锚点滚动、IntersectionObserver 高亮和加载失败回退。

## 自动化测试

新增或扩展：

| 文件 | 覆盖内容 |
|---|---|
| `tests/smoke/app-home.spec.ts` | Naive 按钮/图标、首页模型卡、弹窗内方向键不翻屏 |
| `tests/smoke/theme.spec.ts` | Radio/RadioButton 主题令牌 |
| `tests/smoke/models-public.spec.ts` | 分页受控更新、筛选 chip、空态清除、父级 API/emit 编排、卡片拨测/复制/详情、抽屉重置与校验、示例语言切换 |
| `tests/smoke/docs.spec.ts` | Markdown 自动加载、NSpin/NEmpty、表格滚动容器、TOC、滚动高亮、文档切换和 SPA HTML 回退 |

验证结果：

- `npm test`：11 个测试文件、64 个用例全部通过。
- `npm run type-check`：通过。
- `npm run build`：通过；6787 个模块完成转换，仅有已有的 chunk 大于 500 kB 提示。
- `git -c core.whitespace=cr-at-eol diff --check`：通过。
- 本期迁移文件静态扫描无 `<a-*`、`.arco-*`、`<icon-*` 引用。

## 浏览器回归记录

- 1440px、768px、390px 下首页、模型广场、文档页均无横向溢出。
- 首页渲染 8 个 Naive 按钮、0 个 Arco 按钮；圆点导航可切换到 `02 / 06`。
- 首页登录弹窗内方向键不触发分屏翻页，ESC 可关闭弹窗。
- 模型广场搜索无结果时显示“清除筛选”，点击后恢复列表；三种屏宽下无 Arco 按钮或标签。
- 390px 筛选抽屉打开后焦点进入关闭按钮，Escape 关闭后焦点回到 `#filter-entry`，`aria-hidden` 与 `inert` 生效。
- 通过 Pinia 内存注入 15 个测试模型：第 2 页显示 3 张卡片，首张为 `browser-model-7`，激活页为 2。
- 模型详情抽屉显示正确 dialog 名称、标题和关闭按钮；“示例”页签显示 Base URL、API Key 占位、curl/Python 选项和复制示例按钮。
- 点击 Python 后示例代码切换为 `from openai import OpenAI`，关闭按钮可正常关闭抽屉。
- 文档页生成 17 个 TOC 按钮、17 个标题和 3 个 `.table-scroll`；点击“简介”后内容滚动且 `aria-current="location"` 正确；三种屏宽无横向溢出，TOC 在窄屏隐藏。
- 未执行真实模型新增、保存、删除、拨测或其他写操作；浏览器测试模型仅存在于页面内存。

## 已知问题与边界

- 本地后端未启动，`/models`、`/site/info`、`/channels/names` 等请求出现 `ECONNREFUSED`；页面按预期显示空态，浏览器回归使用本地内存数据。
- 管理员添加模型、配置保存/删除和真实拨测未做浏览器实测，相关编排与组件行为已由 mock 单元测试、类型检查和构建覆盖。
- 当前浏览器控制接口不提供 `emulateMedia`，因此 `prefers-reduced-motion` 仅确认代码与样式保留，未做浏览器动态模拟验收。
- 构建仍提示主 chunk 大于 500 kB，属于既有包体积问题，本期未引入新的类型或构建错误。
- Arco 依赖、全局注册、中文 Provider、`arco-overrides.css` 和双库焦点规则仍保留，属于第 6 期收尾内容。
- 未修改后端接口、路由权限、Pinia 状态结构、API/SSE 行为或数据库。

## 下一期

第 5 期迁移模型工坊、监控页和维护 Agent，重点验证 SSE 流式输出、停止回答、联网搜索事件、用量统计、消息渲染和人工审批，并统一图表配色、空状态、加载状态和错误提示。
