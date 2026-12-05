<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">检验单据</h1>
        <div class="page-desc">生产过程检验（首检 / 末检 / 抽检）：关联工单或批次，抽样数由规则自动计算，判定自动给出结果。</div>
      </div>
      <div class="page-actions"><el-button type="primary" :icon="Plus" @click="openCreate">新建检验单</el-button></div>
    </div>

    <div class="metric-strip mb-3">
      <div class="metric"><div class="metric-label">检验单总数</div><div class="metric-value">{{ stats.total }}</div></div>
      <div class="metric metric--warning"><div class="metric-label">待检验</div><div class="metric-value">{{ stats.wait }}</div></div>
      <div class="metric"><div class="metric-label">合格</div><div class="metric-value">{{ stats.pass }}</div></div>
      <div class="metric metric--danger"><div class="metric-label">不合格</div><div class="metric-value">{{ stats.fail }}</div></div>
    </div>

    <div class="filter-bar">
      <el-form :model="query" @submit.prevent="handleSearch">
        <el-form-item label="检验单号"><el-input v-model="query.inspectNo" clearable placeholder="搜索单号" style="width: 165px" /></el-form-item>
        <el-form-item label="检验类型"><el-select v-model="query.type" clearable style="width: 110px"><el-option v-for="t in INSPECT_TYPES" :key="t" :label="t" :value="t" /></el-select></el-form-item>
        <el-form-item label="物料"><el-select v-model="query.materialId" clearable filterable style="width: 165px"><el-option v-for="m in materials" :key="m.id" :label="`${m.code} ${m.name}`" :value="m.id" /></el-select></el-form-item>
        <el-form-item label="状态"><el-select v-model="query.status" clearable style="width: 115px"><el-option v-for="s in ['待检验','检验中','合格','不合格','已关闭']" :key="s" :label="s" :value="s" /></el-select></el-form-item>
        <el-form-item><el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button><el-button :icon="Refresh" @click="handleReset">重置</el-button></el-form-item>
      </el-form>
    </div>

    <div class="table-panel">
      <div class="table-toolbar">
        <div class="table-toolbar-title">检验单据 <small>共 {{ total }} 单</small></div>
        <div class="type-legend">
          <span>检验类型分布</span>
          <el-tag v-for="t in INSPECT_TYPES" :key="t" size="small" effect="light" :type="typeTagType(t)">{{ t }} {{ typeCounts[t] || 0 }}</el-tag>
        </div>
      </div>
      <el-table :data="rows" v-loading="loading" stripe border style="width: 100%">
        <el-table-column type="index" label="#" width="46" align="center" />
        <el-table-column prop="inspectNo" label="检验单号" width="165"><template #default="{ row }"><span class="text-mono">{{ row.inspectNo }}</span></template></el-table-column>
        <el-table-column prop="type" label="检验类型" width="100" align="center"><template #default="{ row }"><el-tag size="small" effect="light" :type="typeTagType(row.type)">{{ row.type }}</el-tag></template></el-table-column>
        <el-table-column label="关联单据" width="165"><template #default="{ row }"><span class="text-mono" style="font-size: 11px">{{ row.refNo }}</span><div class="text-muted" style="font-size: 10px">{{ row.refType }}</div></template></el-table-column>
        <el-table-column label="物料" min-width="165"><template #default="{ row }">{{ materialText(row.materialId) }}</template></el-table-column>
        <el-table-column label="抽样规则" width="145"><template #default="{ row }">{{ ruleName(row.samplingRuleId) }}</template></el-table-column>
        <el-table-column prop="sampleQty" label="抽样数" width="80" align="right"><template #default="{ row }"><span class="mono">{{ row.sampleQty }}</span></template></el-table-column>
        <el-table-column label="合格/不合格" width="110" align="center"><template #default="{ row }"><span class="mono text-success">{{ row.passQty }}</span> / <span class="mono" :class="row.failQty ? 'text-danger' : ''">{{ row.failQty }}</span></template></el-table-column>
        <el-table-column prop="status" label="状态" width="95"><template #default="{ row }"><StatusTag :value="row.status" /></template></el-table-column>
        <el-table-column label="操作" width="140" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openDetail(row)">详情</el-button>
            <el-button v-if="['待检验','检验中'].includes(row.status)" link type="success" size="small" @click="openJudge(row)">判定</el-button>
          </template>
        </el-table-column>
        <template #empty><div class="empty-hint"><strong>暂无检验单</strong>点击「新建检验单」开始</div></template>
      </el-table>
      <div class="pagination-wrap"><el-pagination v-model:current-page="query.page" v-model:page-size="query.pageSize" :total="total" :page-sizes="[10,20,50]" layout="total, sizes, prev, pager, next" @size-change="load" @current-change="load" /></div>
    </div>

    <!-- 新建 -->
    <el-dialog v-model="createDialog" title="新建检验单" width="580px" append-to-body>
      <el-form :model="createForm" label-width="100px">
        <el-form-item label="检验类型"><el-radio-group v-model="createForm.type"><el-radio v-for="t in INSPECT_TYPES" :key="t" :value="t">{{ t }}</el-radio></el-radio-group></el-form-item>
        <el-form-item label="类型说明"><div class="type-hint">首检：开线 / 首件确认　·　末检：批次收尾确认　·　抽检：生产过程随机抽检</div></el-form-item>
        <el-form-item label="关联类型">
          <el-select v-model="createForm.refType" style="width: 100%" @change="createForm.refId = ''">
            <el-option label="生产工单" value="生产工单" /><el-option label="前工序批次" value="前工序批次" />
          </el-select>
        </el-form-item>
        <el-form-item label="关联单据" required>
          <el-select v-model="createForm.refId" filterable style="width: 100%">
            <el-option v-for="r in refOptions" :key="r.id" :label="`${r.orderNo || r.batchNo} · ${materialText(r.materialId)}`" :value="r.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="抽样规则" required>
          <el-select v-model="createForm.samplingRuleId" style="width: 100%">
            <el-option v-for="r in rules" :key="r.id" :label="`${r.name} · ${r.method} · 合格判定 ${r.acceptNum} / 不合格判定 ${r.rejectNum}`" :value="r.id" />
          </el-select>
        </el-form-item>
        <div class="notice-bar"><el-icon><InfoFilled /></el-icon><div>提交后系统按规则自动计算抽样数：固定数量直接取值；按比例按关联单据数量计算；按批量区间取规则固定值。</div></div>
      </el-form>
      <template #footer><el-button @click="createDialog = false">取消</el-button><el-button type="primary" @click="createOrder">创建</el-button></template>
    </el-dialog>

    <!-- 判定 -->
    <el-dialog v-model="judgeDialog" :title="`检验判定 · ${judging?.type || ''}`" width="480px" append-to-body>
      <div v-if="judging" class="judge-info">
        <div><span>抽样数</span><strong class="mono">{{ judging.sampleQty }}</strong></div>
        <div><span>合格判定数</span><strong class="mono">{{ ruleOf(judging.samplingRuleId)?.acceptNum }}</strong></div>
        <div><span>不合格判定数</span><strong class="mono text-danger">{{ ruleOf(judging.samplingRuleId)?.rejectNum }}</strong></div>
      </div>
      <el-form :model="judgeForm" label-width="100px">
        <el-form-item label="合格数"><el-input-number v-model="judgeForm.passQty" :min="0" :controls="false" style="width: 100%" /></el-form-item>
        <el-form-item label="不合格数"><el-input-number v-model="judgeForm.failQty" :min="0" :controls="false" style="width: 100%" /></el-form-item>
        <el-form-item label="检验人"><el-select v-model="judgeForm.inspector" filterable allow-create style="width: 100%"><el-option v-for="i in ['李英','陈静','赵敏']" :key="i" :label="i" :value="i" /></el-select></el-form-item>
      </el-form>
      <div class="notice-bar notice-bar--warn"><el-icon><InfoFilled /></el-icon><div>判定逻辑：不合格数 &gt; 规则的不合格判定数 → 不合格；否则合格。前工序批次会自动同步判定结果。</div></div>
      <template #footer><el-button @click="judgeDialog = false">取消</el-button><el-button type="primary" @click="submitJudge">提交判定</el-button></template>
    </el-dialog>

    <!-- 详情 -->
    <el-dialog v-model="detailDialog" title="检验单详情" width="560px" append-to-body>
      <template v-if="detail">
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="检验单号">{{ detail.inspectNo }}</el-descriptions-item>
          <el-descriptions-item label="检验类型"><el-tag size="small" effect="light" :type="typeTagType(detail.type)">{{ detail.type }}</el-tag></el-descriptions-item>
          <el-descriptions-item label="关联单据">{{ detail.refNo }}</el-descriptions-item>
          <el-descriptions-item label="物料">{{ materialText(detail.materialId) }}</el-descriptions-item>
          <el-descriptions-item label="抽样数">{{ detail.sampleQty }}</el-descriptions-item>
          <el-descriptions-item label="判定结果"><StatusTag :value="detail.result === 'PASS' ? '合格' : detail.result === 'FAIL' ? '不合格' : '待检验'" /></el-descriptions-item>
          <el-descriptions-item label="检验人">{{ detail.inspector || '—' }}</el-descriptions-item>
          <el-descriptions-item label="检验时间">{{ detail.inspectTime || '—' }}</el-descriptions-item>
        </el-descriptions>
        <div class="section-label mt-4">检验项明细</div>
        <el-table :data="items" stripe border size="small">
          <el-table-column prop="itemName" label="检验项目" min-width="110" />
          <el-table-column prop="standard" label="标准" min-width="120" />
          <el-table-column prop="actual" label="实测" min-width="100" />
          <el-table-column prop="result" label="结果" width="80"><template #default="{ row }"><StatusTag :value="row.result === 'PASS' ? '合格' : '不合格'" /></template></el-table-column>
        </el-table>
      </template>
      <template #footer><el-button @click="detailDialog = false">关闭</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Plus, Search, Refresh, InfoFilled } from '@element-plus/icons-vue'
