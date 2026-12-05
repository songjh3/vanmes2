<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">总装扫码</h1>
        <div class="page-desc">条码上线 / 下线扫码作业，写入扫码记录作为报表唯一数据来源。</div>
      </div>
      <div class="page-actions"><el-tag type="success" effect="plain" size="small"><span class="pulse-dot"></span> 扫码终端已连接</el-tag></div>
    </div>

    <div class="scan-layout">
      <div class="panel scan-panel">
        <div class="panel-head"><strong>扫码作业台</strong><small>支持扫码枪输入后回车</small></div>
        <div class="scan-body">
          <div class="scan-op">
            <el-radio-group v-model="form.opType" size="large">
              <el-radio-button value="上线"><el-icon><Upload /></el-icon> 上线</el-radio-button>
              <el-radio-button value="下线"><el-icon><Download /></el-icon> 下线</el-radio-button>
            </el-radio-group>
          </div>

          <div class="scan-input-wrap">
            <div class="scan-label">条码内容 <span class="text-danger">*</span></div>
            <el-input
              v-model="form.barcode" size="large" placeholder="请扫描或输入条码，回车提交"
              :prefix-icon="Ticket" clearable @keyup.enter="submitScan"
            />
            <div class="scan-tip">试试：<code class="mono" @click="form.barcode = sampleBarcode">{{ sampleBarcode }}</code></div>
          </div>

          <div class="scan-grid">
            <el-form-item label="产线"><el-select v-model="form.lineId" style="width: 100%"><el-option v-for="l in lines" :key="l.id" :label="l.name" :value="l.id" /></el-select></el-form-item>
            <el-form-item label="工站"><el-select v-model="form.stationId" style="width: 100%"><el-option v-for="s in stations" :key="s.id" :label="s.name" :value="s.id" /></el-select></el-form-item>
            <el-form-item label="操作人"><el-select v-model="form.operator" filterable allow-create style="width: 100%"><el-option v-for="o in operators" :key="o" :label="o" :value="o" /></el-select></el-form-item>
            <el-form-item label="容器类型">
              <el-select v-model="form.containerTypeId" clearable style="width: 100%" placeholder="可选">
                <el-option v-for="c in containerTypes" :key="c.id" :label="c.name" :value="c.id" />
              </el-select>
            </el-form-item>
            <el-form-item label="装箱数量">
              <el-input-number v-model="form.qty" :min="1" :controls="false" style="width: 100%" />
            </el-form-item>
          </div>

          <div class="notice-bar" :class="{ 'notice-bar--warn': overflowCheck === '0' }">
            <el-icon><InfoFilled /></el-icon>
            <div>
              容器超量校验<b>{{ overflowCheck === '1' ? '已开启' : '已关闭' }}</b>。选择容器类型并填写数量后，系统按「物料 + 容器类型」容量配置校验。
              可在「系统管理 → 控制参数」调整。
            </div>
          </div>

          <el-button type="primary" size="large" class="scan-submit" :loading="scanning" @click="submitScan">
            <el-icon><Crop /></el-icon> 确认{{ form.opType }}扫码
          </el-button>

          <div v-if="lastResult" class="result-box" :class="lastResult.ok ? 'ok' : 'bad'">
            <el-icon><component :is="lastResult.ok ? 'CircleCheckFilled' : 'CircleCloseFilled'" /></el-icon>
            <div><strong>{{ lastResult.title }}</strong><p>{{ lastResult.message }}</p></div>
          </div>
        </div>
      </div>

      <div class="panel record-panel">
        <div class="panel-head">
          <div><strong>最近扫码记录</strong><small>实时写入，报表可查</small></div>
          <el-button link type="primary" size="small" @click="$router.push('/report/scan')">查看报表 →</el-button>
        </div>
        <el-table :data="records" stripe border size="small" style="width: 100%">
          <el-table-column prop="barcode" label="条码" width="170"><template #default="{ row }"><span class="text-mono" style="font-size: 10px">{{ row.barcode }}</span></template></el-table-column>
          <el-table-column prop="opType" label="操作" width="72"><template #default="{ row }"><el-tag size="small" :type="row.opType === '上线' ? 'primary' : 'success'" effect="plain">{{ row.opType }}</el-tag></template></el-table-column>
          <el-table-column label="物料" min-width="130"><template #default="{ row }">{{ refLabel('material', row.materialId) }}</template></el-table-column>
          <el-table-column prop="operator" label="操作人" width="80" />
          <el-table-column prop="opTime" label="时间" width="140" />
        </el-table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Ticket, Crop, Upload, Download, InfoFilled } from '@element-plus/icons-vue'
