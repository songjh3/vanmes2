<template>
  <div class="cascade-box" :class="{ 'is-disabled': disabled }">
    <div class="cascade-head">
      <span class="cascade-title">归属层级 · 逐层选择</span>
      <span class="cascade-hint">先选上级，下级自动按归属过滤</span>
    </div>

    <div class="cascade-steps">
      <div v-for="(step, i) in steps" :key="step.key" class="cascade-row">
        <div class="cascade-rail">
          <span class="step-badge" :class="badgeClass(i)">{{ i + 1 }}</span>
          <span v-if="i < steps.length - 1" class="step-line" :class="{ 'is-done': !!selected[step.key] }"></span>
        </div>
        <div class="cascade-field">
          <div class="step-label">
            <span>{{ step.label }}</span>
            <span class="step-meta">{{ stepMeta(i) }}</span>
          </div>
          <el-select
            :model-value="selected[step.key]"
            filterable clearable
            :disabled="disabled || isDisabled(i)"
            :placeholder="placeholderFor(i)"
            style="width: 100%"
            @change="v => onChange(i, v)"
          >
            <el-option
              v-for="o in optionsFor(i)" :key="o.value"
              :label="o.label" :value="o.value"
            />
          </el-select>
        </div>
      </div>
    </div>

    <div class="cascade-path" :class="{ 'is-empty': !pathLabels.length }">
      <span class="path-caption">归属路径</span>
      <template v-if="pathLabels.length">
        <template v-for="(p, i) in pathLabels" :key="i">
          <span v-if="i" class="path-sep">›</span>
          <span class="path-node" :class="{ 'is-leaf': i === pathLabels.length - 1 }">{{ p }}</span>
        </template>
      </template>
      <span v-else class="path-placeholder">尚未完成选择</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { all as apiAll } from '@/api'
import type { Entity, Option } from '@/types'

export interface CascadeStep {
  key: string
  label: string
  resource: string
  /** 本层数据中指向上一层的字段名（第一层不填） */
  parentKey?: string
  labelField?: string
}

const props = defineProps<{
  modelValue?: string | number | null
  steps: CascadeStep[]
  disabled?: boolean
}>()
const emit = defineEmits<{ (e: 'update:modelValue', value: any): void }>()

const rowsMap = reactive<Record<string, Entity[]>>({})
const selected = reactive<Record<string, any>>({})
const loaded = ref(false)

const lastKey = computed(() => props.steps[props.steps.length - 1]?.key ?? '')

function optionLabel(step: CascadeStep, row: Entity) {
  const name = String(row[step.labelField || 'name'] ?? row.name ?? row.code ?? row.id)
  return row.code ? `${row.code} · ${name}` : name
}

function optionsFor(i: number): Option[] {
  const step = props.steps[i]
  const all = rowsMap[step.resource] || []
  const parentStep = props.steps[i - 1]
  const parentId = parentStep ? selected[parentStep.key] : undefined
  const list = !step.parentKey || !parentStep
    ? all
    : all.filter(r => String(r[step.parentKey!]) === String(parentId))
  return list.map(r => ({ label: optionLabel(step, r), value: r.id }))
}

function isDisabled(i: number) {
  if (i === 0) return false
  const parentId = selected[props.steps[i - 1].key]
  return parentId === undefined || parentId === null || parentId === ''
}

function badgeClass(i: number) {
  if (selected[props.steps[i].key] !== undefined && selected[props.steps[i].key] !== '' && selected[props.steps[i].key] !== null) return 'is-done'
  if (isDisabled(i)) return 'is-locked'
  return 'is-current'
}

function placeholderFor(i: number) {
  if (isDisabled(i)) return `请先选择${props.steps[i - 1].label}`
  return `请选择${props.steps[i].label}`
}

function stepMeta(i: number) {
  if (isDisabled(i)) return '待上级'
  const n = optionsFor(i).length
  return `${n} 个可选`
}

function onChange(i: number, value: any) {
  const step = props.steps[i]
  selected[step.key] = value
  // 上级变化：清空所有下级，避免残留错误归属
  for (let k = i + 1; k < props.steps.length; k++) {
    delete selected[props.steps[k].key]
  }
  emit('update:modelValue', i === props.steps.length - 1 ? (value ?? '') : '')
}

