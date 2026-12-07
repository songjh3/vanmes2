<template>
  <div class="page">
    <div class="filter-bar">
      <el-form :model="query" @submit.prevent="handleSearch">
        <el-form-item label="单据号"><el-input v-model="query.no" clearable placeholder="搜索单据号" style="width: 170px" @keyup.enter="handleSearch" /></el-form-item>
        <el-form-item label="批次号"><el-input v-model="query.batchNo" clearable placeholder="搜索批次号" style="width: 170px" @keyup.enter="handleSearch" /></el-form-item>
        <el-form-item label="状态"><el-select v-model="query.status" clearable style="width: 130px">
          <el-option v-for="s in statusOptions" :key="s" :label="s" :value="s" />
        </el-select></el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
          <span class="filter-btn-sep"></span>
          <el-button type="primary" :icon="Plus" @click="openCreate">扫描批次创建</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="notice-bar">
      <el-icon><InfoFilled /></el-icon>
      <div>
        扫描<b>前工序批次号</b>创建不良处理单（不良数量 = 批次数量）；操作区点击「处理」填写本次
        <b>返修数量 / 报废数量</b>（返修默认等于批次数量），累计处理达到批次数量后单据关闭；
        未处理完毕显示「部分处理」，可继续点击处理。
      </div>
    </div>

    <div class="table-panel">
      <div class="table-toolbar"><div class="table-toolbar-title">不良处理单 <small>共 {{ total }} 单</small></div></div>
      <el-table :data="rows" v-loading="loading" stripe border style="width: 100%">
        <el-table-column prop="no" label="单据号" width="160"><template #default="{ row }"><span class="text-mono">{{ row.no }}</span></template></el-table-column>
        <el-table-column prop="batchNo" label="批次号" width="160"><template #default="{ row }"><span class="text-mono">{{ row.batchNo }}</span></template></el-table-column>
        <el-table-column label="物料" min-width="160"><template #default="{ row }">{{ materialText(row.materialId) }}</template></el-table-column>
        <el-table-column prop="qty" label="不良数量" width="95" align="right"><template #default="{ row }"><span class="num">{{ row.qty }}</span></template></el-table-column>
        <el-table-column prop="reworkQty" label="返修数量" width="95" align="right"><template #default="{ row }"><span class="num text-brand">{{ row.reworkQty }}</span></template></el-table-column>
        <el-table-column prop="scrapQty" label="报废数量" width="95" align="right"><template #default="{ row }"><span class="num text-danger">{{ row.scrapQty }}</span></template></el-table-column>
        <el-table-column label="单据状态" width="100" align="center"><template #default="{ row }"><el-tag size="small" :type="statusType(row.status)" effect="plain">{{ row.status }}</el-tag></template></el-table-column>
        <el-table-column prop="creator" label="创建人" width="85" />
        <el-table-column prop="createTime" label="创建时间" width="145" />
        <el-table-column label="处理人" width="85"><template #default="{ row }">{{ row.handler || '—' }}</template></el-table-column>
        <el-table-column label="处理时间" width="145"><template #default="{ row }">{{ row.handleTime || '—' }}</template></el-table-column>
        <el-table-column label="操作" width="90" fixed="right" align="center">
          <template #default="{ row }">
            <el-button v-if="row.status !== '已处理' && permOk('pre:ng:handle')" link type="primary" size="small" @click="openHandle(row)">处理</el-button>
            <span v-else class="text-muted">已处理</span>
          </template>
        </el-table-column>
        <template #empty><div class="empty-hint"><strong>暂无不良处理单</strong>点击「扫描批次创建」开始</div></template>
      </el-table>
      <div class="pagination-wrap"><el-pagination v-model:current-page="query.page" v-model:page-size="query.pageSize" :total="total" :page-sizes="[10,20,50]" layout="total, sizes, prev, pager, next" @size-change="load" @current-change="load" /></div>
    </div>

    <!-- 扫描批次号创建 -->
    <el-dialog v-model="createDialog" title="扫描前工序批次号创建不良处理单" width="520px" append-to-body>
      <el-form :model="createForm" label-width="105px">
        <el-form-item label="前工序批次号" required>
          <el-select
            v-model="createForm.batchNo" filterable allow-create placeholder="扫描或输入批次号，如 B20261205-001"
            style="width: 100%" @change="onBatchPick"
          >
            <el-option v-for="b in batches" :key="b.id" :label="`${b.batchNo}（${materialText(b.materialId)} × ${b.qty}）`" :value="b.batchNo" />
          </el-select>
        </el-form-item>
        <div v-if="pickedBatch" class="order-info">
          <div><span>批次数量</span><strong class="mono">{{ pickedBatch.qty }}</strong></div>
          <div><span>所属工单</span><strong class="mono">{{ pickedBatch.orderNo }}</strong></div>
          <div><span>创建后不良数量</span><strong class="mono text-brand">{{ pickedBatch.qty }}</strong></div>
        </div>
        <el-form-item label="创建人">
          <el-select v-model="createForm.operator" filterable allow-create style="width: 100%">
            <el-option v-for="o in operators" :key="o" :label="o" :value="o" />
          </el-select>
        </el-form-item>
        <div v-if="createTip" class="notice-bar notice-bar--warn"><el-icon><InfoFilled /></el-icon><div>{{ createTip }}</div></div>
      </el-form>
      <template #footer><el-button @click="createDialog = false">取消</el-button><el-button type="primary" :loading="creating" @click="createRecord">创建</el-button></template>
    </el-dialog>

    <!-- 处理弹窗：填写本次返修 / 报废数量 -->
    <el-dialog v-model="handleDialog" title="不良处理" width="520px" append-to-body :close-on-click-modal="false">
      <el-form :model="handleForm" label-width="105px">
        <el-form-item label="单据号"><span class="text-mono">{{ current?.no }}</span></el-form-item>
        <el-form-item label="批次号"><span class="text-mono">{{ current?.batchNo }}</span></el-form-item>
        <div class="order-info">
          <div><span>批次数量</span><strong class="mono">{{ current?.qty }}</strong></div>
          <div><span>已返修</span><strong class="mono">{{ current?.reworkQty }}</strong></div>
          <div><span>已报废</span><strong class="mono">{{ current?.scrapQty }}</strong></div>
          <div><span>剩余未处理</span><strong class="mono text-brand">{{ remainQty }}</strong></div>
        </div>
        <el-form-item label="本次返修数量" required>
          <el-input-number v-model="handleForm.reworkQty" :min="0" :max="remainQty" :controls="false" style="width: 100%" />
        </el-form-item>
        <el-form-item label="本次报废数量">
          <el-input-number v-model="handleForm.scrapQty" :min="0" :max="remainQty" :controls="false" style="width: 100%" />
        </el-form-item>
        <div v-if="handleTip" class="notice-bar notice-bar--warn"><el-icon><InfoFilled /></el-icon><div>{{ handleTip }}</div></div>
      </el-form>
      <template #footer>
        <el-button @click="handleDialog = false">取消</el-button>
        <el-button v-if="permOk('pre:ng:handle')" type="primary" :loading="handling" @click="submitHandle">提交处理</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Plus, Search, Refresh, InfoFilled } from '@element-plus/icons-vue'
