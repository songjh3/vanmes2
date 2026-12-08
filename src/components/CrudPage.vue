<template>
  <div class="page">
    <slot name="notice" />

    <div
      class="filter-bar"
      :class="{ 'filter-bar--actions': !config.search?.length }"
      v-if="config.search?.length || !config.readonly || !!slots['head-actions']"
    >
      <el-form :model="query" @submit.prevent="handleSearch">
        <el-form-item v-for="f in config.search" :key="f.prop" :label="f.label">
          <el-select
            v-if="f.type === 'select'"
            v-model="query[f.prop]" clearable filterable :placeholder="`全部${f.label}`"
            style="width: 150px" :multiple="!!f.multiple"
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
        <el-form-item class="filter-actions">
          <template v-if="config.search?.length">
            <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
            <el-button :icon="Refresh" @click="handleReset">重置</el-button>
          </template>
          <span v-if="config.search?.length && hasHeadButtons" class="filter-btn-sep"></span>
          <slot name="head-actions" />
          <el-button v-if="!config.readonly && permOk(config.addPerm)" type="primary" :icon="Plus" @click="openCreate">新增</el-button>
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
          <el-button v-if="!config.readonly && permOk(config.deletePerm) && selectedRows.length" type="danger" plain :icon="Delete" @click="batchDelete">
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
        <el-table-column v-if="!config.readonly && (!config.deletePerm || permOk(config.deletePerm))" type="selection" width="42" align="center" />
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
              <span v-else-if="col.type === 'path'" class="path-cell">
                <template v-for="(p, i) in pathItems(col, row)" :key="i">
                  <span v-if="i" class="path-sep">›</span>
                  <span :class="{ 'path-leaf': i === pathItems(col, row).length - 1 }">{{ p }}</span>
                </template>
              </span>
              <span v-else-if="col.type === 'num'" class="num">{{ row[col.prop] ?? '—' }}</span>
              <span v-else-if="col.type === 'options' && col.multi" class="multi-options">
                <el-tag v-for="(v, i) in String(row[col.prop] || '').split(',').filter(Boolean)" :key="i" size="small" effect="plain" class="multi-tag">{{ optionLabel(col, v) }}</el-tag>
              </span>
              <span v-else-if="col.type === 'options'" :style="optionStyle(col, row[col.prop])">{{ optionLabel(col, row[col.prop]) }}</span>
              <span v-else-if="col.type === 'date'" class="text-muted">{{ row[col.prop] || '—' }}</span>
              <span v-else>{{ row[col.prop] ?? '—' }}</span>
            </slot>
          </template>
        </el-table-column>
        <el-table-column v-if="!config.hideActions" label="操作" :width="config.actionWidth || 130" fixed="right" align="center">
          <template #default="{ row }">
            <slot name="row-actions" :row="row" :reload="load">
              <slot name="row-actions-before" :row="row" />
              <el-button v-if="!config.readonly && permOk(config.editPerm)" link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
              <el-button v-if="!config.readonly && permOk(config.deletePerm)" link type="danger" size="small" @click="removeOne(row)">删除</el-button>
              <span v-if="config.readonly || (!permOk(config.editPerm) && !permOk(config.deletePerm))" class="text-muted">—</span>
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
          <el-col v-for="f in visibleFormFields" :key="f.prop" :span="f.span || 24">
            <el-form-item :label="f.label" :prop="f.prop">
              <el-select
                v-if="f.type === 'select'" v-model="form[f.prop]" filterable clearable
                :placeholder="f.placeholder || `请选择${f.label}`" style="width: 100%"
                :disabled="fieldDisabled(f)" :multiple="!!f.multiple"
              >
                <el-option v-for="o in resolvedOptions(f)" :key="o.value" :label="o.label" :value="o.value" />
              </el-select>
              <CascadeSelect
                v-else-if="f.type === 'cascade'" v-model="form[f.prop]"
                :steps="f.steps || []" :disabled="fieldDisabled(f)"
              />
              <el-input-number
                v-else-if="f.type === 'number'" v-model="form[f.prop]"
                :min="f.min ?? 0" :max="f.max" :controls="false"
                style="width: 100%" :disabled="fieldDisabled(f)"
              />
              <el-input
                v-else-if="f.type === 'textarea'" v-model="form[f.prop]" type="textarea"
                :rows="3" :placeholder="f.placeholder || ''" :disabled="fieldDisabled(f)"
              />
              <el-switch v-else-if="f.type === 'switch'" v-model="form[f.prop]" active-value="1" inactive-value="0" :disabled="fieldDisabled(f)" />
              <el-date-picker
                v-else-if="f.type === 'date' || f.type === 'datetime'"
                v-model="form[f.prop]" :type="f.type === 'date' ? 'date' : 'datetime'"
                :value-format="f.type === 'date' ? 'YYYY-MM-DD' : 'YYYY-MM-DD HH:mm'"
                style="width: 100%" :disabled="fieldDisabled(f)"
              />
              <el-input v-else v-model="form[f.prop]" :placeholder="f.placeholder || `请输入${f.label}`" :disabled="fieldDisabled(f)" />
              <div v-if="f.hint" class="field-hint">{{ f.hint }}</div>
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
import { computed, nextTick, onMounted, reactive, ref, useSlots, watch } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance } from 'element-plus'
import { Plus, Search, Refresh, Delete } from '@element-plus/icons-vue'
import StatusTag from './StatusTag.vue'
import CascadeSelect, { type CascadeStep } from './CascadeSelect.vue'
import { list as apiList, all as apiAll, create as apiCreate, updateById, removeById, removeBatch as apiRemoveBatch } from '@/api'
import { refLabel, findById } from '@/mock/db'
import { hasPerm } from '@/utils/perm'
import type { Option, Entity } from '@/types'

