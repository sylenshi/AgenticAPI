<!-- 控制台布局外壳：侧边栏 + 主内容插槽（火山引擎控制台风格：白侧栏 + 浅灰内容区） -->

<template>
  <div class="dashboard-layout">
    <!-- 侧边栏 -->
    <aside class="sidebar">
      <div class="sidebar-header">
        <h2 class="sidebar-title">控制台</h2>
      </div>
      <nav class="sidebar-nav" aria-label="控制台导航">
        <RouterLink
            v-for="item in visibleDashItems"
            :key="item.id"
            :to="item.to"
            class="sidebar-nav-link"
            :class="{ active: isActive(item.to) }"
            :title="item.name"
            :aria-label="item.name"
            :aria-current="isActive(item.to) ? 'page' : undefined"
        >
          <component :is="item.icon" class="sidebar-nav-icon" aria-hidden="true"/>
          <span>{{ item.name }}</span>
        </RouterLink>
      </nav>
    </aside>

    <!-- 主内容区域 -->
    <main class="dashboard-main">
      <!-- 内容列：宽度封顶居中；
           维护Agent 等全幅应用页（三栏对话布局）例外，占满整行 -->
      <div class="dashboard-container" :class="{'dashboard-container--full': isFullBleed}">
        <slot/>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {useRoute} from 'vue-router'
import {dashItems} from '@/constants/nav'
import {useUserStore} from '@/stores/user'

const route = useRoute()
const userStore = useUserStore()

// 全幅页面（不套 1280px 封顶）：维护Agent 三栏布局需要占满整行
const isFullBleed = computed(() => route.path.startsWith('/dashboard/agent'))

const isActive = (path: string) => {
  return route.path === path
}

// 按角色过滤侧边栏：
// - 概览/密钥/兑换：所有登录用户可见（访客与普通用户同权限，兑换页内管理区块按角色分支）
// - 渠道/运营/用户/维护Agent/设置：仅管理员可见
const visibleDashItems = computed(() => {
  const adminPaths = ['/dashboard/channels', '/dashboard/operations', '/dashboard/userlist', '/dashboard/settings', '/dashboard/agent']
  return dashItems.filter(item => {
    if (item.to === '/dashboard/overview' || item.to === '/dashboard/keys' || item.to === '/dashboard/redemptioncodes') return true
    if (adminPaths.includes(item.to)) return userStore.isAdmin
    return false
  })
})
</script>

<style scoped>
.dashboard-layout {
  display: flex;
  height: 100%;
}

/* 侧边栏：白底 + 圆角菜单项，激活态浅蓝底主色字（火山引擎控制台风格） */
.sidebar {
  width: var(--layout-sidebar-width);
  background-color: var(--color-white);
  border-right: 1px solid var(--color-border);
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
}

.sidebar-header {
  padding: var(--space-4) var(--space-4) var(--space-3);
}

.sidebar-title {
  font-size: var(--text-base);
  font-weight: var(--font-semibold);
  color: var(--color-text);
  margin: 0;
}

.sidebar-nav {
  flex: 1;
  padding: 0 var(--space-2) var(--space-3);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.sidebar-nav-link {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
  text-decoration: none;
  min-height: 39px;
  border-radius: var(--radius-lg);
  transition: all var(--transition-fast);
}

.sidebar-nav-link:hover {
  color: var(--color-text);
  background-color: var(--color-gray-100);
}

.sidebar-nav-link.active {
  color: var(--color-primary);
  background: var(--color-primary-lighter);
  box-shadow: inset 2px 0 var(--color-primary);
  font-weight: var(--font-medium);
}

.sidebar-nav-link:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: -2px;
}

.sidebar-nav-icon {
  flex: none;
  width: 16px;
  height: 16px;
}

/* 主内容区域：浅灰画布，页面自行放置白卡 */
.dashboard-main {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  background-color: var(--color-workspace);
  /* ── MiSans VF 字重刻度修正（仅作用于控制台内容区） ──
     VF 的 CSS 用字体内部 wght 刻度（150-700），写 400 实际渲染 ≈ 标准 550-600，
     看起来偏粗。这里按包内 README 的映射把字重令牌改回标准刻度对应的内部值：
     标准 300/400/500/600/700 → 内部 250/330/380/450/630。
     只在 .dashboard-main 作用域重定义，顶栏与首页的字体完全不受影响。 */
  --font-light: 250;
  --font-normal: 330;
  --font-medium: 380;
  --font-semibold: 450;
  --font-bold: 630;
  font-weight: var(--font-normal);
}

/* 内容列：全站统一 1280px 封顶 + 居中，覆盖所有控制台子页 */
.dashboard-container {
  max-width: 1280px;
  margin-left: auto;
  margin-right: auto;
}

/* 全幅例外：维护Agent 等应用式页面占满整行 */
.dashboard-container--full {
  max-width: none;
}

@media (max-width: 768px) {
  .sidebar {
    width: 56px;
  }

  /* 窄屏收起为纯图标侧栏 */
  .sidebar-title,
  .sidebar-nav-link span {
    display: none;
  }

  .sidebar-nav-link {
    justify-content: center;
    padding: var(--space-2);
  }
}
</style>
