<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">检验标准</h1>
        <div class="page-desc">Inspection Standard · 主子表维护，一个标准可配置多个检验项目（定性 / 定量）</div>
      </div>
      <div class="page-actions">
        <el-button type="primary" :icon="Plus" @click="openDialog()">新建检验标准</el-button>
      </div>
    </div>

    <div class="std-toolbar">
      <el-input v-model="keyword" placeholder="输入关键字搜索" clearable :prefix-icon="Search" style="width: 280px" />
      <span class="std-count">共 {{ filtered.length }} 条记录 · 检验项目支持定性 / 定量配置</span>
    </div>

    <div class="table-panel">
      <el-table :data="paged" v-loading="loading" stripe border size="small" row-key="id" style="width: 100%">
        <el-table-column prop="code" label="标准编号" width="130" />
        <el-table-column prop="name" label="标准名称" min-width="200" show-overflow-tooltip />
        <el-table-column label="适用物料" min-width="180" show-overflow-tooltip>
          <template #default="{ row }"><span class="text-muted">{{ materialName(row.materialId) }}</span></template>
        </el-table-column>
        <el-table-column prop="items" label="检验项数" width="100" align="center" />
        <el-table-column prop="version" label="版本" width="90" align="center" />
        <el-table-column label="类型" width="90" align="center">
          <template #default="{ row }"><el-tag size="small" effect="plain">{{ row.type }}</el-tag></template>
        </el-table-column>
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }">
            <span class="state" :class="row.status === '生效' ? 'state--success' : 'state--info'">{{ row.status }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="140" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openDialog(row)">编辑</el-button>
            <el-button link type="info" size="small" @click="openDialog(row, true)">查看</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <div class="empty-hint"><strong>暂无数据</strong>调整关键字或点击「新建检验标准」开始</div>
        </template>
      </el-table>
      <div class="pagination-wrap">
        <el-pagination
          v-model:current-page="page" v-model:page-size="pageSize"
          :page-sizes="[10, 20, 50]" :total="filtered.length"
          layout="total, sizes, prev, pager, next, jumper"
        />
      </div>
    </div>

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="960px" destroy-on-close class="std-dialog">
      <el-form :model="form" label-width="90px" size="small">
        <el-row :gutter="12">
          <el-col :span="8">
            <el-form-item label="标准编号" required>
              <el-input v-model="form.code" :disabled="readonly || !!editingId" placeholder="STD-001" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="标准名称" required>
              <el-input v-model="form.name" :disabled="readonly" placeholder="如：燃气热水器整机检验标准" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="适用物料" required>
              <el-select v-model="form.materialId" :disabled="readonly" filterable placeholder="请选择" style="width: 100%">
                <el-option v-for="m in materials" :key="m.id" :label="`${m.name}（${m.code}）`" :value="m.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="12">
          <el-col :span="8">
            <el-form-item label="检验类型">
              <el-select v-model="form.type" :disabled="readonly" style="width: 100%">
                <el-option v-for="t in STD_TYPES" :key="t" :label="t" :value="t" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="版本"><el-input v-model="form.version" :disabled="readonly" placeholder="V1.0" /></el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="状态">
              <el-select v-model="form.status" :disabled="readonly" style="width: 100%">
                <el-option label="生效" value="生效" />
                <el-option label="停用" value="停用" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>

      <el-divider content-position="left">检验项目（可添加多个，类型二选一：定性 / 定量）</el-divider>

      <div class="std-summary-bar">
        <div class="std-summary">
          <span>共 <strong>{{ items.length }}</strong> 项</span>
          <span>定性 <strong>{{ qualitativeCount }}</strong> 项</span>
          <span>定量 <strong>{{ quantitativeCount }}</strong> 项</span>
        </div>
        <el-button v-if="!readonly" type="primary" size="small" :icon="Plus" @click="addItem">添加检验项目</el-button>
      </div>

      <el-table :data="items" border size="small" class="std-item-table">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column label="检验项目" min-width="150">
          <template #default="{ row }">
            <el-input v-model="row.name" size="small" :disabled="readonly" placeholder="如：外观 / 关键尺寸" />
          </template>
        </el-table-column>
        <el-table-column label="项目类型" width="140">
          <template #default="{ row }">
            <el-select v-model="row.itemType" size="small" :disabled="readonly" style="width: 100%" @change="onTypeChange(row)">
              <el-option label="定性" value="qualitative" />
              <el-option label="定量" value="quantitative" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="判定标准 / 范围（定量需填最小值 ~ 最大值）" min-width="300">
          <template #default="{ row }">
            <div v-if="row.itemType === 'quantitative'" class="cell-flex">
              <el-input-number v-model="row.min" :controls="false" size="small" :disabled="readonly" placeholder="最小值" style="width: 96px" />
              <span>~</span>
              <el-input-number v-model="row.max" :controls="false" size="small" :disabled="readonly" placeholder="最大值" style="width: 96px" />
              <el-input v-model="row.unit" size="small" :disabled="readonly" placeholder="单位" style="width: 82px" />
            </div>
            <el-input v-else v-model="row.criteria" size="small" :disabled="readonly" placeholder="如：无缺陷 / 功能正常" />
          </template>
        </el-table-column>
        <el-table-column v-if="!readonly" label="操作" width="76" align="center">
          <template #default="{ $index }">
            <el-button type="danger" link size="small" @click="removeItem($index)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="std-note">
        <div>· <strong>定性</strong> 项目：检验报告录入时直接「合格 / 不合格」，此处填写文字判定要求即可。</div>
        <div>· <strong>定量</strong> 项目：必须填写最小值和最大值（可填单位）；录入实测值后，系统按该范围自动判定合格 / 不合格。</div>
      </div>

      <template #footer>
        <el-button @click="dialogVisible = false">{{ readonly ? '关闭' : '取消' }}</el-button>
        <el-button v-if="!readonly" type="primary" @click="submit">保存检验标准</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Plus, Search } from '@element-plus/icons-vue'
