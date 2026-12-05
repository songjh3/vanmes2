<template>
  <div class="page">
    <div class="notice-bar">
      <el-icon><InfoFilled /></el-icon>
      <div>
        <b>Mock 同步说明</b>：点击「ERP 同步」会模拟上游接口调用，有概率返回失败并写入同步日志；「外部 REST 接入」模拟外部系统推送计划。
        同步结果均可在下方「同步日志」中查看。
      </div>
    </div>

    <div class="filter-bar">
      <el-form :model="query" @submit.prevent="handleSearch">
        <el-form-item label="计划号"><el-input v-model="query.planNo" clearable placeholder="搜索计划号" style="width: 175px" /></el-form-item>
        <el-form-item label="物料">
          <el-select v-model="query.materialId" clearable filterable style="width: 170px">
            <el-option v-for="m in materials" :key="m.id" :label="`${m.code} ${m.name}`" :value="m.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="所属工厂">
          <el-select v-model="query.factoryId" clearable style="width: 160px">
            <el-option v-for="f in factories" :key="f.id" :label="f.name" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="来源">
          <el-select v-model="query.source" clearable style="width: 125px">
            <el-option v-for="s in ['手工', 'ERP', '外部接入']" :key="s" :label="s" :value="s" />
          </el-select>
        </el-form-item>
        <el-form-item label="同步状态">
          <el-select v-model="query.syncStatus" clearable style="width: 130px">
            <el-option v-for="s in ['未同步', '同步成功', '同步失败']" :key="s" :label="s" :value="s" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>

          <span class="filter-btn-sep"></span>
          <el-button :icon="Connection" @click="extDialog = true">外部 REST 接入</el-button>
          <el-button :icon="RefreshRight" :loading="syncing" @click="doSync">ERP 同步</el-button>
          <el-button type="primary" :icon="Plus" @click="openCreate">新增计划</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="table-panel">
      <div class="table-toolbar">
        <div class="table-toolbar-title">生产计划 <small>共 {{ total }} 条</small></div>
        <el-button size="small" @click="logDialog = true"><el-icon><Document /></el-icon> 同步日志</el-button>
      </div>
      <el-table :data="rows" v-loading="loading" stripe border style="width: 100%">
        <el-table-column type="index" label="#" width="46" align="center" />
        <el-table-column prop="planNo" label="计划号" width="175">
          <template #default="{ row }"><span class="text-mono">{{ row.planNo }}</span></template>
        </el-table-column>
        <el-table-column label="物料" min-width="180">
          <template #default="{ row }">{{ materialText(row.materialId) }}</template>
        </el-table-column>
        <el-table-column label="所属工厂" width="150">
          <template #default="{ row }">{{ factoryText(row.factoryId) }}</template>
        </el-table-column>
        <el-table-column prop="qty" label="计划数量" width="105" align="right"><template #default="{ row }"><span class="num">{{ row.qty }}</span></template></el-table-column>
        <el-table-column prop="startTime" label="计划开始" width="145" />
        <el-table-column prop="endTime" label="计划结束" width="145" />
        <el-table-column prop="source" label="来源" width="100">
          <template #default="{ row }"><el-tag size="small" effect="plain" :type="row.source === '手工' ? 'info' : row.source === 'ERP' ? 'success' : 'warning'">{{ row.source }}</el-tag></template>
        </el-table-column>
        <el-table-column prop="syncStatus" label="同步状态" width="110"><template #default="{ row }"><StatusTag :value="row.syncStatus" /></template></el-table-column>
        <el-table-column prop="status" label="计划状态" width="105"><template #default="{ row }"><StatusTag :value="row.status" /></template></el-table-column>
        <el-table-column label="操作" width="170" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="$router.push({ path: '/assembly/order', query: { planId: row.id } })">生成工单</el-button>
            <el-button link size="small" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" size="small" @click="del(row)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty><div class="empty-hint"><strong>暂无计划</strong>点击「ERP 同步」或「新增计划」开始</div></template>
      </el-table>
      <div class="pagination-wrap">
        <el-pagination v-model:current-page="query.page" v-model:page-size="query.pageSize" :total="total"
          :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next" @size-change="load" @current-change="load" />
      </div>
    </div>

    <!-- 新增/编辑 -->
    <el-dialog v-model="formDialog" :title="editing ? '编辑生产计划' : '新增生产计划'" width="560px" append-to-body>
      <el-form :model="form" label-width="95px">
        <el-form-item v-if="editing" label="计划号"><el-input v-model="form.planNo" disabled /></el-form-item>
        <el-form-item label="物料" required>
          <el-select v-model="form.materialId" filterable style="width: 100%">
            <el-option v-for="m in materials" :key="m.id" :label="`${m.code} ${m.name}`" :value="m.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="所属工厂" required>
          <el-select v-model="form.factoryId" style="width: 100%">
            <el-option v-for="f in factories" :key="f.id" :label="f.name" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="计划数量" required><el-input-number v-model="form.qty" :min="1" :controls="false" style="width: 100%" /></el-form-item>
        <el-form-item label="开始时间"><el-date-picker v-model="form.startTime" type="datetime" value-format="YYYY-MM-DD HH:mm" style="width: 100%" /></el-form-item>
        <el-form-item label="结束时间"><el-date-picker v-model="form.endTime" type="datetime" value-format="YYYY-MM-DD HH:mm" style="width: 100%" /></el-form-item>
        <el-form-item label="备注"><el-input v-model="form.remark" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="formDialog = false">取消</el-button><el-button type="primary" @click="save">保存</el-button></template>
    </el-dialog>

    <!-- 外部 REST Mock -->
    <el-dialog v-model="extDialog" title="外部系统推送计划（REST Mock）" width="560px" append-to-body>
      <div class="notice-bar notice-bar--warn">
        <el-icon><InfoFilled /></el-icon>
        <div>模拟外部系统调用 <code>POST /api/mock/external/plan</code> 推送计划，写入后将标记来源为「外部接入」。</div>
      </div>
      <el-form :model="extForm" label-width="100px">
        <el-form-item label="业务类型">
          <el-select v-model="extForm.bizType" style="width: 100%">
            <el-option label="生产计划" value="生产计划" /><el-option label="前工序计划" value="前工序计划" />
          </el-select>
        </el-form-item>
        <el-form-item label="所属工厂">
          <el-select v-model="extForm.factoryId" style="width: 100%">
            <el-option v-for="f in factories" :key="f.id" :label="f.name" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="计划号"><el-input v-model="extForm.planNo" placeholder="如 PP-EXT-20261205-001" /></el-form-item>
        <el-form-item label="物料">
          <el-select v-model="extForm.materialId" filterable style="width: 100%">
            <el-option v-for="m in materials" :key="m.id" :label="`${m.code} ${m.name}`" :value="m.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="数量"><el-input-number v-model="extForm.qty" :min="1" :controls="false" style="width: 100%" /></el-form-item>
        <el-form-item label="计划时间">
          <el-date-picker v-model="extForm.timeRange" type="datetimerange" value-format="YYYY-MM-DD HH:mm" style="width: 100%" />
        </el-form-item>
      </el-form>
      <template #footer><el-button @click="extDialog = false">取消</el-button><el-button type="primary" :loading="pushing" @click="pushExternal">推送并接入</el-button></template>
    </el-dialog>

    <!-- 同步日志 -->
    <el-dialog v-model="logDialog" title="同步日志" width="720px" append-to-body>
      <el-table :data="logs" stripe border max-height="460" size="small">
        <el-table-column prop="bizType" label="业务" width="110" />
        <el-table-column prop="bizNo" label="计划号" min-width="160" />
        <el-table-column prop="source" label="触发方式" width="110" />
        <el-table-column prop="result" label="结果" width="80"><template #default="{ row }"><StatusTag :value="row.result" /></template></el-table-column>
        <el-table-column prop="message" label="说明" min-width="200" />
        <el-table-column prop="syncTime" label="时间" width="145" />
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Search, Refresh, RefreshRight, Connection, Document, InfoFilled } from '@element-plus/icons-vue'
import StatusTag from '@/components/StatusTag.vue'
import { list, all, create, updateById, removeById, syncPlan, externalPush } from '@/api'
import { findById, refLabel } from '@/mock/db'
import { now } from '@/utils'
import type { Entity } from '@/types'

