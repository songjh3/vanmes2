<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">前工序工单</h1>
        <div class="page-desc">按前工序计划拆分生成，工单下可创建批次并打印批次标签。</div>
      </div>
      <div class="page-actions"><el-button type="primary" :icon="Plus" @click="openCreate">从计划拆分</el-button></div>
    </div>

    <div class="filter-bar">
      <el-form :model="query" @submit.prevent="handleSearch">
        <el-form-item label="工单号"><el-input v-model="query.orderNo" clearable placeholder="搜索工单号" style="width: 165px" /></el-form-item>
        <el-form-item label="物料"><el-select v-model="query.materialId" clearable filterable style="width: 165px"><el-option v-for="m in materials" :key="m.id" :label="`${m.code} ${m.name}`" :value="m.id" /></el-select></el-form-item>
        <el-form-item label="状态"><el-select v-model="query.status" clearable style="width: 120px"><el-option v-for="s in ['待生产','生产中','已完成','已关闭']" :key="s" :label="s" :value="s" /></el-select></el-form-item>
        <el-form-item><el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button><el-button :icon="Refresh" @click="handleReset">重置</el-button></el-form-item>
      </el-form>
    </div>

    <div class="table-panel">
      <div class="table-toolbar"><div class="table-toolbar-title">前工序工单 <small>共 {{ total }} 张</small></div></div>
      <el-table :data="rows" v-loading="loading" stripe border style="width: 100%">
        <el-table-column type="index" label="#" width="46" align="center" />
        <el-table-column prop="orderNo" label="工单号" width="170"><template #default="{ row }"><span class="text-mono">{{ row.orderNo }}</span></template></el-table-column>
        <el-table-column label="物料" min-width="175"><template #default="{ row }">{{ materialText(row.materialId) }}</template></el-table-column>
        <el-table-column prop="qty" label="数量" width="85" align="right"><template #default="{ row }"><span class="num">{{ row.qty }}</span></template></el-table-column>
        <el-table-column label="已建批次" width="100" align="center"><template #default="{ row }"><span class="mono">{{ batchCount(row.id) }}</span></template></el-table-column>
        <el-table-column label="车间/产线" width="145"><template #default="{ row }">{{ refLabel('workshop', row.workshopId) }} / {{ refLabel('line', row.lineId) }}</template></el-table-column>
        <el-table-column prop="startTime" label="开始" width="140" />
        <el-table-column prop="status" label="状态" width="95"><template #default="{ row }"><StatusTag :value="row.status" /></template></el-table-column>
        <el-table-column label="操作" width="205" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="$router.push({ path: '/pre/batch', query: { orderId: row.id } })">批次</el-button>
            <el-button v-if="nextStatus(row.status)" link type="success" size="small" @click="advance(row)">{{ nextStatus(row.status) }}</el-button>
            <el-button link size="small" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" size="small" @click="del(row)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty><div class="empty-hint"><strong>暂无工单</strong>从计划拆分生成前工序工单</div></template>
      </el-table>
      <div class="pagination-wrap"><el-pagination v-model:current-page="query.page" v-model:page-size="query.pageSize" :total="total" :page-sizes="[10,20,50]" layout="total, sizes, prev, pager, next" @size-change="load" @current-change="load" /></div>
    </div>

    <el-dialog v-model="createDialog" title="从前工序计划拆分生成工单" width="610px" append-to-body>
      <el-form :model="createForm" label-width="100px">
        <el-form-item label="前工序计划" required><el-select v-model="createForm.planId" filterable style="width: 100%" @change="onPlanChange"><el-option v-for="p in plans" :key="p.id" :label="`${p.planNo} · ${materialText(p.materialId)} · ${p.qty}`" :value="p.id" /></el-select></el-form-item>
        <div v-if="selectedPlan" class="plan-info">
          <div><span>计划数量</span><strong class="mono">{{ selectedPlan.qty }}</strong></div>
          <div><span>已拆分</span><strong class="mono">{{ usedQty }}</strong></div>
          <div><span>剩余可拆</span><strong class="mono text-brand">{{ remainQty }}</strong></div>
        </div>
        <el-form-item label="拆分数量" required><el-input-number v-model="createForm.qty" :min="1" :max="remainQty || 99999" :controls="false" style="width: 100%" /></el-form-item>
        <el-form-item label="开始时间"><el-date-picker v-model="createForm.startTime" type="datetime" value-format="YYYY-MM-DD HH:mm" style="width: 100%" /></el-form-item>
        <el-form-item label="结束时间"><el-date-picker v-model="createForm.endTime" type="datetime" value-format="YYYY-MM-DD HH:mm" style="width: 100%" /></el-form-item>
        <el-form-item label="车间"><el-select v-model="createForm.workshopId" style="width: 100%"><el-option v-for="w in workshops" :key="w.id" :label="w.name" :value="w.id" /></el-select></el-form-item>
        <el-form-item label="产线"><el-select v-model="createForm.lineId" style="width: 100%"><el-option v-for="l in lines" :key="l.id" :label="l.name" :value="l.id" /></el-select></el-form-item>
      </el-form>
      <template #footer><el-button @click="createDialog = false">取消</el-button><el-button type="primary" @click="createOrder">生成工单</el-button></template>
    </el-dialog>

    <el-dialog v-model="editDialog" title="编辑前工序工单" width="540px" append-to-body>
      <el-form :model="form" label-width="95px">
        <el-form-item label="工单号"><el-input v-model="form.orderNo" disabled /></el-form-item>
        <el-form-item label="数量"><el-input-number v-model="form.qty" :min="1" :controls="false" style="width: 100%" /></el-form-item>
        <el-form-item label="开始时间"><el-date-picker v-model="form.startTime" type="datetime" value-format="YYYY-MM-DD HH:mm" style="width: 100%" /></el-form-item>
        <el-form-item label="结束时间"><el-date-picker v-model="form.endTime" type="datetime" value-format="YYYY-MM-DD HH:mm" style="width: 100%" /></el-form-item>
        <el-form-item label="车间"><el-select v-model="form.workshopId" style="width: 100%"><el-option v-for="w in workshops" :key="w.id" :label="w.name" :value="w.id" /></el-select></el-form-item>
        <el-form-item label="产线"><el-select v-model="form.lineId" style="width: 100%"><el-option v-for="l in lines" :key="l.id" :label="l.name" :value="l.id" /></el-select></el-form-item>
      </el-form>
      <template #footer><el-button @click="editDialog = false">取消</el-button><el-button type="primary" @click="saveEdit">保存</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Search, Refresh } from '@element-plus/icons-vue'
