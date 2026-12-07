<template>
  <div class="page">
    <div class="metric-strip mb-3">
      <div class="metric"><div class="metric-label">检验任务总数</div><div class="metric-value">{{ stats.total }}</div></div>
      <div class="metric metric--warning"><div class="metric-label">待检验 / 检验中</div><div class="metric-value">{{ stats.pending }}</div></div>
      <div class="metric"><div class="metric-label">已提交报告</div><div class="metric-value">{{ stats.submitted }}</div></div>
      <div class="metric metric--danger"><div class="metric-label">不合格</div><div class="metric-value">{{ stats.fail }}</div></div>
    </div>

    <div class="filter-bar">
      <el-form :model="query" @submit.prevent="handleSearch">
        <el-form-item label="关键字"><el-input v-model="query.keyword" clearable placeholder="任务编号 / 物料编码 / 物料名称 / 批次号" style="width: 250px" /></el-form-item>
        <el-form-item label="状态"><el-select v-model="query.status" clearable placeholder="全部状态" style="width: 130px"><el-option v-for="s in STATUS_DICT" :key="s.value" :label="s.label" :value="s.value" /></el-select></el-form-item>
        <el-form-item label="检验日期"><el-date-picker v-model="query.dateRange" type="daterange" range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期" value-format="YYYY-MM-DD" style="width: 240px" /></el-form-item>
        <el-form-item><el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button><el-button :icon="Refresh" @click="handleReset">重置</el-button>
          <span class="filter-btn-sep"></span>
          <el-button v-if="permOk('report:export')" :icon="Download" @click="handleExport">导出 CSV</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="table-panel">
      <div class="table-toolbar">
        <div class="table-toolbar-title">过程检验单据 <small>共 {{ filtered.length }} 单</small></div>
        <div class="actionbar">
          <el-button type="success" size="small" :disabled="!selected.length" @click="batchPass">批量合格</el-button>
          <el-button type="danger" size="small" :disabled="!selected.length" @click="openFailDialog">批量不合格</el-button>
          <span class="action-hint">双击行或点击「填写报告」录入；已提交报告仅可查看</span>
        </div>
      </div>
      <el-table :data="paged" v-loading="loading" stripe border size="small" style="width: 100%" row-key="id" @selection-change="onSelection" @row-dblclick="openDetail">
        <el-table-column type="selection" width="46" />
        <el-table-column prop="taskNo" label="任务编号" width="190" fixed><template #default="{ row }"><span class="text-mono">{{ row.taskNo }}</span></template></el-table-column>
        <el-table-column label="检验报告" width="130" align="center">
          <template #default="{ row }">
            <el-button link size="small" :type="row.reportStatus === 'submitted' ? 'info' : 'primary'" @click="openDetail(row)">{{ row.reportStatus === 'submitted' ? '查看报告' : '填写报告' }}</el-button>
            <el-tag v-if="row.reportStatus === 'draft'" type="warning" size="small">草稿</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="materialCode" label="物料编码" width="105" />
        <el-table-column prop="materialName" label="物料名称" min-width="150" show-overflow-tooltip />
        <el-table-column label="检验类型" width="96" align="center"><template #default="{ row }"><el-tag size="small" effect="light" :type="procTag(row.processType)">{{ procLabel(row.processType) }}</el-tag></template></el-table-column>
        <el-table-column prop="planNo" label="计划编号" width="150" />
        <el-table-column prop="workOrderNo" label="工单编号" width="160" />
        <el-table-column prop="workshop" label="车间" width="120" />
        <el-table-column prop="productionLine" label="产线" width="130" />
        <el-table-column prop="batchNo" label="批次号" width="125" />
        <el-table-column prop="lotSize" label="批量" width="80" align="right" />
        <el-table-column prop="sampleSize" label="抽样数" width="80" align="right" />
        <el-table-column label="状态" width="95"><template #default="{ row }"><el-tag size="small" :type="statusType(row.status)">{{ statusLabel(row.status) }}</el-tag></template></el-table-column>
        <el-table-column label="检验结果" width="100" align="center"><template #default="{ row }"><el-tag v-if="row.result" size="small" :type="resultType(row.result)">{{ resultLabel(row.result) }}</el-tag><span v-else class="dim">—</span></template></el-table-column>
        <el-table-column label="处置方式" width="110"><template #default="{ row }">{{ row.disposition ? dispLabel(row.disposition) : '—' }}</template></el-table-column>
        <el-table-column prop="inspector" label="检验员" width="100" />
        <el-table-column prop="inspectDate" label="检验日期" width="115" />
        <template #empty><div class="empty-hint"><strong>暂无检验任务</strong></div></template>
      </el-table>
      <div class="pagination-wrap">
        <el-pagination v-model:current-page="query.page" v-model:page-size="query.pageSize" :total="filtered.length" :page-sizes="[10, 20, 50, 100]" layout="total, sizes, prev, pager, next, jumper" />
      </div>
    </div>

    <!-- 检验报告弹窗 -->
    <el-dialog v-model="detailVisible" :title="detailTitle" width="1000px" append-to-body destroy-on-close>
      <template v-if="currentTask">
        <el-descriptions :column="3" border size="small" class="ipqc-desc">
          <el-descriptions-item label="任务编号">{{ currentTask.taskNo }}</el-descriptions-item>
          <el-descriptions-item label="物料编码">{{ currentTask.materialCode }}</el-descriptions-item>
          <el-descriptions-item label="物料名称">{{ currentTask.materialName }}</el-descriptions-item>
          <el-descriptions-item label="批次号">{{ currentTask.batchNo }}</el-descriptions-item>
          <el-descriptions-item label="批量">{{ currentTask.lotSize }}</el-descriptions-item>
          <el-descriptions-item label="抽样数">{{ currentTask.sampleSize }}</el-descriptions-item>
          <el-descriptions-item label="检验员">{{ currentTask.inspector }}</el-descriptions-item>
          <el-descriptions-item label="检验日期">{{ currentTask.inspectDate }}</el-descriptions-item>
          <el-descriptions-item label="状态"><el-tag size="small" :type="statusType(currentTask.status)">{{ statusLabel(currentTask.status) }}</el-tag></el-descriptions-item>
        </el-descriptions>

        <div class="ipqc-std-bar">
          <span class="ipqc-std-bar-label">检验标准</span>
          <el-select v-model="selectedStdId" size="small" :disabled="detailCompleted" placeholder="请选择检验标准" style="width: 360px" @change="changeStd">
            <el-option v-for="s in stdOptions" :key="s.id" :label="stdLabel(s)" :value="s.id" />
          </el-select>
          <span class="ipqc-std-bar-tip">检验项目按所选标准生成：定性项选择合格 / 不合格；定量项录入实测值，按最小 ~ 最大值范围自动判定</span>
        </div>

        <el-divider content-position="left">检验项目明细（多样本录入）</el-divider>

        <div class="ipqc-sample-toolbar">
          <span class="ipqc-sample-title">样本列表</span>
          <el-tag type="info" size="small">共 {{ samples.length }} 个样本</el-tag>
          <el-tag :type="sampleDoneCount === samples.length ? 'success' : 'warning'" size="small">已完成 {{ sampleDoneCount }}/{{ samples.length }}</el-tag>
          <span class="ipqc-dim">任务抽样数 {{ currentTask.sampleSize }}，可通过「样本数」调整</span>
          <el-tag type="info" size="small">支持样本 SN（选填）</el-tag>
          <div class="ipqc-sample-toolbar-right">
            <template v-if="!detailCompleted">
              <span class="ipqc-dim">样本数</span>
              <el-input-number :model-value="samples.length" :min="1" :max="30" :controls="false" size="small" style="width: 66px" @change="setSampleCount" />
              <el-button type="primary" size="small" :icon="Plus" @click="addSample">添加样本</el-button>
            </template>
            <el-button-group>
              <el-button size="small" :type="sampleView === 'single' ? 'primary' : ''" @click="sampleView = 'single'">逐样本</el-button>
              <el-button size="small" :type="sampleView === 'matrix' ? 'primary' : ''" @click="sampleView = 'matrix'">汇总录入</el-button>
            </el-button-group>
          </div>
        </div>

        <div v-if="sampleView === 'single'" class="ipqc-sample-tabs">
          <div v-for="(s, i) in samples" :key="s.id" class="ipqc-sample-tab" :class="{ active: activeSampleIndex === i }" @click="activeSampleIndex = i">
            <span>{{ s.sampleNo }}</span>
            <el-tag :type="sampleTag(s)" size="small">{{ sampleText(s) }}</el-tag>
            <el-icon v-if="!detailCompleted && samples.length > 1" class="ipqc-sample-tab-close" @click.stop="removeSample(i)"><Close /></el-icon>
          </div>
        </div>

        <div v-if="sampleView === 'single' && activeSample" class="ipqc-sn-bar">
          <span class="ipqc-sn-bar-label">样本 SN（选填）</span>
          <el-input v-if="!detailCompleted" v-model="activeSample.sn" size="small" clearable placeholder="录入该样本序列号 / SN，可留空" style="width: 280px" />
          <span v-else class="ipqc-sn-bar-value">{{ activeSample.sn || '未填写' }}</span>
          <span class="ipqc-dim">当前样本 {{ activeSample.sampleNo }}；SN 非必填，留空不影响保存与提交</span>
        </div>

        <div v-if="sampleView === 'matrix' && samples.length" class="ipqc-matrix-wrap">
          <el-table :data="matrixRows" border size="small">
            <el-table-column prop="itemName" label="检验项目" width="130" fixed />
            <el-table-column label="类型" width="76" align="center">
              <template #default="{ row }">
                <el-tag v-if="row.isSnRow" type="info" size="small">选填</el-tag>
                <el-tag v-else :type="row.itemType === 'quantitative' ? 'warning' : 'info'" size="small">{{ row.itemType === 'quantitative' ? '定量' : '定性' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="standardValue" label="判定标准" width="150" show-overflow-tooltip />
            <el-table-column v-for="(s, i) in samples" :key="s.id" min-width="180">
              <template #header><div class="ipqc-matrix-head"><span>{{ s.sampleNo }}</span><el-tag :type="sampleTag(s)" size="small">{{ sampleText(s) }}</el-tag></div></template>
              <template #default="{ row }">
                <div v-if="row.isSnRow" class="ipqc-matrix-cell">
                  <el-input v-if="!detailCompleted" v-model="samples[i].sn" size="small" clearable placeholder="SN（选填）" />
                  <span v-else class="ipqc-dim">{{ samples[i].sn || '未填写' }}</span>
                </div>
                <div v-else-if="cellAt(i, row.itemIndex)" class="ipqc-matrix-cell" :class="{ 'is-fail': cellAt(i, row.itemIndex).result === 'fail' }">
                  <el-select v-if="row.itemType === 'qualitative'" v-model="cellAt(i, row.itemIndex).actualValue" size="small" class="ipqc-matrix-input" :disabled="detailCompleted" placeholder="合格/不合格" @change="onQualitativeChange(cellAt(i, row.itemIndex))">
                    <el-option label="合格" value="pass" /><el-option label="不合格" value="fail" />
                  </el-select>
                  <template v-else>
                    <el-input-number :model-value="cellAt(i, row.itemIndex).actualValue === '' ? null : cellAt(i, row.itemIndex).actualValue" size="small" :controls="false" class="ipqc-matrix-input" :disabled="detailCompleted" placeholder="实测值" @update:model-value="v => cellAt(i, row.itemIndex).actualValue = v" @change="onQuantitativeChange(cellAt(i, row.itemIndex))" />
                    <el-tag v-if="cellAt(i, row.itemIndex).result === 'pass'" type="success" size="small">合格</el-tag>
                    <el-tag v-else-if="cellAt(i, row.itemIndex).result === 'fail'" type="danger" size="small">不合格</el-tag>
                  </template>
                </div>
                <span v-else class="ipqc-dim">—</span>
              </template>
            </el-table-column>
          </el-table>
        </div>

        <el-table v-if="sampleView === 'single' && activeSample" :data="activeSample.itemResults" border size="small">
          <el-table-column prop="itemName" label="检验项目" width="140" />
          <el-table-column label="类型" width="80" align="center"><template #default="{ row }"><el-tag :type="row.itemType === 'quantitative' ? 'warning' : 'info'" size="small">{{ row.itemType === 'quantitative' ? '定量' : '定性' }}</el-tag></template></el-table-column>
          <el-table-column prop="standardValue" label="判定标准" min-width="160" show-overflow-tooltip />
          <el-table-column label="实际值 / 检验结论" min-width="210">
            <template #default="{ row }">
              <el-select v-if="row.itemType === 'qualitative'" v-model="row.actualValue" size="small" :disabled="detailCompleted" placeholder="合格 / 不合格" style="width: 100%" @change="onQualitativeChange(row)">
                <el-option label="合格" value="pass" /><el-option label="不合格" value="fail" />
              </el-select>
              <div v-else>
                <el-input-number :model-value="row.actualValue === '' ? null : row.actualValue" size="small" :controls="false" :disabled="detailCompleted" placeholder="录入实测值" style="width: 100%" @update:model-value="v => row.actualValue = v" @change="onQuantitativeChange(row)" />
                <div v-if="row.result === 'fail'" class="ipqc-range-tip danger">超出标准范围 {{ rangeText(row) }}</div>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="检验结果" width="100" align="center">
            <template #default="{ row }"><el-tag v-if="row.result === 'pass'" type="success" size="small">合格</el-tag><el-tag v-else-if="row.result === 'fail'" type="danger" size="small">不合格</el-tag><span v-else class="ipqc-dim">待录入</span></template>
          </el-table-column>
          <el-table-column v-if="!detailCompleted" label="操作" width="72" align="center"><template #default="{ row }"><el-button link size="small" type="info" @click="clearItemResult(row)">清除</el-button></template></el-table-column>
          <el-table-column label="备注" min-width="130"><template #default="{ row }"><el-input v-model="row.defectDescription" size="small" :disabled="detailCompleted" placeholder="备注" /></template></el-table-column>
        </el-table>

        <div class="ipqc-overall">
          <span class="ipqc-overall-label">综合结果：</span>
          <el-tag v-if="overallResult === 'pass'" type="success" size="large">合格</el-tag>
          <el-tag v-else-if="overallResult === 'fail'" type="danger" size="large">不合格</el-tag>
          <el-tag v-else type="warning" size="large">待完成</el-tag>
        </div>
        <div v-if="detailCompleted" class="ipqc-readonly-tip"><el-icon><InfoFilled /></el-icon>该检验报告已提交，结果仅可查看，不允许变更</div>
      </template>
      <template #footer>
        <el-button @click="detailVisible = false">{{ detailCompleted ? '关闭' : '取消' }}</el-button>
        <template v-if="currentTask && !detailCompleted">
          <el-button :icon="Document" @click="saveDraft">保存草稿</el-button>
          <el-button v-if="permOk('quality:ipqc:edit')" type="primary" :icon="CircleCheck" @click="submitReport">提交报告</el-button>
        </template>
      </template>
    </el-dialog>

    <!-- 批量不合格弹窗 -->
    <el-dialog v-model="failVisible" title="不合格信息登记" width="600px" append-to-body destroy-on-close>
      <el-alert type="warning" :closable="false" style="margin-bottom: 16px" :title="`选中的 ${editableSelection.length} 条质检任务将被标记为不合格，并自动生成不合格记录。`" />
      <el-form :model="failForm" label-width="100px">
        <el-form-item label="缺陷类型" required><el-select v-model="failForm.defectType" placeholder="请选择" style="width: 100%"><el-option v-for="d in DEFECT_TYPES" :key="d" :label="d" :value="d" /></el-select></el-form-item>
        <el-form-item label="缺陷描述" required><el-input v-model="failForm.description" type="textarea" :rows="3" placeholder="请详细描述缺陷情况" /></el-form-item>
        <el-form-item label="报告人" required><el-input v-model="failForm.reporter" placeholder="请输入报告人" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="failVisible = false">取消</el-button><el-button type="primary" @click="submitFail">确认并生成不合格记录</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Search, Refresh, Download, Close, InfoFilled, Document, CircleCheck } from '@element-plus/icons-vue'
import { all, updateById, create } from '@/api'
import { exportCSV } from '@/utils'
import { hasPerm } from '@/utils/perm'
import type { Entity } from '@/types'

const permOk = (code: string) => hasPerm(code)

const route = useRoute()

const STATUS_DICT = [
  { value: 'pending', label: '待检验', type: 'info' },
  { value: 'inspecting', label: '检验中', type: 'warning' },
  { value: 'completed', label: '已完成', type: 'success' },
  { value: 'rejected', label: '已拒收', type: 'danger' },
]
const RESULT_DICT = [
  { value: 'pass', label: '合格', type: 'success' },
  { value: 'fail', label: '不合格', type: 'danger' },
  { value: 'conditional', label: '让步接收', type: 'warning' },
]
const DISPOSITION_MAP: Record<string, string> = { rework: '返工返修', return: '退货', reject: '拒收', concession: '让步接收', segregation: '隔离', scrap: '报废' }
const DEFECT_TYPES = ['外观缺陷', '尺寸超差', '功能不良', '材质问题', '包装破损', '标识错误']
const PROC_MAP: Record<string, { label: string; type: string }> = {
  first: { label: '首检', type: 'danger' },
  last: { label: '末检', type: 'warning' },
  sampling: { label: '抽检', type: 'primary' },
}
const DEFAULT_ITEMS = [
  { id: 'd1', name: '外观', itemType: 'qualitative', criteria: '表面无划痕、无污渍、无变形', unit: '', min: null, max: null },
  { id: 'd2', name: '关键尺寸', itemType: 'quantitative', criteria: '', unit: 'mm', min: 19.8, max: 20.2 },
  { id: 'd3', name: '密封性能', itemType: 'qualitative', criteria: '无渗漏、开启正常', unit: '', min: null, max: null },
  { id: 'd4', name: '耐压强度', itemType: 'quantitative', criteria: '', unit: 'MPa', min: 1.2, max: 2.0 },
]

const statusLabel = (v: string) => STATUS_DICT.find(x => x.value === v)?.label || v
const statusType = (v: string): any => STATUS_DICT.find(x => x.value === v)?.type || 'info'
const resultLabel = (v: string) => RESULT_DICT.find(x => x.value === v)?.label || v
const resultType = (v: string): any => RESULT_DICT.find(x => x.value === v)?.type || 'info'
const dispLabel = (v: string) => DISPOSITION_MAP[v] || v
const procLabel = (v: string) => PROC_MAP[v]?.label || v
const procTag = (v: string): any => PROC_MAP[v]?.type || 'info'
const fmtRange = (it: any) => {
  if (it.itemType !== 'quantitative') return it.criteria || '合格 / 不合格'
  const mn = it.min ?? '?', mx = it.max ?? '?'
  return `${mn} ~ ${mx}${it.unit ? ' ' + it.unit : ''}`
}

const loading = ref(false)
const tasks = ref<Entity[]>([])
const standards = ref<Entity[]>([])
const selected = ref<Entity[]>([])
const query = reactive<any>({ keyword: '', status: '', dateRange: null, page: 1, pageSize: 20 })
const stats = reactive({ total: 0, pending: 0, submitted: 0, fail: 0 })

const filtered = computed(() => {
  let d = tasks.value
  if (query.keyword) {
    const k = String(query.keyword).toLowerCase()
    d = d.filter(t => ['taskNo', 'materialCode', 'materialName', 'batchNo'].some(f => String(t[f] ?? '').toLowerCase().includes(k)))
  }
  if (query.status) d = d.filter(t => t.status === query.status)
  if (Array.isArray(query.dateRange) && query.dateRange.length === 2 && query.dateRange[0] && query.dateRange[1]) {
    const [s, e] = query.dateRange
    d = d.filter(t => String(t.inspectDate) >= s && String(t.inspectDate) <= e)
  }
  return d
})
const paged = computed(() => filtered.value.slice((query.page - 1) * query.pageSize, query.page * query.pageSize))
const editableSelection = computed(() => selected.value.filter(r => r.reportStatus !== 'submitted'))

async function load() {
  loading.value = true
  try {
    const [t, s] = await Promise.all([all('ipqcTask'), all('inspectStandard')])
    tasks.value = t.data
    standards.value = s.data
    stats.total = t.data.length
    stats.pending = t.data.filter(x => x.status === 'pending' || x.status === 'inspecting').length
    stats.submitted = t.data.filter(x => x.reportStatus === 'submitted').length
    stats.fail = t.data.filter(x => x.result === 'fail').length
  } finally { loading.value = false }
}
function handleSearch() { query.page = 1 }
function handleReset() { Object.assign(query, { keyword: '', status: '', dateRange: null, page: 1 }) }
function onSelection(rows: Entity[]) { selected.value = rows }
function handleExport() {
  const headers = [
    { label: '任务编号', prop: 'taskNo' }, { label: '物料编码', prop: 'materialCode' },
    { label: '物料名称', prop: 'materialName' }, { label: '检验类型', prop: 'processType' },
    { label: '计划编号', prop: 'planNo' }, { label: '工单编号', prop: 'workOrderNo' },
    { label: '车间', prop: 'workshop' }, { label: '产线', prop: 'productionLine' },
    { label: '批次号', prop: 'batchNo' }, { label: '批量', prop: 'lotSize' },
    { label: '抽样数', prop: 'sampleSize' }, { label: '状态', prop: 'status' },
    { label: '检验结果', prop: 'result' }, { label: '处置方式', prop: 'disposition' },
    { label: '检验员', prop: 'inspector' }, { label: '检验日期', prop: 'inspectDate' },
    { label: '报告状态', prop: 'reportStatus' },
  ]
  const rows = filtered.value.map(t => ({
    taskNo: t.taskNo, materialCode: t.materialCode, materialName: t.materialName,
    processType: procLabel(t.processType), planNo: t.planNo, workOrderNo: t.workOrderNo,
    workshop: t.workshop, productionLine: t.productionLine, batchNo: t.batchNo,
    lotSize: t.lotSize, sampleSize: t.sampleSize,
    status: statusLabel(t.status), result: t.result ? resultLabel(t.result) : '',
    disposition: t.disposition ? dispLabel(t.disposition) : '',
    inspector: t.inspector, inspectDate: t.inspectDate,
    reportStatus: t.reportStatus === 'submitted' ? '已提交' : t.reportStatus === 'draft' ? '草稿' : '未填写',
  }))
  exportCSV('IPQC检验单据', headers, rows)
  ElMessage.success(`已导出 ${rows.length} 条检验任务`)
}

/* ---------- 演示样本生成（按检验标准带出检验项目） ---------- */
function stdItemsOf(t: Entity): any[] {
  const std = standards.value.find(s => s.materialId === t.materialId && s.status === '生效')
  return std?.itemList?.length ? std.itemList : DEFAULT_ITEMS
}
function itemResultsOf(t: Entity, fillCount: number) {
  const items = stdItemsOf(t)
  return items.map((it: any, idx: number) => {
    const r: any = {
      itemId: it.id || it.name, itemName: it.name, itemType: it.itemType || 'qualitative',
      standardValue: fmtRange(it), min: it.min ?? null, max: it.max ?? null,
      unit: it.unit || '', criteria: it.criteria || '',
      actualValue: '', result: '', defectDescription: '',
    }
    if (idx < fillCount) {
      const res = (t.result === 'fail' && idx === items.length - 1) ? 'fail' : 'pass'
      if (r.itemType === 'quantitative') {
        const mn = Number(it.min ?? 0), mx = Number(it.max ?? 0)
        r.actualValue = res === 'fail' ? mx + 1 : (mn + mx) / 2
      } else r.actualValue = res
      r.result = res
    }
    return r
  })
}
function makeSample(t: Entity, no: string) {
  const std = standards.value.find(s => s.materialId === t.materialId && s.status === '生效')
  return {
    id: `smp-${t.id}-${no}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sampleNo: no, standardId: std?.id || '', standardCode: std?.code || '', sn: '',
    itemResults: itemResultsOf(t, 0), overallResult: 'pass',
  }
}
function demoSamples(t: Entity, count: number, fillCount: number) {
  return Array.from({ length: count }, (_, k) => {
    const s: any = makeSample(t, `S${k + 1}`)
    s.itemResults = itemResultsOf(t, fillCount)
    if (fillCount >= 999) s.sn = `${t.taskNo}-S${k + 1}`
    else {
      if (k === 0) s.sn = `${t.taskNo}-S1`
      if (k === count - 1) s.itemResults.forEach((r: any) => { r.actualValue = ''; r.result = '' })
    }
    return s
  })
}

/* ---------- 批量操作 ---------- */
async function batchPass() {
  if (!selected.value.length) { ElMessage.warning('请先选择任务'); return }
  const editable = editableSelection.value
  if (!editable.length) { ElMessage.warning('所选任务均已提交检验报告，不允许变更'); return }
  const skipped = selected.value.length - editable.length
  const suffix = skipped ? `（已跳过 ${skipped} 条已提交报告的任务）` : ''
  try {
    await ElMessageBox.confirm(`确定将 ${editable.length} 条任务标记为合格吗？${suffix}`, '确认', { type: 'success', confirmButtonText: '确定', cancelButtonText: '取消' })
  } catch { return }
  for (const r of editable) {
    await updateById('ipqcTask', r.id, {
      status: 'completed', result: 'pass', reportStatus: 'submitted',
      samples: (r.samples as any[])?.length ? r.samples : demoSamples(r, 3, 999),
    })
  }
  await load()
  selected.value = []
  ElMessage.success('操作成功' + (skipped ? `，已跳过 ${skipped} 条已提交报告的任务` : ''))
}
const failVisible = ref(false)
const failForm = reactive({ defectType: '', description: '', reporter: '' })
function openFailDialog() {
  if (!selected.value.length) { ElMessage.warning('请先选择任务'); return }
  if (!editableSelection.value.length) { ElMessage.warning('所选任务均已提交检验报告，不允许变更'); return }
  Object.assign(failForm, { defectType: '', description: '', reporter: '' })
  failVisible.value = true
}
async function submitFail() {
  if (!failForm.defectType || !failForm.description || !failForm.reporter) { ElMessage.warning('请填写完整信息'); return }
  const editable = editableSelection.value
  if (!editable.length) { ElMessage.warning('所选任务均已提交检验报告，不允许变更'); return }
  for (const r of editable) {
    await updateById('ipqcTask', r.id, {
      status: 'completed', result: 'fail', reportStatus: 'submitted',
      samples: (r.samples as any[])?.length ? r.samples : demoSamples(r, 3, 999),
    })
    await create('nqRecord', {
      recordNo: `NQR-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(Date.now()).slice(-6)}`,
      materialCode: r.materialCode, materialName: r.materialName, batchNo: r.batchNo,
      quantity: r.lotSize, defectType: failForm.defectType, defectDescription: failForm.description,
      reporter: failForm.reporter, status: 'pending', reportDate: new Date().toISOString().slice(0, 10),
    })
  }
  await load()
  failVisible.value = false
  selected.value = []
  ElMessage.success(`已生成 ${editable.length} 条不合格记录`)
}

/* ---------- 检验报告弹窗 ---------- */
const detailVisible = ref(false)
const currentTaskId = ref<number | string>('')
const currentTask = computed<Entity | null>(() => tasks.value.find(t => t.id === currentTaskId.value) || null)
const detailCompleted = computed(() => currentTask.value?.reportStatus === 'submitted')
const detailTitle = computed(() => detailCompleted.value ? '检验报告查看' : '填写检验报告')
const samples = ref<any[]>([])
const activeSampleIndex = ref(0)
const activeSample = computed<any | null>(() => samples.value[activeSampleIndex.value] || null)
const sampleView = ref<'single' | 'matrix'>('single')
const currentStd = ref<Entity | null>(null)
const selectedStdId = ref<number | string>('')
let prevStdId: number | string = ''

const stdOptions = computed(() => [...standards.value].sort((a, b) => {
  const am = (a.materialId === currentTask.value?.materialId && a.status === '生效') ? 0 : 1
  const bm = (b.materialId === currentTask.value?.materialId && b.status === '生效') ? 0 : 1
  return am - bm
}))
const stdLabel = (s: Entity) => `${s.code} · ${s.name}（${(s.itemList as any[])?.length || 0} 项${s.materialId === currentTask.value?.materialId ? ' · 匹配物料' : ''}）`
const stdItemSource = computed<any[]>(() => currentStd.value?.itemList?.length ? currentStd.value.itemList : DEFAULT_ITEMS)

function buildSample(no: string) {
  return {
    id: `smp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, sampleNo: no, sn: '',
    standardId: currentStd.value?.id || '', standardCode: currentStd.value?.code || '',
    itemResults: stdItemSource.value.map((it: any) => ({
      itemId: it.id || it.name, itemName: it.name, itemType: it.itemType || 'qualitative',
      standardValue: fmtRange(it), min: it.min ?? null, max: it.max ?? null,
      unit: it.unit || '', criteria: it.criteria || '',
      actualValue: '', result: '', defectDescription: '',
    })),
    overallResult: 'pass',
  }
}
function freshSamples(t: Entity) {
  const n = Math.min(Math.max(Number(t.sampleSize) || 3, 2), 6)
  return Array.from({ length: n }, (_, k) => buildSample(`S${k + 1}`))
}
function normalizeSample(s: any) {
  return {
    ...s, sn: s.sn || '',
    itemResults: (s.itemResults || []).map((r: any) => {
      const itemType = r.itemType || ((r.min != null || r.max != null) ? 'quantitative' : 'qualitative')
      let actualValue = r.actualValue
      if (itemType === 'qualitative' && actualValue !== 'pass' && actualValue !== 'fail') actualValue = (r.result === 'pass' || r.result === 'fail') ? r.result : ''
      return { ...r, itemType, min: r.min ?? null, max: r.max ?? null, unit: r.unit || '', criteria: r.criteria || '', standardValue: r.standardValue || '—', actualValue }
    }),
  }
}
function openDetail(row: Entity) {
  currentTaskId.value = row.id
  const savedStdId = (row.samples as any[])?.[0]?.standardId || row.standardId || ''
  const byId = savedStdId ? standards.value.find(s => String(s.id) === String(savedStdId)) : null
  const matched = byId || standards.value.find(s => s.materialId === row.materialId && s.status === '生效') || null
  currentStd.value = matched as Entity | null
  prevStdId = matched?.id ?? ''
  selectedStdId.value = prevStdId
  const hasSaved = (row.reportStatus === 'draft' || row.reportStatus === 'submitted') && (row.samples as any[])?.length
  samples.value = hasSaved ? JSON.parse(JSON.stringify(row.samples)).map(normalizeSample) : freshSamples(row)
  activeSampleIndex.value = 0
  sampleView.value = 'single'
  detailVisible.value = true
}
async function changeStd(id: number | string) {
  if (detailCompleted.value) { selectedStdId.value = prevStdId; return }
  const hasData = samples.value.some(s => s.itemResults.some((r: any) => r.result !== '' || (r.actualValue !== '' && r.actualValue !== null && r.actualValue !== undefined) || r.defectDescription))
  if (hasData) {
    try {
      await ElMessageBox.confirm('切换检验标准将按新标准重新生成检验项目，已录入的结果会被清空。是否继续？', '切换检验标准', { type: 'warning', confirmButtonText: '确定', cancelButtonText: '取消' })
    } catch { selectedStdId.value = prevStdId; return }
  }
  currentStd.value = standards.value.find(s => String(s.id) === String(id)) || null
  prevStdId = id
  samples.value = currentTask.value ? freshSamples(currentTask.value) : []
  activeSampleIndex.value = 0
  sampleView.value = 'single'
}
function addSample() { samples.value.push(buildSample(`S${samples.value.length + 1}`)); activeSampleIndex.value = samples.value.length - 1 }
function removeSample(i: number) {
  if (samples.value.length <= 1) { ElMessage.warning('至少保留一个样本'); return }
  samples.value.splice(i, 1)
  samples.value.forEach((s, j) => s.sampleNo = `S${j + 1}`)
  if (activeSampleIndex.value >= samples.value.length) activeSampleIndex.value = samples.value.length - 1
}
function setSampleCount(n: number) {
  if (detailCompleted.value) return
  const target = Math.max(1, Math.min(30, Number(n) || 1))
  const cur = samples.value.length
  if (target > cur) { for (let k = cur; k < target; k++) samples.value.push(buildSample(`S${k + 1}`)) }
  else if (target < cur) samples.value.splice(target)
  if (activeSampleIndex.value >= samples.value.length) activeSampleIndex.value = samples.value.length - 1
}
function sampleResult(s: any) {
  if (!s?.itemResults?.length) return 'pending'
  if (!s.itemResults.every((r: any) => r.result !== '')) return 'pending'
  return s.itemResults.every((r: any) => r.result === 'pass') ? 'pass' : 'fail'
}
const sampleDoneCount = computed(() => samples.value.filter(s => sampleResult(s) !== 'pending').length)
const sampleTag = (s: any): any => { const r = sampleResult(s); return r === 'pending' ? 'warning' : r === 'pass' ? 'success' : 'danger' }
const sampleText = (s: any) => { const r = sampleResult(s); return r === 'pending' ? '待完成' : r === 'pass' ? '合格' : '不合格' }
const cellAt = (i: number, idx: number): any => samples.value[i]?.itemResults?.[idx] || null
const matrixRows = computed(() => {
  const rows: any[] = [{ isSnRow: true, itemIndex: -1, itemName: '样本 SN（选填）', itemType: 'sn', standardValue: '—' }]
  ;(samples.value[0]?.itemResults || []).forEach((r: any, idx: number) => rows.push({ itemIndex: idx, itemName: r.itemName, itemType: r.itemType, standardValue: r.standardValue }))
  return rows
})
function onQualitativeChange(row: any) { row.result = (row.actualValue === 'pass' || row.actualValue === 'fail') ? row.actualValue : '' }
function onQuantitativeChange(row: any) {
  const v = row.actualValue
  if (v === '' || v === null || v === undefined) { row.result = ''; return }
  const num = Number(v)
  if (Number.isNaN(num)) { row.result = ''; return }
  const mn = (row.min === null || row.min === undefined) ? Number.NEGATIVE_INFINITY : Number(row.min)
  const mx = (row.max === null || row.max === undefined) ? Number.POSITIVE_INFINITY : Number(row.max)
  row.result = (num >= mn && num <= mx) ? 'pass' : 'fail'
}
function clearItemResult(row: any) { row.actualValue = ''; row.result = ''; row.defectDescription = '' }
const rangeText = (row: any) => fmtRange({ itemType: 'quantitative', min: row.min, max: row.max, unit: row.unit })
const overallResult = computed(() => {
  if (!samples.value.length) return 'pending'
  const rs = samples.value.map(sampleResult)
  if (rs.some(r => r === 'pending')) return 'pending'
  return rs.every(r => r === 'pass') ? 'pass' : 'fail'
})
async function saveDraft() {
  if (!currentTask.value) return
  const patch: any = {
    samples: JSON.parse(JSON.stringify(samples.value)),
    standardCode: currentStd.value?.code || '',
    reportStatus: 'draft', result: '',
  }
  if (currentTask.value.status === 'pending') patch.status = 'inspecting'
  await updateById('ipqcTask', currentTask.value.id, patch)
  await load()
  ElMessage.success(`草稿已保存（共 ${samples.value.length} 个样本），可继续填写或稍后再来`)
}
async function submitReport() {
  if (!currentTask.value) return
  if (overallResult.value === 'pending') {
    const left = samples.value.filter(s => sampleResult(s) === 'pending').map(s => s.sampleNo)
    ElMessage.warning(`还有 ${left.length} 个样本未完成录入（${left.slice(0, 5).join('、')}${left.length > 5 ? ' 等' : ''}），请完成全部样本后再提交报告`)
    return
  }
  await updateById('ipqcTask', currentTask.value.id, {
    samples: JSON.parse(JSON.stringify(samples.value)),
    standardCode: currentStd.value?.code || '',
    status: 'completed', result: overallResult.value, reportStatus: 'submitted',
  })
  await load()
  ElMessage.success('检验报告已提交，后续仅可查看，不允许变更')
  detailVisible.value = false
}

