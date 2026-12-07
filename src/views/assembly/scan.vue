<template>
  <div class="page">
    <div class="filter-bar filter-bar--actions">
      <el-form @submit.prevent>
        <el-form-item class="filter-actions">
          <el-tag type="success" effect="plain" size="small"><span class="pulse-dot"></span> 扫码终端已连接</el-tag>
        </el-form-item>
      </el-form>
    </div>

    <div class="scan-layout">
      <div class="panel scan-panel">
        <div class="panel-head"><strong>扫码作业台</strong><small>支持扫码枪输入后回车</small></div>
        <div class="scan-body">
          <div class="scan-op">
            <el-radio-group v-model="form.opType" size="large">
              <el-radio-button value="上线" :disabled="!permOk('assembly:scan:online')"><el-icon><Upload /></el-icon> 上线</el-radio-button>
              <el-radio-button value="过站" :disabled="!permOk('assembly:scan:pass')"><el-icon><Switch /></el-icon> 过站</el-radio-button>
              <el-radio-button value="下线" :disabled="!permOk('assembly:scan:offline')"><el-icon><Download /></el-icon> 下线</el-radio-button>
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
            <el-form-item label="产线"><el-select v-model="form.lineId" style="width: 100%" @change="onLineChange"><el-option v-for="l in lines" :key="l.id" :label="l.name" :value="l.id" /></el-select></el-form-item>
            <el-form-item v-if="form.opType === '过站'" label="工站" required><el-select v-model="form.stationId" style="width: 100%" @change="onStationChange"><el-option v-for="s in stationOptions" :key="s.id" :label="s.name" :value="s.id" /></el-select></el-form-item>
            <el-form-item label="操作人"><el-select v-model="form.operator" filterable allow-create style="width: 100%"><el-option v-for="o in operators" :key="o" :label="o" :value="o" /></el-select></el-form-item>
            <el-form-item v-if="form.opType === '下线'" label="容器类型">
              <el-select v-model="form.containerTypeId" clearable style="width: 100%" placeholder="可选">
                <el-option v-for="c in containerTypes" :key="c.id" :label="c.name" :value="c.id" />
              </el-select>
            </el-form-item>
            <el-form-item v-if="form.opType === '下线'" label="装箱数量">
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
          <div v-if="form.opType === '上线' && stationKeyCount" class="notice-bar notice-bar--warn kp-notice">
            <el-icon><Connection /></el-icon>
            <div>
              当前工站工序「<b>{{ stationProcessText }}</b>」已配置 <b>{{ stationKeyCount }}</b> 项关键件；
              上线扫码成功后将弹窗要求扫描关键件条码完成绑定（配置来源：基础数据 → 关键件维护）。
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
          <el-table-column prop="opType" label="操作" width="72"><template #default="{ row }"><el-tag size="small" :type="opTagType(row.opType)" effect="plain">{{ row.opType }}</el-tag></template></el-table-column>
          <el-table-column label="物料" min-width="130"><template #default="{ row }">{{ refLabel('material', row.materialId) }}</template></el-table-column>
          <el-table-column prop="operator" label="操作人" width="80" />
          <el-table-column prop="opTime" label="时间" width="140" />
        </el-table>
      </div>
    </div>

    <!-- 工序命中关键件配置：上线后弹窗要求逐项扫描关键件条码完成绑定 -->
    <el-dialog v-model="keyDialog" title="关键件扫描绑定" width="600px" append-to-body :close-on-click-modal="false">
      <div class="notice-bar">
        <el-icon><Connection /></el-icon>
        <div>
          总装 SN <b class="mono">{{ lastScan?.barcode }}</b> 在工序「<b>{{ stationProcessText }}</b>」需绑定以下关键件，
          请依次扫描关键件条码完成绑定（数据写入「报表管理 → 关键件扫码记录」）。
        </div>
      </div>
      <el-table :data="keyRows" border size="small" style="width: 100%">
        <el-table-column type="index" label="#" width="46" align="center" />
        <el-table-column label="关键件物料" min-width="170">
          <template #default="{ row }"><span class="mono" style="font-size: 10.5px; color: var(--brand-700)">{{ materialCode(row.materialId) }}</span> {{ row.materialName }}</template>
        </el-table-column>
        <el-table-column prop="processType" label="工序" width="80" align="center" />
        <el-table-column label="关键件条码" min-width="200">
          <template #default="{ row }">
            <el-input v-model="row.keyPartBarcode" size="small" placeholder="扫描或输入关键件条码" @keyup.enter="confirmKeyBinding" />
          </template>
        </el-table-column>
      </el-table>
      <template #footer>
        <el-button @click="skipKeyBinding">暂不绑定</el-button>
        <el-button type="primary" @click="confirmKeyBinding">确认绑定</el-button>
      </template>
    </el-dialog>

    <!-- 下线装箱：每满 N 个弹窗扫描容器编码绑定 -->
    <el-dialog v-model="containerDialog" title="容器编码绑定" width="520px" append-to-body :close-on-click-modal="false">
      <div class="notice-bar">
        <el-icon><Box /></el-icon>
        <div>
          已下线 <b>{{ offlinePending.length }}</b> 个 SN，请扫描容器编码完成装箱绑定。
          <span v-if="form.containerTypeId">容器类型：{{ refLabel('containerType', form.containerTypeId) }}</span>
        </div>
      </div>
      <el-table :data="offlinePending" border size="small" style="width: 100%; margin-top: 10px">
        <el-table-column type="index" label="#" width="46" align="center" />
        <el-table-column prop="barcode" label="SN 条码" min-width="200">
          <template #default="{ row }"><span class="mono" style="font-size: 10.5px">{{ row.barcode }}</span></template>
        </el-table-column>
        <el-table-column prop="operator" label="操作人" width="80" />
      </el-table>
      <el-form-item label="容器编码" class="container-code-input" style="margin-top: 14px">
        <el-input v-model="containerCode" size="large" placeholder="扫描或输入容器编码，回车确认绑定" :prefix-icon="Box" @keyup.enter="confirmContainerBind" />
      </el-form-item>
      <template #footer>
        <el-button @click="skipContainerBind">暂不绑定</el-button>
        <el-button type="primary" @click="confirmContainerBind">确认绑定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Ticket, Crop, Upload, Download, Switch, InfoFilled, Connection, Box } from '@element-plus/icons-vue'
