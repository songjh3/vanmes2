<template>
  <div class="tree-sidebar-wrap">
    <div class="dept-tree-panel">
      <div class="dept-tree-head">
        <strong>组织机构</strong>
        <el-input v-model="deptSearch" size="small" clearable placeholder="搜索部门" :prefix-icon="Search" style="width: 140px" />
      </div>
      <el-tree
        ref="deptTreeRef"
        :data="deptTreeData"
        :props="{ label: 'name', children: 'children' }"
        node-key="id"
        :default-expand-all="true"
        highlight-current
        @node-click="handleDeptClick"
      />
    </div>
    <div class="tree-sidebar-content">
      <CrudPage ref="crudRef" :config="userConfig" :key="cfgKey">
        <template #cell-roleIds="{ value }">
          <el-tag v-for="rid in value || []" :key="rid" size="small" effect="plain" class="role-tag">
            {{ roleName(rid) }}
          </el-tag>
          <span v-if="!value?.length" class="text-muted">—</span>
        </template>
        <template #cell-password="{ value }"><span class="text-muted">••••••</span></template>
        <template #cell-dataPermissions="{ value }">
          <el-tag size="small" effect="plain" :type="permTotal(value) ? 'success' : 'info'">
            {{ permTotal(value) }} 项已授权
          </el-tag>
        </template>
        <template #row-actions="{ row }">
          <el-button link type="primary" size="small" @click="openRoles(row)">分配角色</el-button>
          <el-button link type="warning" size="small" @click="resetPwd(row)">重置密码</el-button>
          <el-button link type="success" size="small" @click="openPerm(row)">数据权限</el-button>
        </template>
      </CrudPage>
    </div>
  </div>

  <el-dialog v-model="roleDialog" title="分配角色" width="440px" append-to-body>
    <div class="dialog-user">
      <el-icon><User /></el-icon>
      <div><strong>{{ current?.realName }}</strong><small>@{{ current?.username }}</small></div>
    </div>
    <el-checkbox-group v-model="checkedRoles" class="role-list">
      <el-checkbox v-for="r in roles" :key="r.id" :value="r.id" border>
        <span>{{ r.name }}</span>
        <small>{{ r.remark }}</small>
      </el-checkbox>
    </el-checkbox-group>
    <template #footer>
      <el-button @click="roleDialog = false">取消</el-button>
      <el-button type="primary" @click="saveRoles">保存</el-button>
    </template>
  </el-dialog>

  <el-dialog v-model="permDialog" :title="`数据权限 · ${current?.realName || ''}`" width="880px" top="6vh" append-to-body>
    <div class="dialog-user">
      <el-icon><User /></el-icon>
      <div><strong>{{ current?.realName }}</strong><small>@{{ current?.username }} · 按数据维度分别授权，保存后立即写入该用户</small></div>
    </div>
    <div class="notice-bar perm-notice">
      <el-icon><InfoFilled /></el-icon>
      <div>
        数据权限控制该用户可见的<b>工厂 / 车间 / 产线 / 工站</b>范围。左侧为未授权清单、右侧为已授权清单；
        可勾选部分项定向授权，也可一键全量授权 / 移除。
      </div>
    </div>

    <el-tabs v-model="activeTab" class="perm-tabs">
      <el-tab-pane v-for="t in permTabs" :key="t.key" :name="t.key">
        <template #label>
          <span class="tab-label">
            {{ t.label }}<em>{{ (permDraft[t.key] || []).length }}/{{ (permData[t.key] || []).length }}</em>
          </span>
        </template>
      </el-tab-pane>
    </el-tabs>

    <div class="perm-grid">
      <div class="perm-panel">
        <div class="perm-head">
          <span class="perm-title">未授权清单 <b>{{ leftItems.length }}</b></span>
          <el-input v-model="leftSearch" size="small" clearable placeholder="搜索编码 / 名称" :prefix-icon="Search" style="width: 158px" />
        </div>
        <div class="perm-select">
          <el-checkbox v-model="leftAll" :indeterminate="leftIndeterminate" :disabled="!leftItems.length">全选当前列表</el-checkbox>
          <span class="text-muted">已选 {{ leftChecked.length }} 项</span>
        </div>
        <el-checkbox-group v-model="leftChecked" class="perm-list">
          <el-checkbox
            v-for="x in leftItems" :key="x.id" :value="Number(x.id)"
            class="perm-item" :class="{ picked: leftChecked.includes(Number(x.id)) }"
          >
            <span class="perm-code">{{ x.code }}</span>
            <span class="perm-name">{{ x.name }}</span>
            <span class="perm-parent">{{ parentText(activeTab, x) }}</span>
          </el-checkbox>
        </el-checkbox-group>
        <div v-if="!leftItems.length" class="perm-empty">全部已授权，或无匹配项</div>
      </div>

      <div class="perm-actions">
        <el-button type="primary" size="small" :disabled="!leftChecked.length" @click="grantSelected">
          授权<el-icon><ArrowRight /></el-icon>
        </el-button>
        <el-button size="small" :disabled="!rightChecked.length" @click="revokeSelected">
          <el-icon><ArrowLeft /></el-icon>移除
        </el-button>
        <div class="perm-sep"></div>
        <el-button size="small" plain @click="grantAll">全部授权</el-button>
        <el-button size="small" plain @click="revokeAll">全部移除</el-button>
      </div>

      <div class="perm-panel">
        <div class="perm-head">
          <span class="perm-title perm-title--ok">已授权清单 <b>{{ rightItems.length }}</b></span>
          <el-input v-model="rightSearch" size="small" clearable placeholder="搜索编码 / 名称" :prefix-icon="Search" style="width: 158px" />
        </div>
        <div class="perm-select">
          <el-checkbox v-model="rightAll" :indeterminate="rightIndeterminate" :disabled="!rightItems.length">全选当前列表</el-checkbox>
          <span class="text-muted">已选 {{ rightChecked.length }} 项</span>
        </div>
        <el-checkbox-group v-model="rightChecked" class="perm-list">
          <el-checkbox
            v-for="x in rightItems" :key="x.id" :value="Number(x.id)"
            class="perm-item" :class="{ picked: rightChecked.includes(Number(x.id)) }"
          >
            <span class="perm-code">{{ x.code }}</span>
            <span class="perm-name">{{ x.name }}</span>
            <span class="perm-parent">{{ parentText(activeTab, x) }}</span>
          </el-checkbox>
        </el-checkbox-group>
        <div v-if="!rightItems.length" class="perm-empty">尚未授权任何{{ activeLabel }}</div>
      </div>
    </div>

    <div class="perm-foot">
      当前「{{ activeLabel }}」已授权 <b>{{ (permDraft[activeTab] || []).length }}</b> / 共 {{ (permData[activeTab] || []).length }} 项
      <span class="text-muted">· 四个维度独立配置，切换 Tab 继续</span>
    </div>

    <template #footer>
      <el-button @click="permDialog = false">取消</el-button>
      <el-button type="primary" :loading="permSaving" @click="savePerm">保存数据权限</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { User, Search, InfoFilled, ArrowRight, ArrowLeft } from '@element-plus/icons-vue'