const rows = ref<Entity[]>([])
const total = ref(0)
const loading = ref(false)
const syncing = ref(false)
const pushing = ref(false)
const materials = ref<Entity[]>([])
const factories = ref<Entity[]>([])
const logs = ref<Entity[]>([])
const formDialog = ref(false)
const extDialog = ref(false)
const logDialog = ref(false)
const editing = ref(false)
const query = reactive({ page: 1, pageSize: 10, planNo: '', materialId: '', factoryId: '', source: '', syncStatus: '' })
const form = reactive<Entity>({ materialId: '', factoryId: 1, qty: 1, startTime: now(), endTime: now(), remark: '' })
const extForm = reactive<any>({ bizType: '生产计划', planNo: '', materialId: '', qty: 100, factoryId: 1, timeRange: [] })

const materialText = (id: number) => {
  const m = findById('material', id)
  return m ? `${m.code} ${m.name}` : refLabel('material', id)
}
const factoryText = (id: any) => {
  const f = factories.value.find(x => Number(x.id) === Number(id))
  return f ? f.name : '—'
}

async function load() {
  loading.value = true
  try {
    const res = await list('productionPlan', { ...query })
    if (res.code === 200) { rows.value = res.data.list; total.value = res.data.total }
  } finally { loading.value = false }
}
async function loadLogs() { const res = await all('syncLog'); logs.value = res.data }
function handleSearch() { query.page = 1; load() }
function handleReset() { Object.assign(query, { page: 1, planNo: '', materialId: '', factoryId: '', source: '', syncStatus: '' }); load() }