import { all, create, updateById } from '@/api'

const STD_TYPES = ['来料', '过程', '成品']

const loading = ref(false)
const rows = ref<any[]>([])
const materials = ref<any[]>([])
const keyword = ref('')
const page = ref(1)
const pageSize = ref(10)

const dialogVisible = ref(false)
const readonly = ref(false)
const editingId = ref<number | string | null>(null)
const form = reactive({ code: '', name: '', materialId: null as any, type: '来料', version: 'V1.0', status: '生效' })
const items = ref<any[]>([])

const dialogTitle = computed(() => readonly.value ? '检验标准详情' : (editingId.value ? '编辑检验标准' : '新建检验标准'))
const qualitativeCount = computed(() => items.value.filter(i => i.itemType === 'qualitative').length)
const quantitativeCount = computed(() => items.value.filter(i => i.itemType === 'quantitative').length)

const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  const list = [...rows.value].sort((a, b) => String(a.code || '').localeCompare(String(b.code || '')))
  if (!k) return list
  return list.filter(r => [
    r.code, r.name, materialName(r.materialId), r.version, r.type, r.status,
    ...(r.itemList || []).map((i: any) => i.name),
  ].join(' ').toLowerCase().includes(k))
})
const paged = computed(() => filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))
watch(keyword, () => { page.value = 1 })

function materialName(id: any) {
  if (id === null || id === undefined || id === '') return '—'
  const m = materials.value.find(x => String(x.id) === String(id))
  return m ? m.name : '—'
}

const nextCode = computed(() => {
  const nums = rows.value
    .map(r => Number(String(r.code || '').replace(/\D/g, '')))
    .filter(n => Number.isFinite(n))
  return `STD-${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(3, '0')}`
})

