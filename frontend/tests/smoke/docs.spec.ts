import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import DocsPage from '@/views/docs/index.vue'

// ── 固定 fixtures ──────────────────────────────────────────────
// 一篇含 h1/h2/h3 与正文的结构化文档，用于 TOC 生成与锚点断言
const DOC_STRUCTURED = [
  '# API 调用文档',
  '',
  '## 快速开始',
  '',
  '先获取访问令牌。',
  '',
  '## 进阶用法',
  '',
  '### 请求头',
  '',
  '| 参数 | 说明 |',
  '| --- | --- |',
  '| token | 访问令牌 |',
].join('\n')

// 第二篇文档，用于文档切换断言
const DOC_SECOND = ['# 后端接口规范', '', '## 通用约定', '', '所有接口返回 JSON。'].join('\n')

function mdResponse(body: string) {
  return { ok: true, status: 200, text: async () => body } as unknown as Response
}

// ── IntersectionObserver mock：记录实例与构造参数，供测试手动触发回调 ──
class IntersectionObserverStub {
  static instances: IntersectionObserverStub[] = []

  callback: IntersectionObserverCallback
  options?: IntersectionObserverInit
  readonly observe = vi.fn()
  readonly unobserve = vi.fn()
  readonly disconnect = vi.fn()

  constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
    this.callback = callback
    this.options = options
    IntersectionObserverStub.instances.push(this)
  }

  takeRecords() {
    return []
  }
}

vi.stubGlobal('IntersectionObserver', IntersectionObserverStub)

// ── fetch mock（happy-dom 自带 fetch，这里整体替换为受控 mock）──
const fetchMock = vi.fn()
vi.stubGlobal('fetch', fetchMock)

// scrollIntoView 记录调用目标，供 TOC 点击断言
let scrolledTargets: Element[] = []
Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
  configurable: true,
  writable: true,
  value: vi.fn(function scrollIntoViewMock(this: Element) {
    scrolledTargets.push(this)
  }),
})

function mountDocs() {
  // attachTo document.body：组件内 buildToc / setupScrollSpy 用
  // document.querySelector('.prose' / '.docs-content')，必须真实挂在文档上
  return mount(DocsPage, { attachTo: document.body })
}

beforeEach(() => {
  IntersectionObserverStub.instances = []
  scrolledTargets = []
})

