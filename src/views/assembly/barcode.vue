<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">工单条码</h1>
        <div class="page-desc">按工单批量生成唯一 Code128 条码，支持选择、份数设置、打印预览与分页打印。</div>
      </div>
      <div class="page-actions">
        <el-button :icon="Printer" :disabled="!selected.length" @click="openPrint">批量打印 ({{ selected.length }})</el-button>
        <el-button type="primary" :icon="Plus" @click="genDialog = true">生成条码</el-button>
      </div>
    </div>

    <div class="metric-strip mb-3">
      <div class="metric"><div class="metric-label">条码总数</div><div class="metric-value">{{ stats.total }}</div></div>
      <div class="metric metric--warning"><div class="metric-label">未使用</div><div class="metric-value">{{ stats.unused }}</div></div>
      <div class="metric"><div class="metric-label">已上线</div><div class="metric-value">{{ stats.online }}</div></div>
      <div class="metric metric--accent"><div class="metric-label">已下线</div><div class="metric-value">{{ stats.offline }}</div></div>
      <div class="metric metric--danger"><div class="metric-label">唯一性</div><div class="metric-value text-success" style="font-size: 20px">100%</div></div>
    </div>

    <div class="filter-bar">
      <el-form :model="query" @submit.prevent="handleSearch">
        <el-form-item label="条码"><el-input v-model="query.barcode" clearable placeholder="搜索条码" style="width: 185px" /></el-form-item>
        <el-form-item label="工单">
          <el-select v-model="query.orderId" clearable filterable style="width: 180px">
            <el-option v-for="o in orders" :key="o.id" :label="o.orderNo" :value="o.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" clearable style="width: 120px">
            <el-option v-for="s in ['未使用', '已上线', '已下线', '已报废']" :key="s" :label="s" :value="s" />
          </el-select>
        </el-form-item>
        <el-form-item><el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button><el-button :icon="Refresh" @click="handleReset">重置</el-button></el-form-item>
      </el-form>
    </div>

    <div class="table-panel">
      <div class="table-toolbar">
        <div class="table-toolbar-title">条码列表 <small>共 {{ total }} 枚 · 已选 {{ selected.length }}</small></div>
        <div class="flex gap-2">
          <el-button size="small" :disabled="!selected.length" @click="clearSelection">清空选择</el-button>
          <el-button size="small" :icon="Delete" :disabled="!selected.length" @click="batchDelete">删除选中</el-button>
        </div>
      </div>
      <el-table :data="rows" v-loading="loading" stripe border @selection-change="v => selected = v" style="width: 100%">
        <el-table-column type="selection" width="42" align="center" />
        <el-table-column type="index" label="#" width="46" align="center" />
        <el-table-column prop="barcode" label="条码内容" width="205">
          <template #default="{ row }"><span class="text-mono barcode-text">{{ row.barcode }}</span></template>
        </el-table-column>
        <el-table-column prop="orderNo" label="所属工单" width="165"><template #default="{ row }"><span class="text-mono">{{ row.orderNo }}</span></template></el-table-column>
        <el-table-column label="物料" min-width="175"><template #default="{ row }">{{ materialText(row.materialId) }}</template></el-table-column>
        <el-table-column prop="seq" label="序号" width="70" align="center"><template #default="{ row }"><span class="mono">{{ row.seq }}</span></template></el-table-column>
        <el-table-column prop="copies" label="默认份数" width="90" align="center"><template #default="{ row }"><span class="mono">{{ row.copies }}</span></template></el-table-column>
        <el-table-column prop="status" label="状态" width="100"><template #default="{ row }"><StatusTag :value="row.status" /></template></el-table-column>
        <el-table-column prop="printCount" label="打印次数" width="90" align="center"><template #default="{ row }"><span class="mono">{{ row.printCount }}</span></template></el-table-column>
        <el-table-column label="操作" width="115" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="printOne(row)">预览</el-button>
            <el-button link type="danger" size="small" @click="delOne(row)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty><div class="empty-hint"><strong>暂无条码</strong>点击「生成条码」按工单批量生成</div></template>
      </el-table>
      <div class="pagination-wrap">
        <el-pagination v-model:current-page="query.page" v-model:page-size="query.pageSize" :total="total"
          :page-sizes="[10, 20, 50, 100]" layout="total, sizes, prev, pager, next, jumper" @size-change="load" @current-change="load" />
      </div>
    </div>

    <!-- 生成条码 -->
    <el-dialog v-model="genDialog" title="批量生成工单条码" width="560px" append-to-body>
      <div class="notice-bar"><el-icon><InfoFilled /></el-icon><div>条码自动生成规则：<code>{{ prefix }} + 工单号去前缀 + 4位流水号</code>，系统保证全局唯一。</div></div>
      <el-form :model="genForm" label-width="100px">
        <el-form-item label="生产工单" required>
          <el-select v-model="genForm.orderId" filterable style="width: 100%">
            <el-option v-for="o in orders" :key="o.id" :label="`${o.orderNo} · ${materialText(o.materialId)} · ${o.qty} 台`" :value="o.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="生成数量" required>
          <el-input-number v-model="genForm.count" :min="1" :max="500" :controls="false" style="width: 100%" />
        </el-form-item>
        <div v-if="genForm.orderId" class="gen-preview">
          <span>预览条码</span>
          <code class="mono">{{ prefix }}{{ (orders.find(o => o.id === genForm.orderId)?.orderNo || '').slice(2) }}-0001</code>
        </div>
      </el-form>
      <template #footer><el-button @click="genDialog = false">取消</el-button><el-button type="primary" :loading="generating" @click="generate">生成</el-button></template>
    </el-dialog>

    <!-- 打印预览 -->
    <el-dialog v-model="printDialog" title="条码打印预览" width="1080px" top="3vh" append-to-body>
      <BarcodePreview
        :items="printItems"
        :default-copies="Number(printCopies) || 2"
        default-template="standard"
      />
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Search, Refresh, Printer, Delete, InfoFilled } from '@element-plus/icons-vue'
import StatusTag from '@/components/StatusTag.vue'
import BarcodePreview, { type LabelItem } from '@/components/BarcodePreview.vue'
import { list, all, create, generateBarcodes, removeById, removeBatch, getParams } from '@/api'
import { findById, refLabel, param, table } from '@/mock/db'
import type { Entity } from '@/types'

