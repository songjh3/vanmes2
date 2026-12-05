<template>
  <CrudPage :config="lineConfig" />
</template>
<script setup lang="ts">
import CrudPage from '@/components/CrudPage.vue'
import { lineConfig } from '@/config/crudConfigs'
</script>
