<template>
  <ReportPage
    title="总装关键件扫码记录"
    description="记录总装条码与关键件条码的绑定关系，支持录入与导出。"
    resource="keyPartScan"
    :columns="columns"
    :search-fields="searchFields"
    :create-fields="createFields"
    :on-submit="submit"
  />
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import ReportPage, { type ReportColumn, type ReportField } from '@/components/ReportPage.vue'
import { all, createKeyPartScan } from '@/api'
import type { Entity } from '@/types'

const barcodes = ref<Entity[]>([])
const materials = ref<Entity[]>([])
const columns: ReportColumn[] = [
  { prop: 'assemblyBarcode', label: '总装条码', width: 205, type: 'mono' },
  { prop: 'orderNo', label: '工单号', width: 165, type: 'mono' },
  { prop: 'materialId', label: '关键件物料', minWidth: 175, type: 'ref', refResource: 'material' },
  { prop: 'keyPartBarcode', label: '关键件条码', width: 185, type: 'mono' },
  { prop: 'result', label: '匹配结果', width: 100, type: 'status' },
  { prop: 'scanner', label: '扫码人', width: 90 },
  { prop: 'scanTime', label: '扫码时间', width: 145 },
]
const searchFields = ref<ReportField[]>([
  { prop: 'assemblyBarcode', label: '总装条码' },
  { prop: 'keyPartBarcode', label: '关键件条码' },
  { prop: 'scanTime', label: '时间范围', type: 'daterange' },
])
const createFields = ref<ReportField[]>([
  { prop: 'assemblyBarcode', label: '总装条码', required: true },
  { prop: 'materialId', label: '关键件物料', type: 'select', required: true },
  { prop: 'keyPartBarcode', label: '关键件条码', required: true },
  { prop: 'scanner', label: '扫码人', required: true },
  { prop: 'result', label: '匹配结果', type: 'select', options: [{ label: '匹配', value: '匹配' }, { label: '不匹配', value: '不匹配' }] },
])
async function submit(payload: Entity) {
  const asm = barcodes.value.find(b => b.barcode === payload.assemblyBarcode)
  return createKeyPartScan({ ...payload, orderNo: asm?.orderNo || '' })
}
onMounted(async () => {
  const [b, m] = await Promise.all([all('barcode'), all('material')])
  barcodes.value = b.data
  createFields.value[0].type = 'select'
  createFields.value[0].options = b.data.map(x => ({ label: x.barcode, value: x.barcode }))
  createFields.value[1].options = m.data.filter(x => x.type === '关键件').map(x => ({ label: `${x.code} ${x.name}`, value: x.id }))
  createFields.value[3].type = 'select'
  createFields.value[3].options = ['张琪', '李英', '王刚', '陈静'].map(x => ({ label: x, value: x }))
})
</script>
