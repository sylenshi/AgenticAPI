// 引入全局样式（设计令牌、浏览器重置、布局与公共组件模式）
import './styles/index.css'

// 引入 vue
import { createApp } from 'vue'
import App from './App.vue'

// 引入路由
import router from './router/index.ts'

// 引入 pinia
import pinia from '@/stores/index'

const app = createApp(App)
app.use(pinia) // 使用 pinia 状态管理库（需先于 router 安装：路由守卫里会用到 pinia 的 store）
app.use(router)

app.mount('#app')