import { all, createPreNgRecord, handlePreNgRecord } from '@/api'
import { hasPerm } from '@/utils/perm'
import { findById } from '@/mock/db'

const permOk = (code: string) => hasPerm(code)
import type { Entity } from '@/types'

const statusOptions = ['待处理', '部分处理', '已处理']
const operators = ['张琪', '李英', '王刚', '陈静', '刘伟']
const rows = ref<Entity[]>([]); const total = ref(0); const loading = ref(false)
const batches = ref<Entity[]>([])
const createDialog = ref(false); const handleDialog = ref(false)
const creating = ref(false); const handling = ref(false)
const current = ref<Entity | null>(null)
const query = reactive({ page: 1, pageSize: 10, no: '', batchNo: '', status: '' })
const createForm = reactive<any>({ batchNo: '', operator: '张琪' })
const handleForm = reactive<any>({ reworkQty: 0, scrapQty: 0 })

const pickedBatch = computed(() => batches.value.find(b => b.batchNo === createForm.batchNo))
const createTip = computed(() => {
  if (!createForm.batchNo) return ''
  if (!pickedBatch.value) return '批次号不存在，请核对后重试'
  if (rows.value.some(r => r.batchNo === createForm.batchNo)) return '该批次已存在不良处理单，不可重复创建'
  return ''
})
const remainQty = computed(() => current.value ? Number(current.value.qty) - Number(current.value.reworkQty) - Number(current.value.scrapQty) : 0)
const handleTip = computed(() => {
  if (handleForm.reworkQty + handleForm.scrapQty <= 0) return '请至少填写一项处理数量'
  if (handleForm.reworkQty + handleForm.scrapQty > remainQty.value) return `处理数量超出剩余未处理数量 ${remainQty.value}`
  return ''
})