const route = useRoute()
const rows = ref<Entity[]>([])
const total = ref(0)
const loading = ref(false)
const generating = ref(false)
const selected = ref<Entity[]>([])
const orders = ref<Entity[]>([])
const genDialog = ref(false)
const printDialog = ref(false)
const printItems = ref<LabelItem[]>([])
const printCopies = ref('2')
const prefix = ref('WH')
const stats = reactive({ total: 0, unused: 0, online: 0, offline: 0 })
const query = reactive({ page: 1, pageSize: 10, barcode: '', orderId: '', status: '' })
const genForm = reactive<any>({ orderId: '', count: 8 })

const materialText = (id: number) => { const m = findById('material', id); return m ? `${m.code} ${m.name}` : refLabel('material', id) }

async function load() {
  loading.value = true
  try {
    const res = await list('barcode', { ...query })
    if (res.code === 200) { rows.value = res.data.list; total.value = res.data.total }
    const allRes = await all('barcode')
    stats.total = allRes.data.length
    stats.unused = allRes.data.filter(b => b.status === '未使用').length
    stats.online = allRes.data.filter(b => b.status === '已上线').length
    stats.offline = allRes.data.filter(b => b.status === '已下线').length
  } finally { loading.value = false }
}
function handleSearch() { query.page = 1; load() }
function handleReset() { Object.assign(query, { page: 1, barcode: '', orderId: '', status: '' }); load() }
async function generate() {
  if (!genForm.orderId) { ElMessage.warning('请选择生产工单'); return }
  generating.value = true
  try {
    const res = await generateBarcodes(genForm.orderId, genForm.count)
    if (res.code === 200) { ElMessage.success(res.message); genDialog.value = false; load() }
    else ElMessage.error(res.message)
  } finally { generating.value = false }
}
function toLabel(items: Entity[]): LabelItem[] {
  return items.map(b => ({
    barcode: b.barcode,
    title: materialText(b.materialId).replace(/^\S+\s/, ''),
    code: findById('material', b.materialId)?.code || '',
    subtitle: b.orderNo,
    meta: `SEQ ${String(b.seq).padStart(4, '0')}`,
  }))
}
function openPrint() {
  printItems.value = toLabel(selected.value)
  printCopies.value = param('DEFAULT_PRINT_COPIES', '2')
  printDialog.value = true
}
function printOne(row: Entity) { printItems.value = toLabel([row]); printCopies.value = param('DEFAULT_PRINT_COPIES', '2'); printDialog.value = true }
function clearSelection() { selected.value = [] }
async function batchDelete() {
  try {
    await ElMessageBox.confirm(`确认删除选中的 ${selected.value.length} 枚条码吗？`, '批量删除', { type: 'warning' })
    const res = await removeBatch('barcode', selected.value.map(b => b.id))
    ElMessage.success(res.message); selected.value = []; load()
  } catch { /* cancelled */ }
}
async function delOne(row: Entity) {
  try {
    await ElMessageBox.confirm(`确认删除条码「${row.barcode}」吗？`, '删除确认', { type: 'warning' })
    const res = await removeById('barcode', row.id)
    if (res.code === 200) { ElMessage.success('已删除'); load() }
  } catch { /* cancelled */ }
}
onMounted(async () => {
  const [o, p] = await Promise.all([all('productionOrder'), getParams()])
  orders.value = o.data
  prefix.value = param('BARCODE_PREFIX', 'WH')
  if (route.query.orderId) { genForm.orderId = Number(route.query.orderId); genDialog.value = true }
  load()
})
</script>

<style scoped>
.barcode-text { font-size: 11px; letter-spacing: 0.01em; color: var(--steel-800); }
.gen-preview { display: flex; align-items: center; gap: 12px; margin: 0 0 18px 100px; padding: 9px 12px; background: var(--steel-50); border: 1px dashed var(--steel-300); border-radius: var(--r-sm); }
.gen-preview span { font-size: 11px; color: var(--steel-500); }
.gen-preview code { font-size: 12px; color: var(--brand-700); }
</style>
