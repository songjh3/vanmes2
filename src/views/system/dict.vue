<template>
  <div class="page">
    <div class="filter-bar filter-bar--actions">
      <el-form @submit.prevent>
        <el-form-item class="filter-actions">
          <el-button :icon="Plus" @click="openType">新增字典类型</el-button>
          <el-button type="primary" :icon="Plus" @click="openItem">新增字典项</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="dict-layout">
      <div class="panel types">
        <div class="panel-head"><strong>字典类型</strong><small>{{ dicts.length }} 类</small></div>
        <div class="type-list">
          <button v-for="d in dicts" :key="d.id" class="type-item" :class="{ active: current?.id === d.id }" @click="current = d">
            <span>{{ d.name }}</span>
            <code>{{ d.code }}</code>
          </button>
        </div>
      </div>
      <div class="panel items">
        <div class="panel-head">
          <strong>{{ current ? `${current.name} · 字典项` : '字典项' }}</strong>
          <small>排序值越小越靠前</small>
        </div>
        <el-table :data="items" stripe border size="small" style="width: 100%">
          <el-table-column type="index" label="#" width="46" align="center" />
          <el-table-column prop="label" label="标签" min-width="150" />
          <el-table-column prop="value" label="值" width="150" />
          <el-table-column prop="sort" label="排序" width="80" align="center" />
          <el-table-column prop="status" label="状态" width="90"><template #default="{ row }"><StatusTag :value="row.status" /></template></el-table-column>
          <el-table-column label="操作" width="120" align="center">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openItem(row)">编辑</el-button>
              <el-button link type="danger" size="small" @click="delItem(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </div>

    <el-dialog v-model="typeDialog" :title="typeEditing ? '编辑字典类型' : '新增字典类型'" width="440px" append-to-body>
      <el-form :model="typeForm" label-width="90px">
        <el-form-item label="类型名称"><el-input v-model="typeForm.name" /></el-form-item>
        <el-form-item v-if="typeEditing" label="类型编码"><el-input v-model="typeForm.code" disabled /></el-form-item>
        <el-form-item label="备注"><el-input v-model="typeForm.remark" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="typeDialog = false">取消</el-button><el-button type="primary" @click="saveType">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="itemDialog" :title="itemEditing ? '编辑字典项' : '新增字典项'" width="440px" append-to-body>
      <el-form :model="itemForm" label-width="90px">
        <el-form-item label="字典类型">
          <el-select v-model="itemForm.dictId" style="width: 100%">
            <el-option v-for="d in dicts" :key="d.id" :label="d.name" :value="d.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="标签"><el-input v-model="itemForm.label" /></el-form-item>
        <el-form-item label="值"><el-input v-model="itemForm.value" /></el-form-item>
        <el-form-item label="排序"><el-input-number v-model="itemForm.sort" :min="0" :controls="false" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="itemDialog = false">取消</el-button><el-button type="primary" @click="saveItem">保存</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import StatusTag from '@/components/StatusTag.vue'
import { all, create, updateById, removeById } from '@/api'
import type { Entity } from '@/types'

const dicts = ref<Entity[]>([])
const items = ref<Entity[]>([])
const current = ref<Entity | null>(null)
const typeDialog = ref(false)
const typeEditing = ref(false)
const typeForm = reactive<Entity>({ name: '', code: '', remark: '' })
const itemDialog = ref(false)
const itemEditing = ref(false)
const itemForm = reactive<Entity>({ dictId: 0, label: '', value: '', sort: 1 })

async function load() {
  const res = await all('sysDict')
  dicts.value = res.data
  if (!current.value && dicts.value.length) current.value = dicts.value[0]
}
async function loadItems() {
  if (!current.value) return
  const res = await all('sysDictItem', { dictId: current.value.id })
  items.value = [...res.data].sort((a, b) => a.sort - b.sort)
}
watch(current, loadItems, { immediate: true })

function openType() { typeEditing.value = false; Object.assign(typeForm, { name: '', code: '', remark: '', id: undefined }); typeDialog.value = true }
async function saveType() {
  const payload: any = { ...typeForm }
  if (!typeEditing.value) delete payload.code
  const res = typeEditing.value ? await updateById('sysDict', typeForm.id, payload) : await create('sysDict', { ...payload, status: '1' })
  if (res.code === 200) { ElMessage.success('保存成功'); typeDialog.value = false; await load() }
}
function openItem(row?: Entity) {
  itemEditing.value = !!row
  Object.assign(itemForm, row ? { ...row } : { dictId: current.value?.id, label: '', value: '', sort: items.value.length + 1, id: undefined, status: '1' })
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
onMounted(load)
</script>

<style scoped>
.dict-layout { display: grid; grid-template-columns: 260px 1fr; gap: 14px; }
.panel { background: #fff; border: 1px solid var(--steel-200); border-radius: var(--r-md); overflow: hidden; }
.panel-head { display: flex; justify-content: space-between; padding: 13px 15px; border-bottom: 1px solid var(--steel-100); }
.panel-head strong { font-family: var(--font-display); font-size: 14px; }
.panel-head small { font-size: 10.5px; color: var(--steel-500); }
.type-list { padding: 8px; display: grid; gap: 4px; }
.type-item { display: flex; justify-content: space-between; align-items: center; width: 100%; padding: 10px 12px; background: #fff; border: 1px solid transparent; border-radius: var(--r-sm); cursor: pointer; font-size: 12.5px; text-align: left; }
.type-item:hover { background: var(--steel-50); }
.type-item.active { background: var(--brand-50); border-color: var(--brand-100); color: var(--brand-700); font-weight: 600; }
.type-item code { font-family: var(--font-mono); font-size: 10px; color: var(--steel-400); }
@media (max-width: 800px) { .dict-layout { grid-template-columns: 1fr; } }
</style>
