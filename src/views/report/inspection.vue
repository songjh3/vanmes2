<template>
  <div class="page">
    <div class="notice-bar">
      <el-icon><InfoFilled /></el-icon>
      <div>生产检测记录<b>一个 SN 条码对应一条记录</b>，点击「检测记录」查看该 SN 的所有检测项目明细；任一项不合格则 SN 判定不合格。支持按 SN 条码搜索。</div>
    </div>

    <div class="filter-bar">
      <el-form :model="query" @submit.prevent="handleSearch">
        <el-form-item label="SN 条码">
          <el-input v-model="query.barcode" clearable placeholder="输入 SN 条码搜索" style="width: 200px" @keyup.enter="handleSearch" />
        </el-form-item>
        <el-form-item label="物料">
          <el-select v-model="query.materialId" clearable filterable placeholder="全部物料" style="width: 180px">
            <el-option v-for="m in materials" :key="m.id" :label="`${m.code} ${m.name}`" :value="m.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="判定结果">
          <el-select v-model="query.result" clearable placeholder="全部" style="width: 120px">
            <el-option label="合格" value="合格" />
            <el-option label="不合格" value="不合格" />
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
        <span class="text-muted" style="font-size: 11px">来源：inspectionRecord（按 SN 聚合）</span>
      </div>
      <el-table :data="rows" v-loading="loading" stripe border style="width: 100%" max-height="640">
        <el-table-column type="index" label="#" width="46" align="center" />
        <el-table-column prop="barcode" label="SN 条码" width="200" show-overflow-tooltip>
          <template #default="{ row }"><span class="text-mono" style="font-size: 11px; white-space: nowrap">{{ row.barcode }}</span></template>
        </el-table-column>
        <el-table-column prop="materialName" label="物料" minWidth="170" show-overflow-tooltip />
        <el-table-column prop="itemCount" label="检测项数" width="90" align="center" />
        <el-table-column prop="failCount" label="不合格项" width="90" align="center">
          <template #default="{ row }">
            <span :class="{ 'text-danger': row.failCount > 0, 'text-success': row.failCount === 0 }">{{ row.failCount }}</span>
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
        <el-table-column label="操作" width="100" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openDetail(row)">检测记录</el-button>
          </template>
        </el-table-column>
        <template #empty><div class="empty-hint"><strong>暂无记录</strong>调整筛选条件或执行检测作业</div></template>
      </el-table>
      <div class="pagination-wrap">
        <el-pagination v-model:current-page="query.page" v-model:page-size="query.pageSize" :total="total"
          :page-sizes="[10,20,50,100]" layout="total, sizes, prev, pager, next, jumper" @size-change="load" @current-change="load" />
      </div>
    </div>

    <!-- 检测项目明细弹窗 -->
    <el-dialog v-model="detailVisible" title="检测项目明细" width="720px" append-to-body>
      <template v-if="current">
        <div class="notice-bar" style="margin-bottom: 12px">
          <el-icon><InfoFilled /></el-icon>
          <div>
            SN <b class="mono">{{ current.barcode }}</b> · {{ current.materialName }} · 共 {{ current.items.length }} 项检测，
            <b :class="current.result === '合格' ? 'text-success' : 'text-danger'">{{ current.result }}</b>
            （{{ current.failCount > 0 ? current.failCount + ' 项不合格' : '全部合格' }}）
          </div>
        </div>
        <el-table :data="current.items" border size="small" style="width: 100%">
          <el-table-column type="index" label="#" width="46" align="center" />
          <el-table-column prop="checkItem" label="检测项" width="110" />
          <el-table-column label="参考范围" width="150" align="center">
            <template #default="{ row: item }">
              <span v-if="item.minValue !== 0 || item.maxValue !== 0" class="text-muted" style="font-size: 11px">
                {{ item.minValue }} ~ {{ item.maxValue }}{{ item.unit ? ' ' + item.unit : '' }}
              </span>
              <span v-else class="text-muted" style="font-size: 11px">定性检测</span>
            </template>
          </el-table-column>
          <el-table-column prop="measuredValue" label="实测值" width="110" align="right">
            <template #default="{ row: item }">
              <span v-if="item.measuredValue !== '' && item.measuredValue !== null" class="num">{{ item.measuredValue }}{{ item.unit ? ' ' + item.unit : '' }}</span>
              <span v-else class="text-muted">—</span>
            </template>
          </el-table-column>
          <el-table-column prop="result" label="判定" width="90" align="center">
            <template #default="{ row: item }">
              <el-tag :type="item.result === '合格' ? 'success' : 'danger'" size="small" effect="plain">{{ item.result }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="remark" label="备注" minWidth="120">
            <template #default="{ row: item }">{{ item.remark || '—' }}</template>
          </el-table-column>
        </el-table>
      </template>
      <template #footer>
        <el-button @click="detailVisible = false">关闭</el-button>
      </template>
    </el-dialog>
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
const rows = ref<any[]>([])
const total = ref(0)
const loading = ref(false)
const detailVisible = ref(false)
const current = ref<any>(null)
const query = reactive<Record<string, any>>({ page: 1, pageSize: 10 })

const all_stations = ref<Entity[]>([])
const all_lines = ref<Entity[]>([])
const all_workshops = ref<Entity[]>([])
const all_factories = ref<Entity[]>([])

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

/** 将原始检测记录按 SN 条码聚合 */
function aggregateBySN(records: Entity[]): any[] {
  const map = new Map<string, any>()
  for (const r of records) {
    const key = String(r.barcode)
    if (!map.has(key)) {
      map.set(key, {
        barcode: r.barcode, materialId: r.materialId, materialName: r.materialName,
        stationId: r.stationId, operator: r.operator, inspectTime: r.inspectTime,
        items: [],
      })
    }
    const sn = map.get(key)
    sn.items.push(r)
    if (r.result === '不合格') sn.failCount = (sn.failCount || 0) + 1
  }
  const result = [...map.values()].map(sn => {
    sn.itemCount = sn.items.length
    sn.failCount = sn.failCount || 0
    sn.result = sn.failCount > 0 ? '不合格' : '合格'
    return sn
  })
  return result.sort((a, b) => String(b.inspectTime).localeCompare(String(a.inspectTime)))
}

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
    if (res.code === 200) {
      const aggregated = aggregateBySN(res.data.list)
      let filtered = aggregated
      if (query.result) filtered = filtered.filter(r => r.result === query.result)
      if (query.materialId) filtered = filtered.filter(r => Number(r.materialId) === Number(query.materialId))
      rows.value = filtered
      total.value = filtered.length
    }
  } finally { loading.value = false }
}
function handleSearch() { query.page = 1; load() }
function handleReset() {
  Object.keys(query).forEach(k => { if (!['page', 'pageSize'].includes(k)) query[k] = '' })
  query.page = 1; load()
}
function openDetail(row: any) { current.value = row; detailVisible.value = true }
async function exportData() {
  const res = await all('inspectionRecord')
  if (res.code !== 200) return
  const aggregated = aggregateBySN(res.data)
  exportCSV('生产检测记录', [
    { label: 'SN 条码', prop: 'barcode' },
    { label: '物料', prop: 'materialName' },
    { label: '检测项数', prop: 'itemCount' },
    { label: '不合格项', prop: 'failCount' },
    { label: '判定结果', prop: 'result' },
    { label: '工站', prop: 'stationId' },
    { label: '检测人', prop: 'operator' },
    { label: '检测时间', prop: 'inspectTime' },
  ], aggregated.map((r: any) => ({ ...r, stationId: stationPath(r.stationId) })))
  ElMessage.success(`已导出 ${aggregated.length} 条记录`)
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
