<!-- 首页：六屏整页滑动呈现（滚轮 / 触摸 / 键盘 / 圆点导航），
     每屏一个独立强调色，右侧以真实产品 UI 模拟代替抽象功能卡片 -->
<template>
  <div class="home-page" ref="containerRef">
    <!-- 屏1：Hero -->
    <section class="slide slide-hero" :class="{ 'is-active': currentIndex === 0 }">
      <div class="slide-inner hero-inner">
        <div class="hero-copy">
          <h1 class="hero-title">
            <span class="hero-title-line">由 Agent 自主运营维护的</span>
            <span class="hero-title-line hero-title-key">新一代智能 API 中转站</span>
          </h1>
          <p class="hero-description">兼容 OpenAI SDK，一次接入多家模型，实时查看用量与费用。</p>
          <div class="hero-actions">
            <n-button type="primary" size="large" class="home-action hero-primary" @click="goToModelsPage">查看模型广场</n-button>
            <n-button class="home-action" @click="handleStart">{{ userStore.isLoggedIn ? '进入控制台' : '立即开始使用' }}</n-button>
          </div>
        </div>
        <HeroArtwork :active="currentIndex === 0"/>
      </div>
      <button type="button" class="scroll-hint" aria-label="下一屏" @click="scrollToPage(1)">
        <ChevronDownOutline/>
      </button>
    </section>

    <!-- 屏2：模型广场（真实模型卡片模拟） -->
    <section class="slide slide-models" :class="{ 'is-active': currentIndex === 1 }">
      <div class="slide-inner split">
        <div class="slide-copy">
          <p class="slide-eyebrow eyebrow-blue">模型广场</p>
          <h2 class="slide-title">海量模型，低价调用</h2>
          <p class="slide-desc">多款免费模型开箱即用，配套精细化用量监控。三段式定价（输入 / 缓存 /
            输出），有效控制调用开销。</p>
          <n-button type="primary" class="home-action" @click="goToModelsPage">
            进入模型广场
            <template #icon>
              <ChevronForwardOutline/>
            </template>
          </n-button>
        </div>
        <div class="slide-visual visual-with-art">
          <img class="showcase-art showcase-prism" :src="modelPrism" alt="" width="1100" height="733"
               loading="lazy" decoding="async"/>
          <div v-if="showcaseModels.length" class="mock-card-grid">
            <div v-for="(m, index) in showcaseModels" :key="m.name" class="mock-model-card"
                 :class="{ 'mock-model-feature': index === 0 }">
              <div class="mock-model-head">
                <LobeIcon :name="m.icon" :fallback="m.name" :size="25"/>
                <span class="mock-model-name">{{ m.name }}</span>
                <span class="mock-model-tag" :class="m.group === 'free' ? 'tag-free' : 'tag-vip'">
                  {{ m.group === 'free' ? '免费' : 'VIP' }}
                </span>
              </div>
              <div v-if="m.isRequestMode" class="mock-model-price">
                <span>每次请求 <b>¥{{ m.perRequestPrice }}</b></span>
              </div>
              <div v-else class="mock-model-price">
                <span>输入 <b>¥{{ m.inputPrice }}</b></span>
                <span>缓存 <b>¥{{ m.cachePrice }}</b></span>
                <span>输出 <b>¥{{ m.outputPrice }}</b></span>
              </div>
              <div class="mock-price-unit">{{ m.isRequestMode ? '元 / 次' : '元 / 百万 Token' }}</div>
            </div>
          </div>
          <div v-else class="mock-model-card">暂无可用模型</div>
        </div>
      </div>
    </section>

    <!-- 屏3：模型工坊（对话面板模拟） -->
    <section class="slide slide-studio" :class="{ 'is-active': currentIndex === 2 }">
      <div class="slide-inner split split-reverse">
        <div class="slide-copy">
          <p class="slide-eyebrow eyebrow-violet">模型工坊</p>
          <h2 class="slide-title">先试效果，再上生产</h2>
          <p class="slide-desc">选择模型，实时查看流式回复和推理过程。会话保存在当前设备，工坊调用不计费。</p>
          <n-button type="primary" class="home-action" @click="goToStudioPage">
            打开模型工坊
            <template #icon>
              <ChevronForwardOutline/>
            </template>
          </n-button>
        </div>
        <div class="slide-visual visual-with-art">
          <img class="showcase-art showcase-spark" :src="studioSpark" alt="" width="440" height="440"
               loading="lazy" decoding="async"/>
          <div class="mock-chat">
            <div class="mock-chat-head">
              <div class="mock-chat-head-dots" aria-hidden="true">
                <span class="dot dot-gold"></span>
                <span class="dot dot-green"></span>
                <span class="dot dot-violet"></span>
              </div>
              <span class="mock-chat-head-title">模型工坊 · 会话示例</span>
              <span class="mock-chat-head-status"><span class="dot dot-green"></span>生成完成</span>
            </div>
            <div class="mock-chat-row mock-chat-user">我在接入后想切换模型，需要修改业务代码吗？</div>
            <div class="mock-chat-row mock-chat-ai">
              <details class="mock-reasoning">
                <summary class="mock-reasoning-header">
                  <SparklesOutline class="mock-reasoning-icon"/>推理过程
                </summary>
                <div class="mock-reasoning-text">先确认接入协议，再核对目标模型支持的能力。</div>
              </details>
              <div class="mock-chat-text">
                将请求中的 <code>model</code> 替换为目标模型名即可。若使用工具调用或长上下文，请先确认新模型支持相应能力。
              </div>
            </div>
            <div class="mock-chat-meta">
              <span>{{ exampleModelName }}</span>
              <span>示例回复</span>
              <span>耗时 1.2s · 输出 72 Token</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 屏4：监控面板（统计 + 柱状图模拟） -->
    <section class="slide slide-monitor" :class="{ 'is-active': currentIndex === 3 }">
      <div class="slide-inner split">
        <div class="slide-copy">
          <p class="slide-eyebrow eyebrow-green">监控面板</p>
          <h2 class="slide-title">每次调用，有迹可循</h2>
          <p class="slide-desc">
            对话数据、调用日志与用量看板三视图联动，
            时间范围与粒度自由组合，费用与耗时一目了然。
          </p>
          <n-button type="primary" class="home-action" @click="goToMonitorPage">
            进入监控面板
            <template #icon>
              <ChevronForwardOutline/>
            </template>
          </n-button>
        </div>
        <div class="slide-visual">
          <!-- 4 张统计卡片（2×2）：单卡样式复用监控页全局 .stat-card 配色 -->
          <div class="mock-stat-grid">
            <div class="stat-card">
              <div class="stat-label">输入 token</div>
              <div class="stat-value">8.42M</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">缓存 token</div>
              <div class="stat-value">6.16M</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">输出 token</div>
              <div class="stat-value">3.27M</div>
            </div>
            <div class="stat-card stat-feature">
              <div class="stat-label">区间费用</div>
              <div class="stat-value">¥18.62</div>
            </div>
          </div>
          <!-- 调用次数折线图：直接复用监控页 LineChart 组件，配色与结构完全一致 -->
          <div class="mock-chart-card">
            <div class="mock-chart-title">调用次数 <span>示例数据</span></div>
            <div class="mock-chart-canvas">
              <LineChart :x-data="monitorXData" :series="monitorSeries" unit="次" renderer="svg"/>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 屏5：控制台（密钥 / 渠道管理模拟） -->
    <section class="slide slide-console" :class="{ 'is-active': currentIndex === 4 }">
      <div class="slide-inner split split-reverse">
        <div class="slide-copy">
          <p class="slide-eyebrow eyebrow-orange">控制台</p>
          <h2 class="slide-title">多组凭证，统一管控</h2>
          <p class="slide-desc">API密钥创建、吊销与余额数据集中汇总，多凭证统一维护，权限与资产状态一目了然。</p>
          <n-button type="primary" class="home-action" @click="goToDashboardPage">
            进入控制台
            <template #icon>
              <ChevronForwardOutline/>
            </template>
          </n-button>
        </div>
        <div class="slide-visual">
          <div class="mock-panel">
            <div class="mock-panel-summary">
              <div class="stat-label">账户余额</div>
              <div class="stat-value">¥128.40</div>
              <div class="mock-account-meta"><span>累计消费 ¥76.52</span><span>VIP 分组</span></div>
            </div>
            <div class="mock-panel-list">
              <div class="mock-panel-title">API 密钥</div>
              <div class="mock-panel-row">
                <span class="dot dot-green"></span>
                <span class="mock-key">sk-agg-••••-3Fa9</span>
                <span class="mock-panel-tag">限额 ¥35</span>
              </div>
              <div class="mock-panel-row">
                <span class="dot dot-green"></span>
                <span class="mock-key">sk-ehw-••••-82gh</span>
                <span class="mock-panel-tag">限额 ¥50</span>
              </div>
            </div>

          </div>
        </div>
      </div>
    </section>

    <!-- 屏6：开发文档 + CTA -->
    <section class="slide slide-docs" :class="{ 'is-active': currentIndex === 5 }">
      <div class="slide-inner split">
        <div class="slide-copy">
          <p class="slide-eyebrow eyebrow-cyan">开发文档</p>
          <h2 class="slide-title">三行代码，完成接入</h2>
          <p class="slide-desc">
            原生兼容 OpenAI SDK，仅替换 base_url 即可快速对接，控制台生成密钥，模型广场自由选择。
          </p>
          <div class="hero-actions">
            <n-button type="primary" class="home-action hero-primary" @click="goToDocsPage">查看开发文档</n-button>
            <n-button class="home-action" @click="handleStart">
              {{ userStore.isLoggedIn ? '进入控制台' : '免费注册' }}
            </n-button>
          </div>
        </div>
        <div class="slide-visual">
          <div class="mock-code">
            <div class="mock-code-head">
              <span class="dot dot-gold"></span> quickstart.py
            </div>
            <pre><span class="tok-kw">from</span> openai <span class="tok-kw">import</span> OpenAI

