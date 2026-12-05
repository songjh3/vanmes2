<template>
  <CrudPage :config="containerTypeConfig" />
</template>
<script setup lang="ts">
import CrudPage from '@/components/CrudPage.vue'
import { containerTypeConfig } from '@/config/crudConfigs'
</script>
