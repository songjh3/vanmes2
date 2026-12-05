<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">{{ config.title }}</h1>
        <div class="page-desc" v-if="config.description">{{ config.description }}</div>
      </div>
      <div class="page-actions">
        <slot name="head-actions" />
        <el-button v-if="!config.readonly" type="primary" :icon="Plus" @click="openCreate">新增</el-button>
      </div>
    </div>

    <slot name="notice" />

    <div class="filter-bar" v-if="config.search?.length">
      <el-form :model="query" @submit.prevent="handleSearch">
        <el-form-item v-for="f in config.search" :key="f.prop" :label="f.label">
          <el-select
            v-if="f.type === 'select'"
            v-model="query[f.prop]" clearable filterable :placeholder="`全部${f.label}`"
            style="width: 150px"
          >
            <el-option v-for="o in resolvedOptions(f)" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
          <el-date-picker
            v-else-if="f.type === 'daterange'"
            v-model="query[f.prop]" type="daterange" value-format="YYYY-MM-DD"
            start-placeholder="开始" end-placeholder="结束" style="width: 220px"
          />
          <el-input
            v-else
            v-model="query[f.prop]" clearable :placeholder="`搜索${f.label}`"
            style="width: 165px" @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="table-panel">
      <div class="table-toolbar">
        <div class="table-toolbar-title">
          {{ config.title }} <small>共 {{ total }} 条记录</small>
        </div>
        <div class="flex gap-2 items-center">
          <slot name="toolbar" :selected="selectedRows" />
          <el-button v-if="!config.readonly && selectedRows.length" type="danger" plain :icon="Delete" @click="batchDelete">
            批量删除 ({{ selectedRows.length }})
          </el-button>
          <el-tooltip content="刷新数据"><el-button link :icon="Refresh" @click="load" /></el-tooltip>
        </div>
      </div>

      <el-table
        :data="rows" v-loading="loading" stripe border
        @selection-change="v => selectedRows = v"
        :default-sort="config.defaultSort"
        style="width: 100%"
        :row-class-name="config.rowClassName"
      >
        <el-table-column v-if="!config.readonly" type="selection" width="42" align="center" />
        <el-table-column v-if="config.showIndex !== false" type="index" label="#" width="46" align="center" />
        <el-table-column
          v-for="col in config.columns" :key="col.prop"
          :prop="col.prop" :label="col.label" :width="col.width"
          :min-width="col.minWidth" :align="col.align"
          :sortable="col.sortable ? 'custom' : false"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            <slot :name="`cell-${col.prop}`" :row="row" :value="row[col.prop]">
              <StatusTag v-if="col.type === 'status'" :value="row[col.prop]" />
              <span v-else-if="col.type === 'ref'" class="text-muted">{{ refText(col, row[col.prop]) }}</span>
              <span v-else-if="col.type === 'num'" class="num">{{ row[col.prop] ?? '—' }}</span>
              <span v-else-if="col.type === 'options'" :style="optionStyle(col, row[col.prop])">{{ optionLabel(col, row[col.prop]) }}</span>
              <span v-else-if="col.type === 'date'" class="text-muted">{{ row[col.prop] || '—' }}</span>
              <span v-else>{{ row[col.prop] ?? '—' }}</span>
            </slot>
          </template>
        </el-table-column>
        <el-table-column v-if="!config.hideActions" label="操作" :width="config.actionWidth || 130" fixed="right" align="center">
          <template #default="{ row }">
            <slot name="row-actions" :row="row" :reload="load">
              <el-button v-if="!config.readonly" link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
              <el-button v-if="!config.readonly" link type="danger" size="small" @click="removeOne(row)">删除</el-button>
              <span v-if="config.readonly" class="text-muted">—</span>
            </slot>
          </template>
        </el-table-column>
        <template #empty>
          <div class="empty-hint"><strong>暂无数据</strong>调整筛选条件或点击「新增」开始</div>
        </template>
      </el-table>

      <div class="pagination-wrap">
        <el-pagination
          v-model:current-page="query.page" v-model:page-size="query.pageSize"
          :page-sizes="[10, 20, 50, 100]" :total="total" layout="total, sizes, prev, pager, next, jumper"
          @size-change="load" @current-change="load"
        />
      </div>
    </div>

    <el-dialog
      v-model="dialogVisible" :title="dialogTitle" width="620px"
      destroy-on-close append-to-body
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="110px">
        <el-row :gutter="16">
          <el-col v-for="f in config.form" :key="f.prop" :span="f.span || 24">
            <el-form-item :label="f.label" :prop="f.prop">
              <el-select
                v-if="f.type === 'select'" v-model="form[f.prop]" filterable clearable
                :placeholder="f.placeholder || `请选择${f.label}`" style="width: 100%"
                :disabled="f.disabled || (isEdit && f.disabledInEdit)"
              >
                <el-option v-for="o in resolvedOptions(f)" :key="o.value" :label="o.label" :value="o.value" />
              </el-select>
              <el-input-number
                v-else-if="f.type === 'number'" v-model="form[f.prop]"
                :min="f.min ?? 0" :max="f.max" :controls="false"
                style="width: 100%" :disabled="f.disabled || (isEdit && f.disabledInEdit)"
              />
              <el-input
                v-else-if="f.type === 'textarea'" v-model="form[f.prop]" type="textarea"
                :rows="3" :placeholder="f.placeholder || ''" :disabled="f.disabled"
              />
              <el-switch v-else-if="f.type === 'switch'" v-model="form[f.prop]" active-value="1" inactive-value="0" />
              <el-date-picker
                v-else-if="f.type === 'date' || f.type === 'datetime'"
                v-model="form[f.prop]" :type="f.type === 'date' ? 'date' : 'datetime'"
                :value-format="f.type === 'date' ? 'YYYY-MM-DD' : 'YYYY-MM-DD HH:mm'"
                style="width: 100%" :disabled="f.disabled"
              />
              <el-input v-else v-model="form[f.prop]" :placeholder="f.placeholder || `请输入${f.label}`" :disabled="f.disabled || (isEdit && f.disabledInEdit)" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance } from 'element-plus'