client = OpenAI(
    api_key=<span class="tok-str">"sk-agg-..."</span>,
    base_url=<span class="tok-str">"https://platform.shienhao.cn/v1"</span>,
)

resp = client.chat.completions.create(
    model=<span class="tok-str">{{ JSON.stringify(exampleModelName) }}</span>,
    messages=[{<span class="tok-str">"role"</span>: <span class="tok-str">"user"</span>, <span
                  class="tok-str">"content"</span>: <span class="tok-str">"你好"</span>}],
)</pre>
          </div>
        </div>
      </div>
      <footer class="slide-footer">
        AgenticAPI · 由 Agent 管理你的 API · OpenAI 兼容中转服务
      </footer>
    </section>

    <!-- 右侧圆点导航（桌面端） -->
    <nav class="slide-dots" aria-label="首页分屏导航">
      <button
          v-for="(s, i) in sections"
          :key="s.label"
          type="button"
          class="slide-dot"
          :class="{ 'slide-dot-active': currentIndex === i }"
          :aria-current="currentIndex === i ? 'true' : undefined"
          :title="s.label"
          @click="scrollToPage(i)"
      ><span class="slide-dot-label">{{ s.label }}</span></button>
    </nav>

    <!-- 左下角屏码 -->
    <div class="slide-counter">{{ String(currentIndex + 1).padStart(2, '0') }} /
      {{ String(sections.length).padStart(2, '0') }}
    </div>
  </div>