const materialText = (id: number) => { const m = findById('material', id); return m ? `${m.code} ${m.name}` : '—' }
function statusType(s: string) { return s === '待处理' ? 'warning' : s === '部分处理' ? 'primary' : 'success' }

async function load() {
  loading.value = true
  try {
    const res = await all('preNgRecord')
    let list = [...res.data]
    if (query.no) list = list.filter(r => String(r.no).includes(query.no))
    if (query.batchNo) list = list.filter(r => String(r.batchNo).includes(query.batchNo))
    if (query.status) list = list.filter(r => r.status === query.status)
    list.sort((a, b) => String(b.createTime).localeCompare(String(a.createTime)))
    total.value = list.length
    rows.value = list.slice((query.page - 1) * query.pageSize, query.page * query.pageSize)
  } finally { loading.value = false }
}
function handleSearch() { query.page = 1; load() }
function handleReset() { Object.assign(query, { page: 1, no: '', batchNo: '', status: '' }); load() }

function onBatchPick() { /* 选择批次后展示数量信息 */ }
function openCreate() {
  Object.assign(createForm, { batchNo: '', operator: '张琪' })
  createDialog.value = true
}
async function createRecord() {
  if (!createForm.batchNo) { ElMessage.warning('请扫描或输入前工序批次号'); return }
  creating.value = true
  try {
    const res = await createPreNgRecord({ batchNo: createForm.batchNo, operator: createForm.operator })
    if (res.code !== 200) { ElMessage.error(res.message); return }
    ElMessage.success(`不良处理单 ${res.data.no} 创建成功，不良数量 ${res.data.qty}`)
    createDialog.value = false
    load()
  } finally { creating.value = false }
}

function openHandle(row: Entity) {
  current.value = row
  // 返修数量默认等于该记录单批次的剩余数量（首次处理即批次数量）
  handleForm.reworkQty = remainQty.value
  handleForm.scrapQty = 0
  handleDialog.value = true
}
async function submitHandle() {
  if (!current.value) return
  if (handleForm.reworkQty + handleForm.scrapQty <= 0) { ElMessage.warning('请至少填写一项处理数量'); return }
  handling.value = true
  try {
    const res = await handlePreNgRecord({
      id: current.value.id, reworkQty: handleForm.reworkQty, scrapQty: handleForm.scrapQty, operator: current.value.creator,
    })
    if (res.code !== 200) { ElMessage.error(res.message); return }
    ElMessage.success(res.message)
    handleDialog.value = false
    load()
  } finally { handling.value = false }
}

onMounted(async () => {
  const res = await all('preBatch')
  batches.value = res.data
  load()
})
</script>