import { all, scanBarcode, createKeyPartScan, bindContainerOffline } from '@/api'
import { hasPerm } from '@/utils/perm'
import { refLabel, param, table } from '@/mock/db'
import type { Entity } from '@/types'

const permOk = (code: string) => hasPerm(code)

const lines = ref<Entity[]>([])
const stations = ref<Entity[]>([])
const containerTypes = ref<Entity[]>([])
const keyPartConfigs = ref<Entity[]>([])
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

/** 工站仅展示所选产线下的工站 */
const stationOptions = computed(() => stations.value.filter(s => Number(s.lineId) === Number(form.lineId)))
function onLineChange() {
  const first = stationOptions.value[0]
  form.stationId = first ? first.id : ''
}
function onStationChange() { /* 工站切换时刷新关键件提示 */ }
function opTagType(op: string) { return op === '上线' ? 'primary' : op === '过站' ? 'warning' : 'success' }

// 切换到上线/下线时清空工站，避免残留触发关键件绑定
watch(() => form.opType, (op) => { if (op !== '过站') form.stationId = '' })

const keyDialog = ref(false)
const keyRows = ref<any[]>([])
const lastScan = ref<Entity | null>(null)

const unusedBarcode = computed(() => table('barcode').find(b => b.status === '未使用'))
const stationProcess = computed(() => {
  const p = stations.value.find(s => Number(s.id) === Number(form.stationId))?.processType || ''
  return p ? p.split(',').filter(Boolean) : []
})
const stationProcessText = computed(() => stationProcess.value.join('、'))
const stationKeyCount = computed(() => keyPartConfigs.value.filter(c => c.status === '1' && stationProcess.value.includes(c.processType)).length)

function materialCode(id: any) { return table('material').find(m => Number(m.id) === Number(id))?.code || '—' }

async function loadRecords() {
  const res = await all('scanRecord')
  records.value = [...res.data].sort((a, b) => String(b.opTime).localeCompare(String(a.opTime))).slice(0, 12)
}

async function submitScan() {
  if (!form.barcode.trim()) { ElMessage.warning('请扫描或输入条码'); return }
  if (form.opType === '过站' && !form.stationId) { ElMessage.warning('过站扫码请选择工站'); return }
  scanning.value = true
  try {
    const res = await scanBarcode({
      barcode: form.barcode, opType: form.opType, operator: form.operator,
      lineId: form.lineId, stationId: form.opType === '过站' ? form.stationId : undefined,
      containerTypeId: form.containerTypeId || undefined,
      qty: form.qty,
    })
    if (res.code !== 200) {
      lastResult.value = { ok: false, title: '扫码失败', message: res.message }
      return
    }
    const rec = res.data
    lastResult.value = { ok: true, title: `${form.opType}成功`, message: `${rec.barcode} · ${res.message}` }
    form.barcode = ''
    loadRecords()

    // 下线装箱：每满 N 个弹窗扫描容器编码绑定
    checkOfflineBatch(rec)

    // 上线且工站工序 + 主物料命中关键件配置 → 弹出关键件绑定窗口
    const configs = form.opType === '上线'
      ? keyPartConfigs.value.filter(c => c.status === '1' && stationProcess.value.includes(c.processType) && Number(c.mainMaterialId) === Number(rec.materialId))
      : []
    if (configs.length && hasPerm('assembly:scan:keypart')) {
      lastScan.value = rec
      keyRows.value = configs.map(c => ({
        configId: c.id, materialId: c.childMaterialId,
        materialName: refLabel('material', c.childMaterialId),
        processType: c.processType, keyPartBarcode: '',
      }))
      keyDialog.value = true
    }
  } finally { scanning.value = false }
}

