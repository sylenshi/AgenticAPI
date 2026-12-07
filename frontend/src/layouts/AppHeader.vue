<script setup lang="ts">
import { computed, h, ref, watch, type Component } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { NAvatar, NButton, NDropdown, NIcon } from 'naive-ui'
import {
  BookOutline,
  ChevronDownOutline,
  KeyOutline,
  LogOutOutline,
  MenuOutline,
  SwapVerticalOutline,
} from '@vicons/ionicons5'
import { Message } from '@/utils/message'
import logoImage from '@/assets/images/agenticapi-mark.png'
import { navItems } from '@/constants/nav'
import { useUserStore } from '@/stores/user'
import { confirmDialog } from '@/utils/feedback'
import { formatAmount } from '@/utils/format'
import AuthDialog from '@/components/auth/AuthDialog.vue'
import GuestDialog from '@/components/auth/GuestDialog.vue'

// 监听路由变化，更新激活的导航项
const route = useRoute()
const router = useRouter()
const activeIndex = ref(0)
const updateActiveIndex = () => {
  const currentPath = route.path
  const index = navItems.findIndex(item => {
    // 精确匹配
    if (item.to === currentPath) return true
    // 前缀匹配：当前路径以导航路径开头，且导航路径是 /dashboard 这种有子路由的情况
    return (item.to !== '/' && currentPath.startsWith(item.to + '/'));
  })
  // 路径不在主导航里（如 /docs）时 index 为 -1，直接赋值清掉残留高亮，
  // 避免"从首页进文档页，首页还亮着"的误导
  activeIndex.value = index
}
watch(() => route.path, updateActiveIndex, {immediate: true})

/** ═══════════ 登录态与弹窗 ═══════════ */

// 用户登录状态（注册/登录弹窗的状态也在 store 里，AuthDialog 直接读写）
const userStore = useUserStore()

// 访客注意事项弹窗（局部状态即可，只有这里会打开它）
const guestDialogVisible = ref(false)

// 当前用户头像URL（预设6选1，后端下发；空值回退显示首字符圆标）
const avatarUrl = computed(() => userStore.userInfo?.avatar || '')

// 余额展示（下拉菜单）：金额为字符串下发，统一走 formatAmount 保精度，缺值按 0.00 展示
const balanceText = computed(() => formatAmount(userStore.userInfo?.balance, 2, '0.00'))

// 窄屏导航与用户菜单统一使用数据驱动 options，图标通过显式组件渲染
const mobileNavOptions = navItems.map(item => ({label: item.label, key: item.to}))
const menuIcon = (icon: Component) => () => h(NIcon, {size: 16, component: icon})
const userMenuOptions = computed(() => [
  {
    key: 'balance',
    label: `余额 ${balanceText.value} 元`,
    icon: menuIcon(KeyOutline),
    props: {class: 'user-balance-option'},
  },
  {key: 'avatar', label: '切换头像', icon: menuIcon(SwapVerticalOutline)},
  {key: 'docs', label: '使用文档', icon: menuIcon(BookOutline)},
  {key: 'divider', type: 'divider' as const},
  {key: 'logout', label: '退出登录', icon: menuIcon(LogOutOutline)},
])
const userMenuShow = ref(false)

// 登出：确认后删除服务端令牌；若正处在控制台等需登录页面，则回到首页
const handleLogout = async () => {
  const confirmed = await confirmDialog('确定退出登录吗？', '退出登录', '退出登录', true)
  if (!confirmed) return

  await userStore.logoutAction()
  Message.success('已退出登录')
  if (route.path.startsWith('/dashboard')) {
    router.push('/home')
  }
}

// 切换头像：后端从预设 6 张中随机换一张（与当前不同），返回的用户信息回填后导航栏即时更新
const handleUpdateAvatar = async () => {
  try {
    await userStore.updateAvatarAction()
    Message.success('头像已切换')
  } catch (error) {
    // 失败提示由请求层统一弹出，这里无需重复处理
    console.warn('切换头像失败:', error)
  }
}

// 下拉菜单展开时刷新一次用户信息：余额随调用/兑换实时变化，展开即见最新值
const handleDropdownVisibleChange = (visible: boolean) => {
  userMenuShow.value = visible
  if (visible) void userStore.fetchUserInfo()
}

