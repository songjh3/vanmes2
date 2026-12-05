<template>
  <CrudPage :config="workshopConfig" />
</template>
<script setup lang="ts">
import CrudPage from '@/components/CrudPage.vue'
import { workshopConfig } from '@/config/crudConfigs'
</script>