import StatusTag from '@/components/StatusTag.vue'
import { list, all, createInspection, judgeInspection } from '@/api'
import { findById, refLabel, param, table } from '@/mock/db'
import type { Entity } from '@/types'

/* 过程检验 IPQC 的三类检验类型（顺序与配色对齐 QMS 参考页） */
const INSPECT_TYPES = ['首检', '末检', '抽检'] as const
const typeTagType = (t: string): 'danger' | 'warning' | 'primary' => t === '首检' ? 'danger' : t === '末检' ? 'warning' : 'primary'

const route = useRoute()
const rows = ref<Entity[]>([]); const total = ref(0); const loading = ref(false)
const materials = ref<Entity[]>([]); const rules = ref<Entity[]>([])
const orders = ref<Entity[]>([]); const batches = ref<Entity[]>([])
const createDialog = ref(false); const judgeDialog = ref(false); const detailDialog = ref(false)
const judging = ref<Entity | null>(null); const detail = ref<Entity | null>(null); const items = ref<Entity[]>([])
const stats = reactive({ total: 0, wait: 0, pass: 0, fail: 0 })
const typeCounts = reactive<Record<string, number>>({ 首检: 0, 末检: 0, 抽检: 0 })
const query = reactive({ page: 1, pageSize: 10, inspectNo: '', type: '', materialId: '', status: '' })
const createForm = reactive<any>({ type: '抽检', refType: '生产工单', refId: '', samplingRuleId: Number(param('DEFAULT_SAMPLING_RULE', '1')) || 1 })
const judgeForm = reactive({ passQty: 0, failQty: 0, inspector: '李英' })

