import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { Entity } from '@/types'

export interface TabItem { path: string; title: string }

export const useAppStore = defineStore('app', () => {
  const sidebarCollapsed = ref(false)
  const tabs = ref<TabItem[]>([{ path: '/dashboard', title: '总经理驾驶舱' }])
  const activeTab = ref('/dashboard')
  const systemName = ref('MES 制造执行系统')

  const addTab = (path: string, title: string) => {
    if (path === '/login') return
    if (!tabs.value.some(t => t.path === path)) tabs.value.push({ path, title })
    activeTab.value = path
  }

  const closeTab = (path: string) => {
    const idx = tabs.value.findIndex(t => t.path === path)
    if (idx < 0) return
    tabs.value.splice(idx, 1)
    if (activeTab.value === path) {
      const next = tabs.value[Math.min(idx, tabs.value.length - 1)]
      activeTab.value = next?.path || '/dashboard'
    }
  }

  /** 关闭其他：保留首页（不可关闭）与指定标签 */
  const closeOthers = (path: string) => {
    tabs.value = tabs.value.filter(t => t.path === path || t.path === '/dashboard')
    if (!tabs.value.some(t => t.path === activeTab.value)) activeTab.value = path
  }

  /** 关闭左侧：保留首页与指定标签及其右侧 */
  const closeLeft = (path: string) => {
    const idx = tabs.value.findIndex(t => t.path === path)
    if (idx < 0) return
    tabs.value = tabs.value.filter((t, i) => t.path === '/dashboard' || i >= idx)
    if (!tabs.value.some(t => t.path === activeTab.value)) activeTab.value = path
  }

  /** 关闭右侧：保留首页与指定标签及其左侧 */
  const closeRight = (path: string) => {
    const idx = tabs.value.findIndex(t => t.path === path)
    if (idx < 0) return
    tabs.value = tabs.value.filter((t, i) => t.path === '/dashboard' || i <= idx)
    if (!tabs.value.some(t => t.path === activeTab.value)) activeTab.value = path
  }

  const closeAll = () => {
    tabs.value = [{ path: '/dashboard', title: '总经理驾驶舱' }]
    activeTab.value = '/dashboard'
  }

  const menuMap = computed(() => {
    const map = new Map<string, Entity>()
    const walk = (items: Entity[]) => items.forEach(m => { map.set(m.path, m); if (m.children) walk(m.children) })
    return map
  })

  return { sidebarCollapsed, tabs, activeTab, systemName, addTab, closeTab, closeOthers, closeLeft, closeRight, closeAll, menuMap }
})
