<template>
  <CrudPage :config="stationConfig" />
</template>
<script setup lang="ts">
import CrudPage from '@/components/CrudPage.vue'
import { stationConfig } from '@/config/crudConfigs'
</script>
