<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">前工序批次</h1>
        <div class="page-desc">工单下创建批次，校验数量与容器容量；状态机：待生产 → 待检验 → 合格/不合格 → 已关闭。</div>
      </div>
      <div class="page-actions">
        <el-button :icon="Printer" :disabled="!selected.length" @click="openPrint">批次标签打印 ({{ selected.length }})</el-button>
        <el-button type="primary" :icon="Plus" @click="openCreate">创建批次</el-button>
      </div>
    </div>

    <div class="notice-bar"><el-icon><InfoFilled /></el-icon><div>创建批次时校验<b>工单剩余可建数量</b>与<b>物料容器容量</b>（受控制参数开关影响）；批次标签支持模板选择、份数设置与分页打印预览。</div></div>

    <div class="filter-bar">
      <el-form :model="query" @submit.prevent="handleSearch">
        <el-form-item label="批次号"><el-input v-model="query.batchNo" clearable placeholder="搜索批次号" style="width: 165px" /></el-form-item>
        <el-form-item label="工单"><el-select v-model="query.orderId" clearable filterable style="width: 175px"><el-option v-for="o in orders" :key="o.id" :label="o.orderNo" :value="o.id" /></el-select></el-form-item>
        <el-form-item label="状态"><el-select v-model="query.status" clearable style="width: 125px"><el-option v-for="s in ['待生产','待检验','合格','不合格','已关闭']" :key="s" :label="s" :value="s" /></el-select></el-form-item>
        <el-form-item><el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button><el-button :icon="Refresh" @click="handleReset">重置</el-button></el-form-item>
      </el-form>
    </div>

    <div class="table-panel">
      <div class="table-toolbar"><div class="table-toolbar-title">批次列表 <small>共 {{ total }} 批 · 已选 {{ selected.length }}</small></div></div>
      <el-table :data="rows" v-loading="loading" stripe border @selection-change="v => selected = v" style="width: 100%">
        <el-table-column type="selection" width="42" align="center" />
        <el-table-column type="index" label="#" width="46" align="center" />
        <el-table-column prop="batchNo" label="批次号" width="175"><template #default="{ row }"><span class="text-mono">{{ row.batchNo }}</span></template></el-table-column>
        <el-table-column prop="orderNo" label="所属工单" width="165" />
        <el-table-column label="物料" min-width="170"><template #default="{ row }">{{ materialText(row.materialId) }}</template></el-table-column>
        <el-table-column prop="qty" label="批次数量" width="105" align="right"><template #default="{ row }"><span class="num">{{ row.qty }}</span></template></el-table-column>
        <el-table-column label="容器类型" width="115"><template #default="{ row }">{{ refLabel('containerType', row.containerTypeId) }}</template></el-table-column>
        <el-table-column prop="status" label="状态" width="100"><template #default="{ row }"><StatusTag :value="row.status" /></template></el-table-column>
        <el-table-column prop="createTime" label="创建时间" width="145" />
        <el-table-column label="操作" width="215" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="printOne(row)">标签</el-button>
            <el-button v-if="nextStatus(row.status)" link type="success" size="small" @click="advance(row)">{{ nextStatus(row.status) }}</el-button>
            <el-button v-if="row.status === '待检验'" link type="warning" size="small" @click="goInspect(row)">送检</el-button>
            <el-button link type="danger" size="small" @click="del(row)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty><div class="empty-hint"><strong>暂无批次</strong>点击「创建批次」开始</div></template>
      </el-table>
      <div class="pagination-wrap"><el-pagination v-model:current-page="query.page" v-model:page-size="query.pageSize" :total="total" :page-sizes="[10,20,50]" layout="total, sizes, prev, pager, next" @size-change="load" @current-change="load" /></div>
    </div>

    <el-dialog v-model="createDialog" title="创建前工序批次" width="560px" append-to-body>
      <el-form :model="createForm" label-width="105px">
        <el-form-item label="前工序工单" required><el-select v-model="createForm.orderId" filterable style="width: 100%" @change="onOrderChange"><el-option v-for="o in orders" :key="o.id" :label="`${o.orderNo} · ${materialText(o.materialId)} · ${o.qty}`" :value="o.id" /></el-select></el-form-item>
        <div v-if="selectedOrder" class="order-info">
          <div><span>工单数量</span><strong class="mono">{{ selectedOrder.qty }}</strong></div>
          <div><span>已建批次</span><strong class="mono">{{ usedQty }}</strong></div>
          <div><span>剩余可建</span><strong class="mono text-brand">{{ remainQty }}</strong></div>
        </div>
        <el-form-item label="批次数量" required><el-input-number v-model="createForm.qty" :min="1" :max="remainQty || 99999" :controls="false" style="width: 100%" /></el-form-item>
        <el-form-item label="容器类型" required><el-select v-model="createForm.containerTypeId" style="width: 100%"><el-option v-for="c in containerTypes" :key="c.id" :label="c.name" :value="c.id" /></el-select></el-form-item>
        <div v-if="capacityTip" class="notice-bar notice-bar--warn"><el-icon><InfoFilled /></el-icon><div>{{ capacityTip }}</div></div>
      </el-form>
      <template #footer><el-button @click="createDialog = false">取消</el-button><el-button type="primary" @click="createBatch">创建</el-button></template>
    </el-dialog>

    <el-dialog v-model="printDialog" title="批次标签打印预览" width="1080px" top="3vh" append-to-body>
      <BarcodePreview :items="printItems" :default-copies="Number(printCopies) || 2" default-template="compact" />
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Search, Refresh, Printer, InfoFilled } from '@element-plus/icons-vue'
import StatusTag from '@/components/StatusTag.vue'
import BarcodePreview, { type LabelItem } from '@/components/BarcodePreview.vue'
import { list, all, createPreBatch, removeById, changeBatchStatus } from '@/api'
import { findById, refLabel, param, table } from '@/mock/db'
import type { Entity } from '@/types'

