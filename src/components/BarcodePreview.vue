<template>
  <div class="print-wrap">
    <div class="no-print print-toolbar">
      <div class="flex items-center gap-3 flex-wrap">
        <span class="toolbar-label">标签模板</span>
        <el-radio-group v-model="tpl" size="small">
          <el-radio-button value="standard">标准 3×4</el-radio-button>
          <el-radio-button value="compact">紧凑 4×4</el-radio-button>
          <el-radio-button value="large">大标 2×3</el-radio-button>
        </el-radio-group>
        <span class="toolbar-label">每标签份数</span>
        <el-input-number v-model="copies" :min="1" :max="20" size="small" style="width: 110px" />
        <span class="toolbar-hint">共 {{ items.length }} 个条码 · {{ pages.length }} 页</span>
      </div>
      <div class="flex gap-2">
        <el-button size="small" :icon="Refresh" @click="renderBarcodes">刷新条码</el-button>
        <el-button size="small" type="primary" :icon="Printer" @click="print">打印预览 / 打印</el-button>
      </div>
    </div>

    <div class="print-area label-sheet">
      <div v-for="(page, pi) in pages" :key="pi" class="label-page">
        <div class="label-page-hint">
          <span>MES LABEL SHEET · {{ tpl.toUpperCase() }}</span>
          <span>PAGE {{ pi + 1 }} / {{ pages.length }}</span>
        </div>
        <div class="label-grid" :class="`label-grid--tpl-${tpl}`">
          <div
            v-for="(item, ii) in page" :key="`${pi}-${ii}`"
            class="label-item" :class="`label-item--tpl-${tpl}`"
          >
            <div class="label-org">VANWARD · MES</div>
            <div class="label-material">{{ item.title || '物料标签' }}</div>
            <div class="label-code">{{ item.code || '' }}</div>
            <div class="label-barcode">
              <svg :ref="el => setRef(el, `${pi}-${ii}`)" />
            </div>
            <div class="label-bartext">{{ item.barcode }}</div>
            <div class="label-meta">
              <span>{{ item.subtitle || '总装条码' }}</span>
              <span>{{ item.meta || new Date().toISOString().slice(0, 10) }}</span>
            </div>
          </div>
        </div>
      </div>
      <div v-if="!items.length" class="empty-hint">
        <strong>没有可打印的条码</strong>请返回列表勾选条码后再打开打印预览
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import JsBarcode from 'jsbarcode'
import { Printer, Refresh } from '@element-plus/icons-vue'

export interface LabelItem {
  barcode: string
  title?: string
  code?: string
  subtitle?: string
  meta?: string
}

const props = withDefaults(defineProps<{
  items: LabelItem[]
  defaultCopies?: number
  defaultTemplate?: 'standard' | 'compact' | 'large'
}>(), { defaultCopies: 2, defaultTemplate: 'standard' })

const tpl = ref<'standard' | 'compact' | 'large'>(props.defaultTemplate)
const copies = ref(props.defaultCopies)
const refs = new Map<string, SVGElement>()

const perPage = computed(() => tpl.value === 'compact' ? 16 : tpl.value === 'large' ? 6 : 12)
const expanded = computed(() => {
  const out: LabelItem[] = []
  props.items.forEach(it => { for (let i = 0; i < copies.value; i++) out.push(it) })
  return out
})
const pages = computed(() => {
  const out: LabelItem[][] = []
  for (let i = 0; i < expanded.value.length; i += perPage.value) out.push(expanded.value.slice(i, i + perPage.value))
  return out.length ? out : [[]]
})

function setRef(el: any, key: string) {
  if (el) refs.set(key, el as SVGElement)
  else refs.delete(key)
}

function renderBarcodes() {
  nextTick(() => {
    pages.value.forEach((page, pi) => {
      page.forEach((item, ii) => {
        const svg = refs.get(`${pi}-${ii}`)
        if (!svg) return
        try {
          JsBarcode(svg, item.barcode, {
            format: 'CODE128', displayValue: false,
            height: tpl.value === 'large' ? 62 : 42,
            width: tpl.value === 'compact' ? 1.4 : 1.8,
            margin: 0, lineColor: '#162431', background: '#ffffff',
          })
        } catch { /* 非法字符跳过 */ }
      })
    })
  })
}

function print() { window.print() }

watch(() => [props.items, copies.value, tpl.value], () => renderBarcodes(), { deep: true })
onMounted(() => { copies.value = props.defaultCopies; renderBarcodes() })
defineExpose({ print })
</script>

<style scoped>
.print-wrap { display: flex; flex-direction: column; gap: 14px; }
.print-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: nowrap; overflow-x: auto; padding: 12px 14px; background: #fff; border: 1px solid var(--steel-200); border-radius: var(--r-md); }
.toolbar-label { font-size: var(--fs-sm); color: var(--steel-600); font-weight: 550; }
.toolbar-hint { font-family: var(--font-mono); font-size: var(--fs-xs); color: var(--steel-500); background: var(--steel-100); padding: 4px 9px; border-radius: var(--r-sm); }
</style>
