<template>
  <CrudPage :config="deptConfig" />
</template>
<script setup lang="ts">
import CrudPage from '@/components/CrudPage.vue'
import { deptConfig } from '@/config/crudConfigs'
</script>