const route = useRoute(); const router = useRouter()
const rows = ref<Entity[]>([]); const total = ref(0); const loading = ref(false)
const orders = ref<Entity[]>([]); const containerTypes = ref<Entity[]>([]); const materials = ref<Entity[]>([])
const selected = ref<Entity[]>([]); const createDialog = ref(false); const printDialog = ref(false)
const printItems = ref<LabelItem[]>([]); const printCopies = ref('2')
const query = reactive({ page: 1, pageSize: 10, batchNo: '', orderId: '', status: '' })
const createForm = reactive<any>({ orderId: '', qty: 1, containerTypeId: 1 })
const materialText = (id: number) => { const m = findById('material', id); return m ? `${m.code} ${m.name}` : refLabel('material', id) }
const selectedOrder = computed(() => orders.value.find(o => o.id === createForm.orderId))
const usedQty = computed(() => selectedOrder.value ? table('preBatch').filter(b => b.orderId === selectedOrder.value!.id).reduce((s, b) => s + Number(b.qty || 0), 0) : 0)
const remainQty = computed(() => selectedOrder.value ? Math.max(0, Number(selectedOrder.value.qty) - usedQty.value) : 0)
const capacityTip = computed(() => {
  if (!selectedOrder.value || !createForm.containerTypeId) return ''
  const cap = table('capacity').find(c => c.materialId === selectedOrder.value!.materialId && c.containerTypeId === createForm.containerTypeId)
  if (!cap) return '该物料未配置此容器类型容量，请先在「基础数据 → 物料容器容量」维护。'
  if (param('OVERFLOW_CHECK', '1') === '0') return `容量校验已关闭：当前容量 ${cap.capacity}，本次数量 ${createForm.qty}。`
  return Number(createForm.qty) > Number(cap.capacity) ? `⚠ 超出容量 ${cap.capacity}，创建时将被拦截。` : `容量校验通过：${createForm.qty} / ${cap.capacity}`
})
const nextStatus = (s: string) => ({ '待生产': '待检验', '待检验': '合格', '合格': '已关闭', '不合格': '已关闭' } as Record<string, string>)[s]

async function load() {
  loading.value = true
  try { const res = await list('preBatch', { ...query }); if (res.code === 200) { rows.value = res.data.list; total.value = res.data.total } }
  finally { loading.value = false }
}
function handleSearch() { query.page = 1; load() }
function handleReset() { Object.assign(query, { page: 1, batchNo: '', orderId: '', status: '' }); load() }
function onOrderChange(id: number) {
  const o = orders.value.find(x => x.id === id)
  if (o) createForm.qty = Math.min(Number(o.qty) - usedQty.value, 100)
}
function openCreate() { Object.assign(createForm, { orderId: Number(route.query.orderId) || '', qty: 1, containerTypeId: 1 }); if (createForm.orderId) onOrderChange(createForm.orderId); createDialog.value = true }
async function createBatch() {
  if (!createForm.orderId) { ElMessage.warning('请选择前工序工单'); return }
  const res = await createPreBatch(createForm.orderId, createForm)
  if (res.code === 200) { ElMessage.success(res.message); createDialog.value = false; load(); router.replace({ path: '/pre/batch' }) }
  else ElMessage.error(res.message)
}
async function advance(row: Entity) {
  const target = nextStatus(row.status)
  const res = await changeBatchStatus(row.id, target as any)
  if (res.code === 200) { ElMessage.success(`状态已流转至「${target}」`); load() } else ElMessage.error(res.message)
}
function goInspect(row: Entity) { router.push({ path: '/quality/inspection', query: { refId: row.id, refType: '前工序批次' } }) }
function toLabel(items: Entity[]): LabelItem[] {
  return items.map(b => ({
    barcode: `BAT-${b.batchNo}`,
    title: materialText(b.materialId).replace(/^\S+\s/, ''),
    code: findById('material', b.materialId)?.code || '',
    subtitle: b.orderNo,
    meta: `QTY ${b.qty}`,
  }))
}
function openPrint() { printItems.value = toLabel(selected.value); printCopies.value = param('DEFAULT_PRINT_COPIES', '2'); printDialog.value = true }
function printOne(row: Entity) { printItems.value = toLabel([row]); printCopies.value = param('DEFAULT_PRINT_COPIES', '2'); printDialog.value = true }
async function del(row: Entity) { try { await ElMessageBox.confirm(`确认删除批次「${row.batchNo}」吗？`, '删除确认', { type: 'warning' }); await removeById('preBatch', row.id); ElMessage.success('已删除'); load() } catch { /* cancelled */ } }
onMounted(async () => { const [o, c, m] = await Promise.all([all('preOrder'), all('containerType'), all('material')]); orders.value = o.data; containerTypes.value = c.data; materials.value = m.data; load() })
</script>