import CrudPage from '@/components/CrudPage.vue'
import { userConfig } from '@/config/crudConfigs'
import { all, updateById } from '@/api'
import { refLabel } from '@/mock/db'
import type { Entity } from '@/types'

const cfgKey = ref(0)
const crudRef = ref<InstanceType<typeof CrudPage>>()
const deptTreeRef = ref()
const deptTreeData = ref<any[]>([])
const deptSearch = ref('')
const selectedDeptId = ref<number | null>(null)

const filteredDeptTree = computed(() => {
  if (!deptSearch.value.trim()) return deptTreeData.value
  const kw = deptSearch.value.trim().toLowerCase()
  const filter = (list: any[]): any[] => {
    return list.filter(d => {
      const match = d.name.toLowerCase().includes(kw)
      if (d.children?.length) d.children = filter(d.children)
      return match || d.children?.length
    })
  }
  return filter(JSON.parse(JSON.stringify(deptTreeData.value)))
})

function buildDeptTree(list: Entity[], parentId = 0): any[] {
  return list
    .filter(d => Number(d.parentId) === parentId)
    .sort((a, b) => Number(a.orderNum || 0) - Number(b.orderNum || 0))
    .map(d => ({ ...d, children: buildDeptTree(list, Number(d.id)) }))
}