import StatusTag from '@/components/StatusTag.vue'
import { list, all, createOrderFromPlan, updateById, removeById, changeOrderStatus } from '@/api'
import { findById, refLabel, table } from '@/mock/db'
import { now } from '@/utils'
import type { Entity } from '@/types'

const route = useRoute(); const router = useRouter()
const rows = ref<Entity[]>([]); const total = ref(0); const loading = ref(false)
const materials = ref<Entity[]>([]); const plans = ref<Entity[]>([]); const workshops = ref<Entity[]>([]); const lines = ref<Entity[]>([])
const createDialog = ref(false); const editDialog = ref(false)
const form = reactive<Entity>({})
const query = reactive({ page: 1, pageSize: 10, orderNo: '', materialId: '', status: '' })
const createForm = reactive<any>({ planId: '', qty: 1, startTime: now(), endTime: now(), workshopId: 3, lineId: 4 })
const materialText = (id: number) => { const m = findById('material', id); return m ? `${m.code} ${m.name}` : refLabel('material', id) }
const selectedPlan = computed(() => plans.value.find(p => p.id === createForm.planId))
const usedQty = computed(() => selectedPlan.value ? table('preOrder').filter(o => o.planId === selectedPlan.value!.id).reduce((s, o) => s + Number(o.qty || 0), 0) : 0)
const remainQty = computed(() => selectedPlan.value ? Math.max(0, Number(selectedPlan.value.qty) - usedQty.value) : 0)
const nextStatus = (s: string) => ({ '待生产': '生产中', '生产中': '已完成', '已完成': '已关闭' } as Record<string, string>)[s]
const batchCount = (orderId: number) => table('preBatch').filter(b => b.orderId === orderId).length

async function load() {
  loading.value = true
  try { const res = await list('preOrder', { ...query }); if (res.code === 200) { rows.value = res.data.list; total.value = res.data.total } }
  finally { loading.value = false }
}
function handleSearch() { query.page = 1; load() }
function handleReset() { Object.assign(query, { page: 1, orderNo: '', materialId: '', status: '' }); load() }
function onPlanChange(id: number) { const p = plans.value.find(x => x.id === id); if (p) { createForm.qty = Math.min(Number(p.qty) - usedQty.value, Number(p.qty)); createForm.startTime = p.startTime; createForm.endTime = p.endTime } }
function openCreate() { Object.assign(createForm, { planId: Number(route.query.planId) || '', qty: 1, startTime: now(), endTime: now(), workshopId: 3, lineId: 4 }); if (createForm.planId) onPlanChange(createForm.planId); createDialog.value = true }
async function createOrder() {
  if (!createForm.planId) { ElMessage.warning('请选择前工序计划'); return }
  const res = await createOrderFromPlan(createForm.planId, createForm, true)
  if (res.code === 200) { ElMessage.success(res.message); createDialog.value = false; load(); router.replace({ path: '/pre/order' }) } else ElMessage.error(res.message)
}
async function advance(row: Entity) { const res = await changeOrderStatus(row.id, nextStatus(row.status), true); if (res.code === 200) { ElMessage.success('状态已更新'); load() } else ElMessage.error(res.message) }
function openEdit(row: Entity) { Object.assign(form, row); editDialog.value = true }
async function saveEdit() { const res = await updateById('preOrder', form.id, { qty: form.qty, startTime: form.startTime, endTime: form.endTime, workshopId: form.workshopId, lineId: form.lineId }); if (res.code === 200) { ElMessage.success('保存成功'); editDialog.value = false; load() } }
async function del(row: Entity) { try { await ElMessageBox.confirm(`确认删除工单「${row.orderNo}」吗？`, '删除确认', { type: 'warning' }); await removeById('preOrder', row.id); ElMessage.success('已删除'); load() } catch { /* cancelled */ } }
onMounted(async () => { const [m, p, w, l] = await Promise.all([all('material'), all('prePlan'), all('workshop'), all('line')]); materials.value = m.data; plans.value = p.data; workshops.value = w.data; lines.value = l.data; load() })
</script>

<style scoped>
.plan-info { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 0 0 18px 100px; }
.plan-info div { background: var(--steel-50); border: 1px solid var(--steel-100); padding: 8px 10px; border-radius: var(--r-sm); }
.plan-info span { display: block; font-size: 10px; color: var(--steel-500); }
.plan-info strong { display: block; font-size: 15px; margin-top: 3px; }
</style>