import { all, scanBarcode } from '@/api'
import { refLabel, param, table } from '@/mock/db'
import type { Entity } from '@/types'

const lines = ref<Entity[]>([])
const stations = ref<Entity[]>([])
const containerTypes = ref<Entity[]>([])
const records = ref<Entity[]>([])
const scanning = ref(false)
const overflowCheck = ref('1')
const sampleBarcode = ref('')
const lastResult = ref<{ ok: boolean; title: string; message: string } | null>(null)
const operators = ['张琪', '李英', '王刚', '陈静', '刘伟']
const form = reactive<any>({
  barcode: '', opType: '上线', lineId: 1, stationId: 1,
  operator: '张琪', containerTypeId: '', qty: 1,
})

const unusedBarcode = computed(() => table('barcode').find(b => b.status === '未使用'))

async function loadRecords() {
  const res = await all('scanRecord')
  records.value = [...res.data].sort((a, b) => String(b.opTime).localeCompare(String(a.opTime))).slice(0, 12)
}
async function submitScan() {
  if (!form.barcode.trim()) { ElMessage.warning('请扫描或输入条码'); return }
  scanning.value = true
  try {
    const res = await scanBarcode({
      barcode: form.barcode, opType: form.opType, operator: form.operator,
      lineId: form.lineId, stationId: form.stationId,
      containerTypeId: form.containerTypeId || undefined,
      qty: form.qty,
    })
    lastResult.value = res.code === 200
      ? { ok: true, title: `${form.opType}成功`, message: `${res.data.barcode} · ${res.message}` }
      : { ok: false, title: '扫码失败', message: res.message }
    if (res.code === 200) { form.barcode = ''; loadRecords() }
  } finally { scanning.value = false }
}
onMounted(async () => {
  const [l, s, c] = await Promise.all([all('line'), all('station'), all('containerType')])
  lines.value = l.data.filter(x => x.status === '1'); stations.value = s.data; containerTypes.value = c.data
  overflowCheck.value = param('OVERFLOW_CHECK', '1')
  if (unusedBarcode.value) sampleBarcode.value = unusedBarcode.value.barcode
  loadRecords()
})
</script>

<style scoped>
.scan-layout { display: grid; grid-template-columns: 420px 1fr; gap: 14px; align-items: start; }
.panel { background: #fff; border: 1px solid var(--steel-200); border-radius: var(--r-md); overflow: hidden; }
.panel-head { display: flex; justify-content: space-between; align-items: center; padding: 13px 16px; border-bottom: 1px solid var(--steel-100); }
.panel-head strong { font-family: var(--font-display); font-size: 14px; }
.panel-head small { display: block; font-size: 10.5px; color: var(--steel-500); margin-top: 2px; }
.scan-body { padding: 18px 18px 20px; }
.scan-op { display: flex; justify-content: center; margin-bottom: 20px; }
.scan-label { font-size: 12px; font-weight: 600; color: var(--steel-700); margin-bottom: 7px; }
.scan-input-wrap :deep(.el-input__wrapper) { box-shadow: none; border: 1px solid var(--steel-300); border-radius: var(--r-sm); padding: 10px 12px; background: var(--steel-50); }
.scan-input-wrap :deep(.el-input__wrapper.is-focus) { background: #fff; border-color: var(--brand-500); box-shadow: 0 0 0 3px var(--brand-100); }
.scan-tip { margin-top: 7px; font-size: 10.5px; color: var(--steel-500); }
.scan-tip code { cursor: pointer; color: var(--brand-700); background: var(--brand-50); padding: 2px 5px; border-radius: 2px; }
.scan-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; margin-top: 16px; }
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
