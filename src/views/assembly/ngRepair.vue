<template>
  <div class="page">
    <div class="filter-bar filter-bar--actions">
      <el-form @submit.prevent>
        <el-form-item class="filter-actions">
          <el-tag type="warning" effect="plain" size="small">不良维修作业</el-tag>
          <span class="filter-btn-sep"></span>
          <el-button :icon="Refresh" size="small" @click="loadList">刷新</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="notice-bar">
      <el-icon><InfoFilled /></el-icon>
      <div>
        批量扫描待维修的 <b>SN</b>，系统自动带出不良记录单；逐台选择维修结果
        <b>通过 / 不通过报废</b>，提交后关闭对应不良记录单（同步更新「不良记录」列表状态）。
      </div>
    </div>

    <div class="scan-layout">
      <div class="panel scan-panel">
        <div class="panel-head"><strong>批量维修作业台</strong><small>扫描后回车，可连续扫描多台</small></div>
        <div class="scan-body">
          <div class="scan-input-wrap">
            <div class="scan-label">扫描待维修 SN <span class="text-danger">*</span></div>
            <el-input
              ref="snRef" v-model="scanSn" size="large" placeholder="扫描 SN，回车加入待维修清单"
              :prefix-icon="Ticket" clearable @keyup.enter="addScan"
            />
            <div class="scan-tip">试试：<code class="mono" @click="scanSn = sampleSn">{{ sampleSn }}</code></div>
          </div>

          <div v-if="queue.length" class="queue-panel">
            <div class="queue-head">
              <strong>待维修清单（{{ queue.length }} 台）</strong>
              <el-button link type="danger" size="small" @click="queue = []">清空</el-button>
            </div>
            <el-table :data="queue" border size="small" style="width: 100%" max-height="300">
              <el-table-column type="index" label="#" width="42" align="center" />
              <el-table-column prop="no" label="单据号" width="150"><template #default="{ row }"><span class="text-mono" style="font-size: 10px">{{ row.no }}</span></template></el-table-column>
              <el-table-column prop="sn" label="SN" width="150"><template #default="{ row }"><span class="text-mono" style="font-size: 10px">{{ row.sn }}</span></template></el-table-column>
              <el-table-column prop="defectType" label="缺陷类型" width="95" />
              <el-table-column label="操作" width="60" align="center">
                <template #default="{ row }"><el-button link type="danger" size="small" @click="removeQueue(row)">移除</el-button></template>
              </el-table-column>
            </el-table>
          </div>
          <div v-else class="queue-empty">尚未扫描 SN，扫描后在此逐台查看</div>

          <div class="repair-grid">
            <el-form-item label="维修人" required>
              <el-select v-model="operator" filterable allow-create style="width: 100%">
                <el-option v-for="o in operators" :key="o" :label="o" :value="o" />
              </el-select>
            </el-form-item>
            <el-form-item label="维修结果" required>
              <el-select v-model="repairResult" placeholder="请选择维修结果" style="width: 100%">
                <el-option label="维修通过" value="维修通过" />
                <el-option label="不通过报废" value="已报废" />
              </el-select>
            </el-form-item>
          </div>

          <el-button v-if="permOk('assembly:ng:repair')" type="primary" size="large" class="scan-submit" :loading="submitting" :disabled="!queue.length" @click="submitRepair">
            <el-icon><CircleCheck /></el-icon> 提交维修（{{ queue.length }} 台）
          </el-button>

          <div v-if="lastResult" class="result-box" :class="lastResult.ok ? 'ok' : 'bad'">
            <el-icon><component :is="lastResult.ok ? 'CircleCheckFilled' : 'CircleCloseFilled'" /></el-icon>
            <div><strong>{{ lastResult.title }}</strong><p>{{ lastResult.message }}</p></div>
          </div>
        </div>
      </div>

      <div class="panel record-panel">
        <div class="panel-head">
          <div><strong>不良维修记录</strong><small>提交后实时更新</small></div>
          <el-button link type="primary" size="small" @click="$router.push('/assembly/ng-record')">不良记录 →</el-button>
        </div>
        <el-table :data="completedRecords" stripe border size="small" style="width: 100%" max-height="640">
          <el-table-column prop="no" label="单据号" width="160"><template #default="{ row }"><span class="text-mono" style="font-size: 10px">{{ row.no }}</span></template></el-table-column>
          <el-table-column prop="sn" label="SN" width="150"><template #default="{ row }"><span class="text-mono" style="font-size: 10px">{{ row.sn }}</span></template></el-table-column>
          <el-table-column label="物料" min-width="140"><template #default="{ row }">{{ materialText(row.materialId) }}</template></el-table-column>
          <el-table-column prop="defectType" label="缺陷类型" width="95" />
          <el-table-column label="维修结果" width="95"><template #default="{ row }"><el-tag size="small" :type="row.status === '维修通过' ? 'success' : 'danger'" effect="plain">{{ row.status }}</el-tag></template></el-table-column>
          <el-table-column prop="handler" label="维修人" width="80" />
          <el-table-column prop="handleTime" label="处理时间" width="140" />
        </el-table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Ticket, Refresh, InfoFilled, CircleCheck } from '@element-plus/icons-vue'
import { all, submitAssemblyNgRepair } from '@/api'
import { hasPerm } from '@/utils/perm'
import { findById } from '@/mock/db'