/** 由叶子 id 反查整条链路，用于编辑回显 */
function restore() {
  for (const s of props.steps) delete selected[s.key]
  const v = props.modelValue
  if (v === undefined || v === null || v === '') return
  let id: any = v
  for (let i = props.steps.length - 1; i >= 0; i--) {
    const step = props.steps[i]
    const row = (rowsMap[step.resource] || []).find(r => String(r.id) === String(id))
    if (!row) return
    selected[step.key] = row.id
    if (i > 0) id = row[step.parentKey || '']
  }
}

const pathLabels = computed(() => props.steps
  .map(step => {
    const id = selected[step.key]
    if (id === undefined || id === null || id === '') return ''
    const row = (rowsMap[step.resource] || []).find(r => String(r.id) === String(id))
    return row ? String(row[step.labelField || 'name'] ?? row.name ?? row.code ?? row.id) : ''
  })
  .filter(Boolean))

watch(() => props.modelValue, v => {
  if (!loaded.value) return
  if (String(v ?? '') !== String(selected[lastKey.value] ?? '')) restore()
})

onMounted(async () => {
  const resources = [...new Set(props.steps.map(s => s.resource))]
  await Promise.all(resources.map(async resource => {
    const res = await apiAll(resource)
    rowsMap[resource] = res.code === 200 ? res.data : []
  }))
  loaded.value = true
  restore()
})
</script>

<style scoped>
.cascade-box {
  width: 100%; box-sizing: border-box;
  border: 1px solid var(--steel-200); border-radius: var(--r-sm);
  background: var(--steel-50); padding: 12px 14px 10px;
}
.cascade-box.is-disabled { opacity: .65; }
.cascade-head { display: flex; align-items: baseline; gap: 10px; margin-bottom: 12px; }
.cascade-title { font-size: var(--fs-sm); font-weight: 600; color: var(--steel-700); }
.cascade-hint { font-size: var(--fs-xs); color: var(--steel-500); }

.cascade-steps { display: flex; flex-direction: column; }
.cascade-row { display: flex; gap: 10px; min-height: 54px; }
.cascade-rail { flex: none; width: 20px; display: flex; flex-direction: column; align-items: center; }
.step-badge {
  flex: none; width: 20px; height: 20px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-family: var(--font-mono); font-size: 10px; font-weight: 600;
  border: 1px solid var(--steel-300); color: var(--steel-500); background: #fff;
  transition: background var(--t-fast), border-color var(--t-fast), color var(--t-fast);
}
.step-badge.is-current { border-color: var(--brand-500); color: var(--brand-600); box-shadow: 0 0 0 3px var(--brand-50); }
.step-badge.is-done { border-color: var(--brand-600); background: var(--brand-600); color: #fff; }
.step-badge.is-locked { border-color: var(--steel-200); color: var(--steel-400); background: var(--steel-100); }
.step-line { flex: 1; width: 1px; background: var(--steel-200); margin: 3px 0; min-height: 22px; }
.step-line.is-done { background: var(--brand-300); }

.cascade-field { flex: 1; min-width: 0; padding-bottom: 8px; }
.step-label { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 4px; }
.step-label > span:first-child { font-size: var(--fs-sm); color: var(--steel-700); font-weight: 500; }
.step-meta { font-family: var(--font-mono); font-size: 10px; color: var(--steel-400); }

.cascade-path {
  display: flex; align-items: center; flex-wrap: nowrap; overflow: hidden;
  gap: 6px; margin-top: 4px; padding: 8px 10px;
  border-top: 1px dashed var(--steel-200);
  background: var(--brand-50); border-radius: var(--r-sm);
  font-size: var(--fs-sm); white-space: nowrap;
}
.path-caption { flex: none; color: var(--steel-500); font-size: var(--fs-xs); margin-right: 2px; }
.path-node { color: var(--steel-700); }
.path-node.is-leaf { color: var(--brand-700); font-weight: 600; }
.path-sep { flex: none; color: var(--steel-300); }
.path-placeholder { color: var(--steel-400); font-size: var(--fs-xs); }
</style>