async function confirmKeyBinding() {
  if (!lastScan.value) return
  const empty = keyRows.value.find(r => !r.keyPartBarcode.trim())
  if (empty) { ElMessage.warning(`请扫描「${empty.materialName}」的关键件条码`); return }
  for (const r of keyRows.value) {
    const res = await createKeyPartScan({
      assemblyBarcode: lastScan.value.barcode,
      orderNo: lastScan.value.orderNo,
      materialId: r.materialId,
      keyPartBarcode: r.keyPartBarcode.trim(),
      scanner: form.operator,
      result: '匹配',
    })
    if (res.code !== 200) { ElMessage.error(res.message); return }
  }
  const count = keyRows.value.length
  keyDialog.value = false
  lastResult.value = {
    ok: true, title: '上线成功 · 关键件已绑定',
    message: `${lastScan.value.barcode} · 完成 ${count} 个关键件条码绑定，已写入关键件扫码记录`,
  }
  ElMessage.success(`已绑定 ${count} 个关键件`)
}

function skipKeyBinding() {
  keyDialog.value = false
  ElMessage.warning('已跳过关键件绑定，该 SN 未写入关键件绑定记录')
}

/* 下线装箱：每满 N 个弹窗扫描容器编码绑定 */
const containerDialog = ref(false)
const containerCode = ref('')
const offlinePending = ref<Entity[]>([])
const offlineBatchThreshold = ref(0)
let offlineCount = 0

function checkOfflineBatch(rec: Entity) {
  if (form.opType !== '下线') return
  const threshold = Number(offlineBatchThreshold.value) || 0
  if (threshold <= 0) return
  offlineCount++
  offlinePending.value.push(rec)
  if (offlineCount >= threshold) {
    containerDialog.value = true
    containerCode.value = ''
  }
}

async function confirmContainerBind() {
  if (!containerCode.value.trim()) { ElMessage.warning('请扫描或输入容器编码'); return }
  const res = await bindContainerOffline({
    containerCode: containerCode.value.trim(),
    containerTypeId: form.containerTypeId || undefined,
    sns: offlinePending.value.map(r => r.barcode),
    operator: form.operator,
  })
  if (res.code !== 200) { ElMessage.error(res.message); return }
  const count = offlinePending.value.length
  containerDialog.value = false
  offlinePending.value = []
  offlineCount = 0
  lastResult.value = {
    ok: true, title: '容器绑定成功',
    message: `容器 ${containerCode.value} 已绑定 ${count} 个下线 SN`,
  }
  ElMessage.success(`已绑定 ${count} 个 SN 到容器 ${containerCode.value}`)
}

function skipContainerBind() {
  containerDialog.value = false
  offlinePending.value = []
  offlineCount = 0
  ElMessage.warning('已跳过容器绑定，下线 SN 未关联容器')
}

onMounted(async () => {
  const [l, s, c, k] = await Promise.all([all('line'), all('station'), all('containerType'), all('keyPartConfig')])
  lines.value = l.data.filter(x => x.status === '1'); stations.value = s.data
  containerTypes.value = c.data; keyPartConfigs.value = k.data
  overflowCheck.value = param('OVERFLOW_CHECK', '1')
  offlineBatchThreshold.value = Number(param('OFFLINE_CONTAINER_BATCH', '0')) || 0
  const first = stationOptions.value[0]
  if (first) form.stationId = first.id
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
.kp-notice { margin-top: -6px; }
.scan-submit { width: 100%; height: 42px; margin-top: 4px; }
.result-box { display: flex; gap: 10px; align-items: flex-start; padding: 11px 13px; border-radius: var(--r-sm); margin-top: 14px; font-size: 12px; }
.result-box.ok { background: var(--success-bg); color: var(--success); }
.result-box.bad { background: var(--danger-bg); color: var(--danger); }
.result-box .el-icon { font-size: 17px; margin-top: 1px; }
.result-box strong { display: block; }
.result-box p { margin: 2px 0 0; font-size: 11px; opacity: 0.85; line-height: 1.5; }
.record-panel :deep(.el-table__header-wrapper th) { font-size: 11px; }
.container-code-input :deep(.el-input__wrapper) { box-shadow: none; border: 1px solid var(--steel-300); border-radius: var(--r-sm); padding: 10px 12px; background: var(--steel-50); }
.container-code-input :deep(.el-input__wrapper.is-focus) { background: #fff; border-color: var(--brand-500); box-shadow: 0 0 0 3px var(--brand-100); }
@media (max-width: 1000px) { .scan-layout { grid-template-columns: 1fr; } }
</style>
