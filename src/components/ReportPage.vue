<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">{{ title }}</h1>
        <div class="page-desc">{{ description }}</div>
      </div>
      <div class="page-actions">
        <el-button :icon="Download" @click="exportData">导出 CSV</el-button>
        <el-button v-if="createFields" type="primary" :icon="Plus" @click="openCreate">录入记录</el-button>
      </div>
    </div>

    <div class="notice-bar"><el-icon><InfoFilled /></el-icon><div>报表数据<b>来自扫码/业务操作记录</b>，不支持手工伪造；可按时间、工单/条码、物料组合查询并导出。</div></div>

    <div class="filter-bar">
      <el-form :model="query" @submit.prevent="handleSearch">
        <el-form-item v-for="f in searchFields" :key="f.prop" :label="f.label">
          <el-select v-if="f.type === 'select'" v-model="query[f.prop]" clearable filterable style="width: 155px">
            <el-option v-for="o in f.options || []" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
          <el-date-picker v-else-if="f.type === 'daterange'" v-model="query[f.prop]" type="daterange" value-format="YYYY-MM-DD" start-placeholder="开始" end-placeholder="结束" style="width: 215px" />
          <el-input v-else v-model="query[f.prop]" clearable :placeholder="`搜索${f.label}`" style="width: 165px" @keyup.enter="handleSearch" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="table-panel">
      <div class="table-toolbar">
        <div class="table-toolbar-title">{{ title }} <small>共 {{ total }} 条 · 当前页 {{ allRows.length }} 条</small></div>
        <span class="text-muted" style="font-size: 11px">来源：{{ resource }}</span>
      </div>
      <el-table :data="allRows" v-loading="loading" stripe border style="width: 100%" max-height="640">
        <el-table-column type="index" label="#" width="46" align="center" />
        <el-table-column
          v-for="c in columns" :key="c.prop" :prop="c.prop" :label="c.label"
          :width="c.width" :min-width="c.minWidth" show-overflow-tooltip
        >
          <template #default="{ row }">
            <StatusTag v-if="c.type === 'status'" :value="row[c.prop]" />
            <span v-else-if="c.type === 'mono'" class="text-mono" style="font-size: 11px">{{ row[c.prop] || '—' }}</span>
            <span v-else-if="c.type === 'ref'" class="text-muted">{{ refText(c, row[c.prop]) }}</span>
            <span v-else>{{ row[c.prop] || '—' }}</span>
          </template>
        </el-table-column>
        <template #empty><div class="empty-hint"><strong>暂无记录</strong>调整筛选条件或执行扫码作业</div></template>
      </el-table>
      <div class="pagination-wrap">
        <el-pagination v-model:current-page="query.page" v-model:page-size="query.pageSize" :total="total"
          :page-sizes="[10,20,50,100]" layout="total, sizes, prev, pager, next, jumper" @size-change="load" @current-change="load" />
      </div>
    </div>

    <el-dialog v-model="createDialog" :title="`录入${title}`" width="560px" append-to-body>
      <el-form :model="form" label-width="110px">
        <el-form-item v-for="f in createFields" :key="f.prop" :label="f.label" :required="f.required">
          <el-select v-if="f.type === 'select'" v-model="form[f.prop]" filterable clearable style="width: 100%">
            <el-option v-for="o in f.options || []" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
          <el-input-number v-else-if="f.type === 'number'" v-model="form[f.prop]" :min="0" :controls="false" style="width: 100%" />
          <el-input v-else v-model="form[f.prop]" :placeholder="`请输入${f.label}`" />
        </el-form-item>
      </el-form>
      <template #footer><el-button @click="createDialog = false">取消</el-button><el-button type="primary" @click="submitCreate">保存</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Plus, Search, Refresh, Download, InfoFilled } from '@element-plus/icons-vue'
import StatusTag from './StatusTag.vue'
import { list, all } from '@/api'
import { refLabel } from '@/mock/db'
import { exportCSV } from '@/utils'
import type { ApiResult, Entity } from '@/types'

export interface ReportColumn { prop: string; label: string; width?: string | number; minWidth?: string | number; type?: 'text' | 'mono' | 'status' | 'ref'; refResource?: string }
export interface ReportField { prop: string; label: string; type?: 'input' | 'select' | 'daterange' | 'number'; options?: Array<{ label: string; value: any }>; required?: boolean }

const props = defineProps<{
  title: string
  description: string
  resource: string
  columns: ReportColumn[]
  searchFields: ReportField[]
  createFields?: ReportField[]
  onSubmit?: (payload: Entity) => Promise<ApiResult<any>>
}>()

const rows = ref<Entity[]>([])
const allRows = ref<Entity[]>([])
const total = ref(0)
const loading = ref(false)
const createDialog = ref(false)
const query = reactive<Record<string, any>>({ page: 1, pageSize: 10 })
const form = reactive<Entity>({})

function refText(c: ReportColumn, value: any) { return c.refResource ? refLabel(c.refResource, value) : value }

async function load() {
  loading.value = true
  try {
    // 日期区间转为字符串包含匹配
    const params: Record<string, any> = {}
    for (const [k, v] of Object.entries(query)) {
      if (Array.isArray(v) && v.length === 2 && typeof v[0] === 'string' && v[0].includes('-')) {
        params[k] = [v[0] + ' 00:00', v[1] + ' 23:59']
      } else params[k] = v
    }
    const res = await list(props.resource, params)
    if (res.code === 200) { rows.value = res.data.list; allRows.value = res.data.list; total.value = res.data.total }
  } finally { loading.value = false }
}
function handleSearch() { query.page = 1; load() }
function handleReset() {
  Object.keys(query).forEach(k => { if (!['page', 'pageSize'].includes(k)) query[k] = '' })
  query.page = 1; load()
}
async function exportData() {
  const res = await all(props.resource)
  if (res.code !== 200) return
  exportCSV(props.title, props.columns.map(c => ({ label: c.label, prop: c.prop })), res.data)
  ElMessage.success(`已导出 ${res.data.length} 条记录`)
}
function openCreate() {
  Object.keys(form).forEach(k => delete form[k])
  props.createFields?.forEach(f => { form[f.prop] = f.type === 'number' ? 0 : '' })
  createDialog.value = true
}
async function submitCreate() {
  if (!props.onSubmit) return
  const res = await props.onSubmit({ ...form })
  if (res.code === 200) { ElMessage.success(res.message); createDialog.value = false; load() }
  else ElMessage.error(res.message)
}
onMounted(load)
</script>
