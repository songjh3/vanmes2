<template>
  <div class="page">
    <div class="filter-bar">
      <el-form :inline="true" @submit.prevent>
        <el-form-item label="部门名称">
          <el-input v-model="query.name" placeholder="请输入部门名称" clearable style="width: 200px" @keyup.enter="loadData" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" placeholder="部门状态" clearable style="width: 160px">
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
      <el-button type="primary" plain :icon="Plus" @click="handleAdd()" v-if="hasPerm('system:dept:add')">新增</el-button>
      <el-button type="warning" plain :icon="Check" @click="saveSort" v-if="hasPerm('system:dept:edit')">保存排序</el-button>
      <el-button type="info" plain :icon="Sort" @click="toggleExpand">{{ isExpandAll ? '折叠' : '展开' }}</el-button>
    </div>

    <el-table
      v-if="refreshTable"
      v-loading="loading"
      :data="deptTree"
      row-key="id"
      :default-expand-all="isExpandAll"
      :tree-props="{ children: 'children' }"
      border stripe style="width: 100%"
    >
      <el-table-column prop="name" label="部门名称" min-width="240" />
      <el-table-column prop="code" label="部门编码" width="120" />
      <el-table-column prop="orderNum" label="排序" width="120" align="center">
        <template #default="{ row }">
          <el-input-number v-model="row.orderNum" controls-position="right" :min="0" size="small" style="width: 90px" />
        </template>
      </el-table-column>
      <el-table-column prop="leader" label="负责人" width="110" />
      <el-table-column prop="phone" label="联系电话" width="140" />
      <el-table-column prop="email" label="邮箱" min-width="180" show-overflow-tooltip />
      <el-table-column prop="status" label="状态" width="80" align="center">
        <template #default="{ row }">
          <el-tag size="small" :type="row.status === '1' ? 'success' : 'danger'" effect="plain">
            {{ row.status === '1' ? '正常' : '停用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="200" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" :icon="Edit" @click="handleEdit(row)" v-if="hasPerm('system:dept:edit')">修改</el-button>
          <el-button link type="primary" :icon="Plus" @click="handleAdd(row)" v-if="hasPerm('system:dept:add')">新增</el-button>
          <el-button link type="danger" :icon="Delete" @click="handleDelete(row)" v-if="row.parentId !== 0 && hasPerm('system:dept:remove')">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogOpen" :title="dialogTitle" width="600px" append-to-body :close-on-click-modal="false">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="上级部门" prop="parentId" v-if="form.parentId !== 0">
          <el-tree-select
            v-model="form.parentId"
            :data="deptOptions"
            :props="{ value: 'id', label: 'name', children: 'children' }"
            value-key="id"
            placeholder="选择上级部门"
            check-strictly
            style="width: 100%"
          />
        </el-form-item>
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="部门名称" prop="name">
              <el-input v-model="form.name" placeholder="请输入部门名称" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="部门编码" prop="code">
              <el-input v-model="form.code" placeholder="请输入部门编码" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="显示排序" prop="orderNum">
              <el-input-number v-model="form.orderNum" controls-position="right" :min="0" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="负责人" prop="leader">
              <el-input v-model="form.leader" placeholder="请输入负责人" maxlength="20" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="联系电话" prop="phone">
              <el-input v-model="form.phone" placeholder="请输入联系电话" maxlength="20" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="邮箱" prop="email">
              <el-input v-model="form.email" placeholder="请输入邮箱" maxlength="50" />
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
import { Search, Refresh, Plus, Edit, Delete, Check, Sort } from '@element-plus/icons-vue'
import { all, create, updateById, removeById } from '@/api'
import { hasPerm } from '@/utils/perm'
import type { Entity } from '@/types'

const loading = ref(false)
const saving = ref(false)
const deptTree = ref<any[]>([])
const deptOptions = ref<any[]>([])
const isExpandAll = ref(true)
const refreshTable = ref(true)
const dialogOpen = ref(false)
const dialogTitle = ref('')
const formRef = ref<FormInstance>()
const originalOrders = ref<Record<number, number>>({})

const query = reactive({ name: '', status: '' })
const form = reactive<any>({
  id: undefined, parentId: undefined, name: '', code: '', orderNum: 0,
  leader: '', phone: '', email: '', status: '1',
})

const rules = {
  parentId: [{ required: true, message: '上级部门不能为空', trigger: 'blur' }],
  name: [{ required: true, message: '部门名称不能为空', trigger: 'blur' }],
  code: [{ required: true, message: '部门编码不能为空', trigger: 'blur' }],
  orderNum: [{ required: true, message: '显示排序不能为空', trigger: 'blur' }],
  email: [{ type: 'email' as const, message: '请输入正确的邮箱地址', trigger: ['blur', 'change'] }],
}

/** 将扁平列表构建为树形结构 */
function buildTree(list: Entity[], parentId = 0): any[] {
  return list
    .filter(d => Number(d.parentId) === parentId)
    .sort((a, b) => Number(a.orderNum || 0) - Number(b.orderNum || 0))
    .map(d => ({
      ...d,
      children: buildTree(list, Number(d.id)),
    }))
}

function recordOriginalOrders(list: any[]) {
  list.forEach(item => {
    originalOrders.value[item.id] = item.orderNum
    if (item.children?.length) recordOriginalOrders(item.children)
  })
}

async function loadData() {
  loading.value = true
  try {
    const res = await all('sysDept')
    const flat = res.data
    // 应用搜索过滤
    const filtered = flat.filter(d => {
      if (query.name && !d.name.includes(query.name)) return false
      if (query.status && d.status !== query.status) return false
      return true
    })
    deptTree.value = buildTree(filtered)
    recordOriginalOrders(deptTree.value)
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
    id: undefined, parentId: undefined, name: '', code: '', orderNum: 0,
    leader: '', phone: '', email: '', status: '1',
  })
  formRef.value?.clearValidate()
}

async function loadDeptOptions(excludeId?: number) {
  const res = await all('sysDept')
  const flat = excludeId
    ? res.data.filter(d => Number(d.id) !== excludeId && !isAncestor(res.data, excludeId, Number(d.id)))
    : res.data
  deptOptions.value = buildTree(flat)
}

function isAncestor(allDepts: Entity[], ancestorId: number, childId: number): boolean {
  const find = (id: number): boolean => {
    const node = allDepts.find(d => Number(d.id) === id)
    if (!node) return false
    if (Number(node.parentId) === ancestorId) return true
    return find(Number(node.parentId))
  }
  return find(childId)
}

async function handleAdd(row?: Entity) {
  resetForm()
  await loadDeptOptions()
  if (row) form.parentId = row.id
  dialogTitle.value = '新增部门'
  dialogOpen.value = true
}

async function handleEdit(row: Entity) {
  resetForm()
  await loadDeptOptions(row.id)
  Object.assign(form, row)
  dialogTitle.value = '修改部门'
  dialogOpen.value = true
}

async function submitForm() {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (!valid) return
    saving.value = true
    try {
      if (form.id) {
        const res = await updateById('sysDept', form.id, { ...form })
        if (res.code === 200) { ElMessage.success('修改成功'); dialogOpen.value = false; loadData() }
      } else {
        const res = await create('sysDept', { ...form })
        if (res.code === 200) { ElMessage.success('新增成功'); dialogOpen.value = false; loadData() }
      }
    } finally { saving.value = false }
  })
}

async function saveSort() {
  const changed: Array<{ id: number; orderNum: number }> = []
  const collect = (list: any[]) => {
    list.forEach(item => {
      if (String(originalOrders.value[item.id]) !== String(item.orderNum)) {
        changed.push({ id: item.id, orderNum: item.orderNum })
      }
      if (item.children?.length) collect(item.children)
    })
  }
  collect(deptTree.value)
  if (!changed.length) { ElMessage.warning('未检测到排序修改'); return }
  for (const c of changed) {
    await updateById('sysDept', c.id, { orderNum: c.orderNum })
  }
  ElMessage.success('排序保存成功')
  recordOriginalOrders(deptTree.value)
}

async function handleDelete(row: Entity) {
  try {
    await ElMessageBox.confirm(`是否确认删除「${row.name}」？`, '提示', { type: 'warning' })
    const res = await removeById('sysDept', row.id)
    if (res.code === 200) { ElMessage.success('删除成功'); loadData() }
  } catch { /* cancelled */ }
}

onMounted(() => loadData())
</script>

<style scoped>
.toolbar { display: flex; gap: 8px; margin-bottom: 12px; }
</style>