async function doSync() {
  syncing.value = true
  try {
    const res = await syncPlan('生产计划')
    if (res.code === 200) { ElMessage.success(res.message); load() }
    else ElMessage.error(res.message)
    loadLogs()
  } finally { syncing.value = false }
}
async function pushExternal() {
  if (!extForm.planNo || !extForm.materialId) { ElMessage.warning('请填写计划号与物料'); return }
  pushing.value = true
  try {
    const res = await externalPush({
      planNo: extForm.planNo, materialId: extForm.materialId, qty: extForm.qty,
      startTime: extForm.timeRange?.[0] || now(), endTime: extForm.timeRange?.[1] || now(),
      bizType: extForm.bizType, factoryId: extForm.factoryId,
    })
    if (res.code === 200) { ElMessage.success(res.message); extDialog.value = false; load() }
    else ElMessage.error(res.message)
    loadLogs()
  } finally { pushing.value = false }
}
function openCreate() {
  editing.value = false
  Object.assign(form, { id: undefined, materialId: '', factoryId: 1, qty: 1, startTime: now(), endTime: now(), remark: '', source: '手工' })
  formDialog.value = true
}
function openEdit(row: Entity) { editing.value = true; Object.assign(form, row); formDialog.value = true }
async function save() {
  if (!form.materialId || !form.factoryId || !form.qty) { ElMessage.warning('请填写物料、所属工厂与数量'); return }
  const payload = { ...form, source: '手工', syncStatus: '未同步', status: '待排产' }
  const res = editing.value ? await updateById('productionPlan', form.id, payload) : await create('productionPlan', payload)
  if (res.code === 200) { ElMessage.success('保存成功'); formDialog.value = false; load() }
  else ElMessage.error(res.message)
}
async function del(row: Entity) {
  try {
    await ElMessageBox.confirm(`确认删除计划「${row.planNo}」吗？`, '删除确认', { type: 'warning' })
    const res = await removeById('productionPlan', row.id)
    if (res.code === 200) { ElMessage.success('已删除'); load() }
  } catch { /* cancelled */ }
}
onMounted(async () => { const [m, f] = await Promise.all([all('material'), all('factory')]); materials.value = m.data; factories.value = f.data; load(); loadLogs() })
</script>