const materialText = (id: number) => { const m = findById('material', id); return m ? `${m.code} ${m.name}` : refLabel('material', id) }
const ruleName = (id: number) => rules.value.find(r => r.id === id)?.name || '—'
const ruleOf = (id: number) => rules.value.find(r => r.id === id)
const refOptions = computed(() => createForm.refType === '生产工单' ? orders.value : batches.value)

async function load() {
  loading.value = true
  try {
    const res = await list('inspectOrder', { ...query })
    if (res.code === 200) { rows.value = res.data.list; total.value = res.data.total }
    const a = await all('inspectOrder')
    stats.total = a.data.length
    stats.wait = a.data.filter(o => ['待检验', '检验中'].includes(o.status)).length
    stats.pass = a.data.filter(o => o.status === '合格').length
    stats.fail = a.data.filter(o => o.status === '不合格').length
    for (const t of INSPECT_TYPES) typeCounts[t] = a.data.filter(o => o.type === t).length
  } finally { loading.value = false }
}
function handleSearch() { query.page = 1; load() }
function handleReset() { Object.assign(query, { page: 1, inspectNo: '', type: '', materialId: '', status: '' }); load() }
function openCreate() {
  Object.assign(createForm, {
    type: '抽检', refType: (route.query.refType as string) || '生产工单',
    refId: Number(route.query.refId) || '', samplingRuleId: Number(param('DEFAULT_SAMPLING_RULE', '1')) || 1,
  })
  createDialog.value = true
}
async function createOrder() {
  if (!createForm.refId) { ElMessage.warning('请选择关联单据'); return }
  const res = await createInspection(createForm)
  if (res.code === 200) { ElMessage.success(`${res.message}，抽样数 ${res.data.sampleQty}`); createDialog.value = false; load() }
  else ElMessage.error(res.message)
}
function openJudge(row: Entity) { judging.value = row; judgeForm.passQty = row.sampleQty || 0; judgeForm.failQty = 0; judgeDialog.value = true }
async function submitJudge() {
  if (!judging.value) return
  const res = await judgeInspection(judging.value.id, judgeForm.passQty, judgeForm.failQty, judgeForm.inspector)
  if (res.code === 200) { ElMessage.success(res.message); judgeDialog.value = false; load() } else ElMessage.error(res.message)
}
async function openDetail(row: Entity) {
  detail.value = row
  const res = await all('inspectItem', { orderId: row.id })
  items.value = res.data
  detailDialog.value = true
}
onMounted(async () => {
  const [m, r, o, b] = await Promise.all([all('material'), all('samplingRule'), all('productionOrder'), all('preBatch')])
  materials.value = m.data; rules.value = r.data; orders.value = o.data; batches.value = b.data
  load()
})
</script>

<style scoped>
.judge-info { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 18px; }
.judge-info div { background: var(--steel-50); border: 1px solid var(--steel-100); padding: 9px 11px; border-radius: var(--r-sm); }
.judge-info span { display: block; font-size: 10px; color: var(--steel-500); }
.judge-info strong { display: block; font-size: 17px; margin-top: 3px; }
.type-legend { display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; white-space: nowrap; }
.type-legend > span { font-size: var(--fs-xs); color: var(--steel-500); margin-right: 2px; }
.type-hint { font-size: var(--fs-xs); color: var(--steel-500); line-height: 1.55; }
</style>
