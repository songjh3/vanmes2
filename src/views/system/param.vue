<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">控制参数</h1>
        <div class="page-desc">键值参数配置，修改后立即生效于对应业务模块。</div>
      </div>
      <div class="page-actions"><el-tag type="success" effect="plain" size="small"><span class="pulse-dot"></span> 实时生效</el-tag></div>
    </div>

    <div class="notice-bar">
      <el-icon><InfoFilled /></el-icon>
      <div>
        <b>参数生效点</b>：条码前缀 → 工单条码生成；容器超量校验 → 扫码上线/批次创建；默认打印份数 → 打印预览；默认抽样规则 → 检验单创建。
      </div>
    </div>

    <div class="param-layout">
      <div class="panel">
        <div class="panel-head"><strong>系统参数</strong><small>共 {{ params.length }} 项</small></div>
        <el-table :data="params" stripe border style="width: 100%">
          <el-table-column prop="key" label="参数键" width="200">
            <template #default="{ row }"><code class="param-key">{{ row.key }}</code></template>
          </el-table-column>
          <el-table-column prop="name" label="参数名称" width="150" />
          <el-table-column label="参数值" min-width="190">
            <template #default="{ row }">
              <el-input v-model="row.value" size="small" :type="row.key === 'SYSTEM_NAME' ? 'text' : 'text'" />
            </template>
          </el-table-column>
          <el-table-column prop="remark" label="说明" min-width="220" />
          <el-table-column label="操作" width="90" align="center">
            <template #default="{ row }"><el-button link type="primary" size="small" @click="save(row)">保存</el-button></template>
          </el-table-column>
        </el-table>
      </div>

      <div class="panel effect">
        <div class="panel-head"><strong>参数联动效果</strong><small>当前配置预览</small></div>
        <div class="effect-list">
          <div class="effect-item">
            <span class="effect-icon"><el-icon><Ticket /></el-icon></span>
            <div><strong>条码前缀</strong><p>新生成条码示例：<code class="mono">{{ prefix }}WO20261205-001-0001</code></p></div>
          </div>
          <div class="effect-item">
            <span class="effect-icon" :class="{ off: overflow === '0' }"><el-icon><Collection /></el-icon></span>
            <div><strong>容器超量校验</strong><p>{{ overflow === '1' ? '已开启：扫码/批次超量将被拦截' : '已关闭：超量仅提示不拦截' }}</p></div>
          </div>
          <div class="effect-item">
            <span class="effect-icon"><el-icon><Printer /></el-icon></span>
            <div><strong>默认打印份数</strong><p>打印预览默认 <b>{{ copies }}</b> 份 / 标签</p></div>
          </div>
          <div class="effect-item">
            <span class="effect-icon"><el-icon><Histogram /></el-icon></span>
            <div><strong>默认抽样规则</strong><p>{{ samplingName }}</p></div>
          </div>
        </div>
        <div class="effect-foot">
          <el-button size="small" @click="goReset">重置演示数据</el-button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { InfoFilled, Ticket, Collection, Printer, Histogram } from '@element-plus/icons-vue'
import { getParams, saveParam } from '@/api'
import type { Entity } from '@/types'

const router = useRouter()
const params = ref<Entity[]>([])
const rules = ref<Entity[]>([])
const val = (key: string) => params.value.find(p => p.key === key)?.value || ''
const prefix = computed(() => val('BARCODE_PREFIX'))
const overflow = computed(() => val('OVERFLOW_CHECK'))
const copies = computed(() => val('DEFAULT_PRINT_COPIES'))
const samplingName = computed(() => rules.value.find(r => String(r.id) === val('DEFAULT_SAMPLING_RULE'))?.name || '未配置')

async function load() {
  const [p, r] = await Promise.all([getParams(), import('@/api').then(m => m.all('samplingRule'))])
  params.value = p.data
  rules.value = r.data
}
async function save(row: Entity) {
  const res = await saveParam(row.id, String(row.value))
  if (res.code === 200) ElMessage.success(`${row.name} 已保存并生效`)
}
function goReset() { router.push('/dashboard') }
onMounted(load)
</script>

<style scoped>
.param-layout { display: grid; grid-template-columns: 1.6fr 1fr; gap: 14px; }
.panel { background: #fff; border: 1px solid var(--steel-200); border-radius: var(--r-md); overflow: hidden; }
.panel-head { display: flex; justify-content: space-between; padding: 13px 15px; border-bottom: 1px solid var(--steel-100); }
.panel-head strong { font-family: var(--font-display); font-size: 14px; }
.panel-head small { font-size: 10.5px; color: var(--steel-500); }
.param-key { font-family: var(--font-mono); font-size: 11px; color: var(--brand-700); }
.effect-list { padding: 8px 16px; }
.effect-item { display: flex; gap: 11px; padding: 13px 0; border-bottom: 1px dashed var(--steel-100); }
.effect-item:last-child { border-bottom: none; }
.effect-icon { width: 30px; height: 30px; flex: none; display: grid; place-items: center; background: var(--brand-100); color: var(--brand-700); border-radius: var(--r-sm); font-size: 15px; }
.effect-icon.off { background: var(--steel-100); color: var(--steel-500); }
.effect-item strong { font-size: 12.5px; color: var(--steel-800); }
.effect-item p { margin: 3px 0 0; font-size: 10.5px; color: var(--steel-500); line-height: 1.5; }
.effect-item code { background: var(--steel-100); padding: 1px 4px; border-radius: 2px; font-size: 10px; }
.effect-foot { padding: 12px 16px; border-top: 1px solid var(--steel-100); }
@media (max-width: 1000px) { .param-layout { grid-template-columns: 1fr; } }
</style>