</template>

<script setup lang="ts">
import {ref, computed, onMounted, onUnmounted} from 'vue'
import {useRouter} from 'vue-router'
import {NButton} from 'naive-ui'
import {ChevronDownOutline, ChevronForwardOutline, SparklesOutline} from '@vicons/ionicons5'
import {useModelListStore} from '@/stores/modelList'
import {useUserStore} from '@/stores/user'
import LobeIcon from '@/components/common/LobeIcon.vue'
import LineChart from '@/components/monitor/LineChart.vue'
import HeroArtwork from './HeroArtwork.vue'
import modelPrism from '@/assets/illustrations/model-prism.webp'
import studioSpark from '@/assets/illustrations/studio-spark.webp'

const modelListStore = useModelListStore()
const userStore = useUserStore()
const router = useRouter()
const exampleModelName = computed(() => {
  const enabledModels = modelListStore.totalModelList.filter(model => model.status)
  return enabledModels.find(model => model.modelGroup === 'free')?.name
      || enabledModels.find(model => userStore.userInfo?.userGroup === 'vip')?.name
      || 'YOUR_MODEL_NAME'
})

// ── 路由跳转 ──
const goToModelsPage = () => router.push({name: 'Models'})
const goToStudioPage = () => router.push({name: 'Studio'})
const goToMonitorPage = () => router.push({name: 'Monitor'})
const goToDashboardPage = () => router.push({name: 'Dashboard'})
const goToDocsPage = () => router.push({name: 'Docs'})

// 已登录进控制台，未登录唤起注册弹窗
const handleStart = () => {
  if (userStore.isLoggedIn) {
    goToDashboardPage()
  } else {
    userStore.openAuthDialog('register')
  }
}

// ── 分屏定义（圆点导航 / 屏码共用） ──
const sections = [
  {label: '首页'},
  {label: '模型广场'},
  {label: '模型工坊'},
  {label: '监控面板'},
  {label: '控制台'},
  {label: '开发文档'},
]

// ── 监控面板缩略版：调用次数折线图演示数据（复用监控页 LineChart 组件） ──
const monitorXData = ['08-13', '08-14', '08-15', '08-16', '08-17', '08-18', '08-19', '08-20', '08-21']
const monitorSeries = [
  {
    name: 'step-3.7-flash',
    data: [214, 287, 302, 268, 341, 389, 356, 412, 487]
  },
  {
    name: 'glm-5.3',
    data: [97, 108, 115, 189, 234, 261, 198, 172, 163]
  },
  {
    name: 'other',
    data: [28, 41, 33, 37, 29, 45, 38, 31, 43]
  }
]

const showcaseModels = computed(() => {
  const enabled = modelListStore.totalModelList.filter(model => model.status)
  const ordered = [...enabled].sort((a, b) => Number(b.isPin) - Number(a.isPin))
  const featured = ordered.find(model => model.modelGroup === 'free') ?? ordered[0]
  return featured ? [featured, ...ordered.filter(model => model !== featured).slice(0, 2)].map(model => ({
    ...model,
    group: model.modelGroup,
  })) : []
})

// ═══════════ 整页滑动控制（滚轮 / 键盘 / 圆点；移动端使用原生滚动） ═══════════
const containerRef = ref<HTMLDivElement | null>(null)
const currentIndex = ref(0)
const isScrolling = ref(false)
const desktopQuery = window.matchMedia('(min-width: 769px)')
const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')

let pendingIndex: number | null = null
let scrollFrame = 0
let scrollFallbackTimer: number | undefined
let scrollSilenceTimer: number | undefined
let resizeTimer: number | undefined

function getSlides() {
  return Array.from(containerRef.value?.querySelectorAll<HTMLElement>('.slide') ?? [])
}

