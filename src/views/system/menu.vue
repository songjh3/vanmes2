<template>
  <CrudPage :config="menuConfig" />
</template>
<script setup lang="ts">
import CrudPage from '@/components/CrudPage.vue'
import { menuConfig } from '@/config/crudConfigs'
</script>