onMounted(async () => {
  await load()
  // 从「前工序批次 → 检验单号」跳转过来：按批次定位关联检验单并自动过滤
  const refId = route.query.refId
  if (refId !== undefined && refId !== null && refId !== '') {
    const task = tasks.value.find(t => String(t.refId) === String(refId))
    if (task) {
      query.keyword = task.taskNo
      ElMessage.info(`已定位批次「${task.batchNo}」的过程检验单：${task.taskNo}`)
    } else {
      ElMessage.warning('该批次暂无关联的过程检验单')
    }
  }
})
</script>

<style scoped>
.actionbar { display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; }
.action-hint { font-size: var(--fs-xs); color: var(--steel-500); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 330px; }
.dim { color: var(--steel-400); }
</style>

<style>
/* 弹窗 teleport 到 body，样式用 ipqc- 前缀全局定义 */
.ipqc-desc { margin-bottom: 2px; }
.ipqc-std-bar { display: flex; align-items: center; gap: 10px; margin: 14px 0 4px; padding: 10px 12px; background: var(--steel-50); border: 1px solid var(--steel-100); border-radius: var(--r-sm); flex-wrap: nowrap; }
.ipqc-std-bar-label { font-weight: 600; color: var(--steel-700); flex-shrink: 0; font-size: var(--fs-sm); }
.ipqc-std-bar-tip { font-size: var(--fs-xs); color: var(--steel-500); line-height: 1.5; }
.ipqc-sample-toolbar { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; flex-wrap: nowrap; }
.ipqc-sample-title { font-weight: 600; color: var(--steel-700); font-size: var(--fs-sm); }
.ipqc-dim { font-size: var(--fs-xs); color: var(--steel-500); }
.ipqc-sample-toolbar-right { margin-left: auto; display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; }
.ipqc-sample-tabs { display: flex; gap: 8px; flex-wrap: nowrap; overflow-x: auto; margin-bottom: 10px; padding-bottom: 2px; }
.ipqc-sample-tab { display: flex; align-items: center; gap: 6px; padding: 6px 12px; border: 1px solid var(--steel-200); border-radius: var(--r-sm); cursor: pointer; flex-shrink: 0; transition: all .15s; background: #fff; }
.ipqc-sample-tab:hover { border-color: var(--brand-500); }
.ipqc-sample-tab.active { border-color: var(--brand-500); background: var(--brand-50); }
.ipqc-sample-tab span { font-weight: 600; font-size: var(--fs-sm); color: var(--steel-700); }
.ipqc-sample-tab-close { margin-left: 4px; color: var(--steel-400); cursor: pointer; }
.ipqc-sample-tab-close:hover { color: var(--danger); }
.ipqc-sn-bar { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; padding: 8px 12px; background: var(--steel-50); border: 1px solid var(--steel-100); border-radius: var(--r-sm); flex-wrap: nowrap; }
.ipqc-sn-bar-label { font-weight: 600; color: var(--steel-700); white-space: nowrap; font-size: var(--fs-sm); }
.ipqc-sn-bar-value { color: var(--steel-800); font-family: var(--font-mono); }
.ipqc-matrix-wrap { margin-bottom: 14px; }
.ipqc-matrix-head { display: flex; align-items: center; gap: 6px; justify-content: center; }
.ipqc-matrix-cell { display: flex; align-items: center; gap: 6px; min-height: 30px; }
.ipqc-matrix-cell .ipqc-matrix-input { flex: 1; min-width: 0; }
.ipqc-matrix-cell.is-fail .el-input__wrapper { box-shadow: 0 0 0 1px var(--danger) inset; }
.ipqc-range-tip.danger { font-size: var(--fs-xs); color: var(--danger); margin-top: 3px; }
.ipqc-overall { margin-top: 14px; padding: 12px 16px; background: var(--steel-50); border: 1px solid var(--steel-100); border-radius: var(--r-sm); display: flex; align-items: center; gap: 8px; }
.ipqc-overall-label { font-weight: 600; color: var(--steel-700); }
.ipqc-readonly-tip { margin-top: 14px; padding: 10px 12px; background: var(--accent-50); border: 1px solid var(--accent-100); color: var(--accent-700); border-radius: var(--r-sm); display: flex; align-items: center; gap: 6px; font-size: var(--fs-sm); }
</style>