function syncCurrentIndex() {
  const container = containerRef.value
  if (!container) return

  const scrollTop = container.scrollTop
  let nextIndex = 0
  let minDistance = Number.POSITIVE_INFINITY
  getSlides().forEach((slide, index) => {
    const distance = Math.abs(slide.offsetTop - scrollTop)
    if (distance < minDistance) {
      minDistance = distance
      nextIndex = index
    }
  })

  if (nextIndex !== currentIndex.value) currentIndex.value = nextIndex
}

function clearScrollTimers() {
  if (scrollFallbackTimer !== undefined) window.clearTimeout(scrollFallbackTimer)
  if (scrollSilenceTimer !== undefined) window.clearTimeout(scrollSilenceTimer)
  scrollFallbackTimer = undefined
  scrollSilenceTimer = undefined
}

function finishScrolling() {
  if (!isScrolling.value) return
  isScrolling.value = false
  clearScrollTimers()
  syncCurrentIndex()

  const nextIndex = pendingIndex
  pendingIndex = null
  if (nextIndex !== null) scrollToPage(nextIndex)
}

function scheduleScrollSilence() {
  if (scrollSilenceTimer !== undefined) window.clearTimeout(scrollSilenceTimer)
  scrollSilenceTimer = window.setTimeout(finishScrolling, 150)
}

function handleScroll() {
  if (scrollFrame) return
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0
    syncCurrentIndex()
    if (isScrolling.value) scheduleScrollSilence()
  })
}

function scrollToPage(index: number) {
  if (index < 0 || index >= sections.length) return
  if (isScrolling.value) {
    pendingIndex = index
    return
  }

  const container = containerRef.value
  const slide = getSlides()[index]
  if (!container || !slide) return

  isScrolling.value = true
  pendingIndex = null
  container.scrollTo({
    top: slide.offsetTop,
    behavior: reduceMotionQuery.matches ? 'auto' : 'smooth',
  })
  scrollFallbackTimer = window.setTimeout(finishScrolling, 1200)
}

const handleWheel = (e: WheelEvent) => {
  if (!desktopQuery.matches) return
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
  e.preventDefault()
  if (e.deltaY > 10) scrollToPage(currentIndex.value + 1)
  else if (e.deltaY < -10) scrollToPage(currentIndex.value - 1)
}

const handleKeydown = (e: KeyboardEvent) => {
  // 焦点在输入框 / 弹窗内（如登录弹窗）时不翻页
  const target = e.target as HTMLElement | null
  if (target?.closest?.('input, textarea, [role="dialog"], [aria-modal="true"], [class*="-modal"], [class*="-drawer"]')) return
  if (e.key === 'ArrowDown' || e.key === 'PageDown') scrollToPage(currentIndex.value + 1)
  else if (e.key === 'ArrowUp' || e.key === 'PageUp') scrollToPage(currentIndex.value - 1)
  else if (e.key === 'Home') scrollToPage(0)
  else if (e.key === 'End') scrollToPage(sections.length - 1)
}

function handleResize() {
  if (resizeTimer !== undefined) window.clearTimeout(resizeTimer)
  resizeTimer = window.setTimeout(() => {
    if (!desktopQuery.matches) return
    const container = containerRef.value
    const slide = getSlides()[currentIndex.value]
    if (!container || !slide) return
    isScrolling.value = false
    pendingIndex = null
    clearScrollTimers()
    container.scrollTo({top: slide.offsetTop, behavior: 'auto'})
    syncCurrentIndex()
  }, 120)
}

onMounted(() => {
  const dom = containerRef.value
  if (!dom) return
  // passive:false 才能调用 e.preventDefault()（滚轮劫持仅在桌面生效）
  dom.addEventListener('wheel', handleWheel, {passive: false})
  dom.addEventListener('scroll', handleScroll, {passive: true})
  dom.addEventListener('scrollend', finishScrolling)
  window.addEventListener('keydown', handleKeydown)
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  const dom = containerRef.value
  if (!dom) return
  dom.removeEventListener('wheel', handleWheel)
  dom.removeEventListener('scroll', handleScroll)
  dom.removeEventListener('scrollend', finishScrolling)
  window.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('resize', handleResize)
  if (scrollFrame) cancelAnimationFrame(scrollFrame)
  if (resizeTimer !== undefined) window.clearTimeout(resizeTimer)
  clearScrollTimers()
})

</script>

<style scoped>
.mock-card-grid .mock-model-feature {
  grid-column: 1 / -1;
  background: var(--color-white);
  border-color: var(--color-panel-border);
}

.mock-price-unit {
  margin-top: var(--space-2);
  color: var(--color-text-secondary);
  font-size: var(--text-xs);
}

.mock-chart-title span {
  float: right;
  color: var(--color-text-secondary);
  font-size: var(--text-xs);
  font-weight: var(--font-normal);
}

.mock-account-meta {
  display: flex;
  justify-content: space-between;
  margin-top: var(--space-2);
  color: var(--color-text-secondary);
  font-size: var(--text-xs);
}

.mock-account-meta span:last-child {
  padding: 0 var(--space-2);
  border-radius: var(--radius-sm);
  background: var(--color-white);
}

.mock-panel-title {
  padding: var(--space-4) var(--space-5) var(--space-1);
  margin-bottom: var(--space-1);
  font-size: var(--text-sm);
  font-weight: var(--font-semibold);
}

