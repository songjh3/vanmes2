<template>
  <div class="page">
    <div class="filter-bar filter-bar--actions">
      <el-form @submit.prevent>
        <el-form-item class="filter-actions">
          <el-button type="primary" :icon="Plus" @click="openCreate">新增角色</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="notice-bar">
      <el-icon><InfoFilled /></el-icon>
      <div>选中左侧角色，在右侧勾选目录 / 菜单 / <b>按钮</b>权限并保存。<b>演示提示</b>：用「产线操作工」重新登录，可验证菜单与按钮按角色收敛。</div>
    </div>

    <div class="role-layout">
      <div class="panel role-list">
        <div class="panel-head"><strong>角色列表</strong><small>共 {{ roles.length }} 个</small></div>
        <div class="role-items">
          <button
            v-for="r in roles" :key="r.id" class="role-item"
            :class="{ active: current?.id === r.id }" @click="select(r)"
          >
            <div class="role-item-top">
              <span class="role-icon"><el-icon><UserFilled /></el-icon></span>
              <strong>{{ r.name }}</strong>
              <StatusTag :value="r.status" />
            </div>
            <div class="role-item-meta">
              <code>{{ r.code }}</code>
              <span>{{ permSummary(r) }}</span>
            </div>
            <p>{{ r.remark }}</p>
          </button>
        </div>
      </div>

      <div class="panel perm-panel">
        <div class="panel-head">
          <div>
            <strong>{{ current ? `「${current.name}」权限配置` : '权限配置' }}</strong>
            <small>勾选目录 / 菜单 / 按钮；目录与父菜单会随子级自动授权</small>
          </div>
          <div class="flex gap-2" v-if="current">
            <el-button size="small" @click="checkAll">全选</el-button>
            <el-button size="small" @click="clearAll">清空</el-button>
            <el-button size="small" type="primary" :loading="saving" :disabled="!permOk('system:role:perm')" @click="savePerm">保存权限</el-button>
          </div>
        </div>
        <div class="tree-wrap">
          <el-tree
            v-if="current"
            ref="treeRef" :data="menuTree" node-key="id" show-checkbox
            :props="{ label: 'name', children: 'children' }"
            :default-checked-keys="current.menuIds || []"
            :default-expand-all="true"
            check-strictly
          >
            <template #default="{ node, data }">
              <span class="tree-node">
                <el-icon><component :is="data.icon || (data.type === 'M' ? 'Folder' : data.type === 'F' ? 'Pointer' : 'Document')" /></el-icon>
                <span>{{ data.name }}</span>
                <code v-if="data.path">{{ data.path }}</code>
                <code v-else-if="data.type === 'F'" class="perm-code">{{ data.permission }}</code>
                <el-tag v-if="data.type === 'M'" size="small" effect="plain" type="info">目录</el-tag>
                <el-tag v-else-if="data.type === 'F'" size="small" effect="plain" type="warning">按钮</el-tag>
              </span>
            </template>
          </el-tree>
          <div v-else class="empty-hint"><strong>请选择角色</strong>从左侧列表选择一个角色以配置权限</div>
        </div>
      </div>
    </div>

    <el-dialog v-model="dialog" :title="editing ? '编辑角色' : '新增角色'" width="480px" append-to-body>
      <el-form :model="form" label-width="90px">
        <el-form-item label="角色名称" required><el-input v-model="form.name" /></el-form-item>
        <el-form-item v-if="editing" label="角色编码"><el-input v-model="form.code" disabled /></el-form-item>
        <el-form-item label="备注"><el-input v-model="form.remark" type="textarea" :rows="2" /></el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="form.status"><el-radio value="1">启用</el-radio><el-radio value="0">停用</el-radio></el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer><el-button @click="dialog = false">取消</el-button><el-button type="primary" @click="saveRole">保存</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Plus, InfoFilled, UserFilled } from '@element-plus/icons-vue'
import StatusTag from '@/components/StatusTag.vue'
import { all, create, updateById } from '@/api'
import { hasPerm } from '@/utils/perm'
import type { Entity } from '@/types'

const roles = ref<Entity[]>([])
const menus = ref<Entity[]>([])
const current = ref<Entity | null>(null)
const treeRef = ref<any>()
const saving = ref(false)
const dialog = ref(false)
const editing = ref(false)
const form = reactive<Entity>({ name: '', code: '', remark: '', status: '1' })

const permOk = (code: string) => hasPerm(code)
// 权限点统计：菜单/目录 vs 按钮
const permSummary = (r: Entity) => {
  const ids = r.menuIds || []
  const buttons = ids.filter(id => menus.value.some(m => Number(m.id) === Number(id) && m.type === 'F')).length
  return `${ids.length - buttons} 菜单 · ${buttons} 按钮`
}

