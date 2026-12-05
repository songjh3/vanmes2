<template>
  <div class="page">
    <div class="filter-bar filter-bar--actions">
      <el-form @submit.prevent>
        <el-form-item class="filter-actions">
          <el-tag type="warning" effect="plain" size="small">关键件换绑作业</el-tag>
          <span class="filter-btn-sep"></span>
          <el-button :icon="Document" size="small" @click="$router.push('/report/replace')">关键件更换记录 →</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="notice-bar">
      <el-icon><InfoFilled /></el-icon>
      <div>
        按 <b>SN → 旧关键件条码 → 新关键件条码 → 更换原因</b> 顺序作业；提交后写入本页换绑流水，
        并<b>同步更新「报表管理 → 关键件更换记录」</b>（同一数据源）。
      </div>
    </div>

    <div class="scan-layout">
      <div class="panel scan-panel">
        <div class="panel-head"><strong>换绑作业台</strong><small>支持扫码枪输入后回车自动跳到下一格</small></div>
        <div class="scan-body">
          <div class="step-flow">
            <span :class="{ on: step >= 1, done: step > 1 }">1 扫描 SN</span><i></i>
            <span :class="{ on: step >= 2, done: step > 2 }">2 旧关键件</span><i></i>
            <span :class="{ on: step >= 3, done: step > 3 }">3 新关键件</span><i></i>
            <span :class="{ on: step >= 4 }">4 提交</span>
          </div>

          <div class="scan-input-wrap">
            <div class="scan-label"><span class="step-no">1</span>总装 SN（产品条码）<span class="text-danger"> *</span></div>
            <el-input
              ref="snRef" v-model="form.sn" size="large" clearable
              placeholder="扫描或输入总装 SN，回车到下一步" :prefix-icon="Ticket"
              @keyup.enter="focusOld"
            />
            <div class="scan-tip">试试：<code class="mono" @click="fillSample('sn')">{{ sampleSn }}</code></div>
          </div>

          <div class="scan-input-wrap">
            <div class="scan-label"><span class="step-no">2</span>旧关键件条码<span class="text-danger"> *</span></div>
            <el-input
              ref="oldRef" v-model="form.oldBarcode" size="large" clearable
              placeholder="扫描被换下的关键件条码" :prefix-icon="RefreshRight"
              @keyup.enter="focusNew"
            />
            <div class="scan-tip">试试：<code class="mono" @click="fillSample('old')">{{ sampleOld }}</code></div>
          </div>

          <div class="scan-input-wrap">
            <div class="scan-label"><span class="step-no">3</span>新关键件条码<span class="text-danger"> *</span></div>
            <el-input
              ref="newRef" v-model="form.newBarcode" size="large" clearable
              placeholder="扫描换上的新关键件条码" :prefix-icon="CircleCheck"
              @keyup.enter="submitRebind"
            />
            <div v-if="recognizedMaterial" class="scan-tip">识别到关键件物料：<b class="text-brand">{{ recognizedMaterial }}</b></div>
          </div>

          <div class="scan-grid">
            <el-form-item label="更换原因">
              <el-select v-model="form.reason" placeholder="请选择原因" style="width: 100%">
                <el-option v-for="r in reasons" :key="r" :label="r" :value="r" />
              </el-select>
            </el-form-item>
            <el-form-item label="操作人">
              <el-select v-model="form.operator" filterable allow-create style="width: 100%">
                <el-option v-for="o in operators" :key="o" :label="o" :value="o" />
              </el-select>
            </el-form-item>
          </div>

          <el-button type="primary" size="large" class="scan-submit" :loading="submitting" @click="submitRebind">
            <el-icon><RefreshRight /></el-icon> 确认换绑提交
          </el-button>

          <div v-if="lastResult" class="result-box" :class="lastResult.ok ? 'ok' : 'bad'">
            <el-icon><component :is="lastResult.ok ? 'CircleCheckFilled' : 'CircleCloseFilled'" /></el-icon>
            <div><strong>{{ lastResult.title }}</strong><p>{{ lastResult.message }}</p></div>
          </div>
        </div>
      </div>

      <div class="panel record-panel">
        <div class="panel-head">
          <div><strong>本页换绑流水</strong><small>提交即写入，报表实时同步</small></div>
          <el-button link type="primary" size="small" @click="$router.push('/report/replace')">查看报表 →</el-button>
        </div>
        <el-table :data="records" stripe border size="small" style="width: 100%" max-height="640">
          <el-table-column prop="assemblyBarcode" label="总装 SN" width="175"><template #default="{ row }"><span class="text-mono" style="font-size: 10px">{{ row.assemblyBarcode }}</span></template></el-table-column>
          <el-table-column prop="oldBarcode" label="旧关键件" width="160"><template #default="{ row }"><span class="text-mono" style="font-size: 10px">{{ row.oldBarcode }}</span></template></el-table-column>
          <el-table-column prop="newBarcode" label="新关键件" width="160"><template #default="{ row }"><span class="text-mono" style="font-size: 10px">{{ row.newBarcode }}</span></template></el-table-column>
          <el-table-column label="关键件物料" min-width="140"><template #default="{ row }">{{ refLabel('material', row.materialId) }}</template></el-table-column>
          <el-table-column prop="reason" label="原因" width="105" />
          <el-table-column prop="operator" label="操作人" width="80" />
          <el-table-column prop="opTime" label="时间" width="140" />
        </el-table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Ticket, RefreshRight, CircleCheck, InfoFilled, Document } from '@element-plus/icons-vue'