const permOk = (code: string) => hasPerm(code)
import type { Entity } from '@/types'

const operators = ['张琪', '李英', '王刚', '陈静', '刘伟']
const scanSn = ref('')
const snRef = ref<any>()
const operator = ref('张琪')
const repairResult = ref('')
const queue = ref<Array<{ id: number; no: string; sn: string; defectType: string }>>([])
const seen = ref<Set<string>>(new Set())
const records = ref<Entity[]>([])
const submitting = ref(false)
const lastResult = ref<{ ok: boolean; title: string; message: string } | null>(null)
const sampleSn = ref('')

const materialText = (id: number) => { const m = findById('material', id); return m ? `${m.code} ${m.name}` : '—' }

/** 右侧展示已完成（维修通过 / 已报废）的记录；待维修记录仅用于扫描匹配 */
const completedRecords = computed(() => [...records.value]
  .filter(r => r.status === '维修通过' || r.status === '已报废')
  .sort((a, b) => String(b.handleTime).localeCompare(String(a.handleTime))))

async function loadList() {
  const res = await all('assemblyNgRecord')
  records.value = [...res.data]
}

async function addScan() {
  const sn = scanSn.value.trim()
  if (!sn) return
  const pending = records.value.find(r => r.sn === sn && r.status === '待维修')
  if (!pending) {
    lastResult.value = { ok: false, title: '无可维修记录', message: `SN「${sn}」不存在或没有待维修的不良记录单` }
    scanSn.value = ''
    return
  }
  if (seen.value.has(sn)) {
    lastResult.value = { ok: false, title: '重复扫描', message: `SN「${sn}」已在待维修清单中` }
    scanSn.value = ''
    return
  }
  seen.value.add(sn)
  queue.value.push({ id: pending.id, no: pending.no, sn, defectType: pending.defectType })
  lastResult.value = null
  scanSn.value = ''
  nextTick(() => snRef.value?.focus())
}

function removeQueue(row: any) {
  queue.value = queue.value.filter(q => q.id !== row.id)
  seen.value.delete(row.sn)
}

async function submitRepair() {
  if (!queue.value.length) { lastResult.value = { ok: false, title: '清单为空', message: '请先扫描待维修 SN' }; return }
  if (!repairResult.value) { lastResult.value = { ok: false, title: '维修结果未选', message: '请在维修人下方选择维修结果' }; return }
  submitting.value = true
  try {
    const res = await submitAssemblyNgRepair({
      items: queue.value.map(q => ({ id: q.id, result: repairResult.value === '维修通过' ? '维修通过' : '已报废' })),
      operator: operator.value,
    })
    if (res.code !== 200) { lastResult.value = { ok: false, title: '提交失败', message: res.message }; return }
    lastResult.value = { ok: true, title: '维修提交成功', message: `已处理 ${res.data.length} 台，对应不良记录单已关闭` }
    ElMessage.success(`已处理 ${res.data.length} 台，不良记录单已关闭`)
    queue.value = []
    seen.value.clear()
    repairResult.value = ''
    loadList()
  } finally { submitting.value = false }
}

onMounted(async () => {
  await loadList()
  const res = await all('assemblyNgRecord')
  sampleSn.value = (res.data.find(r => r.status === '待维修') || res.data[0])?.sn || ''
})
</script>

<style scoped>
.scan-layout { display: grid; grid-template-columns: 460px 1fr; gap: 14px; align-items: start; }
.panel { background: #fff; border: 1px solid var(--steel-200); border-radius: var(--r-md); overflow: hidden; }
.panel-head { display: flex; justify-content: space-between; align-items: center; padding: 13px 16px; border-bottom: 1px solid var(--steel-100); }
.panel-head strong { font-family: var(--font-display); font-size: 14px; }
.panel-head small { display: block; font-size: 10.5px; color: var(--steel-500); margin-top: 2px; }
.scan-body { padding: 18px 18px 20px; }
.scan-input-wrap { margin-bottom: 14px; }
.scan-label { font-size: 12px; font-weight: 600; color: var(--steel-700); margin-bottom: 7px; }
.scan-input-wrap :deep(.el-input__wrapper) { box-shadow: none; border: 1px solid var(--steel-300); border-radius: var(--r-sm); padding: 10px 12px; background: var(--steel-50); }
.scan-input-wrap :deep(.el-input__wrapper.is-focus) { background: #fff; border-color: var(--brand-500); box-shadow: 0 0 0 3px var(--brand-100); }
.scan-tip { margin-top: 7px; font-size: 10.5px; color: var(--steel-500); }
.scan-tip code { cursor: pointer; color: var(--brand-700); background: var(--brand-50); padding: 2px 5px; border-radius: 2px; }
.queue-panel { border: 1px solid var(--steel-200); border-radius: var(--r-sm); padding: 10px; margin-bottom: 12px; }
.queue-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; font-size: 12px; }
.queue-empty { padding: 26px 0; text-align: center; font-size: 12px; color: var(--steel-500); border: 1px dashed var(--steel-300); border-radius: var(--r-sm); margin-bottom: 12px; }
.repair-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; margin-bottom: 12px; }
.repair-grid :deep(.el-form-item__label) { font-size: 11px; font-weight: 550; color: var(--steel-600); }
.repair-grid :deep(.el-form-item) { margin-bottom: 0; }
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
