import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useAppStore } from '@/stores/app'

const modules = import.meta.glob('/src/views/**/*.vue')
function resolveComponent(component: string) {
  const key = `/src/views/${component}.vue`
  return modules[key] || (() => import('@/views/error/404.vue'))
}

const routes: RouteRecordRaw[] = [
  { path: '/login', name: 'Login', component: () => import('@/views/login/index.vue'), meta: { public: true, title: '登录' } },
  {
    path: '/',
    name: 'Root',
    component: () => import('@/layout/index.vue'),
    redirect: '/dashboard',
    children: [
      { path: 'dashboard', name: 'Dashboard', component: () => import('@/views/dashboard/index.vue'), meta: { title: '总经理驾驶舱' } },
    ],
  },
  { path: '/:pathMatch(.*)*', name: 'NotFound', component: () => import('@/views/error/404.vue') },
]

export const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior: () => ({ left: 0, top: 0 }),
})

let routesRegistered = false

/** 根据后端返回的角色菜单动态注册路由 */
export function registerDynamicRoutes(menus: any[]) {
  if (routesRegistered) return
  routesRegistered = true
  menus.filter(m => m.type === 'C').forEach(m => {
    if (m.path === '/dashboard') return
    router.addRoute('Root', {
      path: m.path.replace(/^\//, ''),
      name: `M${m.id}`,
      component: resolveComponent(m.component),
      meta: { title: m.name, menuId: m.id },
    })
  })
}

router.beforeEach((to, from) => {
  const auth = useAuthStore()
  if (to.meta.public) {
    if (to.path === '/login' && auth.isLogin) return { path: '/' }
    return true
  }
  // 未登录：统一回登录页，不带 redirect（登录后回首页，避免跳到尚未注册的地址）
  if (!auth.isLogin) return { path: '/login' }
  if (auth.user?.menus?.length) registerDynamicRoutes(auth.user.menus)
  // 已登录时任何未知路径都不进入 404 页
  if (to.name === 'NotFound') return { path: '/dashboard', replace: true }
  // 刷新（首次导航）统一回首页，避免停留在深层业务页或 404
  if (!from.name && to.path !== '/dashboard' && to.path !== '/') return { path: '/dashboard', replace: true }
  const app = useAppStore()
  if (to.name && to.name !== 'NotFound') app.addTab(to.path, (to.meta.title as string) || '未命名')
  return true
})

export default router
