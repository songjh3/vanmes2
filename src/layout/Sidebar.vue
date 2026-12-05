<template>
  <aside class="sidebar">
    <div class="brand">
      <div class="brand-mark">
        <span class="brand-mark-line"></span>
        <span class="brand-mark-line"></span>
        <span class="brand-mark-line"></span>
      </div>
      <div class="brand-text" v-show="!app.sidebarCollapsed">
        <strong>MES <span>EXEC</span></strong>
        <small>制造执行系统 · 演示版</small>
      </div>
      <el-icon class="collapse-btn" @click="app.sidebarCollapsed = !app.sidebarCollapsed">
        <Fold v-if="!app.sidebarCollapsed" />
        <Expand v-else />
      </el-icon>
    </div>

    <div class="factory-chip" v-show="!app.sidebarCollapsed">
      <span class="chip-dot pulse-dot"></span>
      <span>顺德总部工厂</span>
      <span class="chip-tag">在线</span>
    </div>

    <nav class="menu-scroll">
      <el-menu
        :default-active="route.path"
        :collapse="app.sidebarCollapsed"
        :collapse-transition="false"
        router
        unique-opened
        background-color="transparent"
        text-color="#a9bfca"
        active-text-color="#ffffff"
      >
        <template v-for="node in menuTree" :key="node.id">
          <el-sub-menu v-if="node.children?.length" :index="node.path">
            <template #title>
              <el-icon><component :is="node.icon || 'Menu'" /></el-icon>
              <span>{{ node.name }}</span>
            </template>
            <el-menu-item v-for="child in node.children" :key="child.id" :index="child.path">
              <el-icon><component :is="child.icon || 'Document'" /></el-icon>
              <template #title>{{ child.name }}</template>
            </el-menu-item>
          </el-sub-menu>
          <el-menu-item v-else :index="node.path">
            <el-icon><component :is="node.icon || 'Menu'" /></el-icon>
            <template #title>{{ node.name }}</template>
          </el-menu-item>
        </template>
      </el-menu>
    </nav>

    <div class="sidebar-foot" v-show="!app.sidebarCollapsed">
      <div class="foot-line"><span>ENV</span><strong>DEMO / MOCK</strong></div>
      <div class="foot-line"><span>DATA</span><strong>LOCAL STORAGE</strong></div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useAppStore } from '@/stores/app'
import type { Entity } from '@/types'

const route = useRoute()
const auth = useAuthStore()
const app = useAppStore()

const menuTree = computed(() => {
  const map = new Map<number, Entity & { children: Entity[] }>()
  ;(auth.user?.menus || []).forEach(m => map.set(m.id, { ...m, children: [] }))
  const roots: Array<Entity & { children: Entity[] }> = []
  map.forEach(m => {
    if (!m.parentId) roots.push(m)
    else map.get(m.parentId)?.children.push(m)
  })
  const sort = (arr: any[]) => arr.sort((a, b) => a.order - b.order).forEach(n => n.children && sort(n.children))
  sort(roots)
  return roots
})
</script>

<style scoped>
.sidebar {
  width: var(--sidebar-w); flex: none; height: 100vh; display: flex; flex-direction: column;
  background: var(--steel-900); border-right: 1px solid #0d1822;
  transition: width var(--t-normal) var(--ease-out); position: relative; z-index: 20;
}
.is-collapsed .sidebar { width: var(--sidebar-w-collapsed); }
.brand {
  height: var(--header-h); flex: none; display: flex; align-items: center; gap: 11px;
  padding: 0 16px; border-bottom: 1px solid rgba(255,255,255,0.07);
}
.brand-mark { width: 26px; height: 26px; flex: none; display: flex; gap: 3px; align-items: flex-end; padding-bottom: 3px; }
.brand-mark-line { display: block; width: 5px; background: var(--accent-500); border-radius: 1px; }
.brand-mark-line:nth-child(1) { height: 11px; background: #f0a072; }
.brand-mark-line:nth-child(2) { height: 21px; }
.brand-mark-line:nth-child(3) { height: 15px; background: var(--brand-400); }
.brand-text { min-width: 0; line-height: 1.15; }
.brand-text strong { display: block; color: #fff; font-family: var(--font-display); font-size: 17px; letter-spacing: 0.06em; }
.brand-text strong span { color: var(--brand-300); font-weight: 500; }
.brand-text small { display: block; color: #7d97a7; font-size: 10px; letter-spacing: 0.04em; margin-top: 2px; }
.collapse-btn { margin-left: auto; color: #829ba9; font-size: 15px; cursor: pointer; transition: color var(--t-fast); }
.collapse-btn:hover { color: #fff; }
/* 折叠态：60px 侧栏内品牌标识与折叠按钮居中收拢，避免按钮越界 */
.is-collapsed .brand { padding: 0; gap: 3px; justify-content: center; }
.is-collapsed .collapse-btn { margin-left: 0; padding: 5px; border-radius: var(--r-sm); }
.is-collapsed .collapse-btn:hover { background: rgba(255,255,255,0.08); }
.factory-chip {
  margin: 12px 12px 6px; padding: 8px 10px; display: flex; align-items: center; gap: 7px;
  background: rgba(255,255,255,0.045); border: 1px solid rgba(255,255,255,0.07);
  border-radius: var(--r-sm); color: #c6d6de; font-size: 11px; white-space: nowrap;
}
.chip-dot { width: 6px; height: 6px; border-radius: 50%; background: #5ed4a0; flex: none; }
.chip-tag { margin-left: auto; color: #5ed4a0; font-family: var(--font-mono); font-size: 10px; }
.menu-scroll { flex: 1; overflow-y: auto; overflow-x: hidden; padding: 8px 0 16px; }
.menu-scroll::-webkit-scrollbar { width: 0; }
.sidebar :deep(.el-menu) { border-right: none; }
.sidebar :deep(.el-menu-item), .sidebar :deep(.el-sub-menu__title) { height: 40px; line-height: 40px; font-size: 12.5px; margin: 2px 8px; border-radius: var(--r-sm); }
.sidebar :deep(.el-menu-item:hover), .sidebar :deep(.el-sub-menu__title:hover) { background: rgba(255,255,255,0.06) !important; }
.sidebar :deep(.el-menu-item.is-active) { background: var(--brand-700) !important; box-shadow: inset 2px 0 0 var(--accent-500); }
.sidebar :deep(.el-menu--collapse .el-menu-item), .sidebar :deep(.el-menu--collapse .el-sub-menu__title) { margin: 2px 4px; }
.sidebar :deep(.el-sub-menu .el-menu-item) { padding-left: 42px !important; min-width: 0; }
.sidebar :deep(.el-menu--inline) { background: rgba(0,0,0,0.16); margin: 2px 8px; border-radius: var(--r-sm); }
.sidebar :deep(.el-menu--inline .el-menu-item) { margin: 1px 0; }
.sidebar-foot { flex: none; padding: 12px 16px; border-top: 1px solid rgba(255,255,255,0.07); font-family: var(--font-mono); font-size: 10px; }
.foot-line { display: flex; justify-content: space-between; color: #6d8798; line-height: 1.9; }
.foot-line strong { color: #9db3bf; font-weight: 500; }
</style>
