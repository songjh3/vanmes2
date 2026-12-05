<template>
  <CrudPage :config="factoryConfig" />
</template>
<script setup lang="ts">
import CrudPage from '@/components/CrudPage.vue'
import { factoryConfig } from '@/config/crudConfigs'
</script>