// 窄屏导航下拉：value 直接就是 navItems 里的路由，选中即跳转
const handleMobileNav = (key: string | number) => {
  const to = String(key)
  if (to) void router.push(to)
}

// 已登录用户下拉菜单：余额跳转概览、切换头像、使用文档、退出登录
const handleUserCommand = (key: string | number) => {
  const command = String(key)
  if (command === 'balance') {
    router.push('/dashboard/overview')
  } else if (command === 'avatar') {
    void handleUpdateAvatar()
  } else if (command === 'docs') {
    router.push('/docs')
  } else if (command === 'logout') {
    void handleLogout()
  }
}
</script>


<template>
  <!-- 【导航栏】最顶部导航栏区域 -->
  <header class="app-header">
    <div class="header-inner container flex-between">
      <!-- 【导航栏左侧】品牌与LOGO -->
      <RouterLink class="header-brand" to="/home">
        <img class="brand-logo-img" :src="logoImage" alt="" width="38" height="38"/>
        <span class="brand-text">Agentic<span class="brand-accent">API</span></span>
      </RouterLink>

      <!-- 【导航栏居中】导航菜单 -->
      <nav class="header-nav" aria-label="主导航">
        <ul class="nav-list">
          <li v-for="(item, index) in navItems" :key="item.id">
            <RouterLink :to="item.to" class="nav-link" :class="{ active: activeIndex === index }">
              {{ item.label }}
            </RouterLink>
          </li>
        </ul>
      </nav>

      <!-- 【导航栏右侧】窄屏主导航入口：≥769px 主导航常显，窄屏由这个下拉承载同样 5 个入口 -->
      <div class="header-actions">
        <n-dropdown :options="mobileNavOptions" trigger="click" @select="handleMobileNav">
          <n-button quaternary size="small" class="mobile-nav-trigger" aria-label="打开导航菜单" title="打开导航菜单">
            <template #icon><MenuOutline/></template>
          </n-button>
        </n-dropdown>

        <template v-if="!userStore.isLoggedIn">
          <n-button quaternary size="small" @click="guestDialogVisible = true">访客</n-button>
          <n-button size="small" @click="userStore.openAuthDialog('login')">登录</n-button>
          <n-button type="primary" size="small" @click="userStore.openAuthDialog('register')">免费注册</n-button>
        </template>


        <template v-else>
          <n-dropdown
            :options="userMenuOptions"
            :show="userMenuShow"
            trigger="click"
            @select="handleUserCommand"
            @update:show="handleDropdownVisibleChange"
          >
            <button
              type="button"
              class="user-entry"
              aria-haspopup="menu"
              :aria-label="`打开${userStore.displayName}的用户菜单`"
            >
              <!-- 有预设头像显示图片，否则回退首字符；Naive Avatar 负责圆形裁切 -->
              <n-avatar v-if="avatarUrl" :src="avatarUrl" :size="32" :img-props="{alt: '头像'}"
                        class="user-avatar user-avatar-img">
                <template #fallback>{{ userStore.displayName.charAt(0) }}</template>
              </n-avatar>
              <n-avatar v-else :size="32" class="user-avatar">{{ userStore.displayName.charAt(0) }}</n-avatar>
              <span class="user-name" :title="userStore.displayName">{{ userStore.displayName }}</span>
              <ChevronDownOutline class="user-arrow" aria-hidden="true"/>
            </button>
          </n-dropdown>
        </template>
      </div>
    </div>
  </header>

  <!-- 全局登录/注册弹窗与访客注意事项弹窗 -->
  <AuthDialog/>
  <GuestDialog v-model:show="guestDialogVisible"/>
</template>


<style scoped>
.app-header {
  position: sticky;
  top: 0;
  z-index: 50;
  height: var(--layout-header-height);
  /* 顶栏与首页保持改版前的字体：品牌字走 --font-display，导航走系统字体链 */
  --font-sans: 'Public Sans Variable', 'Public Sans', 'HarmonyOS Sans SC', 'MiSans', 'PingFang SC', 'Microsoft YaHei', system-ui, -apple-system, 'Segoe UI', Arial, sans-serif;
  font-family: var(--font-sans);
  letter-spacing: normal;
  /* 毛玻璃：半透明白底 + 背景模糊，内容从栏下滚过时有景深（克制档） */
  background-color: rgba(255, 255, 255, 0.85);
  -webkit-backdrop-filter: saturate(180%) blur(8px);
  backdrop-filter: saturate(180%) blur(8px);
  border-bottom: 1px solid var(--color-border);
}