export interface CrudColumn {
  prop: string
  label: string
  width?: string | number
  minWidth?: string | number
  align?: 'left' | 'center' | 'right'
  type?: 'text' | 'status' | 'ref' | 'num' | 'date' | 'options' | 'path'
  refResource?: string
  refField?: string
  options?: Option[]
  /** 选项取自数据字典（sysDict.code），下拉与列表展示同源 */
  dictCode?: string
  /** 按 udf1 过滤字典项（仅 dictCode 生效）：0=过站 1=关键件站 2=检测站 */
  dictUdf1?: number
  /** 多选模式：列表以 Tag 展示多个值，存储为逗号分隔字符串 */
  multi?: boolean
  sortable?: boolean
  /** type='path'：由叶子外键逐级向上反查，展示完整归属路径 */
  path?: {
    leafProp: string
    steps: Array<{ resource: string; parentKey?: string; labelField?: string }>
  }
}

export interface CrudField {
  prop: string
  label: string
  type?: 'input' | 'select' | 'number' | 'textarea' | 'switch' | 'date' | 'datetime' | 'cascade'
  options?: Option[] | string
  refResource?: string
  refField?: string
  /** 选项取自数据字典（sysDict.code），而非硬编码 */
  dictCode?: string
  /** 按 udf1 过滤字典项（仅 dictCode 生效）：0=过站 1=关键件站 2=检测站 */
  dictUdf1?: number
  /** type='cascade'：逐层归属选择，v-model 绑定叶子外键 */
  steps?: CascadeStep[]
  required?: boolean
  span?: number
  placeholder?: string
  min?: number
  max?: number
  disabled?: boolean
  disabledInEdit?: boolean
  /** 引用下拉的标签模板，如 '{code} {name}'；设置后缓存键含模板，避免不同格式互相覆盖 */
  labelFormat?: string
  /** 编码字段：新增时隐藏并由系统自动生成，编辑时置灰（prop==='code' 自动识别） */
  autoCode?: boolean
  /** 字段下方的数据来源提示，如「选项来源：数据字典 · 工序」 */
  hint?: string
  /** 多选下拉：el-select 绑定数组，提交时转为逗号分隔字符串 */
  multiple?: boolean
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
  /** 按钮级权限码（type=F 菜单节点）；未配置则不校验 */
  addPerm?: string
  editPerm?: string
  deletePerm?: string
}