import { Plus, Search, Refresh, Delete } from '@element-plus/icons-vue'
import StatusTag from './StatusTag.vue'
import { list as apiList, all as apiAll, create as apiCreate, updateById, removeById, removeBatch as apiRemoveBatch } from '@/api'
import { refLabel } from '@/mock/db'
import type { Option, Entity } from '@/types'

export interface CrudColumn {
  prop: string
  label: string
  width?: string | number
  minWidth?: string | number
  align?: 'left' | 'center' | 'right'
  type?: 'text' | 'status' | 'ref' | 'num' | 'date' | 'options'
  refResource?: string
  refField?: string
  options?: Option[]
  sortable?: boolean
}

export interface CrudField {
  prop: string
  label: string
  type?: 'input' | 'select' | 'number' | 'textarea' | 'switch' | 'date' | 'datetime'
  options?: Option[] | string
  refResource?: string
  refField?: string
  required?: boolean
  span?: number
  placeholder?: string
  min?: number
  max?: number
  disabled?: boolean
  disabledInEdit?: boolean
  defaultValue?: any
}

export interface CrudConfig {
  title: string
  description?: string
  resource: string
  columns: CrudColumn[]
  search?: Array<CrudField & { type?: 'input' | 'select' | 'daterange' }>
  form: CrudField[]
  defaultForm?: Record<string, any>
  readonly?: boolean
  hideActions?: boolean
  showIndex?: boolean
  actionWidth?: number
  pageSize?: number
  defaultSort?: { prop: string; order: 'ascending' | 'descending' }
  rowClassName?: ({ row }: { row: Entity }) => string
  transform?: (form: any, isEdit: boolean) => any
}

const props = defineProps<{ config: CrudConfig }>()
const emit = defineEmits<{ (e: 'loaded', rows: Entity[]): void }>()

const rows = ref<Entity[]>([])
const total = ref(0)
const loading = ref(false)
const saving = ref(false)
const selectedRows = ref<Entity[]>([])
const query = reactive<Record<string, any>>({ page: 1, pageSize: 10 })
const dialogVisible = ref(false)
const dialogTitle = ref('')
const isEdit = ref(false)
const form = reactive<Record<string, any>>({})
const formRef = ref<FormInstance>()
const optionCache = reactive<Record<string, Option[]>>({})
const rules = computed(() => {
  const r: Record<string, any[]> = {}
  props.config.form.forEach(f => {
    if (f.required) r[f.prop] = [{ required: true, message: `请输入${f.label}`, trigger: 'blur' }]
  })
  return r
})

