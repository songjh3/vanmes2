<template>
  <div class="page">
    <div class="filter-bar">
      <el-form :inline="true" @submit.prevent>
        <el-form-item label="菜单名称">
          <el-input v-model="query.name" placeholder="请输入菜单名称" clearable style="width: 200px" @keyup.enter="loadData" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" placeholder="菜单状态" clearable style="width: 160px">
            <el-option label="正常" value="1" />
            <el-option label="停用" value="0" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="loadData">搜索</el-button>
          <el-button :icon="Refresh" @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="toolbar">
      <el-button type="primary" plain :icon="Plus" @click="handleAdd()" v-if="hasPerm('system:menu:add')">新增</el-button>
      <el-button type="info" plain :icon="Sort" @click="toggleExpand">{{ isExpandAll ? '折叠' : '展开' }}</el-button>
    </div>

    <el-table
      v-if="refreshTable"
      v-loading="loading"
      :data="menuTree"
      row-key="id"
      :default-expand-all="isExpandAll"
      :tree-props="{ children: 'children' }"
      border stripe style="width: 100%"
    >
      <el-table-column prop="name" label="菜单名称" min-width="200" />
      <el-table-column prop="type" label="类型" width="80" align="center">
        <template #default="{ row }">
          <el-tag size="small" :type="typeTagType(row.type)" effect="plain">{{ typeLabel(row.type) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="path" label="路由路径" min-width="160" show-overflow-tooltip />
      <el-table-column prop="component" label="组件路径" min-width="160" show-overflow-tooltip />
      <el-table-column prop="icon" label="图标" width="100" align="center" />
      <el-table-column prop="permission" label="权限标识" min-width="160" show-overflow-tooltip />
      <el-table-column prop="order" label="排序" width="120" align="center">
        <template #default="{ row }">
          <el-input-number v-model="row.order" controls-position="right" :min="0" size="small" style="width: 80px" />
        </template>
      </el-table-column>
      <el-table-column prop="status" label="状态" width="100" align="center">
        <template #default="{ row }">
          <el-tag size="small" :type="row.status === '1' ? 'success' : 'danger'" effect="plain">
            {{ row.status === '1' ? '正常' : '停用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="200" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" :icon="Edit" @click="handleEdit(row)" v-if="hasPerm('system:menu:edit')">修改</el-button>
          <el-button link type="primary" :icon="Plus" @click="handleAdd(row)" v-if="hasPerm('system:menu:add')">新增</el-button>
          <el-button link type="danger" :icon="Delete" @click="handleDelete(row)" v-if="hasPerm('system:menu:remove')">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogOpen" :title="dialogTitle" width="600px" append-to-body :close-on-click-modal="false">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="上级菜单" prop="parentId" v-if="form.parentId !== 0">
          <el-tree-select
            v-model="form.parentId"
            :data="menuOptions"
            :props="{ value: 'id', label: 'name', children: 'children' }"
            value-key="id"
            placeholder="选择上级菜单"
            check-strictly
            style="width: 100%"
          />
        </el-form-item>
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="菜单类型" prop="type">
              <el-radio-group v-model="form.type">
                <el-radio value="M">目录</el-radio>
                <el-radio value="C">菜单</el-radio>
                <el-radio value="F">按钮</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="菜单名称" prop="name">
              <el-input v-model="form.name" placeholder="请输入菜单名称" />
            </el-form-item>
          </el-col>
          <el-col :span="12" v-if="form.type !== 'F'">
            <el-form-item label="路由路径" prop="path">
              <el-input v-model="form.path" placeholder="请输入路由路径" />
            </el-form-item>
          </el-col>
          <el-col :span="12" v-if="form.type !== 'F'">
            <el-form-item label="组件路径" prop="component">
              <el-input v-model="form.component" placeholder="请输入组件路径" />
            </el-form-item>
          </el-col>
          <el-col :span="12" v-if="form.type !== 'F'">
            <el-form-item label="图标" prop="icon">
              <el-input v-model="form.icon" placeholder="请输入图标名" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="排序" prop="order">
              <el-input-number v-model="form.order" controls-position="right" :min="0" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12" v-if="form.type === 'F'">
            <el-form-item label="权限标识" prop="permission">
              <el-input v-model="form.permission" placeholder="如 system:menu:add" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="状态" prop="status">
              <el-radio-group v-model="form.status">
                <el-radio value="1">正常</el-radio>
                <el-radio value="0">停用</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="dialogOpen = false">取 消</el-button>
        <el-button type="primary" :loading="saving" @click="submitForm">确 定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance } from 'element-plus'
import { Search, Refresh, Plus, Edit, Delete, Sort } from '@element-plus/icons-vue'
import { all, create, updateById, removeById } from '@/api'
import { hasPerm } from '@/utils/perm'
import type { Entity } from '@/types'

const loading = ref(false)
const saving = ref(false)
const menuTree = ref<any[]>([])
const menuOptions = ref<any[]>([])
const isExpandAll = ref(false)
const refreshTable = ref(true)
const dialogOpen = ref(false)
const dialogTitle = ref('')
const formRef = ref<FormInstance>()

const query = reactive({ name: '', status: '' })
const form = reactive<any>({
  id: undefined, parentId: undefined, name: '', path: '', component: '', icon: '',
  type: 'C', order: 0, permission: '', status: '1',
})

const rules = {
  parentId: [{ required: true, message: '上级菜单不能为空', trigger: 'blur' }],
  name: [{ required: true, message: '菜单名称不能为空', trigger: 'blur' }],
  type: [{ required: true, message: '请选择菜单类型', trigger: 'change' }],
  order: [{ required: true, message: '排序不能为空', trigger: 'blur' }],
}

function typeLabel(t: string) { return t === 'M' ? '目录' : t === 'C' ? '菜单' : '按钮' }
function typeTagType(t: string) { return t === 'M' ? '' : t === 'C' ? 'success' : 'warning' }

function buildTree(list: Entity[], parentId = 0): any[] {
  return list
    .filter(m => Number(m.parentId) === parentId)
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0))
    .map(m => ({ ...m, children: buildTree(list, Number(m.id)) }))
}

async function loadData() {
  loading.value = true
  try {
    const res = await all('sysMenu')
    const flat = res.data
    const filtered = flat.filter(m => {
      if (query.name && !m.name.includes(query.name)) return false
      if (query.status && m.status !== query.status) return false
      return true
    })
    menuTree.value = buildTree(filtered)
  } finally { loading.value = false }
}

function resetQuery() {
  query.name = ''
  query.status = ''
  loadData()
}

function toggleExpand() {
  refreshTable.value = false
  isExpandAll.value = !isExpandAll.value
  setTimeout(() => { refreshTable.value = true }, 50)
}

function resetForm() {
  Object.assign(form, {
    id: undefined, parentId: undefined, name: '', path: '', component: '', icon: '',
    type: 'C', order: 0, permission: '', status: '1',
  })
  formRef.value?.clearValidate()
}

async function loadMenuOptions(excludeId?: number) {
  const res = await all('sysMenu')
  const flat = excludeId
    ? res.data.filter(m => Number(m.id) !== excludeId && !isAncestor(res.data, excludeId, Number(m.id)))
    : res.data
  menuOptions.value = buildTree(flat)
}

function isAncestor(allMenus: Entity[], ancestorId: number, childId: number): boolean {
  const find = (id: number): boolean => {
    const node = allMenus.find(m => Number(m.id) === id)
    if (!node) return false
    if (Number(node.parentId) === ancestorId) return true
    return find(Number(node.parentId))
  }
  return find(childId)
}

async function handleAdd(row?: Entity) {
  resetForm()
  await loadMenuOptions()
  if (row) form.parentId = row.id
  dialogTitle.value = '新增菜单'
  dialogOpen.value = true
}

async function handleEdit(row: Entity) {
  resetForm()
  await loadMenuOptions(row.id)
  Object.assign(form, row)
  dialogTitle.value = '修改菜单'
  dialogOpen.value = true
}

async function submitForm() {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (!valid) return
    saving.value = true
    try {
      if (form.id) {
        const res = await updateById('sysMenu', form.id, { ...form })
        if (res.code === 200) { ElMessage.success('修改成功'); dialogOpen.value = false; loadData() }
      } else {
        const res = await create('sysMenu', { ...form })
        if (res.code === 200) { ElMessage.success('新增成功'); dialogOpen.value = false; loadData() }
      }
    } finally { saving.value = false }
  })
}

async function handleDelete(row: Entity) {
  try {
    await ElMessageBox.confirm(`是否确认删除「${row.name}」？`, '提示', { type: 'warning' })
    const res = await removeById('sysMenu', row.id)
    if (res.code === 200) { ElMessage.success('删除成功'); loadData() }
  } catch { /* cancelled */ }
}

onMounted(() => loadData())
</script>

<style scoped>
.toolbar { display: flex; gap: 8px; margin-bottom: 12px; }
</style>
