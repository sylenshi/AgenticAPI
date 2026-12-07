<script setup lang="ts">
import { onMounted } from 'vue'
import { NButton, NConfigProvider, NResult, NSkeleton } from 'naive-ui'
import { useRoute, useRouter } from 'vue-router'
import { naiveConfigProviderProps } from '@/theme/naive'
import { useModelListStore } from '@/stores/modelList'
import { useSiteStore } from '@/stores/site'
import { useUserStore } from '@/stores/user'
import { routeError, routePending } from '@/router'
import AppHeader from '@/layouts/AppHeader.vue'

// 挂载的时候，加载模型列表，这样不管用户从哪个页面进入，都能看到最新的模型列表
const modelListStore = useModelListStore()
onMounted(() => {
  modelListStore.loadTotalModels()
})

// 拉取站点公开配置（对外中转接口地址，来自后端 .env 的 PUBLIC_BASE_URL），
// 密钥页 / 模型示例面板等展示的接口地址都从这里取
const siteStore = useSiteStore()
onMounted(() => {
  siteStore.loadSiteInfo()
})

// 若本地存有令牌，拉取一次用户信息（校验令牌有效性，并回填导航栏显示的昵称）
const userStore = useUserStore()
const route = useRoute()
const router = useRouter()
onMounted(() => {
  if (!userStore.userInfo && !routeError.value) void userStore.fetchUserInfo()
})
</script>

<template>
  <n-config-provider v-bind="naiveConfigProviderProps">
    <!-- 路由切换进度条：守卫 await（如刷新后回源用户信息）期间给可见反馈 -->
    <div class="route-progress" :class="{active: routePending}"></div>

    <AppHeader/>

    <!-- 【页面】页面内容区域（路由实现） -->
    <main class="app-main">
      <section v-if="routePending && !route.matched.length" class="route-state" role="status" aria-busy="true">
        <p>正在核验登录状态…</p>
        <n-skeleton width="40%" height="24px" />
        <n-skeleton text :repeat="3" />
      </section>
      <n-result v-else-if="routeError" class="route-state" status="error" title="暂时无法打开页面"
                description="暂时无法获取用户信息，请重试。">
        <template #footer>
          <n-button type="primary" @click="router.push(routeError)">重试</n-button>
        </template>
      </n-result>
      <RouterView v-else />
    </main>
  </n-config-provider>
</template>

<style scoped>
/* 页面内容区域 */
.app-main {
  width: 100%;
  height: calc(100vh - var(--layout-header-height));
  overflow: hidden;
}

.route-state {
  width: min(580px, 100%);
  margin: var(--space-8) auto;
  padding: var(--space-4);
}

/* 顶部路由切换进度条（自绘细线，无第三方依赖） */
.route-progress {
  position: fixed;
  top: 0;
  left: 0;
  height: 2px;
  width: 0;
  background: var(--color-primary);
  opacity: 0;
  z-index: 2000;
  pointer-events: none;
  transition: width 0.25s ease, opacity 0.3s ease 0.25s;
}

.route-progress.active {
  width: 80%;
  opacity: 1;
  transition: width 2s cubic-bezier(0.1, 0.9, 0.1, 1), opacity 0.1s ease;
}
</style>
