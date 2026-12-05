<template>
  <div class="page">
    <div class="metric-strip mb-3">
      <div class="metric"><div class="metric-label">工单总数</div><div class="metric-value">{{ stats.total }}</div></div>
      <div class="metric metric--warning"><div class="metric-label">待生产</div><div class="metric-value">{{ stats.wait }}</div></div>
      <div class="metric"><div class="metric-label">生产中</div><div class="metric-value">{{ stats.running }}</div></div>
      <div class="metric metric--accent"><div class="metric-label">已完成</div><div class="metric-value">{{ stats.done }}</div></div>
    </div>

    <div class="filter-bar">
      <el-form :model="query" @submit.prevent="handleSearch">
        <el-form-item label="工单号"><el-input v-model="query.orderNo" clearable placeholder="搜索工单号" style="width: 165px" /></el-form-item>
        <el-form-item label="物料">
          <el-select v-model="query.materialId" clearable filterable style="width: 165px">
            <el-option v-for="m in materials" :key="m.id" :label="`${m.code} ${m.name}`" :value="m.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" clearable style="width: 120px">
            <el-option v-for="s in ['待生产', '生产中', '已完成', '已关闭']" :key="s" :label="s" :value="s" />
          </el-select>
        </el-form-item>
        <el-form-item label="工厂">
          <el-select v-model="query.factoryId" clearable style="width: 150px">
            <el-option v-for="f in factories" :key="f.id" :label="f.name" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="车间">
          <el-select v-model="query.workshopId" clearable style="width: 140px">
            <el-option v-for="w in workshops" :key="w.id" :label="w.name" :value="w.id" />
          </el-select>
        </el-form-item>
        <el-form-item><el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button><el-button :icon="Refresh" @click="handleReset">重置</el-button>
          <span class="filter-btn-sep"></span>
          <el-button type="primary" :icon="Plus" @click="openCreate">从计划拆分</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="table-panel">
      <div class="table-toolbar"><div class="table-toolbar-title">生产工单 <small>共 {{ total }} 张</small></div></div>
      <el-table :data="rows" v-loading="loading" stripe border style="width: 100%">
        <el-table-column type="index" label="#" width="46" align="center" />
        <el-table-column prop="orderNo" label="工单号" width="165"><template #default="{ row }"><span class="text-mono">{{ row.orderNo }}</span></template></el-table-column>
        <el-table-column label="物料" min-width="170"><template #default="{ row }">{{ materialText(row.materialId) }}</template></el-table-column>
        <el-table-column prop="qty" label="数量" width="85" align="right"><template #default="{ row }"><span class="num">{{ row.qty }}</span></template></el-table-column>
        <el-table-column label="完成进度" width="150">
          <template #default="{ row }">
            <div class="progress-cell">
              <el-progress :percentage="Math.round((row.completedQty || 0) / (row.qty || 1) * 100)" :stroke-width="6" :show-text="false" color="#127673" />
              <span class="mono">{{ row.completedQty || 0 }}/{{ row.qty }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="工厂 / 车间 / 产线" width="300">
          <template #default="{ row }">{{ factoryText(row) }} / {{ refLabel('workshop', row.workshopId) }} / {{ refLabel('line', row.lineId) }}</template>
        </el-table-column>
        <el-table-column prop="startTime" label="计划开始" width="140" />
        <el-table-column prop="status" label="状态" width="95"><template #default="{ row }"><StatusTag :value="row.status" /></template></el-table-column>
        <el-table-column label="操作" width="215" fixed="right" align="center">
          <template #default="{ row }">
            <span class="op-btns">
              <el-button link type="primary" size="small" @click="goBarcode(row)">条码</el-button>
              <el-button v-if="nextStatus(row.status)" link type="success" size="small" @click="advance(row)">{{ nextStatus(row.status) }}</el-button>
              <el-button link size="small" @click="openEdit(row)">编辑</el-button>
              <el-button link type="danger" size="small" @click="del(row)">删除</el-button>
            </span>
          </template>
        </el-table-column>
        <template #empty><div class="empty-hint"><strong>暂无工单</strong>点击「从计划拆分」创建工单</div></template>
      </el-table>
      <div class="pagination-wrap">
        <el-pagination v-model:current-page="query.page" v-model:page-size="query.pageSize" :total="total"
          :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next" @size-change="load" @current-change="load" />
      </div>
    </div>

    <!-- 拆分工单 -->
    <el-dialog v-model="createDialog" title="从生产计划拆分生成工单" width="620px" append-to-body>
      <div class="notice-bar"><el-icon><InfoFilled /></el-icon><div>选择生产计划并填写拆分数量，系统自动校验剩余可拆分数量。</div></div>
      <el-form :model="createForm" label-width="100px">
        <el-form-item label="生产计划" required>
          <el-select v-model="createForm.planId" filterable style="width: 100%" @change="onPlanChange">
            <el-option v-for="p in plans" :key="p.id" :label="`${p.planNo} · ${materialText(p.materialId)} · 计划 ${p.qty}`" :value="p.id" />
          </el-select>
        </el-form-item>
        <div v-if="selectedPlan" class="plan-info">
          <div><span>计划数量</span><strong class="mono">{{ selectedPlan.qty }}</strong></div>
          <div><span>已拆分</span><strong class="mono">{{ usedQty }}</strong></div>
          <div><span>剩余可拆</span><strong class="mono text-brand">{{ remainQty }}</strong></div>
        </div>
        <el-form-item label="拆分数量" required>
          <el-input-number v-model="createForm.qty" :min="1" :max="remainQty || 99999" :controls="false" style="width: 100%" />
        </el-form-item>
        <el-form-item label="计划开始"><el-date-picker v-model="createForm.startTime" type="datetime" value-format="YYYY-MM-DD HH:mm" style="width: 100%" /></el-form-item>
        <el-form-item label="计划结束"><el-date-picker v-model="createForm.endTime" type="datetime" value-format="YYYY-MM-DD HH:mm" style="width: 100%" /></el-form-item>
        <el-form-item label="工厂" required>
          <el-select v-model="createForm.factoryId" style="width: 100%" @change="onCreateFactoryChange">
            <el-option v-for="f in factories" :key="f.id" :label="f.name" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="车间" required>
          <el-select v-model="createForm.workshopId" style="width: 100%" @change="onCreateWorkshopChange">
            <el-option v-for="w in createWorkshops" :key="w.id" :label="w.name" :value="w.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="产线" required>
          <el-select v-model="createForm.lineId" style="width: 100%">
            <el-option v-for="l in createLines" :key="l.id" :label="l.name" :value="l.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer><el-button @click="createDialog = false">取消</el-button><el-button type="primary" @click="createOrder">生成工单</el-button></template>
    </el-dialog>

    <!-- 编辑 -->
    <el-dialog v-model="editDialog" title="编辑生产工单" width="560px" append-to-body>
      <el-form :model="form" label-width="95px">
        <el-form-item label="工单号"><el-input v-model="form.orderNo" disabled /></el-form-item>
        <el-form-item label="数量"><el-input-number v-model="form.qty" :min="1" :controls="false" style="width: 100%" /></el-form-item>
        <el-form-item label="开始时间"><el-date-picker v-model="form.startTime" type="datetime" value-format="YYYY-MM-DD HH:mm" style="width: 100%" /></el-form-item>
        <el-form-item label="结束时间"><el-date-picker v-model="form.endTime" type="datetime" value-format="YYYY-MM-DD HH:mm" style="width: 100%" /></el-form-item>
        <el-form-item label="工厂" required>
          <el-select v-model="form.factoryId" style="width: 100%">
            <el-option v-for="f in factories" :key="f.id" :label="f.name" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="车间" required>
          <el-select v-model="form.workshopId" style="width: 100%">
            <el-option v-for="w in workshops" :key="w.id" :label="w.name" :value="w.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="产线" required>
          <el-select v-model="form.lineId" style="width: 100%">
            <el-option v-for="l in lines" :key="l.id" :label="l.name" :value="l.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="备注"><el-input v-model="form.remark" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="editDialog = false">取消</el-button><el-button type="primary" @click="saveEdit">保存</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Search, Refresh, InfoFilled } from '@element-plus/icons-vue'
import StatusTag from '@/components/StatusTag.vue'
import { list, all, createOrderFromPlan, updateById, removeById, changeOrderStatus } from '@/api'
import { findById, refLabel, table } from '@/mock/db'
import { now } from '@/utils'
import type { Entity } from '@/types'

const route = useRoute()
const router = useRouter()
const rows = ref<Entity[]>([])
const total = ref(0)
const loading = ref(false)
const materials = ref<Entity[]>([])
const plans = ref<Entity[]>([])
const workshops = ref<Entity[]>([])
const lines = ref<Entity[]>([])
const factories = ref<Entity[]>([])
const createDialog = ref(false)
const editDialog = ref(false)
const form = reactive<Entity>({})
const stats = reactive({ total: 0, wait: 0, running: 0, done: 0 })
const query = reactive({ page: 1, pageSize: 10, orderNo: '', materialId: '', status: '', factoryId: '', workshopId: '' })
const createForm = reactive<any>({ planId: '', qty: 1, startTime: now(), endTime: now(), factoryId: 1, workshopId: 1, lineId: 1 })

const materialText = (id: number) => { const m = findById('material', id); return m ? `${m.code} ${m.name}` : refLabel('material', id) }
// 工单所属工厂：取车间所属工厂
const factoryText = (row: Entity) => { const w = findById('workshop', row.workshopId); const f = w ? findById('factory', w.factoryId) : null; return f ? f.name : '—' }
// 拆分弹窗：工厂 → 车间 → 产线 三级联动
const createWorkshops = computed(() => createForm.factoryId ? workshops.value.filter(w => Number(w.factoryId) === Number(createForm.factoryId)) : workshops.value)
const createLines = computed(() => createForm.workshopId ? lines.value.filter(l => Number(l.workshopId) === Number(createForm.workshopId)) : lines.value)
function onCreateFactoryChange() { createForm.workshopId = createWorkshops.value[0]?.id ?? ''; createForm.lineId = createLines.value[0]?.id ?? '' }
function onCreateWorkshopChange() { createForm.lineId = createLines.value[0]?.id ?? '' }
const selectedPlan = computed(() => plans.value.find(p => p.id === createForm.planId))
const usedQty = computed(() => selectedPlan.value ? table('productionOrder').filter(o => o.planId === selectedPlan.value!.id).reduce((s, o) => s + Number(o.qty || 0), 0) : 0)
const remainQty = computed(() => selectedPlan.value ? Math.max(0, Number(selectedPlan.value.qty) - usedQty.value) : 0)

const nextStatus = (s: string) => ({ '待生产': '生产中', '生产中': '已完成', '已完成': '已关闭' } as Record<string, string>)[s]

async function load() {
  loading.value = true
  try {
    const res = await list('productionOrder', { ...query })
    if (res.code === 200) {
      rows.value = res.data.list; total.value = res.data.total
      const allRes = await all('productionOrder')
      stats.total = allRes.data.length
      stats.wait = allRes.data.filter(o => o.status === '待生产').length
      stats.running = allRes.data.filter(o => o.status === '生产中').length
      stats.done = allRes.data.filter(o => o.status === '已完成').length
    }
  } finally { loading.value = false }
}
function handleSearch() { query.page = 1; load() }
function handleReset() { Object.assign(query, { page: 1, orderNo: '', materialId: '', status: '', factoryId: '', workshopId: '' }); load() }
function onPlanChange(id: number) {
  const p = plans.value.find(x => x.id === id)
  if (p) {
    createForm.factoryId = p.factoryId ?? 1
    createForm.workshopId = workshops.value.find(w => Number(w.factoryId) === Number(p.factoryId ?? 1))?.id ?? workshops.value[0]?.id ?? 1
    createForm.lineId = lines.value.find(l => Number(l.workshopId) === Number(createForm.workshopId))?.id ?? lines.value[0]?.id ?? 1
    createForm.qty = Math.min(Number(p.qty) - usedQty.value, Number(p.qty)); createForm.startTime = p.startTime; createForm.endTime = p.endTime
  }
}
function openCreate() {
  const preset = plans.value.find(p => Number(p.id) === Number(route.query.planId))
  Object.assign(createForm, { id: undefined, planId: Number(route.query.planId) || '', qty: 1, startTime: now(), endTime: now(), factoryId: preset?.factoryId ?? 1, workshopId: workshops.value.find(w => Number(w.factoryId) === Number(preset?.factoryId ?? 1))?.id ?? workshops.value[0]?.id ?? 1, lineId: lines.value.find(l => Number(l.workshopId) === Number(createForm.workshopId))?.id ?? lines.value[0]?.id ?? 1, source: '手工' })
  if (createForm.planId) onPlanChange(createForm.planId)
  createDialog.value = true
}
async function createOrder() {
  if (!createForm.planId) { ElMessage.warning('请选择生产计划'); return }
  const res = await createOrderFromPlan(createForm.planId, { ...createForm, factoryId: createForm.factoryId })
  if (res.code === 200) { ElMessage.success(res.message); createDialog.value = false; await load(); router.replace({ path: '/assembly/order' }) }
  else ElMessage.error(res.message)
}
function goBarcode(row: Entity) { router.push({ path: '/assembly/barcode', query: { orderId: row.id } }) }
async function advance(row: Entity) {
  const target = nextStatus(row.status)
  const res = await changeOrderStatus(row.id, target)
  if (res.code === 200) { ElMessage.success(`状态已流转至「${target}」`); load() } else ElMessage.error(res.message)
}
function openEdit(row: Entity) { Object.assign(form, row); editDialog.value = true }
async function saveEdit() {
  const res = await updateById('productionOrder', form.id, { qty: form.qty, startTime: form.startTime, endTime: form.endTime, factoryId: form.factoryId, workshopId: form.workshopId, lineId: form.lineId, remark: form.remark })
  if (res.code === 200) { ElMessage.success('保存成功'); editDialog.value = false; load() }
}
async function del(row: Entity) {
  try {
    await ElMessageBox.confirm(`确认删除工单「${row.orderNo}」吗？`, '删除确认', { type: 'warning' })
    const res = await removeById('productionOrder', row.id)
    if (res.code === 200) { ElMessage.success('已删除'); load() }
  } catch { /* cancelled */ }
}
onMounted(async () => {
  const [m, p, w, l, f] = await Promise.all([all('material'), all('productionPlan'), all('workshop'), all('line'), all('factory')])
  materials.value = m.data; plans.value = p.data; workshops.value = w.data; lines.value = l.data; factories.value = f.data
  load()
})
</script>

<style scoped>
.progress-cell { display: flex; align-items: center; gap: 8px; }
.progress-cell :deep(.el-progress) { flex: 1; }
.progress-cell .mono { font-size: 10px; color: var(--steel-500); }
/* 表格字段不换行 */
.table-panel :deep(.el-table__body td) { white-space: nowrap }
/* 操作区悬浮：默认轻显，悬停行时浮现 */
.op-btns { display: inline-flex; gap: 2px; opacity: .35; transition: opacity .18s ease }
.table-panel :deep(.el-table__body tr:hover) .op-btns { opacity: 1 }
.plan-info { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 0 0 18px 100px; }
.plan-info div { background: var(--steel-50); border: 1px solid var(--steel-100); padding: 8px 10px; border-radius: var(--r-sm); }
.plan-info span { display: block; font-size: 10px; color: var(--steel-500); }
.plan-info strong { display: block; font-size: 15px; margin-top: 3px; }
</style>
