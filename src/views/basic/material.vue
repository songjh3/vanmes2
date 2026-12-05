<template>
  <CrudPage :config="materialConfig" />
</template>
<script setup lang="ts">
import CrudPage from '@/components/CrudPage.vue'
import { materialConfig } from '@/config/crudConfigs'
</script>
