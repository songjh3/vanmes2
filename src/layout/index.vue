<template>
  <div class="app-shell" :class="{ 'is-collapsed': app.sidebarCollapsed }">
    <Sidebar />
    <div class="app-main-wrap">
      <Header />
      <TagsView />
      <main class="app-content">
        <router-view v-slot="{ Component, route }">
          <transition name="page-fade" mode="out-in">
            <component :is="Component" :key="route.path" />
          </transition>
        </router-view>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import Sidebar from './Sidebar.vue'
import Header from './Header.vue'
import TagsView from './TagsView.vue'
import { useAppStore } from '@/stores/app'

const app = useAppStore()
</script>

<style scoped>
.app-shell { display: flex; height: 100vh; overflow: hidden; background: var(--steel-50); }
.app-main-wrap { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.app-content { flex: 1; overflow: auto; position: relative; }
.page-fade-enter-active, .page-fade-leave-active { transition: opacity 180ms var(--ease-out), transform 180ms var(--ease-out); }
.page-fade-enter-from { opacity: 0; transform: translateY(6px); }
.page-fade-leave-to { opacity: 0; transform: translateY(-4px); }
</style>
