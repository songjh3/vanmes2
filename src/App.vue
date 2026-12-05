<template>
  <router-view />
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { getParams } from '@/api'
import { useAppStore } from '@/stores/app'

const router = useRouter()
const auth = useAuthStore()
const app = useAppStore()

onMounted(async () => {
  if (!auth.isLogin && router.currentRoute.value.path !== '/login') router.replace('/login')
  const res = await getParams()
  if (res.code === 200) {
    const name = res.data.find(p => p.key === 'SYSTEM_NAME')
    if (name) app.systemName = name.value
  }
})
</script>