import { all, createKeyPartReplace } from '@/api'
import { refLabel, table } from '@/mock/db'
import type { Entity } from '@/types'

const reasons = ['扫码不匹配', '来料不良', '装配错位', '追溯更正']
const operators = ['张琪', '李英', '王刚', '陈静', '刘伟']
const form = reactive<any>({ sn: '', oldBarcode: '', newBarcode: '', reason: '', operator: '张琪' })
const snRef = ref<any>(), oldRef = ref<any>(), newRef = ref<any>()
const barcodes = ref<Entity[]>([])
const keyPartScans = ref<Entity[]>([])
const replacements = ref<Entity[]>([])
const records = ref<Entity[]>([])
const submitting = ref(false)
const sampleSn = ref('')
const sampleOld = ref('')
const lastResult = ref<{ ok: boolean; title: string; message: string } | null>(null)

const step = computed(() => !form.sn.trim() ? 1 : !form.oldBarcode.trim() ? 2 : !form.newBarcode.trim() ? 3 : 4)

function resolveMaterialId(oldBarcode: string): number {
  const rec = keyPartScans.value.find(r => String(r.keyPartBarcode) === oldBarcode)
  if (rec?.materialId) return Number(rec.materialId)
  const m = /^KP-(M\d{3})-/i.exec(oldBarcode)
  if (m) {
    const mat = table('material').find(x => String(x.code).toUpperCase() === m[1].toUpperCase())
    if (mat) return Number(mat.id)
  }
  const rep = replacements.value.find(r => String(r.oldBarcode) === oldBarcode || String(r.newBarcode) === oldBarcode)
  return rep?.materialId ? Number(rep.materialId) : 0
}
const recognizedMaterial = computed(() => {
  const id = resolveMaterialId(form.oldBarcode.trim())
  return id ? refLabel('material', id) : ''
})

function focusOld() { oldRef.value?.focus() }
function focusNew() { newRef.value?.focus() }
function fillSample(type: 'sn' | 'old') {
  if (type === 'sn') form.sn = sampleSn.value
  else form.oldBarcode = sampleOld.value
}
function setResult(ok: boolean, title: string, message: string) { lastResult.value = { ok, title, message } }

async function loadRecords() {
  const res = await all('keyPartReplace')
  replacements.value = res.data
  records.value = [...res.data].sort((a, b) => String(b.opTime).localeCompare(String(a.opTime))).slice(0, 14)
}

async function submitRebind() {
  const sn = form.sn.trim(), oldB = form.oldBarcode.trim(), newB = form.newBarcode.trim()
  if (!sn) { setResult(false, '缺少 SN', '请先扫描总装 SN'); return }
  const bc = barcodes.value.find(b => String(b.barcode) === sn)
  if (!bc) { setResult(false, 'SN 不存在', `总装条码 ${sn} 不存在，请核对后重试`); return }
  if (!oldB) { setResult(false, '缺少旧关键件条码', '请扫描被换下的关键件条码'); return }
  if (!newB) { setResult(false, '缺少新关键件条码', '请扫描换上的新关键件条码'); return }
  if (oldB === newB) { setResult(false, '条码重复', '新旧关键件条码不能相同'); return }
  if (!form.reason) { setResult(false, '缺少更换原因', '请选择更换原因'); return }
  submitting.value = true
  try {
    const res = await createKeyPartReplace({
      assemblyBarcode: sn, orderNo: bc.orderNo || '',
      materialId: resolveMaterialId(oldB),
      oldBarcode: oldB, newBarcode: newB,
      reason: form.reason, operator: form.operator,
    })
    if (res.code !== 200) { setResult(false, '提交失败', res.message); return }
    setResult(true, '换绑成功', `${sn} · ${oldB} → ${newB}；已写入换绑流水，并同步更新「关键件更换记录」报表`)
    ElMessage.success('换绑记录已保存，并同步更新关键件更换记录表')
    form.oldBarcode = ''; form.newBarcode = ''; form.reason = ''
    await loadRecords()
    nextTick(() => oldRef.value?.focus())
  } finally { submitting.value = false }
}

