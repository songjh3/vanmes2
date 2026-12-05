<template>
  <div class="page">
    <div class="filter-bar filter-bar--actions">
      <el-form @submit.prevent>
        <el-form-item class="filter-actions">
          <el-tag type="danger" effect="plain" size="small">不良记录作业</el-tag>
          <span class="filter-btn-sep"></span>
          <el-button :icon="Refresh" size="small" @click="loadList">刷新列表</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="notice-bar">
      <el-icon><InfoFilled /></el-icon>
      <div>
        扫描总装 <b>SN</b>（产品条码）并选择缺陷类型，提交后创建不良记录单；
        单据进入「总装管理 → 不良维修」待维修清单，维修完成后单据关闭。
      </div>
    </div>

    <div class="scan-layout">
      <div class="panel scan-panel">
        <div class="panel-head"><strong>不良记录作业台</strong><small>支持扫码枪输入后回车</small></div>
        <div class="scan-body">
          <div class="scan-input-wrap">
            <div class="scan-label">总装 SN <span class="text-danger">*</span></div>
            <el-input
              v-model="form.sn" size="large" placeholder="扫描或输入总装 SN，回车创建记录"
              :prefix-icon="Ticket" clearable @keyup.enter="createRecord"
            />
            <div class="scan-tip">试试：<code class="mono" @click="form.sn = sampleSn">{{ sampleSn }}</code></div>
          </div>

          <div class="scan-grid">
            <el-form-item label="缺陷类型" required>
              <el-select v-model="form.defectType" placeholder="请选择缺陷类型" style="width: 100%">
                <el-option v-for="t in defectTypes" :key="t" :label="t" :value="t" />
              </el-select>
            </el-form-item>
            <el-form-item label="操作人">
              <el-select v-model="form.operator" filterable allow-create style="width: 100%">
                <el-option v-for="o in operators" :key="o" :label="o" :value="o" />
              </el-select>
            </el-form-item>
          </div>

          <el-button type="primary" size="large" class="scan-submit" :loading="creating" @click="createRecord">
            <el-icon><Warning /></el-icon> 创建不良记录
          </el-button>

          <div v-if="lastResult" class="result-box" :class="lastResult.ok ? 'ok' : 'bad'">
            <el-icon><component :is="lastResult.ok ? 'CircleCheckFilled' : 'CircleCloseFilled'" /></el-icon>
            <div><strong>{{ lastResult.title }}</strong><p>{{ lastResult.message }}</p></div>
          </div>
        </div>
      </div>

      <div class="panel record-panel">
        <div class="panel-head">
          <div><strong>不良记录列表</strong><small>按创建时间倒序</small></div>
          <el-button link type="primary" size="small" @click="$router.push('/assembly/ng-repair')">去维修 →</el-button>
        </div>
        <el-table :data="records" stripe border size="small" style="width: 100%" max-height="640">
          <el-table-column prop="no" label="单据号" width="160"><template #default="{ row }"><span class="text-mono" style="font-size: 10px">{{ row.no }}</span></template></el-table-column>
          <el-table-column prop="sn" label="总装 SN" width="160"><template #default="{ row }"><span class="text-mono" style="font-size: 10px">{{ row.sn }}</span></template></el-table-column>
          <el-table-column label="物料" min-width="150"><template #default="{ row }">{{ materialText(row.materialId) }}</template></el-table-column>
          <el-table-column prop="defectType" label="缺陷类型" width="100" />
          <el-table-column label="状态" width="95"><template #default="{ row }"><el-tag size="small" :type="statusType(row.status)" effect="plain">{{ row.status }}</el-tag></template></el-table-column>
          <el-table-column prop="creator" label="创建人" width="80" />
          <el-table-column prop="createTime" label="创建时间" width="140" />
          <el-table-column label="处理人" width="80"><template #default="{ row }">{{ row.handler || '—' }}</template></el-table-column>
        </el-table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Ticket, Refresh, InfoFilled, Warning } from '@element-plus/icons-vue'
import { all, createAssemblyNgRecord } from '@/api'
import { findById, table } from '@/mock/db'
import type { Entity } from '@/types'

const defectTypes = ['外观缺陷', '尺寸超差', '功能不良', '装配错位', '标识错误', '包装破损']
const operators = ['张琪', '李英', '王刚', '陈静', '刘伟']
const form = reactive<any>({ sn: '', defectType: '', operator: '张琪' })
const creating = ref(false)
const lastResult = ref<{ ok: boolean; title: string; message: string } | null>(null)
const records = ref<Entity[]>([])
const sampleSn = ref('')

const materialText = (id: number) => { const m = findById('material', id); return m ? `${m.code} ${m.name}` : '—' }
function statusType(s: string) { return s === '待维修' ? 'warning' : s === '维修通过' ? 'success' : 'danger' }

async function loadList() {
  const res = await all('assemblyNgRecord')
  records.value = [...res.data].sort((a, b) => String(b.createTime).localeCompare(String(a.createTime)))
}

async function createRecord() {
  const sn = form.sn.trim()
  if (!sn) { lastResult.value = { ok: false, title: '缺少 SN', message: '请先扫描总装 SN' }; return }
  if (!form.defectType) { lastResult.value = { ok: false, title: '缺少缺陷类型', message: '请选择缺陷类型' }; return }
  creating.value = true
  try {
    const res = await createAssemblyNgRecord({ sn, defectType: form.defectType, operator: form.operator })
    if (res.code !== 200) { lastResult.value = { ok: false, title: '创建失败', message: res.message }; return }
    lastResult.value = { ok: true, title: '不良记录创建成功', message: `${res.data.no} · ${sn} · 待维修` }
    ElMessage.success(`不良记录单 ${res.data.no} 已创建`)
    form.sn = ''
    loadList()
  } finally { creating.value = false }
}

onMounted(async () => {
  const res = await all('barcode')
  sampleSn.value = (res.data.find(x => x.status === '已上线') || res.data[0])?.barcode || ''
  loadList()
})
</script>

<style scoped>
.scan-layout { display: grid; grid-template-columns: 420px 1fr; gap: 14px; align-items: start; }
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
