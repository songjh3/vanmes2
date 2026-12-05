import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { login as apiLogin } from '@/api'
import type { Entity } from '@/types'

export interface CurrentUser {
  id: number
  username: string
  realName: string
  deptId: number
  roleIds: number[]
  roleNames: string[]
  menus: Entity[]
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string>(localStorage.getItem('mes-demo-token') || '')
  const user = ref<CurrentUser | null>(null)

  const isLogin = computed(() => !!token.value)
  const roleNames = computed(() => user.value?.roleNames || [])
  const isAdmin = computed(() => roleNames.value.includes('超级管理员'))

  async function login(username: string, password: string) {
    const res = await apiLogin(username, password)
    if (res.code !== 200) throw new Error(res.message)
    token.value = res.data.token
    user.value = res.data.user
    localStorage.setItem('mes-demo-token', token.value)
    localStorage.setItem('mes-demo-user', JSON.stringify(user.value))
    return res.data
  }

  function restore() {
    const raw = localStorage.getItem('mes-demo-user')
    if (raw && token.value) {
      try { user.value = JSON.parse(raw) } catch { logout() }
    }
  }

  function logout() {
    token.value = ''
    user.value = null
    localStorage.removeItem('mes-demo-token')
    localStorage.removeItem('mes-demo-user')
  }

  /** 菜单权限判断（供按钮级权限使用） */
  function hasMenu(path: string) {
    return !!user.value?.menus?.some(m => m.path === path)
  }

  restore()
  return { token, user, isLogin, roleNames, isAdmin, login, logout, restore, hasMenu }
})