/* 不支持 backdrop-filter 的浏览器退回实底，保证可读性 */
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .app-header {
    background-color: var(--color-white);
  }
}

.header-inner {
  height: 100%;
}

/* 品牌区 */
.header-brand {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  text-decoration: none;
  color: var(--color-text);
  font-weight: var(--font-bold);
  transition: opacity var(--transition-fast);
}

.header-brand:hover {
  opacity: 0.85;
}

.brand-logo-img {
  width: 38px;
  height: 38px;
  padding: 2px;
  border: 1px solid #e7e4f5;
  border-radius: 11px;
  background: linear-gradient(145deg, #fbfdff, #f0edff);
  object-fit: contain;
}

/* 品牌字：英文展示衬线 Playfair Display（纯英文品牌名直接命中字体栈首个），
   800 字重醒目，"API" 用品牌色点亮 */
.brand-text {
  font-family: var(--font-display);
  font-size: var(--text-xl);
  font-weight: 800;
  letter-spacing: -0.01em;
  color: var(--color-text);
}

.brand-accent {
  color: var(--color-primary);
}

/* 导航菜单：贴齐底部高度，激活态用主色 + 底部指示条 */
.header-nav {
  display: none;
  align-self: stretch;
}

@media (min-width: 769px) {
  .header-nav {
    display: flex;
  }
}

.nav-list {
  display: flex;
  align-items: stretch;
  gap: var(--space-1);
  list-style: none;
  margin: 0;
  padding: 0;
  height: 100%;
}

.nav-list li {
  display: flex;
  align-items: stretch;
}

.nav-link {
  position: relative;
  display: flex;
  align-items: center;
  padding: 0 var(--space-3);
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
  text-decoration: none;
  transition: color var(--transition-fast);
}

.nav-link::after {
  content: '';
  position: absolute;
  left: var(--space-2);
  right: var(--space-2);
  bottom: 0;
  height: 2px;
  border-radius: 1px;
  background-color: transparent;
  transition: background-color var(--transition-fast);
}

.nav-link:hover {
  color: var(--color-primary);
}

.nav-link.active {
  color: var(--color-primary);
  font-weight: var(--font-medium);
}

.nav-link.active::after {
  background-color: var(--color-primary);
}

/* 右侧操作 */
.header-actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

/* 窄屏导航入口：桌面隐藏，≤768px 与常显主导航二选一 */
.mobile-nav-trigger {
  display: none;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-white);
  color: var(--color-text-secondary);
  font-size: var(--text-base);
  cursor: pointer;
}

.mobile-nav-trigger:hover {
  color: var(--color-primary);
  border-color: var(--color-primary);
}

/* 已登录：用户下拉入口 */
.user-entry {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-1) var(--space-2);
  border: 0;
  border-radius: var(--radius-full);
  background: transparent;
  font: inherit;
  text-decoration: none;
  color: var(--color-text);
  cursor: pointer;
  transition: background-color var(--transition-fast);
}

.user-entry:hover {
  background-color: var(--color-gray-100);
}

.user-avatar {
  flex: none;
  background-color: var(--color-primary);
  color: var(--color-on-primary);
  font-size: 13px;
  font-weight: var(--font-semibold);
}

/* 下拉菜单：余额数字等宽对齐（UI 规范数字口径） */
.user-balance-option {
  font-variant-numeric: tabular-nums;
}

.user-name {
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--text-base);
  font-weight: var(--font-medium);
}

.user-arrow {
  flex: none;
  width: 13px;
  height: 13px;
  color: var(--color-text-muted);
}

@media (max-width: 768px) {
  .mobile-nav-trigger {
    display: inline-flex;
  }

  .header-actions {
    gap: var(--space-1);
  }

  .brand-logo-img {
    width: 30px;
    height: 30px;
  }

  .brand-text {
    font-size: var(--text-lg);
  }

  /* 头像与下拉箭头足以表达入口，窄屏省略用户名避免顶栏挤压 */
  .user-name,
  .user-arrow {
    display: none;
  }

  .user-entry {
    padding: 0;
  }
}
</style>