async function load() {
  loading.value = true
  const [s, m] = await Promise.all([all('inspectStandard'), all('material')])
  rows.value = s.data || []
  materials.value = m.data || []
  loading.value = false
}
onMounted(load)

function newItem(patch: any = {}) {
  return {
    id: `it-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: '', itemType: 'qualitative', criteria: '', unit: '', min: null, max: null,
    ...patch,
  }
}

function openDialog(row?: any, ro = false) {
  readonly.value = !!ro
  editingId.value = row ? row.id : null
  if (row) {
    Object.assign(form, {
      code: row.code || '', name: row.name || '', materialId: row.materialId ?? row.material ?? null,
      type: row.type || '来料', version: row.version || 'V1.0', status: row.status || '生效',
    })
    items.value = JSON.parse(JSON.stringify(row.itemList || []))
  } else {
    Object.assign(form, {
      code: nextCode.value, name: '', materialId: null,
      type: '来料', version: 'V1.0', status: '生效',
    })
    items.value = [
      newItem({ name: '外观', criteria: '表面无划痕、无污渍、无变形' }),
      newItem({ name: '关键尺寸', itemType: 'quantitative', unit: 'mm', min: 19.8, max: 20.2 }),
    ]
  }
  if (!items.value.length) items.value = [newItem()]
  dialogVisible.value = true
}

function addItem() { items.value.push(newItem()) }
function removeItem(i: number) {
  if (items.value.length <= 1) { ElMessage.warning('至少保留一个检验项目'); return }
  items.value.splice(i, 1)
}
function onTypeChange(row: any) {
  if (row.itemType === 'quantitative') row.criteria = ''
  else { row.min = null; row.max = null; row.unit = '' }
}

async function submit() {
  if (!form.code.trim()) return ElMessage.warning('请填写标准编号')
  if (!form.name.trim()) return ElMessage.warning('请填写标准名称')
  if (form.materialId === null || form.materialId === '') return ElMessage.warning('请选择适用物料')
  if (!items.value.length) return ElMessage.warning('请至少添加一个检验项目')
  if (!editingId.value && rows.value.some(r => r.code === form.code.trim())) return ElMessage.warning('标准编号已存在，请更换')

  const list: any[] = []
  for (let i = 0; i < items.value.length; i++) {
    const it = items.value[i]
    if (!it.name || !String(it.name).trim()) return ElMessage.warning(`第 ${i + 1} 行检验项目名称不能为空`)
    if (it.itemType === 'quantitative') {
      const mn = Number(it.min), mx = Number(it.max)
      if (it.min === null || it.min === undefined || it.min === '' ||
          it.max === null || it.max === undefined || it.max === '' ||
          Number.isNaN(mn) || Number.isNaN(mx)) {
        return ElMessage.warning(`第 ${i + 1} 行为定量项目，请填写最小值和最大值`)
      }
      if (mn > mx) return ElMessage.warning(`第 ${i + 1} 行最小值不能大于最大值`)
      list.push({ id: it.id, name: String(it.name).trim(), itemType: 'quantitative', criteria: '', unit: String(it.unit || '').trim(), min: mn, max: mx })
    } else {
      list.push({ id: it.id, name: String(it.name).trim(), itemType: 'qualitative', criteria: String(it.criteria || '').trim() || '合格 / 不合格', unit: '', min: null, max: null })
    }
  }

  const payload = {
    code: form.code.trim(), name: form.name.trim(), materialId: form.materialId,
    type: form.type, version: form.version || 'V1.0', status: form.status,
    items: list.length, itemList: list,
  }
  const res = editingId.value
    ? await updateById('inspectStandard', editingId.value, payload)
    : await create('inspectStandard', payload as any)
  if (res.code !== 200) return ElMessage.error(res.message)
  ElMessage.success(editingId.value ? '检验标准已更新' : '检验标准已创建')
  dialogVisible.value = false
  await load()
}
</script>