async function loadDeptTree() {
  const res = await all('sysDept')
  deptTreeData.value = buildDeptTree(res.data)
}

function handleDeptClick(data: Entity) {
  selectedDeptId.value = data.id === 1 ? null : data.id
  if (crudRef.value) {
    crudRef.value.query.deptId = selectedDeptId.value || ''
    crudRef.value.load()
  }
}
const roles = ref<Entity[]>([])
const roleDialog = ref(false)
const current = ref<Entity | null>(null)
const checkedRoles = ref<number[]>([])
const roleName = (id: number) => roles.value.find(r => r.id === id)?.name || `#${id}`

async function openRoles(row: Entity) {
  current.value = row
  checkedRoles.value = [...(row.roleIds || [])]
  roleDialog.value = true
}
async function saveRoles() {
  if (!current.value) return
  const res = await updateById('sysUser', current.value.id, { roleIds: checkedRoles.value })
  if (res.code === 200) { ElMessage.success('角色已分配'); roleDialog.value = false; cfgKey.value++ }
}
async function resetPwd(row: Entity) {
  try {
    await ElMessageBox.confirm(`将「${row.realName}」的密码重置为 123456，确认吗？`, '重置密码', { type: 'warning' })
    const res = await updateById('sysUser', row.id, { password: '123456' })
    if (res.code === 200) ElMessage.success('密码已重置为 123456')
  } catch { /* cancelled */ }
}

/* ---------------- 数据权限 ---------------- */
const permTabs = [
  { key: 'factory', label: '工厂', resource: 'factory' },
  { key: 'workshop', label: '车间', resource: 'workshop' },
  { key: 'line', label: '产线', resource: 'line' },
  { key: 'station', label: '工站', resource: 'station' },
]
const permData = reactive<Record<string, Entity[]>>({ factory: [], workshop: [], line: [], station: [] })
const permDraft = reactive<Record<string, number[]>>({ factory: [], workshop: [], line: [], station: [] })
const permDialog = ref(false)
const permSaving = ref(false)
const activeTab = ref('factory')
const leftChecked = ref<number[]>([])
const rightChecked = ref<number[]>([])
const leftSearch = ref('')
const rightSearch = ref('')

const tabRows = computed(() => permData[activeTab.value] || [])
const grantedIds = computed(() => permDraft[activeTab.value] || [])
const activeLabel = computed(() => permTabs.find(t => t.key === activeTab.value)?.label || '')
const matches = (x: Entity, kw: string) => {
  const s = kw.trim().toLowerCase()
  return !s || String(x.code ?? '').toLowerCase().includes(s) || String(x.name ?? '').toLowerCase().includes(s)
}
const leftItems = computed(() => tabRows.value.filter(x => !grantedIds.value.includes(Number(x.id)) && matches(x, leftSearch.value)))
const rightItems = computed(() => tabRows.value.filter(x => grantedIds.value.includes(Number(x.id)) && matches(x, rightSearch.value)))

const leftAll = computed({
  get: () => leftItems.value.length > 0 && leftChecked.value.length >= leftItems.value.length,
  set: (v: boolean) => { leftChecked.value = v ? leftItems.value.map(x => Number(x.id)) : [] },
})
const rightAll = computed({
  get: () => rightItems.value.length > 0 && rightChecked.value.length >= rightItems.value.length,
  set: (v: boolean) => { rightChecked.value = v ? rightItems.value.map(x => Number(x.id)) : [] },
})
const leftIndeterminate = computed(() => leftChecked.value.length > 0 && leftChecked.value.length < leftItems.value.length)
const rightIndeterminate = computed(() => rightChecked.value.length > 0 && rightChecked.value.length < rightItems.value.length)

