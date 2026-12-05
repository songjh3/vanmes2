<template>
  <CrudPage :config="containerConfig">
    <template #row-actions-before="{ row }">
      <el-button link type="primary" size="small" @click="openPreview(row)">预览</el-button>
    </template>
  </CrudPage>

  <el-dialog v-model="previewVisible" title="容器标签预览" width="1080px" top="3vh" append-to-body>
    <BarcodePreview :items="previewItems" :default-copies="1" default-template="standard" />
  </el-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import CrudPage from '@/components/CrudPage.vue'
import BarcodePreview, { type LabelItem } from '@/components/BarcodePreview.vue'
import { refLabel } from '@/mock/db'
import { containerConfig } from '@/config/crudConfigs'
import type { Entity } from '@/types'

const previewVisible = ref(false)
const previewItems = ref<LabelItem[]>([])

function openPreview(row: Entity) {
  previewItems.value = [{
    barcode: String(row.code || ''),
    title: String(row.name || '容器标签'),
    code: String(row.code || ''),
    subtitle: `类型：${refLabel('containerType', row.typeId)}`,
    meta: `位置：${row.location || '—'}`,
  }]
  previewVisible.value = true
}
</script>