.home-page {
  position: relative;
  height: 100%;
  overflow: hidden;
  background-color: var(--color-bg);
  /* 首页保留改版前的字体与排版：控制台页的字体/样式改版不作用于这里 */
  --font-sans: 'Public Sans Variable', 'Public Sans', 'HarmonyOS Sans SC', 'MiSans', 'PingFang SC', 'Microsoft YaHei', system-ui, -apple-system, 'Segoe UI', Arial, sans-serif;
  --font-display: 'Playfair Display Variable', 'Playfair Display', 'Noto Serif SC', 'Source Han Serif SC', 'Songti SC', 'SimSun', serif;
  font-family: var(--font-sans);
  letter-spacing: normal;
  font-variant-numeric: normal;
}

/* 首页共享类与 Naive 按钮保留改版前观感 */
.home-page .stat-card {
  box-shadow: none;
}

.home-page .stat-label {
  color: var(--color-text-muted);
  letter-spacing: normal;
}

.home-page :deep(.home-action) {
  font-weight: var(--font-normal);
  letter-spacing: normal;
  box-shadow: none;
}

/* ═══════════ 分屏骨架 ═══════════ */
.slide {
  position: relative;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.slide-inner {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 1200px;
  padding: var(--space-8) var(--space-6);
  /* 入场动效：仅当前屏内容完全显形，其余屏降低存在感 */
  opacity: 0.3;
  transform: translateY(14px);
  transition: opacity 0.5s ease, transform 0.5s ease;
}

.slide.is-active .slide-inner {
  opacity: 1;
  transform: translateY(0);
}

/* 眉题：等宽字体 + 宽字距，工程产品风格 */
.slide-eyebrow {
  margin: 0 0 var(--space-2);
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  font-weight: var(--font-medium);
  letter-spacing: 0.18em;
  color: var(--color-text-muted);
}

.eyebrow-blue {
  color: var(--color-primary);
}

.eyebrow-violet {
  color: var(--color-violet);
}

.eyebrow-green {
  color: var(--color-success);
}

.eyebrow-orange {
  color: var(--color-accent);
}

.eyebrow-cyan {
  color: var(--color-cyan);
}

.slide-title {
  margin: 0 0 var(--space-4);
  font-family: var(--font-display);
  font-size: clamp(30px, 2.6vw, 40px);
  font-weight: var(--font-semibold);
  /* 衬线中文标题：留出呼吸感，字距微放、行高放宽 */
  letter-spacing: 0.035em;
  color: var(--color-text);
  line-height: 1.35;
}

.slide-desc {
  margin: 0 0 var(--space-6);
  font-size: var(--text-base);
  line-height: 1.7;
  color: var(--color-text-secondary);
  max-width: 30em;
}

/* ═══════════ 屏1：Hero ═══════════ */
.slide-hero {
  isolation: isolate;
  background:
    radial-gradient(ellipse at 77% 34%, #e2dcff 0%, transparent 54%),
    radial-gradient(ellipse at 68% 91%, #dcf4ff 0%, transparent 50%),
    linear-gradient(122deg, #fcfdff 12%, #f6f8ff 60%, #f5f1ff);
}

.slide-hero::before {
  position: absolute;
  inset: 0;
  content: '';
  pointer-events: none;
  background-image: radial-gradient(circle, #746ed33d 1px, transparent 1px);
  background-size: 23px 23px;
  mask-image: radial-gradient(ellipse at 78% 45%, #000 4%, transparent 68%);
  opacity: .7;
}

.hero-inner {
  display: grid;
  grid-template-columns: minmax(0, 1.12fr) minmax(0, .88fr);
  align-items: center;
  gap: clamp(12px, 2vw, 34px);
  max-width: 1390px;
  padding-inline: clamp(34px, 4.5vw, 76px);
}

.hero-copy {
  position: relative;
  z-index: 1;
  min-width: 0;
  container-type: inline-size;
}

.hero-title {
  margin: 0 0 var(--space-6);
  font-family: var(--font-display);
  font-size: clamp(24px, 7.9cqi, 48px);
  font-weight: var(--font-bold);
  /* 衬线中文大标题：正字距 + 宽行高，避免拥挤 */
  letter-spacing: 0.025em;
  line-height: 1.35;
  color: var(--color-text);
}

.hero-title-line {
  display: block;
  white-space: nowrap;
}

/* 关键词：品牌三色静态渐变文字（借鉴 Nexus 渐变标题） */
.hero-title-key {
  background: linear-gradient(100deg, #2556d4 0%, #6c3ac3 53%, #147b98 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.hero-actions {
  display: flex;
  justify-content: center;
  gap: var(--space-3);
  margin-bottom: var(--space-8);
}

.hero-description {
  margin: 0 0 var(--space-8);
  color: var(--color-text-secondary);
  font-size: clamp(15px, 1.27vw, 19px);
  line-height: 1.75;
  max-width: 28em;
  text-wrap: pretty;
}

.slide-hero .hero-actions {
  justify-content: flex-start;
  margin: 0;
}

.slide-hero .hero-actions .home-action {
  min-height: 44px;
}

.home-page :deep(.home-action.hero-primary) {
  box-shadow: 0 6px 22px rgba(22, 93, 255, 0.35);
}

/* 向下滚动提示 */
.scroll-hint {
  position: absolute;
  left: 50%;
  bottom: 18px;
  z-index: 2;
  transform: translateX(-50%);
  width: 32px;
  height: 32px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-full);
  color: var(--color-text-secondary);
  background-color: var(--color-white);
  cursor: pointer;
  appearance: none;
  animation: hint-float 2s ease-in-out infinite;
}

.scroll-hint:focus-visible,
.slide-dot:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 3px;
}

@keyframes hint-float {
  0%, 100% {
    transform: translate(-50%, 0);
  }
  50% {
    transform: translate(-50%, 5px);
  }
}

/* ═══════════ 通用左右分栏屏 ═══════════ */
.split {
  display: grid;
  grid-template-columns: 5fr 6fr;
  align-items: center;
  gap: var(--space-10);
}

.split-reverse {
  grid-template-columns: 6fr 5fr;
}

.split-reverse .slide-copy {
  order: 2; /* 文字放到第二列（右侧，5fr） */
}

.split-reverse .slide-visual {
  order: 1; /* 组件放到第一列（左侧，6fr） */
}

/* 各分屏底色：本屏强调色的极浅色调打底，再叠一层偏向视觉区的径向光晕
   （借鉴 Nexus 的 section halo），光晕位置跟随左右分栏的视觉面板一侧 */
.slide-models {
  background: radial-gradient(ellipse 55% 62% at 74% 45%, rgba(22, 93, 255, 0.1) 0%, transparent 65%),
  linear-gradient(160deg, var(--color-primary-lighter) 0%, var(--color-bg) 55%);
}

.slide-studio {
  background: radial-gradient(ellipse 55% 62% at 26% 45%, rgba(114, 46, 209, 0.09) 0%, transparent 65%),
  linear-gradient(200deg, var(--color-violet-lighter) 0%, var(--color-bg) 55%);
}

.slide-monitor {
  background: radial-gradient(ellipse at 82% 40%, var(--color-cyan-lighter), transparent 65%), var(--color-white);
}

.slide-console {
  background: radial-gradient(ellipse at 18% 46%, var(--color-primary-lighter), transparent 67%), var(--color-white);
}

.visual-with-art {
  position: relative;
  isolation: isolate;
}

.showcase-art {
  position: absolute;
  z-index: -1;
  height: auto;
  pointer-events: none;
  mix-blend-mode: multiply;
}

.showcase-prism {
  top: -118px;
  right: -46px;
  width: min(75%, 430px);
  mask-image: radial-gradient(ellipse at 70% 48%, #000 24%, transparent 70%),
    linear-gradient(to right, #000 76%, transparent);
  mask-composite: intersect;
}

.showcase-spark {
  top: -132px;
  left: -38px;
  width: min(42%, 210px);
  mask-image: radial-gradient(ellipse at center, #000 44%, transparent 73%);
}

/* ═══════════ 产品 UI 模拟 ═══════════ */

/* 通用：悬浮上浮 + 阴影抬升，顶部一条强调色高光线（--glow-color 按屏指定） */
.mock-model-card,
.mock-chat,
.mock-panel,
.mock-code {
  position: relative;
  transition: transform var(--transition-slow), box-shadow var(--transition-slow);
}

.mock-model-card:hover,
.mock-chat:hover,
.mock-panel:hover,
.mock-code:hover {
  box-shadow: var(--shadow-md);
}


.mock-chat::after,
.mock-code::after {
  content: '';
  position: absolute;
  top: 0;
  left: 15%;
  width: 70%;
  height: 2px;
  border-radius: 1px;
  background: linear-gradient(90deg, transparent, var(--glow-color, var(--color-primary)), transparent);
  opacity: 0.55;
}


/* 思维链折叠块（对齐工坊 .reasoning-block：橙色警示调，与正文分层） */
.mock-reasoning {
  margin-bottom: var(--space-2);
  border: 1px solid rgba(255, 125, 0, 0.25);
  border-radius: var(--radius-md);
  background: var(--color-warning-light);
  overflow: hidden;
}

.mock-reasoning-header {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-1) var(--space-2);
  font-size: var(--text-xs);
  font-weight: var(--font-medium);
  color: var(--color-accent-dark);
}

.mock-reasoning-icon {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

.mock-reasoning-text {
  padding: var(--space-2) var(--space-3);
  font-size: var(--text-xs);
  line-height: 1.7;
  color: var(--color-text-secondary);
  border-top: 1px solid rgba(255, 125, 0, 0.2);
}

/* 助手正文（包一层 div，便于和思维链分块堆叠） */
.mock-chat-text {
  font-size: var(--text-sm);
  line-height: var(--leading-relaxed);
  color: var(--color-text);
}

.mock-chat-text code {
  font-family: var(--font-mono);
  font-size: 12px;
  background: var(--color-gray-200);
  padding: 1px 5px;
  border-radius: var(--radius-sm);
}

.mock-chat {
  --glow-color: var(--color-violet);
}


.mock-panel {
  --glow-color: var(--color-accent);
}

.mock-code {
  --glow-color: var(--color-cyan);
}

/* 屏2：模型卡片 */
.mock-card-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--space-3);
}

.mock-model-card {
  background-color: var(--color-white);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-3) var(--space-4);
  box-shadow: var(--shadow-sm);
}

.mock-model-head {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-bottom: var(--space-2);
}

.mock-model-name {
  flex: 1;
  min-width: 0;
  font-size: var(--text-sm);
  font-weight: var(--font-semibold);
  color: var(--color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mock-model-tag {
  font-size: var(--text-xs);
  line-height: 18px;
  padding: 0 6px;
  border-radius: var(--radius-sm);
}

.tag-free {
  color: var(--color-success);
  background-color: var(--color-success-light);
}

.tag-vip {
  color: var(--color-vermilion);
  background-color: var(--color-vermilion-lighter);
}

.mock-model-price {
  display: flex;
  gap: var(--space-4);
  font-size: var(--text-xs);
  color: var(--color-text-secondary);
}

.mock-model-price b {
  font-family: var(--font-mono);
  font-weight: var(--font-semibold);
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
}

/* 屏3：对话面板 */
.mock-chat {
  background-color: var(--color-white);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  padding: var(--space-5);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.mock-chat-head {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding-bottom: var(--space-3);
  border-bottom: 1px solid var(--color-border-subtle);
  font-size: var(--text-xs);
  color: var(--color-text-secondary);
}

.mock-chat-head-dots {
  display: flex;
  gap: var(--space-1);
}

.mock-chat-head-title {
  flex: 1;
  min-width: 0;
  font-weight: var(--font-medium);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mock-chat-head-status {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  color: var(--color-success);
  white-space: nowrap;
}

.mock-chat-row {
  max-width: 90%;
  padding: var(--space-3) var(--space-4);
  font-size: var(--text-sm);
  line-height: var(--leading-relaxed);
  border-radius: var(--radius-lg);
}

.mock-chat-user {
  align-self: flex-end;
  background-color: var(--color-primary);
  color: var(--color-on-primary);
  border-bottom-right-radius: var(--radius-sm);
}

.mock-chat-ai {
  align-self: flex-start;
  background-color: var(--color-gray-50);
  border: 1px solid var(--color-border);
  border-bottom-left-radius: var(--radius-sm);
  color: var(--color-text);
}

/* 流式输出光标 */


.mock-chat-meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-3);
  padding-top: var(--space-3);
  border-top: 1px dashed var(--color-border);
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  color: var(--color-text-secondary);
}

.mock-chat-meta span + span::before {
  content: '·';
  margin-right: var(--space-2);
  color: var(--color-text-disabled);
}

/* ═══════════ 屏4：监控面板缩略版（4 卡片 2×2 + 调用次数折线图） ═══════════ */
/* 单卡样式复用全局 .stat-card（左色脊 + 等宽数值），此处只定 2×2 网格并收紧尺寸 */
.mock-stat-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--space-2);
  margin-bottom: var(--space-3);
}

/* 缩略面板里卡片保留足够呼吸感，数值与标题拉开层级 */
.mock-stat-grid .stat-card {
  padding: var(--space-3) var(--space-4);
}

.mock-stat-grid .stat-value {
  font-size: clamp(18px, 1.6vw, 22px);
}

/* 折线图卡片：复用监控页 .chart-cell 的白底卡片质感 */
.mock-chart-card {
  background-color: var(--color-white);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-4);
}

.mock-chart-title {
  font-weight: var(--font-semibold);
  font-size: var(--text-sm);
  margin-bottom: var(--space-3);
  color: var(--color-text);
}

.mock-chart-canvas {
  height: clamp(190px, 24vh, 260px);
}

.mock-chart-canvas :deep(.line-chart) {
  height: 100%;
  min-height: 0;
}

/* 屏5：控制台列表 */
.mock-panel {
  background-color: var(--color-white);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  overflow: hidden;
}

.mock-panel-summary {
  padding: var(--space-5);
  background: var(--art-workspace) right center / cover no-repeat, var(--color-white);
}

.mock-panel-summary .stat-value {
  font-size: 28px;
}

.mock-panel-row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-5);
  font-size: var(--text-sm);
}

.mock-panel-row + .mock-panel-row {
  border-top: 1px solid var(--color-border);
}

.mock-key {
  flex: 1;
  font-family: var(--font-mono);
  color: var(--color-text);
}

/* 密钥行的"密钥N："标签用正文体（与"账户余额"一致），密钥串仍走等宽 */

/* 余额摘要与密钥预览之间的间隔 */
.mock-panel-list {
  border-top: 1px solid var(--color-border);
}


.mock-panel-tag {
  font-size: var(--text-xs);
  color: var(--color-text-secondary);
  background-color: var(--color-gray-50);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  padding: 0 6px;
  line-height: 18px;
}

/* 状态点 */
.dot {
  width: 6px;
  height: 6px;
  border-radius: var(--radius-full);
  flex-shrink: 0;
}

.dot-green {
  background-color: var(--color-success);
}

.dot-blue {
  background-color: var(--color-primary);
}

.dot-violet {
  background-color: var(--color-violet);
}

.dot-gold {
  background-color: var(--color-gold);
}

/* 屏6：深色收尾 */
.slide-docs {
  background: radial-gradient(ellipse at 90% 32%, var(--color-violet-lighter), transparent 60%),
    linear-gradient(145deg, var(--color-white), var(--color-primary-lighter));
}

.slide-docs .hero-actions {
  justify-content: flex-start;
  margin-bottom: 0;
}

.mock-code {
  background-color: var(--color-code-surface);
  border: 1px solid var(--color-gray-700);
  border-radius: var(--radius-lg);
  overflow: hidden;
  box-shadow: var(--shadow-lg);
}

.mock-code-head {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-4);
  border-bottom: 1px solid var(--color-gray-700, #4e5969);
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  color: var(--color-gray-400);
}

.mock-code pre {
  margin: 0;
  padding: var(--space-4);
  font-family: var(--font-mono);
  font-size: 12.5px;
  line-height: 1.75;
  color: var(--color-gray-100);
  overflow-x: auto;
}

.tok-kw {
  color: #c384f5;
}

.tok-str {
  color: #7ce38b;
}

.slide-footer {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: var(--space-3) var(--space-6);
  border-top: 1px solid var(--color-panel-border);
  font-size: var(--text-xs);
  color: var(--color-text-secondary);
  text-align: center;
}

/* ═══════════ 导航：右侧圆点 + 左下屏码 ═══════════ */
.slide-dots {
  position: fixed;
  right: 18px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  flex-direction: column;
  gap: 10px;
  z-index: 10;
}

.slide-dot {
  position: relative;
  width: 8px;
  height: 8px;
  padding: 0;
  border: none;
  border-radius: var(--radius-full);
  background-color: var(--color-gray-300);
  cursor: pointer;
  transition: background-color var(--transition-fast), transform var(--transition-fast);
}

.slide-dot:hover {
  background-color: var(--color-gray-500);
}

.slide-dot-active {
  background-color: var(--color-primary);
  box-shadow: 0 0 0 3px var(--color-primary-lighter);
}

/* 悬停显示分屏名称 */
.slide-dot-label {
  position: absolute;
  right: 16px;
  top: 50%;
  transform: translateY(-50%);
  white-space: nowrap;
  font-size: var(--text-xs);
  color: var(--color-text-secondary);
  background-color: var(--color-white);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  padding: 2px 8px;
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--transition-fast);
}

.slide-dot:hover .slide-dot-label,
.slide-dot:focus-visible .slide-dot-label {
  opacity: 1;
}

.slide-counter {
  position: fixed;
  left: 20px;
  bottom: 16px;
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  color: var(--color-text-muted);
  letter-spacing: 0.08em;
  z-index: 10;
}

/* ═══════════ 响应式：窄屏退化为原生滚动 ═══════════ */
@media (min-width: 769px) and (max-width: 1200px) {
  .slide-inner {
    max-width: 100%;
    padding-left: var(--space-8);
    padding-right: var(--space-8);
  }

  .split,
  .split-reverse {
    gap: var(--space-8);
  }
}

@media (min-width: 769px) and (max-height: 820px) {
  .slide-inner {
    padding-top: var(--space-4);
    padding-bottom: var(--space-4);
  }

  .slide-title {
    font-size: var(--text-3xl);
  }

  .mock-chat {
    padding: var(--space-4);
    gap: var(--space-3);
  }

  .mock-chat-row {
    padding: var(--space-2) var(--space-3);
  }

  .mock-chart-canvas {
    height: clamp(160px, 21vh, 210px);
  }
}

@media (max-width: 768px) {
  .home-page {
    overflow-y: auto;
    scroll-snap-type: y proximity;
  }

  .slide {
    min-height: 100%;
    padding: var(--space-8) 0;
    scroll-snap-align: start;
    scroll-snap-stop: always;
  }

  .slide-inner {
    padding: var(--space-6);
    opacity: 1;
    transform: none;
  }

  .hero-inner {
    grid-template-columns: minmax(0, 1fr);
    text-align: center;
  }

  .hero-inner .hero-artwork {
    grid-row: 1;
    width: min(84%, 420px);
    justify-self: center;
  }

  .hero-description {
    margin-inline: auto;
  }

  .slide-hero .hero-actions {
    justify-content: center;
  }

  .hero-title {
    font-size: clamp(22px, 7.9cqi, 36px);
  }

  .split,
  .split-reverse {
    grid-template-columns: 1fr;
    gap: var(--space-6);
  }

  /* 单列时恢复源顺序：文字在前，组件在后 */
  .split-reverse .slide-copy,
  .split-reverse .slide-visual {
    order: 0;
  }

  .mock-chat {
    padding: var(--space-4);
  }

  .mock-chat-head-status {
    display: none;
  }

  .mock-chart-canvas {
    height: 220px;
  }

  .mock-stat-grid .stat-value {
    font-size: var(--text-lg);
  }

  .slide-dots,
  .slide-counter,
  .scroll-hint {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .scroll-hint {
    animation: none;
  }

  .slide-inner,
  .mock-model-card,
  .mock-chat,
  .mock-panel,
  .mock-code {
    transition: none;
  }
}

</style>