const menuTree = computed(() => {
  const map = new Map<number, Entity & { children: Entity[] }>()
  menus.value.forEach(m => map.set(m.id, { ...m, children: [] }))
  const roots: Array<Entity & { children: Entity[] }> = []
  map.forEach(m => { if (!m.parentId) roots.push(m); else map.get(m.parentId)?.children.push(m) })
  const sort = (a: any[]) => a.sort((x, y) => x.order - y.order).forEach(n => n.children && sort(n.children))
  sort(roots)
  return roots
})

async function load() {
  const [r, m] = await Promise.all([all('sysRole'), all('sysMenu')])
  roles.value = [...r.data].sort((a, b) => a.id - b.id)
  menus.value = m.data
  if (!current.value && roles.value.length) current.value = roles.value[0]
}
function select(r: Entity) { current.value = r }
function checkAll() { treeRef.value?.setCheckedKeys(menus.value.map(m => m.id)) }
function clearAll() { treeRef.value?.setCheckedKeys([]) }
async function savePerm() {
  if (!current.value) return
  saving.value = true
  try {
    // 勾选的节点（含按钮）+ 半选父级；按钮的父级链路（页面/目录）一并写入，保证路由可达
    const parentMap = new Map<number, number>()
    menus.value.forEach(m => { if (m.parentId) parentMap.set(Number(m.id), Number(m.parentId)) })
    const checked = new Set<number>([...(treeRef.value?.getCheckedKeys() || []), ...(treeRef.value?.getHalfCheckedKeys() || [])])
    const ids = [...checked]
    ids.forEach(id => {
      let pid = parentMap.get(Number(id))
      const guard = new Set<number>()
      while (pid && !guard.has(pid)) {
        guard.add(pid)
        ids.push(pid)
        pid = parentMap.get(pid)
      }
    })
    const res = await updateById('sysRole', current.value.id, { menuIds: [...new Set(ids)] })
    if (res.code === 200) { ElMessage.success('权限已保存，该角色用户重新登录后生效'); await load() }
  } finally { saving.value = false }
}
function openCreate() {
  editing.value = false
  Object.assign(form, { name: '', code: '', remark: '', status: '1', id: undefined })
  dialog.value = true
}
async function saveRole() {
  const payload: any = { ...form }
  if (!editing.value) delete payload.code
  const res = editing.value ? await updateById('sysRole', form.id, payload) : await create('sysRole', { ...payload, menuIds: [] })
  if (res.code === 200) { ElMessage.success('保存成功'); dialog.value = false; current.value = res.data; await load() }
  else ElMessage.error(res.message)
}
onMounted(load)
</script>

<style scoped>
.role-layout { display: grid; grid-template-columns: 330px 1fr; gap: 14px; }
.panel { background: #fff; border: 1px solid var(--steel-200); border-radius: var(--r-md); overflow: hidden; }
.panel-head { display: flex; align-items: center; justify-content: space-between; padding: 13px 15px; border-bottom: 1px solid var(--steel-100); }
.panel-head strong { font-family: var(--font-display); font-size: 14px; }
.panel-head small { display: block; font-size: 10.5px; color: var(--steel-500); margin-top: 2px; }
.role-items { padding: 8px; display: grid; gap: 6px; max-height: 580px; overflow: auto; }
.role-item { display: block; width: 100%; text-align: left; background: #fff; border: 1px solid var(--steel-200); border-radius: var(--r-sm); padding: 11px 12px; cursor: pointer; transition: all var(--t-fast); }
.role-item:hover { border-color: var(--brand-300); }
.role-item.active { border-color: var(--brand-600); background: var(--brand-50); box-shadow: inset 3px 0 0 var(--brand-600); }
.role-item-top { display: flex; align-items: center; gap: 8px; }
.role-icon { width: 25px; height: 25px; display: grid; place-items: center; background: var(--steel-100); border-radius: var(--r-sm); color: var(--steel-600); }
.role-item.active .role-icon { background: var(--brand-600); color: #fff; }
.role-item-top strong { font-size: 13px; color: var(--steel-800); }
.role-item-top .state { margin-left: auto; }
.role-item-meta { display: flex; justify-content: space-between; margin-top: 7px; font-size: 10.5px; color: var(--steel-500); }
.role-item-meta code { font-family: var(--font-mono); }
.role-item p { margin: 5px 0 0; font-size: 10.5px; color: var(--steel-500); }
.tree-wrap { padding: 14px 18px; max-height: 580px; overflow: auto; }
.tree-node { display: inline-flex; align-items: center; gap: 7px; font-size: 12.5px; }
.perm-code { font-family: var(--font-mono); font-size: 9.5px; color: var(--steel-400); }
.tree-node code { font-family: var(--font-mono); font-size: 10px; color: var(--steel-400); }
@media (max-width: 900px) { .role-layout { grid-template-columns: 1fr; } }
</style>
