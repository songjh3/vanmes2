<template>
  <ReportPage
    title="过站记录"
    description="所有条码上线、过站、下线扫码作业记录，支持按时间、工单、条码、物料查询与导出。"
    resource="scanRecord"
    :columns="columns"
    :search-fields="searchFields"
  />
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import ReportPage, { type ReportColumn, type ReportField } from '@/components/ReportPage.vue'
import { all } from '@/api'
import type { Entity } from '@/types'

const materials = ref<Entity[]>([])
const columns: ReportColumn[] = [
  { prop: 'barcode', label: '条码', width: 200, type: 'mono' },
  { prop: 'orderNo', label: '工单号', width: 165, type: 'mono' },
  { prop: 'materialId', label: '物料', minWidth: 170, type: 'ref', refResource: 'material' },
  { prop: 'opType', label: '操作类型', width: 100, type: 'status' },
  { prop: 'operator', label: '操作人', width: 90 },
  { prop: 'opTime', label: '操作时间', width: 145 },
  { prop: 'lineId', label: '产线', width: 130, type: 'ref', refResource: 'line' },
  { prop: 'stationId', label: '工站', minWidth: 150, type: 'ref', refResource: 'station' },
]
const searchFields = ref<ReportField[]>([
  { prop: 'barcode', label: '条码' },
  { prop: 'orderNo', label: '工单号' },
  { prop: 'opTime', label: '时间范围', type: 'daterange' },
  { prop: 'opType', label: '操作类型', type: 'select', options: [{ label: '上线', value: '上线' }, { label: '过站', value: '过站' }, { label: '下线', value: '下线' }] },
])
onMounted(async () => { const res = await all('material'); materials.value = res.data })
</script>
