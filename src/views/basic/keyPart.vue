<template>
  <div class="page">
    <div class="filter-bar">
      <el-form :model="query" @submit.prevent="load">
        <el-form-item label="主物料">
          <el-select v-model="query.mainMaterialId" clearable filterable placeholder="全部主物料" style="width: 190px">
            <el-option v-for="o in mainOptions" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="工序">
          <el-select v-model="query.processType" clearable placeholder="全部工序" style="width: 140px">
            <el-option v-for="o in processOptions" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item class="filter-actions">
          <el-button type="primary" :icon="Search" @click="load">查询</el-button>
          <el-button :icon="Refresh" @click="resetQuery">重置</el-button>
          <span class="filter-btn-sep"></span>
          <el-button type="primary" :icon="Plus" @click="openCreate">新增</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="notice-bar">
      <el-icon><InfoFilled /></el-icon>
      <div>
        <b>关键件绑定规则</b>：选择主物料后，关键件候选自动取自该物料 <b>BOM 下层物料</b>（PLM 下发）；
        工序选项来自「系统管理 → 字典管理 → 工序」。后续生产扫码命中该工序时，会弹窗要求扫描关键件条码完成绑定。
      </div>
    </div>

    <div class="table-panel">
      <div class="table-toolbar">
        <div class="table-toolbar-title">关键件维护 <small>共 {{ rows.length }} 条配置 · {{ activeCount }} 条启用</small></div>
        <el-tooltip content="刷新数据"><el-button link :icon="Refresh" @click="loadAll" /></el-tooltip>
      </div>
      <el-table :data="rows" v-loading="loading" stripe border style="width: 100%">
        <el-table-column type="index" label="#" width="50" align="center" />
        <el-table-column label="主物料" min-width="200">
          <template #default="{ row }">
            <span class="mono kp-code">{{ materialCode(row.mainMaterialId) }}</span> {{ materialName(row.mainMaterialId) }}
          </template>
        </el-table-column>
        <el-table-column label="关键件物料" min-width="210">
          <template #default="{ row }">
            <span class="mono kp-code">{{ materialCode(row.childMaterialId) }}</span> {{ materialName(row.childMaterialId) }}
          </template>
        </el-table-column>
        <el-table-column label="绑定工序" width="120">
          <template #default="{ row }"><el-tag size="small" type="warning" effect="plain">{{ row.processType }}</el-tag></template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }"><StatusTag :value="row.status" /></template>
        </el-table-column>
        <el-table-column prop="createTime" label="创建时间" width="150" />
        <el-table-column prop="remark" label="备注" min-width="180" show-overflow-tooltip />
        <el-table-column label="操作" width="130" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" size="small" @click="removeOne(row)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <div class="empty-hint"><strong>暂无关键件配置</strong>点击「新增」按主物料 BOM 配置关键件与工序</div>
        </template>
      </el-table>
    </div>

    <el-dialog v-model="dialogVisible" :title="editing ? '编辑关键件配置' : '新增关键件配置'" width="560px" append-to-body destroy-on-close>
      <el-form :model="form" label-width="110px">
        <el-form-item label="主物料" required>
          <el-select v-model="form.mainMaterialId" filterable placeholder="请选择主物料" style="width: 100%" @change="onMainChange">
            <el-option v-for="o in mainOptions" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
          <div class="field-hint">仅显示已下发 BOM 的主物料（成品）</div>
        </el-form-item>
        <el-form-item label="关键件" required>
          <el-select
            v-model="form.childMaterialId" filterable
            :disabled="!form.mainMaterialId"
            :placeholder="form.mainMaterialId ? '请选择 BOM 下层物料' : '请先选择主物料'"
            style="width: 100%"
          >
            <el-option v-for="o in bomChildren" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
          <div class="field-hint">选项来源：该主物料 BOM 清单的下层物料（PLM 下发，共 {{ bomChildren.length }} 项）</div>
        </el-form-item>
        <el-form-item label="工序" required>
          <el-select v-model="form.processType" filterable placeholder="请选择工序" style="width: 100%">
            <el-option v-for="o in processOptions" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
          <div class="field-hint">选项来源：系统管理 → 字典管理 → 工序</div>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="form.status" style="width: 100%">
            <el-option label="启用" value="1" />
            <el-option label="停用" value="0" />
          </el-select>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="选填，如装配工位绑定要求" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Search, Refresh, InfoFilled } from '@element-plus/icons-vue'
import StatusTag from '@/components/StatusTag.vue'
import { all, create, updateById, removeById } from '@/api'
import type { Entity } from '@/types'

const allRows = ref<Entity[]>([])
const rows = ref<Entity[]>([])
const materials = ref<Entity[]>([])
const boms = ref<Entity[]>([])
const bomItems = ref<Entity[]>([])
const processOptions = ref<Array<{ label: string; value: string }>>([])
const loading = ref(false)
const dialogVisible = ref(false)
const editing = ref(false)
const query = reactive<Record<string, any>>({ mainMaterialId: '', processType: '' })
const form = reactive<Entity>({ id: 0 })

