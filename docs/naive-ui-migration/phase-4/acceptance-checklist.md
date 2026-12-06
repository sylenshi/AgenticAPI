# Naive UI 迁移第 4 期：验收清单

> 约定：`[x]` 已执行并通过，`[!]` 已执行但存在已知问题，`[ ]` 未执行。

## 1. 范围与兼容边界

- [x] 首页、模型广场、模型卡片、详情/添加抽屉、调用示例面板迁移为 Naive UI。
- [x] 文档页加载与空态统一为 Naive UI，并补齐目录和 TOC 的可访问性。
- [x] `ModelFilterAside.vue`、`ModelConfigForm.vue` 未重复迁移。
- [x] 组件 props、emit、`defineModel`、路由跳转与权限过滤契约保持。
- [x] 未修改后端接口、数据库、Pinia 状态结构或 API/SSE 行为。
- [x] Arco 全局注册、中文 Provider、`arco-overrides.css` 和双库焦点规则保留。
- [x] 本期迁移文件不再包含 Arco import、`<a-*` 标签、`.arco-*` 样式或 `<icon-*` 全局图标引用。

## 2. 公共主题与模型标签

- [x] Radio/RadioButton 主题接入 `frontend/src/theme/naive.ts`。
- [x] 分段选择保持 2px 圆角、28px 小尺寸和品牌选中态。
- [x] `groupTagColor()` 返回 Naive `NTag` 类型：`success/warning/info`。
- [x] Message/Dialog/Notification 继续复用 `utils/message.ts` 单例。
- [x] 未引入第二套 `useMessage()` 消息容器。

## 3. 首页

- [x] 8 处 `a-button` 替换为 `n-button`，primary/default/ghost 语义保留。
- [x] `icon-down`、`icon-right` 替换为显式 Ionicons 5 组件。
- [x] 删除 `.arco-btn`、`.arco-btn-primary` scoped 覆写。
- [x] 六屏结构、滚轮/触摸/键盘翻页、700ms 锁和圆点导航保持。
- [x] Hero 视差、模型展示选卡规则和 SVG 图表渲染保持。
- [x] 首页弹窗内方向键不触发分屏翻页，ESC 可关闭弹窗。
- [!] `prefers-reduced-motion` 代码与样式已保留；当前浏览器控制接口不提供 `emulateMedia`，未做浏览器动态模拟验收。

## 4. 模型广场与模型组件

- [x] 模型广场按钮、标签、分页和空态迁移为 Naive UI。
- [x] 分页绑定现有 `pageInfo`，支持页码、每页条数和筛选变化回第一页。
- [x] 筛选 chip 可单独关闭，也可清除全部。
- [x] 空结果且存在筛选条件时显示“清除筛选”动作。
- [x] 窄屏筛选抽屉保留 Escape、遮罩关闭、焦点归还、`aria-hidden` 和 `inert`。
- [x] 模型卡片标签使用 Naive `NTag` 类型。
- [x] 模型卡片保留拨测 loading、成功/失败短暂高亮、复制模型名和详情 emit。
- [x] 未登录拨测唤起登录，不调用拨测接口。
- [x] 模型详情抽屉保留详情/示例/配置页签、配置回填和管理员操作。
- [x] 详情与添加抽屉使用固定头部、滚动正文和固定底部。
- [x] 抽屉具备可访问名称和关闭按钮，关闭后卸载。
- [x] 添加抽屉每次打开重置表单，空名称阻止提交。
- [x] 调用示例保留 Base URL、API Key、curl/Python 切换和复制行为。
- [!] 管理员添加模型、配置保存/删除和真实拨测未做浏览器实测，已由 mock 单元测试、类型检查和构建覆盖。

## 5. 文档页

- [x] 自绘 spinner 替换为 `n-spin`。
- [x] 内联 SVG 空态替换为 `n-empty`，中文内容正常显示且无默认英文 `No Data`。
- [x] 左侧目录和右侧 TOC 改为可键盘聚焦的原生按钮。
- [x] 当前文档标记 `aria-current="page"`。
- [x] 当前 TOC 项标记 `aria-current="location"`。
- [x] Markdown fetch、DOCTYPE 检测、表格滚动容器和 TOC 生成保持。
- [x] 文档切换重新请求、重建 TOC 并断开旧滚动监听。
- [x] SPA HTML 回退仍显示文档加载失败并清空 TOC。

## 6. 自动化验证

- [x] `npm test`：11 个测试文件、64 个用例全部通过。
- [x] `npm run type-check`：通过。
- [x] `npm run build`：通过。
- [x] 新增 `models-public.spec.ts` 覆盖模型页面、卡片、抽屉和示例面板。
- [x] 新增 `docs.spec.ts` 覆盖文档加载、空态、表格、TOC、滚动高亮和错误回退。
- [x] 更新 `app-home.spec.ts` 与 `theme.spec.ts`。
- [x] `git -c core.whitespace=cr-at-eol diff --check` 通过。

## 7. 浏览器回归

- [x] 1440px：首页、模型广场、文档页无横向溢出。
- [x] 768px：首页、模型广场、文档页无横向溢出。
- [x] 390px：首页、模型广场、文档页无横向溢出。
- [x] 首页显示 8 个 Naive 按钮、0 个 Arco 按钮，圆点导航可切换。
- [x] 模型广场空态搜索后可清除筛选并恢复列表。
- [x] 390px 筛选抽屉 Escape 关闭后焦点回到 `#filter-entry`。
- [x] 内存注入 15 个测试模型后，第 2 页显示 3 张卡片且激活页正确。
- [x] 模型详情抽屉标题、dialog 名称和关闭按钮正常。
- [x] “示例”页签可切换 Python，代码包含 `from openai import OpenAI`。
- [x] 文档页生成 17 个 TOC 按钮、17 个标题和 3 个 `.table-scroll`。
- [x] 点击“简介”后滚动位置和 `aria-current="location"` 正确。
- [x] 文档页 TOC 在窄屏隐藏。
- [x] 未执行真实模型新增、保存、删除、拨测或其他写操作。

## 8. 已知问题

- [x] 本地后端未启动时相关请求出现 `ECONNREFUSED`，页面按预期显示空态。
- [x] 构建保留已有 chunk 大于 500 kB 提示，无新增类型或构建错误。
- [x] 管理员写操作、真实拨测和减少动态效果模式未做浏览器实测，已在文档中登记补偿验证与限制。

## 9. 范围控制

- [x] 未修改路由、权限、Pinia 状态结构、API/SSE、后端契约或数据库。
- [x] 未执行真实写操作，浏览器测试数据仅存在于页面内存。
- [x] 未提前删除 Arco 兼容层，相关清理保留到第 6 期。