function resolvedOptions(f: any): Option[] {
  if (typeof f.options === 'string') return optionCache[f.options] || []
  if (f.options) return f.options
  if (f.refResource) return optionCache[`${f.refResource}:${f.refField || 'name'}`] || []
  return optionCache[f.prop] || []
}

async function loadOptions() {
  const refs = new Set<string>()
  const collect = (fields: any[] = []) => fields.forEach(f => {
    if (typeof f.options === 'string') refs.add(f.options)
    else if (f.refResource) refs.add(`${f.refResource}:${f.refField || 'name'}`)
  })
  collect(props.config.form)
  collect(props.config.search)
  props.config.columns.forEach(c => {
    if (c.refResource) refs.add(`${c.refResource}:${c.refField || 'name'}`)
    if (typeof c.options === 'string') refs.add(c.options)
  })
  for (const key of refs) {
    if (optionCache[key]) continue
    const [resource, field = 'name'] = key.split(':')
    const res = await apiAll(resource)
    if (res.code === 200) {
      optionCache[key] = res.data.map(r => ({ label: r[field] ?? r.name ?? r.code, value: r.id }))
    }
  }
}

async function load() {
  loading.value = true
  try {
    const res = await apiList(props.config.resource, { ...query })
    if (res.code === 200) {
      rows.value = res.data.list
      total.value = res.data.total
      emit('loaded', rows.value)
    }
  } finally { loading.value = false }
}

function handleSearch() { query.page = 1; load() }
function handleReset() {
  Object.keys(query).forEach(k => { if (!['page', 'pageSize'].includes(k)) query[k] = '' })
  query.page = 1
  load()
}

function resetForm() {
  Object.keys(form).forEach(k => delete form[k])
  props.config.form.forEach(f => { form[f.prop] = f.defaultValue ?? (f.type === 'number' ? 0 : '') })
  Object.assign(form, props.config.defaultForm || {})
}

function openCreate() {
  isEdit.value = false
  dialogTitle.value = `新增${props.config.title}`
  resetForm()
  dialogVisible.value = true
  nextTick(() => formRef.value?.clearValidate())
}

async function openEdit(row: Entity) {
  isEdit.value = true
  dialogTitle.value = `编辑${props.config.title}`
  resetForm()
  Object.assign(form, row)
  dialogVisible.value = true
  nextTick(() => formRef.value?.clearValidate())
}

async function submit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    const payload = props.config.transform ? props.config.transform({ ...form }, isEdit.value) : { ...form }
    let res
    if (isEdit.value) res = await updateById(props.config.resource, form.id, payload)
    else res = await apiCreate(props.config.resource, payload)
    if (res.code !== 200) { ElMessage.error(res.message); return }
    ElMessage.success(isEdit.value ? '保存成功' : '新增成功')
    dialogVisible.value = false
    load()
  } finally { saving.value = false }
}

async function removeOne(row: Entity) {
  try {
    await ElMessageBox.confirm(`确认删除「${row.name || row.code || row.planNo || row.id}」吗？`, '删除确认', { type: 'warning' })
    const res = await removeById(props.config.resource, row.id)
    if (res.code === 200) { ElMessage.success('删除成功'); load() }
    else ElMessage.error(res.message)
  } catch { /* cancelled */ }
}

async function batchDelete() {
  try {
    await ElMessageBox.confirm(`确认删除选中的 ${selectedRows.value.length} 条记录吗？`, '批量删除', { type: 'warning' })
    const res = await apiRemoveBatch(props.config.resource, selectedRows.value.map(r => r.id))
    ElMessage.success(res.message)
    selectedRows.value = []
    load()
  } catch { /* cancelled */ }
}

function refText(col: CrudColumn, value: any) {
  if (!col.refResource) return value ?? '—'
  return refLabel(col.refResource, value, col.refField || 'name')
}
function optionLabel(col: CrudColumn, value: any) {
  const o = col.options?.find(x => String(x.value) === String(value))
  return o?.label ?? value ?? '—'
}
function optionStyle(col: CrudColumn, value: any) {
  const o = col.options?.find(x => String(x.value) === String(value))
  const t = o?.type
  return t === 'success' ? { color: 'var(--success)' } : t === 'danger' ? { color: 'var(--danger)' } : t === 'warning' ? { color: 'var(--warning)' } : {}
}

watch(() => props.config.resource, () => { query.page = 1; load() }, { immediate: false })
onMounted(async () => { query.pageSize = props.config.pageSize || 10; await loadOptions(); load() })
defineExpose({ load, rows, query })
</script>
