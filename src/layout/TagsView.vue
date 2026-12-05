<template>
  <div class="tags-view">
    <el-icon class="tags-icon"><Menu /></el-icon>
    <div class="tags-scroll">
      <div
        v-for="tab in app.tabs"
        :key="tab.path"
        class="tag"
        :class="{ active: app.activeTab === tab.path }"
        @click="go(tab.path)"
        @contextmenu.prevent="onContext(tab.path, $event)"
      >
        <span class="tag-dot"></span>
        <span>{{ tab.title }}</span>
        <el-icon v-if="tab.path !== '/dashboard'" class="tag-close" @click.stop="app.closeTab(tab.path)"><Close /></el-icon>
      </div>
    </div>
    <div class="tags-actions">
      <el-dropdown trigger="click" @command="onCommand">
        <el-button link class="action-btn"><el-icon><MoreFilled /></el-icon></el-button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="others">关闭其他</el-dropdown-item>
            <el-dropdown-item command="all">关闭全部</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>

    <!-- 标签右键菜单 -->
    <div
      v-if="menu.visible"
      class="tag-menu"
      :style="{ left: menu.x + 'px', top: menu.y + 'px' }"
      @click.stop
    >
      <div
        v-for="item in menuItems" :key="item.cmd"
        class="tag-menu-item" :class="{ disabled: item.disabled }"
        @click="runMenu(item)"
      >{{ item.label }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { Menu, Close, MoreFilled } from '@element-plus/icons-vue'
import { useAppStore } from '@/stores/app'

const router = useRouter()
const app = useAppStore()
const go = (path: string) => router.push(path)

const menu = reactive({ visible: false, x: 0, y: 0, path: '' })
const menuItems = computed(() => {
  const idx = app.tabs.findIndex(t => t.path === menu.path)
  return [
    { cmd: 'current', label: '关闭当前', disabled: menu.path === '/dashboard' },
    { cmd: 'others', label: '关闭其他', disabled: app.tabs.length <= 2 },
    { cmd: 'left', label: '关闭左侧', disabled: menu.path === '/dashboard' || idx <= 1 },
    { cmd: 'right', label: '关闭右侧', disabled: idx >= app.tabs.length - 1 },
    { cmd: 'all', label: '关闭全部', disabled: app.tabs.length <= 1 },
  ]
})

function onContext(path: string, e: MouseEvent) {
  menu.path = path
  menu.x = Math.min(e.clientX, window.innerWidth - 150)
  menu.y = Math.min(e.clientY, window.innerHeight - 190)
  menu.visible = true
}
function closeMenu() { menu.visible = false }

function runMenu(item: { cmd: string; disabled: boolean }) {
  if (item.disabled) return
  closeMenu()
  switch (item.cmd) {
    case 'current': app.closeTab(menu.path); router.push(app.activeTab); break
    case 'others': app.closeOthers(menu.path); router.push(app.activeTab); break
    case 'left': app.closeLeft(menu.path); router.push(app.activeTab); break
    case 'right': app.closeRight(menu.path); router.push(app.activeTab); break
    case 'all': app.closeAll(); router.push('/dashboard'); break
  }
}

function onCommand(cmd: string) {
  if (cmd === 'others') { app.closeOthers(app.activeTab); router.push(app.activeTab) }
  else { app.closeAll(); router.push('/dashboard') }
}

onMounted(() => document.addEventListener('click', closeMenu))
onUnmounted(() => document.removeEventListener('click', closeMenu))
</script>

<style scoped>
.tags-view {
  height: var(--tabs-h); flex: none; display: flex; align-items: center; gap: 8px;
  padding: 0 12px; background: #fff; border-bottom: 1px solid var(--steel-200);
}
.tags-icon { color: var(--steel-400); font-size: 14px; flex: none; }
.tags-scroll { display: flex; gap: 5px; overflow-x: auto; flex: 1; scrollbar-width: none; }
.tags-scroll::-webkit-scrollbar { display: none; }
.tag {
  display: inline-flex; align-items: center; gap: 6px; flex: none;
  height: 25px; padding: 0 9px; border: 1px solid var(--steel-200); border-radius: var(--r-sm);
  font-size: 11.5px; color: var(--steel-600); cursor: pointer;
  transition: all var(--t-fast); background: #fff;
}
.tag:hover { border-color: var(--brand-300); color: var(--brand-700); }
.tag.active { background: var(--brand-700); border-color: var(--brand-700); color: #fff; }
.tag-dot { width: 4px; height: 4px; border-radius: 50%; background: var(--steel-300); }
.tag.active .tag-dot { background: #a7e6dc; }
.tag-close { font-size: 11px; opacity: 0.6; margin-left: 2px; }
.tag-close:hover { opacity: 1; }
.tags-actions { flex: none; }
.action-btn { color: var(--steel-500); padding: 4px 6px; font-size: 15px; }
.tag-menu {
  position: fixed; z-index: 3000; min-width: 128px; padding: 4px;
  background: #fff; border: 1px solid var(--steel-200); border-radius: var(--r-sm);
  box-shadow: 0 8px 24px rgba(20, 32, 43, .16); font-size: 12px;
}
.tag-menu-item {
  padding: 7px 12px; border-radius: 3px; color: var(--steel-700);
  cursor: pointer; white-space: nowrap;
}
.tag-menu-item:hover { background: var(--brand-50); color: var(--brand-700); }
.tag-menu-item.disabled { color: var(--steel-300); cursor: not-allowed; }
.tag-menu-item.disabled:hover { background: transparent; color: var(--steel-300); }
</style>