onMounted(async () => {
  const [b, s] = await Promise.all([all('barcode'), all('keyPartScan')])
  barcodes.value = b.data; keyPartScans.value = s.data
  sampleSn.value = (b.data.find(x => x.status === '已上线') || b.data[0])?.barcode || ''
  sampleOld.value = s.data[0]?.keyPartBarcode || 'KP-M003-02001'
  loadRecords()
})
</script>

<style scoped>
.scan-layout { display: grid; grid-template-columns: 430px 1fr; gap: 14px; align-items: start; }
.panel { background: #fff; border: 1px solid var(--steel-200); border-radius: var(--r-md); overflow: hidden; }
.panel-head { display: flex; justify-content: space-between; align-items: center; padding: 13px 16px; border-bottom: 1px solid var(--steel-100); }
.panel-head strong { font-family: var(--font-display); font-size: 14px; }
.panel-head small { display: block; font-size: 10.5px; color: var(--steel-500); margin-top: 2px; }
.scan-body { padding: 16px 18px 20px; }
.step-flow { display: flex; align-items: center; justify-content: space-between; gap: 4px; margin-bottom: 18px; font-size: 10.5px; color: var(--steel-400); white-space: nowrap; }
.step-flow span { padding: 4px 8px; border-radius: 12px; background: var(--steel-100); }
.step-flow span.on { color: var(--brand-700); background: var(--brand-100); font-weight: 600; }
.step-flow span.done { color: var(--success); background: var(--success-bg); }
.step-flow i { flex: 1; height: 1px; background: var(--steel-200); }
.scan-input-wrap { margin-bottom: 14px; }
.scan-label { font-size: 12px; font-weight: 600; color: var(--steel-700); margin-bottom: 7px; display: flex; align-items: center; gap: 6px; }
.step-no { display: inline-flex; width: 17px; height: 17px; align-items: center; justify-content: center; border-radius: 50%; background: var(--brand-700); color: #fff; font-family: var(--font-mono); font-size: 10px; }
.scan-input-wrap :deep(.el-input__wrapper) { box-shadow: none; border: 1px solid var(--steel-300); border-radius: var(--r-sm); padding: 8px 12px; background: var(--steel-50); }
.scan-input-wrap :deep(.el-input__wrapper.is-focus) { background: #fff; border-color: var(--brand-500); box-shadow: 0 0 0 3px var(--brand-100); }
.scan-tip { margin-top: 6px; font-size: 10.5px; color: var(--steel-500); }
.scan-tip code { cursor: pointer; color: var(--brand-700); background: var(--brand-50); padding: 2px 5px; border-radius: 2px; }
.scan-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; margin-top: 4px; }
.scan-grid :deep(.el-form-item__label) { font-size: 11px; font-weight: 550; color: var(--steel-600); }
.scan-grid :deep(.el-form-item) { margin-bottom: 12px; }
.scan-submit { width: 100%; height: 42px; margin-top: 4px; }
.result-box { display: flex; gap: 10px; align-items: flex-start; padding: 11px 13px; border-radius: var(--r-sm); margin-top: 14px; font-size: 12px; }
.result-box.ok { background: var(--success-bg); color: var(--success); }
.result-box.bad { background: var(--danger-bg); color: var(--danger); }
.result-box .el-icon { font-size: 17px; margin-top: 1px; }
.result-box strong { display: block; }
.result-box p { margin: 2px 0 0; font-size: 11px; opacity: 0.85; line-height: 1.5; }
.record-panel :deep(.el-table__header-wrapper th) { font-size: 11px; }
@media (max-width: 1000px) { .scan-layout { grid-template-columns: 1fr; } }
</style>