describe('docs page (Naive UI 第四期迁移)', () => {
  it('mounts and auto-loads the first markdown document as rendered prose', async () => {
    fetchMock.mockResolvedValue(mdResponse(DOC_STRUCTURED))
    const wrapper = mountDocs()
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/docs/API调用文档.md')
    expect(wrapper.find('.loading-state').exists()).toBe(false)
    expect(wrapper.find('.empty-state').exists()).toBe(false)

    const prose = wrapper.find('.prose')
    expect(prose.exists()).toBe(true)
    expect(prose.find('h1').text()).toBe('API 调用文档')
    expect(prose.text()).toContain('先获取访问令牌。')
  })

  it('shows the n-spin loading state until the markdown response arrives', async () => {
    let resolveFetch!: (value: Response) => void
    fetchMock.mockReturnValue(
      new Promise<Response>((resolve) => {
        resolveFetch = resolve
      }),
    )
    const wrapper = mountDocs()
    await nextTick()

    const loading = wrapper.find('.loading-state')
    expect(loading.exists()).toBe(true)
    expect(loading.find('.n-spin').exists()).toBe(true)
    expect(wrapper.find('.spinner').exists()).toBe(false)
    expect(loading.find('.loading-text').text()).toBe('加载中...')
    expect(wrapper.find('.prose').exists()).toBe(false)

    resolveFetch(mdResponse(DOC_STRUCTURED))
    await flushPromises()
    expect(wrapper.find('.loading-state').exists()).toBe(false)
    expect(wrapper.find('.prose').exists()).toBe(true)
  })

  it('renders the n-empty state instead of an inline SVG when no content is available', async () => {
    // 空 markdown 渲染结果为空字符串，命中 v-else-if="!renderedContent" 空态分支
    fetchMock.mockResolvedValue(mdResponse(''))
    const wrapper = mountDocs()
    await flushPromises()

    const empty = wrapper.find('.empty-state')
    expect(empty.exists()).toBe(true)
    expect(empty.find('.n-empty').exists()).toBe(true)
    expect(empty.find('svg.empty-icon').exists()).toBe(false)
    expect(empty.text()).toContain('选择一篇文档开始阅读')
    expect(empty.text()).toContain('从左侧目录中选择一篇文档查看内容')
    // 默认插槽完全替换 naive 默认文案，英文 "No Data" 不得出现
    expect(empty.text()).not.toContain('No Data')
    expect(wrapper.find('.prose').exists()).toBe(false)
  })

  it('wraps markdown tables in a horizontally scrollable .table-scroll container', async () => {
    fetchMock.mockResolvedValue(mdResponse(DOC_STRUCTURED))
    const wrapper = mountDocs()
    await flushPromises()

    const tableScroll = wrapper.find('.prose .table-scroll')
    expect(tableScroll.exists()).toBe(true)
    const table = tableScroll.find('table')
    expect(table.exists()).toBe(true)
    expect(table.find('th').text()).toBe('参数')
    expect(table.findAll('td').map((cell) => cell.text())).toEqual(['token', '访问令牌'])
  })

  it('builds the TOC from headings, assigns ids and highlights the active section', async () => {
    fetchMock.mockResolvedValue(mdResponse(DOC_STRUCTURED))
    const wrapper = mountDocs()
    await flushPromises()

    // 标题打上锚点 id
    expect(wrapper.find('.prose h1').attributes('id')).toBe('heading-0')
    expect(wrapper.find('.prose h3').attributes('id')).toBe('heading-3')

    // TOC 按层级生成（h1/h2/h2/h3）
    const tocButtons = wrapper.findAll('.toc-nav button')
    expect(tocButtons).toHaveLength(4)
    expect(tocButtons.map((button) => button.text())).toEqual([
      'API 调用文档',
      '快速开始',
      '进阶用法',
      '请求头',
    ])
    expect(wrapper.findAll('.toc-nav li.toc-level-1')).toHaveLength(1)
    expect(wrapper.findAll('.toc-nav li.toc-level-2')).toHaveLength(2)
    expect(wrapper.findAll('.toc-nav li.toc-level-3')).toHaveLength(1)

    // 滚动监听：观察全部标题，root 为中间内容列
    expect(IntersectionObserverStub.instances).toHaveLength(1)
    const observer = IntersectionObserverStub.instances[0]
    expect(observer.observe).toHaveBeenCalledTimes(4)
    expect(observer.options).toMatchObject({
      root: wrapper.find('.docs-content').element,
      rootMargin: '0px 0px -70% 0px',
      threshold: 0,
    })

    // 手动触发回调：'快速开始'（heading-1）进入视口上 30% 区间
    observer.callback(
      [
        {
          isIntersecting: true,
          target: wrapper.find('#heading-1').element,
          boundingClientRect: { top: 12 },
        },
      ] as unknown as IntersectionObserverEntry[],
      observer as unknown as IntersectionObserver,
    )
    await nextTick()

    expect(tocButtons[1].attributes('aria-current')).toBe('location')
    expect(tocButtons[0].attributes('aria-current')).toBeUndefined()
    expect(wrapper.find('.toc-nav li.active').text()).toBe('快速开始')
  })

  it('scrolls smoothly to the target heading when a TOC button is clicked', async () => {
    fetchMock.mockResolvedValue(mdResponse(DOC_STRUCTURED))
    const wrapper = mountDocs()
    await flushPromises()

    await wrapper.findAll('.toc-nav button')[2].trigger('click')

    expect(scrolledTargets).toEqual([wrapper.find('#heading-2').element])
    expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'start',
    })
  })

  it('switches documents: refetches, moves aria-current=page and rebuilds the TOC', async () => {
    fetchMock.mockImplementation((path) =>
      Promise.resolve(
        mdResponse(String(path).includes('后端API接口规范') ? DOC_SECOND : DOC_STRUCTURED),
      ),
    )
    const wrapper = mountDocs()
    await flushPromises()

    // 左侧目录为原生 button（可键盘聚焦），首篇自动激活
    const navButtons = wrapper.findAll('.sidebar-nav button')
    expect(navButtons).toHaveLength(5)
    expect(navButtons[0].attributes('type')).toBe('button')
    expect(navButtons[0].classes()).toContain('active')
    expect(navButtons[0].attributes('aria-current')).toBe('page')
    expect(navButtons[1].attributes('aria-current')).toBeUndefined()

    await navButtons[1].trigger('click')
    await flushPromises()

    expect(fetchMock).toHaveBeenNthCalledWith(2, '/docs/后端API接口规范.md')
    expect(navButtons[1].classes()).toContain('active')
    expect(navButtons[1].attributes('aria-current')).toBe('page')
    expect(navButtons[0].classes()).not.toContain('active')
    expect(navButtons[0].attributes('aria-current')).toBeUndefined()

    expect(wrapper.find('.prose h1').text()).toBe('后端接口规范')
    expect(wrapper.findAll('.toc-nav button').map((button) => button.text())).toEqual([
      '后端接口规范',
      '通用约定',
    ])

    // 旧文档的滚动监听已断开，并为新文档重建
    expect(IntersectionObserverStub.instances).toHaveLength(2)
    expect(IntersectionObserverStub.instances[0].disconnect).toHaveBeenCalled()
    expect(IntersectionObserverStub.instances[1].observe).toHaveBeenCalledTimes(2)
  })

  it('falls back to the error message when fetch returns the SPA HTML shell', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    fetchMock.mockResolvedValue(mdResponse('<!DOCTYPE html><html><body>SPA shell</body></html>'))
    const wrapper = mountDocs()
    await flushPromises()

    expect(wrapper.find('.prose').text()).toContain('文档加载失败')
    expect(wrapper.find('.prose').text()).toContain('文档不存在或路径错误')

    // 加载失败后 TOC 清空，显示占位文案
    expect(wrapper.findAll('.toc-nav button')).toHaveLength(0)
    expect(wrapper.find('.toc-empty').text()).toBe('本文档无目录')
    expect(errorSpy).toHaveBeenCalled()
  })
})
