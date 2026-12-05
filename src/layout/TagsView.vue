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
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useAppStore } from '@/stores/app'

const router = useRouter()
const app = useAppStore()
const go = (path: string) => router.push(path)
function onCommand(cmd: string) {
  if (cmd === 'others') app.closeOthers(app.activeTab)
  else app.closeAll()
}
function onContext(path: string, e: MouseEvent) {
  if (path !== app.activeTab) app.activeTab = path
  // 右键统一通过更多菜单处理，这里仅聚焦
  e.preventDefault()
}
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
</style>
