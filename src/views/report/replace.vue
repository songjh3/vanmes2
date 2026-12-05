<template>
  <ReportPage
    title="总装关键件更换记录"
    description="记录关键件更换的旧条码、新条码、原因与操作人，支持录入与导出。"
    resource="keyPartReplace"
    :columns="columns"
    :search-fields="searchFields"
    :create-fields="createFields"
    :on-submit="submit"
  />
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import ReportPage, { type ReportColumn, type ReportField } from '@/components/ReportPage.vue'
import { all, createKeyPartReplace } from '@/api'
import type { Entity } from '@/types'

const barcodes = ref<Entity[]>([])
const materials = ref<Entity[]>([])
const columns: ReportColumn[] = [
  { prop: 'assemblyBarcode', label: '总装条码', width: 200, type: 'mono' },
  { prop: 'orderNo', label: '工单号', width: 160, type: 'mono' },
  { prop: 'materialId', label: '关键件物料', minWidth: 170, type: 'ref', refResource: 'material' },
  { prop: 'oldBarcode', label: '旧关键件条码', width: 175, type: 'mono' },
  { prop: 'newBarcode', label: '新关键件条码', width: 175, type: 'mono' },
  { prop: 'reason', label: '更换原因', width: 120, type: 'status' },
  { prop: 'operator', label: '操作人', width: 85 },
  { prop: 'opTime', label: '操作时间', width: 145 },
]
const searchFields = ref<ReportField[]>([
  { prop: 'assemblyBarcode', label: '总装条码' },
  { prop: 'newBarcode', label: '新条码' },
  { prop: 'opTime', label: '时间范围', type: 'daterange' },
])
const createFields = ref<ReportField[]>([
  { prop: 'assemblyBarcode', label: '总装条码', required: true },
  { prop: 'materialId', label: '关键件物料', type: 'select', required: true },
  { prop: 'oldBarcode', label: '旧关键件条码', required: true },
  { prop: 'newBarcode', label: '新关键件条码', required: true },
  { prop: 'reason', label: '更换原因', type: 'select', options: [{ label: '扫码不匹配', value: '扫码不匹配' }, { label: '来料不良', value: '来料不良' }, { label: '装配错位', value: '装配错位' }, { label: '追溯更正', value: '追溯更正' }] },
  { prop: 'operator', label: '操作人', required: true },
])
async function submit(payload: Entity) {
  const asm = barcodes.value.find(b => b.barcode === payload.assemblyBarcode)
  return createKeyPartReplace({ ...payload, orderNo: asm?.orderNo || '' })
}
onMounted(async () => {
  const [b, m] = await Promise.all([all('barcode'), all('material')])
  barcodes.value = b.data
  createFields.value[0].type = 'select'
  createFields.value[0].options = b.data.map(x => ({ label: x.barcode, value: x.barcode }))
  createFields.value[1].options = m.data.filter(x => x.type === '关键件').map(x => ({ label: `${x.code} ${x.name}`, value: x.id }))
  createFields.value[5].type = 'select'
  createFields.value[5].options = ['张琪', '李英', '王刚', '陈静'].map(x => ({ label: x, value: x }))
})
</script>
