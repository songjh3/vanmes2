<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">{{ kind === 'equipment' ? '设备点检单' : '模具点检单' }}</h1>
        <div class="page-desc">按点检项模板记录正常 / 异常，异常需填写描述并跟踪处理。</div>
      </div>
      <div class="page-actions"><el-button type="primary" :icon="Plus" @click="openCreate">新建点检单</el-button></div>
    </div>

    <div class="metric-strip mb-3">
      <div class="metric"><div class="metric-label">点检单总数</div><div class="metric-value">{{ stats.total }}</div></div>
      <div class="metric"><div class="metric-label">正常</div><div class="metric-value">{{ stats.normal }}</div></div>
      <div class="metric metric--danger"><div class="metric-label">异常</div><div class="metric-value">{{ stats.abnormal }}</div></div>
    </div>

    <div class="filter-bar">
      <el-form :model="query" @submit.prevent="handleSearch">
        <el-form-item label="点检单号"><el-input v-model="query.checkNo" clearable placeholder="搜索单号" style="width: 170px" /></el-form-item>
        <el-form-item :label="kind === 'equipment' ? '设备' : '模具'">
          <el-select v-model="query[refField]" clearable filterable style="width: 175px">
            <el-option v-for="a in assets" :key="a.id" :label="`${a.code} ${a.name}`" :value="a.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="结果"><el-select v-model="query.result" clearable style="width: 110px"><el-option label="正常" value="正常" /><el-option label="异常" value="异常" /></el-select></el-form-item>
        <el-form-item><el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button><el-button :icon="Refresh" @click="handleReset">重置</el-button></el-form-item>
      </el-form>
    </div>

    <div class="table-panel">
      <div class="table-toolbar"><div class="table-toolbar-title">点检单列表 <small>共 {{ total }} 单</small></div></div>
      <el-table :data="rows" v-loading="loading" stripe border style="width: 100%">
        <el-table-column type="index" label="#" width="46" align="center" />
        <el-table-column prop="checkNo" label="点检单号" width="170"><template #default="{ row }"><span class="text-mono">{{ row.checkNo }}</span></template></el-table-column>
        <el-table-column :label="kind === 'equipment' ? '设备' : '模具'" min-width="175"><template #default="{ row }">{{ assetText(row[refField]) }}</template></el-table-column>
        <el-table-column prop="items" label="点检项" min-width="180" />
        <el-table-column prop="result" label="结果" width="90"><template #default="{ row }"><StatusTag :value="row.result" /></template></el-table-column>
        <el-table-column prop="abnormalDesc" label="异常描述" min-width="180"><template #default="{ row }"><span :class="row.abnormalDesc ? 'text-danger' : 'text-muted'">{{ row.abnormalDesc || '—' }}</span></template></el-table-column>
        <el-table-column prop="checker" label="点检人" width="90" />
        <el-table-column prop="checkTime" label="点检时间" width="140" />
        <el-table-column label="操作" width="105" fixed="right" align="center">
          <template #default="{ row }"><el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button></template>
        </el-table-column>
        <template #empty><div class="empty-hint"><strong>暂无点检单</strong>点击「新建点检单」开始</div></template>
      </el-table>
      <div class="pagination-wrap"><el-pagination v-model:current-page="query.page" v-model:page-size="query.pageSize" :total="total" :page-sizes="[10,20,50]" layout="total, sizes, prev, pager, next" @size-change="load" @current-change="load" /></div>
    </div>

    <el-dialog v-model="dialog" :title="editing ? '编辑点检单' : '新建点检单'" width="520px" append-to-body>
      <el-form :model="form" label-width="95px">
        <el-form-item :label="kind === 'equipment' ? '设备' : '模具'" required>
          <el-select v-model="form[refField]" filterable style="width: 100%">
            <el-option v-for="a in assets" :key="a.id" :label="`${a.code} ${a.name}`" :value="a.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="点检项"><el-input v-model="form.items" type="textarea" :rows="2" /></el-form-item>
        <el-form-item label="点检结果"><el-radio-group v-model="form.result"><el-radio value="正常">正常</el-radio><el-radio value="异常">异常</el-radio></el-radio-group></el-form-item>
        <el-form-item v-if="form.result === '异常'" label="异常描述"><el-input v-model="form.abnormalDesc" type="textarea" :rows="2" placeholder="请描述异常情况" /></el-form-item>
        <el-form-item label="点检人"><el-select v-model="form.checker" filterable allow-create style="width: 100%"><el-option v-for="i in ['王刚','刘伟','陈静','李英']" :key="i" :label="i" :value="i" /></el-select></el-form-item>
      </el-form>
      <template #footer><el-button @click="dialog = false">取消</el-button><el-button type="primary" @click="save">保存</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Plus, Search, Refresh } from '@element-plus/icons-vue'
import StatusTag from './StatusTag.vue'
import { list, all, create, updateById } from '@/api'
import { findById, refLabel } from '@/mock/db'
import { now, makeNo } from '@/utils'
import type { Entity } from '@/types'

const props = defineProps<{ kind: 'equipment' | 'mold' }>()
const isEq = computed(() => props.kind === 'equipment')
const resource = computed(() => isEq.value ? 'equipCheck' : 'moldCheck')
const assetResource = computed(() => isEq.value ? 'equipment' : 'mold')
const refField = computed(() => isEq.value ? 'equipmentId' : 'moldId')

const rows = ref<Entity[]>([]); const total = ref(0); const loading = ref(false)
const assets = ref<Entity[]>([]); const stats = reactive({ total: 0, normal: 0, abnormal: 0 })
const dialog = ref(false); const editing = ref(false); const form = reactive<Entity>({})
const query = reactive<Record<string, any>>({ page: 1, pageSize: 10, checkNo: '', result: '' })

const assetText = (id: number) => { const a = findById(assetResource.value, id); return a ? `${a.code} ${a.name}` : refLabel(assetResource.value, id) }
async function load() {
  loading.value = true
  try {
    const res = await list(resource.value, { ...query })
    if (res.code === 200) { rows.value = res.data.list; total.value = res.data.total }
    const a = await all(resource.value)
    stats.total = a.data.length
    stats.normal = a.data.filter(r => r.result === '正常').length
    stats.abnormal = a.data.filter(r => r.result === '异常').length
  } finally { loading.value = false }
}
function handleSearch() { query.page = 1; load() }
function handleReset() { Object.assign(query, { page: 1, checkNo: '', result: '', [refField.value]: '' }); load() }
function openCreate() {
  editing.value = false
  Object.assign(form, { id: undefined, [refField.value]: '', items: '安全装置、运行状态、外观', result: '正常', abnormalDesc: '', checker: '王刚', checkTime: now(), status: '已完成', checkNo: makeNo(isEq.value ? 'EC' : 'MC', 1) })
  dialog.value = true
}
function openEdit(row: Entity) { editing.value = true; Object.assign(form, row); dialog.value = true }
async function save() {
  if (!form[refField.value]) { ElMessage.warning('请选择对象'); return }
  const payload = { ...form, checkTime: form.checkTime || now(), status: form.result === '异常' ? '待处理' : '已完成' }
  const res = editing.value ? await updateById(resource.value, form.id, payload) : await create(resource.value, payload)
  if (res.code === 200) { ElMessage.success('保存成功'); dialog.value = false; load() } else ElMessage.error(res.message)
}
onMounted(async () => { query[refField.value] = ''; const a = await all(assetResource.value); assets.value = a.data; load() })
</script>
