<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">{{ kind === 'equipment' ? '设备保养单' : '模具保养单' }}</h1>
        <div class="page-desc">根据保养规则生成或手工创建，记录保养项、结果、保养人与时间。</div>
      </div>
      <div class="page-actions"><el-button type="primary" :icon="Plus" @click="genDialog = true">按规则生成保养单</el-button></div>
    </div>

    <div class="notice-bar"><el-icon><InfoFilled /></el-icon><div>规则支持<b>按天</b>与<b>按次数</b>两种周期；生成保养单后自动顺延下次保养日期。</div></div>

    <div class="filter-bar">
      <el-form :model="query" @submit.prevent="handleSearch">
        <el-form-item label="保养单号"><el-input v-model="query.orderNo" clearable placeholder="搜索单号" style="width: 170px" /></el-form-item>
        <el-form-item :label="kind === 'equipment' ? '设备' : '模具'">
          <el-select v-model="query[refField]" clearable filterable style="width: 175px">
            <el-option v-for="a in assets" :key="a.id" :label="`${a.code} ${a.name}`" :value="a.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态"><el-select v-model="query.status" clearable style="width: 120px"><el-option v-for="s in ['待保养','保养中','保养完成']" :key="s" :label="s" :value="s" /></el-select></el-form-item>
        <el-form-item><el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button><el-button :icon="Refresh" @click="handleReset">重置</el-button></el-form-item>
      </el-form>
    </div>

    <div class="table-panel">
      <div class="table-toolbar"><div class="table-toolbar-title">保养单列表 <small>共 {{ total }} 单</small></div></div>
      <el-table :data="rows" v-loading="loading" stripe border style="width: 100%">
        <el-table-column type="index" label="#" width="46" align="center" />
        <el-table-column prop="orderNo" label="保养单号" width="170"><template #default="{ row }"><span class="text-mono">{{ row.orderNo }}</span></template></el-table-column>
        <el-table-column :label="kind === 'equipment' ? '设备' : '模具'" min-width="175"><template #default="{ row }">{{ assetText(row[refField]) }}</template></el-table-column>
        <el-table-column prop="items" label="保养项" min-width="210" />
        <el-table-column prop="result" label="结果" width="90"><template #default="{ row }"><StatusTag v-if="row.result" :value="row.result" /><span v-else class="text-muted">—</span></template></el-table-column>
        <el-table-column prop="maintainer" label="保养人" width="90" />
        <el-table-column prop="maintainTime" label="保养时间" width="140" />
        <el-table-column prop="status" label="状态" width="100"><template #default="{ row }"><StatusTag :value="row.status" /></template></el-table-column>
        <el-table-column label="操作" width="105" fixed="right" align="center">
          <template #default="{ row }"><el-button link type="primary" size="small" @click="openFinish(row)">登记保养</el-button></template>
        </el-table-column>
        <template #empty><div class="empty-hint"><strong>暂无保养单</strong>点击「按规则生成保养单」</div></template>
      </el-table>
      <div class="pagination-wrap"><el-pagination v-model:current-page="query.page" v-model:page-size="query.pageSize" :total="total" :page-sizes="[10,20,50]" layout="total, sizes, prev, pager, next" @size-change="load" @current-change="load" /></div>
    </div>

    <el-dialog v-model="genDialog" title="按规则生成保养单" width="520px" append-to-body>
      <el-form :model="genForm" label-width="95px">
        <el-form-item label="保养规则">
          <el-select v-model="genForm.ruleId" style="width: 100%">
            <el-option v-for="r in rules" :key="r.id" :label="`${assetText(r[refField])} · ${r.cycleType} ${r.cycleValue} · 下次 ${r.nextDate}`" :value="r.id" />
          </el-select>
        </el-form-item>
        <div v-if="selectedRule" class="notice-bar"><el-icon><InfoFilled /></el-icon><div>保养项：{{ selectedRule.items }}　|　下次保养：{{ selectedRule.nextDate }}</div></div>
      </el-form>
      <template #footer><el-button @click="genDialog = false">取消</el-button><el-button type="primary" @click="generate">生成</el-button></template>
    </el-dialog>

    <el-dialog v-model="finishDialog" title="登记保养结果" width="480px" append-to-body>
      <el-form :model="finishForm" label-width="95px">
        <el-form-item label="保养项"><el-input v-model="finishForm.items" type="textarea" :rows="2" /></el-form-item>
        <el-form-item label="保养结果"><el-radio-group v-model="finishForm.result"><el-radio value="正常">正常</el-radio><el-radio value="异常">异常</el-radio></el-radio-group></el-form-item>
        <el-form-item label="保养人"><el-select v-model="finishForm.maintainer" filterable allow-create style="width: 100%"><el-option v-for="i in ['王刚','刘伟','陈静']" :key="i" :label="i" :value="i" /></el-select></el-form-item>
        <el-form-item label="备注"><el-input v-model="finishForm.remark" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="finishDialog = false">取消</el-button><el-button type="primary" @click="saveFinish">保存</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Plus, Search, Refresh, InfoFilled } from '@element-plus/icons-vue'