function grantSelected() {
  const add = leftChecked.value.filter(id => !grantedIds.value.includes(id))
  permDraft[activeTab.value] = [...grantedIds.value, ...add]
  leftChecked.value = []
}
function revokeSelected() {
  permDraft[activeTab.value] = grantedIds.value.filter(id => !rightChecked.value.includes(id))
  rightChecked.value = []
}
function grantAll() {
  permDraft[activeTab.value] = tabRows.value.map(x => Number(x.id))
  leftChecked.value = []
}
function revokeAll() {
  permDraft[activeTab.value] = []
  rightChecked.value = []
}

async function openPerm(row: Entity) {
  current.value = row
  const results = await Promise.all(permTabs.map(t => all(t.resource)))
  permTabs.forEach((t, i) => { permData[t.key] = results[i].data || [] })
  const saved = (row.dataPermissions || {}) as Record<string, number[]>
  permTabs.forEach(t => {
    permDraft[t.key] = Array.isArray(saved[t.key]) ? saved[t.key].map(Number) : []
  })
  activeTab.value = 'factory'
  leftChecked.value = []
  rightChecked.value = []
  leftSearch.value = ''
  rightSearch.value = ''
  permDialog.value = true
}
async function savePerm() {
  if (!current.value) return
  permSaving.value = true
  try {
    const payload: Record<string, number[]> = {}
    permTabs.forEach(t => { payload[t.key] = [...permDraft[t.key]] })
    const res = await updateById('sysUser', current.value.id, { dataPermissions: payload })
    if (res.code === 200) { ElMessage.success('数据权限已保存'); permDialog.value = false; cfgKey.value++ }
    else ElMessage.error(res.message)
  } finally { permSaving.value = false }
}
function permTotal(value: any): number {
  if (!value || typeof value !== 'object') return 0
  return Object.values(value).reduce<number>((s, arr) => s + (Array.isArray(arr) ? arr.length : 0), 0)
}
function parentText(key: string, x: Entity): string {
  if (key === 'workshop') return refLabel('factory', x.factoryId)
  if (key === 'line') return refLabel('workshop', x.workshopId)
  if (key === 'station') return refLabel('line', x.lineId)
  return String(x.address || '—')
}

watch(activeTab, () => { leftChecked.value = []; rightChecked.value = []; leftSearch.value = ''; rightSearch.value = '' })
watch([leftSearch, rightSearch], () => { leftChecked.value = []; rightChecked.value = [] })
onMounted(async () => { const res = await all('sysRole'); roles.value = res.data; loadDeptTree() })
</script>

