<template>
  <div class="page bom-page">
    <!-- 本页仅支持输入上层物料查询下层，BOM 由 PLM 下发、MES 只读 -->
    <div class="filter-bar">
      <el-form :model="query" @submit.prevent="handleSearch">
        <el-form-item label="上层物料">
          <el-input
            v-model="query.keyword" clearable
            placeholder="输入上层物料编码 / 名称，如 8991003001042、M001"
            style="width: 320px" @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item class="filter-actions">
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
          <span class="filter-btn-sep"></span>
          <el-tag type="info" effect="plain" size="small">可试：M001 / M002</el-tag>
        </el-form-item>
      </el-form>
    </div>

    <div class="notice-bar">
      <el-icon><InfoFilled /></el-icon>
      <div>
        BOM 由 <b>PLM 下发</b>至生产系统，本页面<b>仅提供查询</b>，不支持新增 / 编辑 / 删除。
        输入上层物料编码可查询其下层物料；进页默认展示演示物料 <b class="mono">8991003001042 手控器组件总成</b>。
      </div>
    </div>

    <div class="bom-layout">
      <!-- 左：上层物料与多级 BOM 树 -->
      <div class="panel bom-tree-panel">
        <div class="panel-head">
          <div><strong>上层物料 / BOM 结构</strong><small>点击节点查看其直接下层物料</small></div>
          <el-tag size="small" type="info" effect="plain">{{ visibleBoms.length }} 份 BOM</el-tag>
        </div>
        <div class="bom-tree-body">
          <el-tree
            ref="treeRef"
            :data="treeData"
            :props="{ label: 'label', children: 'children' }"
            node-key="key"
            :default-expanded-keys="defaultExpanded"
            highlight-current
            :expand-on-click-node="false"
            @node-click="onNodeClick"
          >
            <template #default="{ data }">
              <span class="tree-node" :class="{ 'tree-node--root': data.isRoot }">
                <span class="tree-code mono">{{ data.code }}</span>
                <span class="tree-name">{{ data.name }}</span>
                <el-tag v-if="data.isRoot" size="small" type="success" effect="plain">{{ data.version }}</el-tag>
              </span>
            </template>
          </el-tree>
          <div v-if="!treeData.length" class="empty-hint">
            <strong>未找到 BOM</strong>请核对上层物料编码 / 名称后重试
          </div>
        </div>
      </div>

      <!-- 右：列表模式显示下层物料 -->
      <div class="panel bom-list-panel">
        <div class="panel-head">
          <div><strong>下层物料清单</strong><small>{{ currentPath }}</small></div>
          <el-tag size="small" effect="plain">{{ detailRows.length }} 项下层物料</el-tag>
        </div>
        <div v-if="currentBom" class="bom-meta">
          <span>BOM 编码 <b class="mono">{{ currentBom.code }}</b></span>
          <span>版本 <b>{{ currentBom.version }}</b></span>
          <span>来源 <b>{{ currentBom.source }}</b></span>
          <span>生效日期 <b>{{ currentBom.effectiveDate }}</b></span>
          <span>同步时间 <b>{{ currentBom.syncTime }}</b></span>
          <span>状态 <b>{{ currentBom.status }}</b></span>
        </div>
        <el-table :data="detailRows" stripe border size="small" style="width: 100%" max-height="620">
          <el-table-column prop="lineNo" label="子项行" width="72" align="center" />
          <el-table-column label="子项" min-width="235">
            <template #default="{ row }">
              <div class="bom-item-cell">
                <span class="mono bom-code">{{ row.childCode }}</span>
                <span>{{ row.childName }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="spec" label="规格" min-width="150" show-overflow-tooltip />
          <el-table-column prop="qty" label="用量" width="95" align="right" />
          <el-table-column prop="parentFactor" label="母件系数" width="110" align="right" />
          <el-table-column prop="roundType" label="取整" width="95" align="center" />
          <el-table-column prop="unit" label="件用单位" width="85" align="center" />
          <el-table-column prop="lossRate" label="变动损耗" width="95" align="right" />
          <el-table-column prop="issueMethod" label="发料方式" width="105" align="center" />
          <template #empty>
            <div class="empty-hint"><strong>该节点没有下层物料</strong>点击左侧其它节点查看清单</div>
          </template>
        </el-table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { Search, Refresh, InfoFilled } from '@element-plus/icons-vue'
import { all } from '@/api'
import type { Entity } from '@/types'

interface TreeNode {
  key: string; label: string; code: string; name: string
  isRoot?: boolean; version?: string; bomId: number; parentNo: string
  children?: TreeNode[]
}

const boms = ref<Entity[]>([])
const items = ref<Entity[]>([])
const query = reactive({ keyword: '' })
const treeRef = ref<any>()
const currentKey = ref('')
const currentBomId = ref(0)
const currentParentNo = ref('')
const defaultExpanded = ref<string[]>([])

/** 默认只展示一份演示 BOM；输入上层物料编码 / 名称后按条件查询 */
const visibleBoms = computed(() => {
  const kw = query.keyword.trim().toLowerCase()
  if (!kw) return boms.value.filter(b => Number(b.id) === 1)
  return boms.value.filter(b =>
    String(b.parentCode).toLowerCase().includes(kw) ||
    String(b.parentName).toLowerCase().includes(kw) ||
    String(b.code).toLowerCase().includes(kw),
  )
})

const treeData = computed<TreeNode[]>(() => visibleBoms.value.map(b => {
  const build = (row: Entity): TreeNode => ({
    key: `${b.id}:${row.lineNo}`,
    label: `${row.childCode} ${row.childName}`,
    code: row.childCode, name: row.childName,
    bomId: b.id, parentNo: row.lineNo,
    children: items.value
      .filter(i => Number(i.bomId) === Number(b.id) && String(i.parentNo) === String(row.lineNo))
      .map(build),
  })
  const tops = items.value
    .filter(i => Number(i.bomId) === Number(b.id) && !i.parentNo)
    .sort((a, b2) => Number(a.lineNo) - Number(b2.lineNo))
  return {
    key: `bom:${b.id}`, label: `${b.parentCode} ${b.parentName}`,
    code: b.parentCode, name: b.parentName, isRoot: true,
    version: b.version, bomId: b.id, parentNo: '',
    children: tops.map(build),
  }
}))

const currentBom = computed(() => boms.value.find(b => Number(b.id) === Number(currentBomId.value)))

const currentPath = computed(() => {
  const b = currentBom.value
  if (!b) return '请先在左侧选择上层物料'
  if (!currentParentNo.value) return `上层物料：${b.parentCode} ${b.parentName} · 第 1 层下层物料`
  const parent = items.value.find(i => Number(i.bomId) === Number(b.id) && String(i.lineNo) === String(currentParentNo.value))
  return `上层物料：${b.parentCode} ${b.parentName} › ${parent?.childName || currentParentNo.value} · 下级物料`
})

/** 右侧列表：当前选中节点的直接下层物料 */
const detailRows = computed(() => items.value
  .filter(i => Number(i.bomId) === Number(currentBomId.value) && String(i.parentNo || '') === String(currentParentNo.value))
  .sort((a, b) => Number(a.lineNo) - Number(b.lineNo)))

function onNodeClick(data: TreeNode) {
  currentKey.value = data.key
  currentBomId.value = data.bomId
  currentParentNo.value = data.parentNo
}

function selectFirst() {
  const first = visibleBoms.value[0]
  if (!first) { currentBomId.value = 0; currentParentNo.value = ''; return }
  currentBomId.value = Number(first.id)
  currentParentNo.value = ''
  currentKey.value = `bom:${first.id}`
  defaultExpanded.value = [`bom:${first.id}`, ...items.value
    .filter(i => Number(i.bomId) === Number(first.id) && i.parentNo)
    .map(i => `${first.id}:${i.parentNo}`)]
  nextTick(() => treeRef.value?.setCurrentKey(currentKey.value))
}

function handleSearch() { selectFirst() }
function handleReset() { query.keyword = ''; selectFirst() }

onMounted(async () => {
  const [b, i] = await Promise.all([all('bom'), all('bomItem')])
  boms.value = b.data
  items.value = i.data
  selectFirst()
})
</script>

<style scoped>
.bom-layout { display: grid; grid-template-columns: 360px 1fr; gap: 14px; align-items: start; }
.panel { background: #fff; border: 1px solid var(--steel-200); border-radius: var(--r-md); overflow: hidden; }
.panel-head { display: flex; justify-content: space-between; align-items: center; padding: 13px 16px; border-bottom: 1px solid var(--steel-100); }
.panel-head strong { font-family: var(--font-display); font-size: 14px; color: var(--steel-800); }
.panel-head small { display: block; font-size: 10.5px; color: var(--steel-500); margin-top: 2px; }
.bom-tree-body { padding: 10px 8px 18px; max-height: 640px; overflow: auto; }
.bom-tree-panel :deep(.el-tree-node__content) { height: 32px; border-radius: var(--r-sm); }
.bom-tree-panel :deep(.el-tree-node.is-current > .el-tree-node__content) { background: var(--brand-50); }
.tree-node { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; white-space: nowrap; }
.tree-code { font-size: 10.5px; color: var(--steel-500); }
.tree-name { color: var(--steel-700); }
.tree-node--root .tree-code { color: var(--brand-700); font-weight: 600; }
.tree-node--root .tree-name { font-weight: 650; color: var(--steel-900); }
.bom-meta {
  display: flex; gap: 18px; flex-wrap: nowrap; overflow-x: auto;
  padding: 10px 16px; background: var(--steel-50);
  border-bottom: 1px solid var(--steel-100);
  font-size: 11.5px; color: var(--steel-600); white-space: nowrap;
}
.bom-meta b { color: var(--steel-800); font-weight: 600; margin-left: 3px; }
.bom-item-cell { display: flex; gap: 8px; align-items: center; flex-wrap: nowrap; }
.bom-code { font-size: 10.5px; color: var(--brand-700); }
.bom-list-panel :deep(.el-table__header-wrapper th) { font-size: 11px; }
.bom-list-panel :deep(.el-table .cell) { white-space: nowrap; }
@media (max-width: 1100px) { .bom-layout { grid-template-columns: 1fr; } }
</style>
