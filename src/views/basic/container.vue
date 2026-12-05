<template>
  <CrudPage :config="containerConfig" />
</template>
<script setup lang="ts">
import CrudPage from '@/components/CrudPage.vue'
import { containerConfig } from '@/config/crudConfigs'
</script>
