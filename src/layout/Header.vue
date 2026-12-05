<template>
  <header class="header">
    <div class="crumb">
      <span class="crumb-brand">{{ app.systemName }}</span>
      <span class="crumb-sep">/</span>
      <span v-for="c in crumbs" :key="c.path" class="crumb-item">
        {{ c.title }}<span class="crumb-sep">/</span>
      </span>
      <span class="crumb-current">{{ route.meta.title || '首页' }}</span>
    </div>
    <div class="header-right">
      <div class="clock">
        <span class="clock-date">{{ today }}</span>
        <span class="clock-time mono">{{ time }}</span>
      </div>
      <el-tooltip content="重置演示数据（恢复初始状态）" placement="bottom">
        <el-button link class="icon-btn" @click="resetData">
          <el-icon :size="17"><RefreshRight /></el-icon>
        </el-button>
      </el-tooltip>
      <el-dropdown trigger="click" @command="onCommand">
        <div class="user-chip">
          <div class="avatar">{{ (auth.user?.realName || 'A').slice(0, 1) }}</div>
          <div class="user-meta">
            <strong>{{ auth.user?.realName }}</strong>
            <small>{{ auth.user?.roleNames?.join(' · ') }}</small>
          </div>
          <el-icon class="arrow"><ArrowDown /></el-icon>
        </div>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="info" disabled>
              <div class="drop-info">
                <strong>{{ auth.user?.realName }}</strong>
                <span>@{{ auth.user?.username }}</span>
              </div>
            </el-dropdown-item>
            <el-dropdown-item divided command="reset">重置演示数据</el-dropdown-item>
            <el-dropdown-item command="logout">退出登录</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed, ref, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { useAppStore } from '@/stores/app'
import { resetDB } from '@/mock/db'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const app = useAppStore()

const now = ref(new Date())
const timer = setInterval(() => { now.value = new Date() }, 1000)
onUnmounted(() => clearInterval(timer))
const today = computed(() => now.value.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' }))
const time = computed(() => now.value.toLocaleTimeString('zh-CN', { hour12: false }))

const crumbs = computed(() => {
  const list: Array<{ path: string; title: string }> = []
  const all = auth.user?.menus || []
  const current = all.find(m => m.path === route.path)
  if (!current) return list
  const walk = (id: number) => {
    const node = all.find(m => m.id === id)
    if (!node) return
    if (node.parentId) walk(node.parentId)
    list.push({ path: node.path, title: node.name })
  }
  if (current.parentId) walk(current.parentId)
  return list
})

async function resetData() {
  try {
    await ElMessageBox.confirm('将恢复所有演示数据到初始状态，你新增/修改的数据会丢失。继续吗？', '重置演示数据', {
      type: 'warning', confirmButtonText: '确认重置', cancelButtonText: '取消',
    })
    resetDB()
    ElMessage.success('演示数据已重置')
    router.go(0)
  } catch { /* cancelled */ }
}

function onCommand(cmd: string) {
  if (cmd === 'logout') {
    auth.logout()
    app.closeAll()
    router.push('/login')
  } else if (cmd === 'reset') resetData()
}
</script>

<style scoped>
.header {
  height: var(--header-h); flex: none; display: flex; align-items: center; justify-content: space-between;
  padding: 0 18px; background: #fff; border-bottom: 1px solid var(--steel-200); gap: 16px;
}
.crumb { display: flex; align-items: center; gap: 7px; min-width: 0; font-size: 12px; color: var(--steel-500); white-space: nowrap; overflow: hidden; }
.crumb-brand { font-family: var(--font-display); font-weight: 650; color: var(--steel-800); font-size: 13px; }
.crumb-sep { color: var(--steel-300); }
.crumb-current { color: var(--steel-800); font-weight: 600; }
.header-right { display: flex; align-items: center; gap: 16px; flex: none; }
.clock { display: flex; flex-direction: column; align-items: flex-end; line-height: 1.25; }
.clock-date { font-size: 10px; color: var(--steel-500); }
.clock-time { font-size: 13px; font-weight: 600; color: var(--steel-800); }
.icon-btn { color: var(--steel-500); padding: 6px; }
.icon-btn:hover { color: var(--brand-600); }
.user-chip { display: flex; align-items: center; gap: 9px; cursor: pointer; padding: 4px 6px; border-radius: var(--r-md); transition: background var(--t-fast); }
.user-chip:hover { background: var(--steel-50); }
.avatar { width: 30px; height: 30px; border-radius: var(--r-sm); display: grid; place-items: center; background: var(--brand-700); color: #fff; font-family: var(--font-display); font-weight: 650; font-size: 13px; }
.user-meta { line-height: 1.25; }
.user-meta strong { display: block; font-size: 12px; color: var(--steel-800); }
.user-meta small { display: block; font-size: 10px; color: var(--steel-500); }
.arrow { color: var(--steel-400); font-size: 11px; margin-left: 2px; }
.drop-info { display: flex; flex-direction: column; line-height: 1.5; }
.drop-info strong { font-size: 13px; }
.drop-info span { font-size: 11px; color: var(--steel-500); }
</style>