const props = defineProps<{ config: CrudConfig }>()
const emit = defineEmits<{ (e: 'loaded', rows: Entity[]): void }>()
const slots = useSlots()
// 按钮权限：配置了权限码才校验，未配置一律放行
const permOk = (code?: string) => !code || hasPerm(code)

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

const hasHeadButtons = computed(() => !props.config.readonly || !!slots['head-actions'])

/** 编码字段：新增不显示（后端自动生成），编辑显示并置灰 */
function isAutoCode(f: CrudField): boolean {
  return f.autoCode === true || f.prop === 'code'
}
const visibleFormFields = computed(() => props.config.form.filter(f => isEdit.value || !isAutoCode(f)))
function fieldDisabled(f: CrudField): boolean {
  return !!f.disabled || (isEdit.value && (!!f.disabledInEdit || isAutoCode(f)))
}

const rules = computed(() => {
  const r: Record<string, any[]> = {}
  props.config.form.forEach(f => {
    if (f.required && !(isAutoCode(f) && !isEdit.value)) r[f.prop] = [{
      required: true,
      message: f.type === 'cascade' ? '请按层级完成归属选择' : `请输入${f.label}`,
      trigger: f.type === 'cascade' ? 'change' : 'blur',
    }]
  })
  return r
})

function colOptions(col: CrudColumn): Option[] {
  if (col.dictCode) return optionCache[`dict:${col.dictCode}:${col.dictUdf1 ?? ''}`] || []
  return col.options || []
}
function resolvedOptions(f: any): Option[] {
  if (f.dictCode) return optionCache[`dict:${f.dictCode}:${f.dictUdf1 ?? ''}`] || []
  if (typeof f.options === 'string') return optionCache[f.options] || []
  if (f.options) return f.options
  if (f.refResource) return optionCache[`${f.refResource}:${f.refField || 'name'}${f.labelFormat ? ':' + f.labelFormat : ''}`] || []
  return optionCache[f.prop] || []
}