<style scoped>
.tree-sidebar-wrap { display: grid; grid-template-columns: 240px 1fr; gap: 14px; align-items: start; }
.dept-tree-panel { background: #fff; border: 1px solid var(--steel-200); border-radius: var(--r-md); overflow: hidden; position: sticky; top: 0; }
.dept-tree-head { display: flex; align-items: center; justify-content: space-between; padding: 12px 14px; border-bottom: 1px solid var(--steel-100); }
.dept-tree-head strong { font-size: 13px; font-weight: 650; }
.dept-tree-panel :deep(.el-tree) { padding: 8px; max-height: calc(100vh - 200px); overflow: auto; }
.dept-tree-panel :deep(.el-tree-node__content) { height: 32px; border-radius: var(--r-sm); }
.dept-tree-panel :deep(.el-tree-node__content:hover) { background: var(--steel-50); }
.dept-tree-panel :deep(.el-tree-node.is-current > .el-tree-node__content) { background: var(--brand-50); }
.tree-sidebar-content { min-width: 0; }
.role-tag { margin-right: 4px; }
.dialog-user { display: flex; align-items: center; gap: 10px; padding: 10px 12px; background: var(--steel-50); border-radius: var(--r-sm); margin-bottom: 14px; }
.dialog-user > .el-icon { font-size: 22px; color: var(--brand-600); }
.dialog-user strong { display: block; font-size: 13px; }
.dialog-user small { display: block; font-size: 11px; color: var(--steel-500); }
.role-list { display: grid; gap: 8px; }
.role-list :deep(.el-checkbox) { width: 100%; height: auto; padding: 10px 12px; margin: 0; white-space: normal; }
.role-list :deep(.el-checkbox__label) { display: flex; flex-direction: column; gap: 2px; line-height: 1.4; }
.role-list small { color: var(--steel-500); font-size: 10.5px; }

/* 数据权限弹窗 */
.perm-notice { margin-bottom: 12px; }
.perm-tabs :deep(.el-tabs__content) { display: none; }
.perm-tabs :deep(.el-tabs__header) { margin: 0 0 12px; }
.tab-label { display: inline-flex; align-items: center; gap: 6px; }
.tab-label em { font-style: normal; font-family: var(--font-mono); font-size: 10px; color: var(--brand-700); background: var(--brand-50); border: 1px solid var(--brand-100); padding: 0 6px; border-radius: 9px; }
.perm-grid { display: grid; grid-template-columns: 1fr 132px 1fr; gap: 12px; }
.perm-panel { border: 1px solid var(--steel-200); border-radius: var(--r-md); overflow: hidden; background: #fff; }
.perm-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 9px 11px; background: var(--steel-50); border-bottom: 1px solid var(--steel-100); flex-wrap: nowrap; }
.perm-title { font-size: 12.5px; font-weight: 650; color: var(--steel-800); white-space: nowrap; }
.perm-title b { font-family: var(--font-mono); color: var(--warning); margin-left: 3px; }
.perm-title--ok b { color: var(--success); }
.perm-select { display: flex; align-items: center; justify-content: space-between; padding: 6px 11px; border-bottom: 1px solid var(--steel-100); font-size: 11px; flex-wrap: nowrap; }
.perm-list { display: grid; gap: 4px; padding: 8px; min-height: 296px; max-height: 296px; overflow: auto; align-content: start; }
.perm-list :deep(.perm-item) { width: 100%; margin: 0; padding: 7px 9px; border: 1px solid var(--steel-200); border-radius: var(--r-sm); background: #fff; height: auto; }
.perm-list :deep(.perm-item.picked) { border-color: var(--brand-300); background: var(--brand-50); }
.perm-list :deep(.perm-item .el-checkbox__label) { display: flex; align-items: center; gap: 8px; width: 100%; min-width: 0; padding-left: 6px; }
.perm-code { font-family: var(--font-mono); font-size: 10.5px; color: var(--steel-500); flex: 0 0 auto; }
.perm-name { font-size: 12.5px; color: var(--steel-800); flex: 1 1 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.perm-parent { font-size: 10.5px; color: var(--steel-400); flex: 0 0 auto; max-width: 96px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.perm-empty { padding: 34px 10px; text-align: center; color: var(--steel-400); font-size: 11.5px; }
.perm-actions { display: flex; flex-direction: column; justify-content: center; gap: 8px; }
.perm-actions :deep(.el-button) { width: 100%; margin: 0; }
.perm-actions :deep(.el-button + .el-button) { margin-left: 0; }
.perm-sep { height: 1px; background: var(--steel-200); margin: 2px 0; }
.perm-foot { margin-top: 12px; padding: 9px 12px; background: var(--steel-50); border: 1px solid var(--steel-100); border-radius: var(--r-sm); font-size: 12px; }
.perm-foot b { font-family: var(--font-mono); color: var(--brand-700); }
@media (max-width: 900px) { .perm-grid { grid-template-columns: 1fr; } .perm-actions { flex-direction: row; flex-wrap: nowrap; } .tree-sidebar-wrap { grid-template-columns: 1fr; } .dept-tree-panel { position: static; } }
</style>