import StatusTag from './StatusTag.vue'
import { list, all, updateById, generateMaintenance } from '@/api'
import { findById, refLabel } from '@/mock/db'
import { now } from '@/utils'
import type { Entity } from '@/types'

const props = defineProps<{ kind: 'equipment' | 'mold' }>()
const isEq = computed(() => props.kind === 'equipment')
const resource = computed(() => isEq.value ? 'equipMaintenance' : 'moldMaintenance')
const ruleResource = computed(() => isEq.value ? 'equipRule' : 'moldRule')
const assetResource = computed(() => isEq.value ? 'equipment' : 'mold')
const refField = computed(() => isEq.value ? 'equipmentId' : 'moldId')

const rows = ref<Entity[]>([]); const total = ref(0); const loading = ref(false)
const assets = ref<Entity[]>([]); const rules = ref<Entity[]>([])
const genDialog = ref(false); const finishDialog = ref(false)
const genForm = reactive({ ruleId: '' }); const finishForm = reactive<Entity>({})
const query = reactive<Record<string, any>>({ page: 1, pageSize: 10, orderNo: '', status: '' })

const assetText = (id: number) => { const a = findById(assetResource.value, id); return a ? `${a.code} ${a.name}` : refLabel(assetResource.value, id) }
const selectedRule = computed(() => rules.value.find(r => r.id === genForm.ruleId))

async function load() {
  loading.value = true
  try { const res = await list(resource.value, { ...query }); if (res.code === 200) { rows.value = res.data.list; total.value = res.data.total } }
  finally { loading.value = false }
}
function handleSearch() { query.page = 1; load() }
function handleReset() { Object.assign(query, { page: 1, orderNo: '', status: '', [refField.value]: '' }); load() }
async function generate() {
  if (!genForm.ruleId) { ElMessage.warning('请选择保养规则'); return }
  const res = await generateMaintenance(props.kind, Number(genForm.ruleId))
  if (res.code === 200) { ElMessage.success(res.message); genDialog.value = false; query[refField.value] = ''; load() } else ElMessage.error(res.message)
}
function openFinish(row: Entity) { Object.assign(finishForm, row); finishDialog.value = true }
async function saveFinish() {
  const res = await updateById(resource.value, finishForm.id, {
    items: finishForm.items, result: finishForm.result, maintainer: finishForm.maintainer,
    maintainTime: now(), remark: finishForm.remark, status: '保养完成',
  })
  if (res.code === 200) { ElMessage.success('保养结果已登记'); finishDialog.value = false; load() }
}
onMounted(async () => {
  query[refField.value] = ''
  const [a, r] = await Promise.all([all(assetResource.value), all(ruleResource.value)])
  assets.value = a.data; rules.value = r.data
  load()
})
</script>
