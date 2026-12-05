import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import App from './App.vue'
import router, { registerDynamicRoutes } from './router'
import { useAuthStore } from './stores/auth'
import './styles/global.css'
import 'element-plus/dist/index.css'

const app = createApp(App)
app.use(createPinia())
// 刷新时提前注册动态路由，保证初始导航能正确解析任意业务地址
const auth = useAuthStore()
if (auth.isLogin && auth.user?.menus?.length) registerDynamicRoutes(auth.user.menus)
app.use(router)
app.use(ElementPlus, { locale: zhCn })
for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
  app.component(key, component as any)
}
app.mount('#app')
