<template>
  <div class="page">
    <div class="notice-bar">
      <el-icon><InfoFilled /></el-icon>
      <div>生产检测记录<b>来自检测配置与实际检测结果</b>，按物料、检测项、工站查询；参考范围列显示检测配置设定的最小/最大值，实测值在范围内判定合格。</div>
    </div>

    <div class="filter-bar">
      <el-form :model="query" @submit.prevent="handleSearch">
        <el-form-item label="物料">
          <el-select v-model="query.materialId" clearable filterable placeholder="全部物料" style="width: 180px">
            <el-option v-for="m in materials" :key="m.id" :label="`${m.code} ${m.name}`" :value="m.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="检测项">
          <el-select v-model="query.checkItem" clearable filterable placeholder="全部检测项" style="width: 150px">
            <el-option v-for="i in checkItems" :key="i" :label="i" :value="i" />
          </el-select>
        </el-form-item>
        <el-form-item label="时间范围">
          <el-date-picker v-model="query.inspectTime" type="daterange" value-format="YYYY-MM-DD" start-placeholder="开始" end-placeholder="结束" style="width: 215px" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
          <span class="filter-btn-sep"></span>
          <el-button :icon="Download" @click="exportData">导出 CSV</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="table-panel">
      <div class="table-toolbar">
        <div class="table-toolbar-title">生产检测记录 <small>共 {{ total }} 条 · 当前页 {{ rows.length }} 条</small></div>
        <span class="text-muted" style="font-size: 11px">来源：inspectionRecord</span>
      </div>
      <el-table :data="rows" v-loading="loading" stripe border style="width: 100%" max-height="640">
        <el-table-column type="index" label="#" width="46" align="center" />
        <el-table-column prop="barcode" label="SN 条码" width="200" show-overflow-tooltip>
          <template #default="{ row }"><span class="text-mono" style="font-size: 11px; white-space: nowrap">{{ row.barcode || '—' }}</span></template>
        </el-table-column>
        <el-table-column prop="materialName" label="物料" minWidth="170" show-overflow-tooltip />
        <el-table-column prop="checkItem" label="检测项" width="110" />
        <el-table-column label="参考范围" width="150" align="center">
          <template #default="{ row }">
            <span v-if="row.minValue !== 0 || row.maxValue !== 0" class="text-muted" style="font-size: 11px">
              {{ row.minValue }} ~ {{ row.maxValue }}{{ row.unit ? ' ' + row.unit : '' }}
            </span>
            <span v-else class="text-muted" style="font-size: 11px">定性检测</span>
          </template>
        </el-table-column>
        <el-table-column prop="measuredValue" label="实测值" width="100" align="right">
          <template #default="{ row }">
            <span v-if="row.measuredValue !== '' && row.measuredValue !== null" class="num">{{ row.measuredValue }}{{ row.unit ? ' ' + row.unit : '' }}</span>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column prop="result" label="判定结果" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.result === '合格' ? 'success' : 'danger'" size="small" effect="plain">{{ row.result }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="工站" minWidth="240" show-overflow-tooltip>
          <template #default="{ row }">{{ stationPath(row.stationId) }}</template>
        </el-table-column>
        <el-table-column prop="operator" label="检测人" width="90" />
        <el-table-column prop="inspectTime" label="检测时间" width="145" />
        <template #empty><div class="empty-hint"><strong>暂无记录</strong>调整筛选条件或执行检测作业</div></template>
      </el-table>
      <div class="pagination-wrap">
        <el-pagination v-model:current-page="query.page" v-model:page-size="query.pageSize" :total="total"
          :page-sizes="[10,20,50,100]" layout="total, sizes, prev, pager, next, jumper" @size-change="load" @current-change="load" />
      </div>
    </div>

  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Search, Refresh, Download, InfoFilled } from '@element-plus/icons-vue'
import { list, all } from '@/api'
import { exportCSV } from '@/utils'
import type { Entity } from '@/types'

const materials = ref<Entity[]>([])
const rows = ref<Entity[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive<Record<string, any>>({ page: 1, pageSize: 10 })

const checkItems = ['卤检1', '卤检2', '外观检测', '检大漏', '抽真空', '冷媒充注', '安规检测', '商检']

/** 由工站 ID 反查完整归属路径：工厂/车间/产线/工站 */
function stationPath(stationId: any): string {
  if (!stationId) return '—'
  const station = all_stations.value.find(s => Number(s.id) === Number(stationId))
  if (!station) return '—'
  const line = all_lines.value.find(l => Number(l.id) === Number(station.lineId))
  if (!line) return station.name || '—'
  const workshop = all_workshops.value.find(w => Number(w.id) === Number(line.workshopId))
  if (!workshop) return line.name + ' / ' + (station.name || '—')
  const factory = all_factories.value.find(f => Number(f.id) === Number(workshop.factoryId))
  const fName = factory ? factory.name : '—'
  return `${fName} / ${workshop.name} / ${line.name} / ${station.name || '—'}`
}

const all_stations = ref<Entity[]>([])
const all_lines = ref<Entity[]>([])
const all_workshops = ref<Entity[]>([])
const all_factories = ref<Entity[]>([])

async function load() {
  loading.value = true
  try {
    const params: Record<string, any> = {}
    for (const [k, v] of Object.entries(query)) {
      if (Array.isArray(v) && v.length === 2 && typeof v[0] === 'string' && v[0].includes('-')) {
        params[k] = [v[0] + ' 00:00', v[1] + ' 23:59']
      } else params[k] = v
    }
    const res = await list('inspectionRecord', params)
    if (res.code === 200) { rows.value = res.data.list; total.value = res.data.total }
  } finally { loading.value = false }
}
function handleSearch() { query.page = 1; load() }
function handleReset() {
  Object.keys(query).forEach(k => { if (!['page', 'pageSize'].includes(k)) query[k] = '' })
  query.page = 1; load()
}
async function exportData() {
  const res = await all('inspectionRecord')
  if (res.code !== 200) return
  const exportRows = res.data.map((r: Entity) => ({ ...r, stationPath: stationPath(r.stationId) }))
  exportCSV('生产检测记录', [
    { label: 'SN 条码', prop: 'barcode' },
    { label: '物料', prop: 'materialName' },
    { label: '检测项', prop: 'checkItem' },
    { label: '最小值', prop: 'minValue' },
    { label: '最大值', prop: 'maxValue' },
    { label: '单位', prop: 'unit' },
    { label: '实测值', prop: 'measuredValue' },
    { label: '判定结果', prop: 'result' },
    { label: '工站', prop: 'stationPath' },
    { label: '检测人', prop: 'operator' },
    { label: '检测时间', prop: 'inspectTime' },
    { label: '备注', prop: 'remark' },
  ], exportRows)
  ElMessage.success(`已导出 ${res.data.length} 条记录`)
}
onMounted(async () => {
  const [matRes, stRes, lnRes, wsRes, fcRes] = await Promise.all([
    all('material'), all('station'), all('line'), all('workshop'), all('factory'),
  ])
  materials.value = matRes.data
  all_stations.value = stRes.data
  all_lines.value = lnRes.data
  all_workshops.value = wsRes.data
  all_factories.value = fcRes.data
  load()
})
</script>
