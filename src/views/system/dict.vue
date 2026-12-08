<template>
  <div class="page">
    <div class="dict-layout">
      <!-- 左侧：字典类型 -->
      <div class="dict-left">
        <div class="panel-head">
          <strong>字典类型</strong>
          <el-button type="primary" plain size="small" :icon="Plus" @click="openType()">新增</el-button>
        </div>
        <div class="filter-bar">
          <el-input v-model="typeQuery.name" placeholder="字典类型名称" clearable size="small" style="width: 100%" @keyup.enter="loadTypes" />
        </div>
        <el-table
          :data="filteredTypes"
          stripe border size="small"
          highlight-current-row
          style="width: 100%"
          @row-click="selectType"
        >
          <el-table-column prop="name" label="字典类型名称" min-width="120" show-overflow-tooltip />
          <el-table-column prop="code" label="字典类型编码" min-width="100" show-overflow-tooltip />
          <el-table-column prop="status" label="状态" width="70" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="row.status === '1' ? 'success' : 'danger'" effect="plain">
                {{ row.status === '1' ? '正常' : '停用' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="120" align="center">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click.stop="openType(row)">编辑</el-button>
              <el-button link type="danger" size="small" @click.stop="delType(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <!-- 右侧：字典项 -->
      <div class="dict-right">
        <div class="panel-head">
          <div>
            <strong>{{ current ? `${current.name} · 字典项` : '字典项' }}</strong>
            <small v-if="current">{{ current.code }} · 排序值越小越靠前</small>
          </div>
          <div class="head-actions">
            <el-button type="primary" plain size="small" :icon="Plus" @click="openItem()" :disabled="!current">新增字典项</el-button>
          </div>
        </div>
        <el-table :data="items" stripe border size="small" style="width: 100%">
          <el-table-column type="index" label="#" width="46" align="center" />
          <el-table-column prop="label" label="标签" min-width="150" />
          <el-table-column prop="value" label="值" min-width="120" />
          <el-table-column prop="udf1" label="UDF1 工序性质" width="120" align="center">
            <template #default="{ row }">
              <el-tag v-if="row.udf1 !== undefined && row.udf1 !== null" size="small" :type="row.udf1 === 1 ? 'warning' : row.udf1 === 2 ? 'danger' : 'info'" effect="plain">{{ udf1Label(row.udf1) }}</el-tag>
              <span v-else style="color: var(--steel-400)">—</span>
            </template>
          </el-table-column>
          <el-table-column prop="sort" label="排序" width="80" align="center" />
          <el-table-column prop="status" label="状态" width="90" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="row.status === '1' ? 'success' : 'danger'" effect="plain">
                {{ row.status === '1' ? '正常' : '停用' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="120" align="center">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openItem(row)">编辑</el-button>
              <el-button link type="danger" size="small" @click="delItem(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </div>

    <!-- 字典类型弹窗 -->
    <el-dialog v-model="typeDialog" :title="typeEditing ? '编辑字典类型' : '新增字典类型'" width="540px" append-to-body :close-on-click-modal="false">
      <el-form :model="typeForm" label-width="90px" class="dict-type-form">
        <el-form-item label="类型名称"><el-input v-model="typeForm.name" placeholder="请输入字典类型名称" /></el-form-item>
        <el-form-item v-if="typeEditing" label="类型编码"><el-input v-model="typeForm.code" disabled /></el-form-item>
        <el-form-item label="备注"><el-input v-model="typeForm.remark" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="typeDialog = false">取消</el-button><el-button type="primary" @click="saveType">保存</el-button></template>
    </el-dialog>

    <!-- 字典项弹窗 -->
    <el-dialog v-model="itemDialog" :title="itemEditing ? '编辑字典项' : '新增字典项'" width="600px" append-to-body :close-on-click-modal="false">
      <el-form :model="itemForm" label-width="100px" class="dict-item-form">
        <div class="dict-item-grid">
          <el-form-item label="字典类型">
            <el-select v-model="itemForm.dictId" style="width: 100%" placeholder="请选择字典类型">
              <el-option v-for="d in dicts" :key="d.id" :label="d.name" :value="d.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="标签"><el-input v-model="itemForm.label" placeholder="请输入标签" /></el-form-item>
          <el-form-item label="值"><el-input v-model="itemForm.value" placeholder="请输入值" /></el-form-item>
          <el-form-item label="UDF1 工序性质">
            <el-select v-model="itemForm.udf1" clearable style="width: 100%" placeholder="不选则默认过站">
              <el-option label="过站（普通过站）" :value="0" />
              <el-option label="关键件站（关键件绑定）" :value="1" />
              <el-option label="检测站（检测数据录入）" :value="2" />
            </el-select>
          </el-form-item>
          <el-form-item label="排序"><el-input-number v-model="itemForm.sort" :min="0" :controls="false" style="width: 100%" /></el-form-item>
          <el-form-item label="状态">
            <el-radio-group v-model="itemForm.status">
              <el-radio value="1">正常</el-radio>
              <el-radio value="0">停用</el-radio>
            </el-radio-group>
          </el-form-item>
        </div>
      </el-form>
      <template #footer><el-button @click="itemDialog = false">取消</el-button><el-button type="primary" @click="saveItem">保存</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { all, create, updateById, removeById } from '@/api'
import type { Entity } from '@/types'

const dicts = ref<Entity[]>([])
const items = ref<Entity[]>([])
const current = ref<Entity | null>(null)
const typeDialog = ref(false)
const typeEditing = ref(false)
const typeForm = reactive<Entity>({ name: '', code: '', remark: '', id: undefined, status: '1' })
const itemDialog = ref(false)
const itemEditing = ref(false)
const itemForm = reactive<Entity>({ dictId: 0, label: '', value: '', udf1: undefined, sort: 1, status: '1', id: undefined })
const typeQuery = reactive({ name: '' })

const filteredTypes = computed(() => {
  if (!typeQuery.name.trim()) return dicts.value
  return dicts.value.filter(d => d.name.includes(typeQuery.name.trim()))
})

/** UDF1 工序性质值 → 中文标签 */
function udf1Label(v: number): string {
  return v === 1 ? '关键件站' : v === 2 ? '检测站' : '过站'
}

async function loadTypes() {
  const res = await all('sysDict')
  dicts.value = res.data
  if (!current.value && dicts.value.length) {
    current.value = dicts.value[0]
    loadItems()
  }
}

async function loadItems() {
  if (!current.value) { items.value = []; return }
  const res = await all('sysDictItem', { dictId: current.value.id })
  items.value = [...res.data].sort((a, b) => a.sort - b.sort)
}

function selectType(row: Entity) {
  current.value = row
  loadItems()
}
watch(current, loadItems, { immediate: true })

function openType() { typeEditing.value = false; Object.assign(typeForm, { name: '', code: '', remark: '', id: undefined, status: '1' }); typeDialog.value = true }
async function saveType() {
  const payload: any = { ...typeForm }
  if (!typeEditing.value) delete payload.code
  const res = typeEditing.value ? await updateById('sysDict', typeForm.id, payload) : await create('sysDict', { ...payload, status: '1' })
  if (res.code === 200) { ElMessage.success('保存成功'); typeDialog.value = false; await loadTypes() }
}
async function delType(row: Entity) {
  try {
    await ElMessageBox.confirm(`确认删除字典类型「${row.name}」及其所有字典项吗？`, '删除确认', { type: 'warning' })
    await removeById('sysDict', row.id)
    ElMessage.success('已删除')
    if (current.value?.id === row.id) current.value = null
    loadTypes()
  } catch { /* cancelled */ }
}
function openItem(row?: Entity) {
  itemEditing.value = !!row
  Object.assign(itemForm, row ? { ...row } : { dictId: current.value?.id || 0, label: '', value: '', udf1: undefined, sort: items.value.length + 1, status: '1', id: undefined })
  itemDialog.value = true
}
async function saveItem() {
  const res = itemEditing.value ? await updateById('sysDictItem', itemForm.id, { ...itemForm }) : await create('sysDictItem', { ...itemForm })
  if (res.code === 200) { ElMessage.success('保存成功'); itemDialog.value = false; loadItems() }
  else ElMessage.error(res.message)
}
async function delItem(row: Entity) {
  try {
    await ElMessageBox.confirm(`确认删除「${row.label}」吗？`, '删除确认', { type: 'warning' })
    await removeById('sysDictItem', row.id); ElMessage.success('已删除'); loadItems()
  } catch { /* cancelled */ }
}
onMounted(loadTypes)
</script>

<style scoped>
.dict-layout { display: grid; grid-template-columns: 600px 1fr; gap: 10px; align-items: start; }
.dict-left { background: #fff; border: 1px solid var(--steel-200); border-radius: var(--r-md); overflow: hidden; }
.dict-left .filter-bar { padding: 10px 12px; border-bottom: 1px solid var(--steel-100); }
.dict-right { background: #fff; border: 1px solid var(--steel-200); border-radius: var(--r-md); overflow: hidden; }
.panel-head { display: flex; justify-content: space-between; align-items: center; padding: 13px 15px; border-bottom: 1px solid var(--steel-100); }
.panel-head strong { font-family: var(--font-display); font-size: 14px; }
.panel-head small { display: block; font-size: 10.5px; color: var(--steel-500); margin-top: 2px; }
.head-actions { display: flex; gap: 8px; }
.dict-left :deep(.el-table__row) { cursor: pointer; }
.dict-left :deep(.el-table__row.current-row) { background: var(--brand-50); }
.dict-item-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 20px; }
.dict-item-grid .el-form-item { margin-bottom: 16px; }
.dict-item-grid .el-form-item:first-child { grid-column: 1 / -1; }
@media (max-width: 800px) { .dict-layout { grid-template-columns: 1fr; } .dict-item-grid { grid-template-columns: 1fr; } }
</style>