async function loadOptions() {
  const refs = new Set<string>()
  const dicts = new Set<string>()
  const collect = (fields: any[] = []) => fields.forEach(f => {
    if (f.dictCode) dicts.add(f.dictCode)
    else if (typeof f.options === 'string') refs.add(f.options)
    else if (f.refResource) refs.add(`${f.refResource}:${f.refField || 'name'}${f.labelFormat ? ':' + f.labelFormat : ''}`)
  })
  collect(props.config.form)
  collect(props.config.search)
  props.config.columns.forEach(c => {
    if (c.dictCode) dicts.add(c.dictCode)
    else if (c.refResource) refs.add(`${c.refResource}:${c.refField || 'name'}`)
    else if (typeof c.options === 'string') refs.add(c.options)
  })
  // 引用表与字典并行加载，避免字典页面首屏串行等待
  const tasks: Array<Promise<void>> = []
  for (const key of refs) {
    if (optionCache[key]) continue
    tasks.push((async () => {
      const parts = key.split(':')
      const resource = parts[0]
      const field = parts[1] || 'name'
      const labelFmt = parts[2] || ''
      const res = await apiAll(resource)
      if (res.code === 200) optionCache[key] = res.data.map(r => {
        const base = r[field] ?? r.name ?? r.code
        if (labelFmt) {
          const val = (labelFmt.match(/\{(\w+)\}/g) || []).map(m => m.slice(1, -1))
          return { label: labelFmt.replace(/\{(\w+)\}/g, (_, k) => String(r[k] ?? '')), value: r.id }
        }
        return { label: base, value: r.id }
      })
    })())
  }
  if (dicts.size) {
    tasks.push((async () => {
      const [dres, ires] = await Promise.all([apiAll('sysDict'), apiAll('sysDictItem')])
      // 收集所有 dictCode + dictUdf1 组合（同一 dictCode 可能被不同 udf1 过滤使用）
      const combos = new Set<string>()
      const collectCombos = (fields: any[] = []) => fields.forEach(f => {
        if (f.dictCode) combos.add(`${f.dictCode}:${f.dictUdf1 ?? ''}`)
      })
      collectCombos(props.config.form)
      collectCombos(props.config.search)
      props.config.columns.forEach(c => { if (c.dictCode) combos.add(`${c.dictCode}:${c.dictUdf1 ?? ''}`) })
      for (const combo of combos) {
        const cacheKey = `dict:${combo}`
        if (optionCache[cacheKey]) continue
        const [code, udf1Str] = combo.split(':')
        const dict = dres.data.find(d => d.code === code)
        optionCache[cacheKey] = dict
          ? [...ires.data]
              .filter(i => String(i.dictId) === String(dict.id) && i.status !== '0')
              .filter(i => udf1Str === '' || String(i.udf1) === udf1Str)
              .sort((a, b) => (Number(a.sort) || 0) - (Number(b.sort) || 0))
              .map(i => ({ label: i.label, value: i.value }))
          : []
      }
    })())
  }
  await Promise.all(tasks)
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
  props.config.form.forEach(f => { form[f.prop] = f.multiple ? [] : (f.defaultValue ?? (f.type === 'number' ? 0 : '')) })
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
  // 多选字段：逗号分隔字符串 → 数组
  props.config.form.filter(f => f.multiple).forEach(f => {
    const v = form[f.prop]
    form[f.prop] = typeof v === 'string' && v ? v.split(',').filter(Boolean) : (v || [])
  })
  dialogVisible.value = true
  nextTick(() => formRef.value?.clearValidate())
}

async function submit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    const payload = props.config.transform ? props.config.transform({ ...form }, isEdit.value) : { ...form }
    // 编码字段不在新增表单中录入，交由服务端按规则自动生成
    if (!isEdit.value) props.config.form.filter(f => isAutoCode(f)).forEach(f => { delete payload[f.prop] })
    // 多选字段：数组 → 逗号分隔字符串
    props.config.form.filter(f => f.multiple).forEach(f => {
      const v = payload[f.prop]
      payload[f.prop] = Array.isArray(v) ? v.join(',') : (v || '')
    })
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

/** 由叶子外键逐级向上反查，返回完整归属层级名称 */
function pathItems(col: CrudColumn, row: Entity): string[] {
  const cfg = col.path
  if (!cfg) return ['—']
  const labels: string[] = []
  let id: any = row[cfg.leafProp]
  for (let i = cfg.steps.length - 1; i >= 0; i--) {
    const step = cfg.steps[i]
    const r = (id === undefined || id === null || id === '') ? undefined : findById(step.resource, id)
    labels.unshift(r ? String(r[step.labelField || 'name'] ?? r.code ?? r.id) : '—')
    id = i > 0 && r ? r[step.parentKey || ''] : undefined
  }
  return labels
}
function optionLabel(col: CrudColumn, value: any) {
  const o = colOptions(col).find(x => String(x.value) === String(value))
  return o?.label ?? value ?? '—'
}
function optionStyle(col: CrudColumn, value: any) {
  const o = colOptions(col).find(x => String(x.value) === String(value))
  const t = o?.type
  return t === 'success' ? { color: 'var(--success)' } : t === 'danger' ? { color: 'var(--danger)' } : t === 'warning' ? { color: 'var(--warning)' } : {}
}

watch(() => props.config.resource, () => { query.page = 1; load() }, { immediate: false })
onMounted(async () => { query.pageSize = props.config.pageSize || 10; await loadOptions(); load() })
defineExpose({ load, rows, query })
</script>

<style scoped>
.multi-options { display: inline-flex; flex-wrap: wrap; gap: 4px; }
.multi-tag { border-radius: var(--r-sm); }
</style>