const activeCount = computed(() => allRows.value.filter(r => r.status === '1').length)

/** 主物料：仅显示已下发 BOM 的物料 */
const mainOptions = computed(() => materials.value
  .filter(m => boms.value.some(b => Number(b.parentMaterialId) === Number(m.id)))
  .map(m => ({ label: `${m.code} ${m.name}`, value: Number(m.id) })))

/** 关键件候选：随主物料联动，取自该主物料 BOM 的下层物料 */
const bomChildren = computed(() => {
  const b = boms.value.find(x => Number(x.parentMaterialId) === Number(form.mainMaterialId))
  if (!b) return []
  const seen = new Set<number>()
  return bomItems.value
    .filter(i => Number(i.bomId) === Number(b.id) && Number(i.materialId) > 0)
    .filter(i => {
      const k = Number(i.materialId)
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
    .map(i => ({ label: `${i.childCode} ${i.childName}`, value: Number(i.materialId) }))
})

function materialCode(id: any) { return materials.value.find(m => Number(m.id) === Number(id))?.code || '—' }
function materialName(id: any) { return materials.value.find(m => Number(m.id) === Number(id))?.name || '—' }

async function loadAll() {
  loading.value = true
  try {
    const [cfg, mat, bm, bi, dicts] = await Promise.all([
      all('keyPartConfig'), all('material'), all('bom'), all('bomItem'), all('sysDict'),
    ])
    allRows.value = cfg.data
    materials.value = mat.data
    boms.value = bm.data
    bomItems.value = bi.data
    const dict = dicts.data.find(d => d.code === 'process_type')
    if (dict) {
      const ires = await all('sysDictItem', { dictId: dict.id })
      processOptions.value = ires.data
        .filter(i => i.status !== '0' && Number(i.udf1) === 1)
        .sort((a, b) => Number(a.sort) - Number(b.sort))
        .map(i => ({ label: i.label, value: i.value }))
    }
    load()
  } finally { loading.value = false }
}

function load() {
  rows.value = allRows.value.filter(r =>
    (!query.mainMaterialId || Number(r.mainMaterialId) === Number(query.mainMaterialId)) &&
    (!query.processType || r.processType === query.processType),
  ).sort((a, b) => Number(b.id) - Number(a.id))
}
function resetQuery() { query.mainMaterialId = ''; query.processType = ''; load() }

function onMainChange() { form.childMaterialId = '' }

function openCreate() {
  editing.value = false
  Object.assign(form, { id: 0, mainMaterialId: '', childMaterialId: '', processType: '', status: '1', remark: '' })
  dialogVisible.value = true
}
function openEdit(row: Entity) {
  editing.value = true
  Object.assign(form, { ...row })
  dialogVisible.value = true
}

async function submit() {
  if (!form.mainMaterialId) { ElMessage.warning('请选择主物料'); return }
  if (!form.childMaterialId) { ElMessage.warning('请选择关键件（BOM 下层物料）'); return }
  if (!form.processType) { ElMessage.warning('请选择工序'); return }
  const dup = allRows.value.some(r =>
    Number(r.mainMaterialId) === Number(form.mainMaterialId) &&
    Number(r.childMaterialId) === Number(form.childMaterialId) &&
    r.processType === form.processType &&
    Number(r.id) !== Number(form.id),
  )
  if (dup) { ElMessage.warning('该主物料 + 关键件 + 工序 已存在配置'); return }
  const payload = {
    mainMaterialId: Number(form.mainMaterialId), childMaterialId: Number(form.childMaterialId),
    processType: form.processType, status: form.status, remark: form.remark || '',
    createTime: form.createTime || new Date().toISOString().slice(0, 16).replace('T', ' '),
  }
  const res = editing.value
    ? await updateById('keyPartConfig', form.id, payload)
    : await create('keyPartConfig', payload)
  if (res.code === 200) {
    ElMessage.success(res.message)
    dialogVisible.value = false
    await loadAll()
  } else ElMessage.error(res.message)
}

async function removeOne(row: Entity) {
  try {
    await ElMessageBox.confirm(`确认删除「${materialName(row.mainMaterialId)} → ${materialName(row.childMaterialId)} · ${row.processType}」配置？`, '删除确认', { type: 'warning' })
  } catch { return }
  const res = await removeById('keyPartConfig', row.id)
  if (res.code === 200) { ElMessage.success(res.message); await loadAll() }
  else ElMessage.error(res.message)
}

onMounted(loadAll)
</script>

<style scoped>
.kp-code { font-size: 10.5px; color: var(--brand-700); margin-right: 4px; }
</style>
