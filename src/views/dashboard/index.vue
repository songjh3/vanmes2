<template>
  <div class="page dashboard">
    <div class="page-head">
      <div>
        <h1 class="page-title">生产运营总览</h1>
        <div class="page-desc">{{ greeting }}，{{ auth.user?.realName }} · 以下是当前演示数据的实时概览</div>
      </div>
      <div class="page-actions">
        <el-tag type="info" effect="plain" size="small">数据范围：全工厂</el-tag>
        <el-button :icon="Refresh" size="small" @click="load">刷新</el-button>
      </div>
    </div>

    <div class="metric-strip">
      <div class="metric">
        <div class="metric-label">生产计划 <el-icon><Document /></el-icon></div>
        <div class="metric-value">{{ stats.plan }}<span class="metric-unit">条</span></div>
        <div class="metric-foot">ERP / 外部接入 / 手工</div>
      </div>
      <div class="metric metric--accent">
        <div class="metric-label">生产工单 <el-icon><Tickets /></el-icon></div>
        <div class="metric-value">{{ stats.order }}<span class="metric-unit">张</span></div>
        <div class="metric-foot">生产中 {{ stats.running }} 张</div>
      </div>
      <div class="metric">
        <div class="metric-label">已生成条码 <el-icon><Ticket /></el-icon></div>
        <div class="metric-value">{{ stats.barcode }}<span class="metric-unit">枚</span></div>
        <div class="metric-foot">唯一性校验通过</div>
      </div>
      <div class="metric metric--warning">
        <div class="metric-label">扫码记录 <el-icon><Crop /></el-icon></div>
        <div class="metric-value">{{ stats.scan }}<span class="metric-unit">笔</span></div>
        <div class="metric-foot">报表数据唯一来源</div>
      </div>
      <div class="metric metric--danger">
        <div class="metric-label">待处理异常 <el-icon><WarningFilled /></el-icon></div>
        <div class="metric-value">{{ stats.abnormal }}<span class="metric-unit">项</span></div>
        <div class="metric-foot">同步失败 / 点检异常</div>
      </div>
    </div>

    <div class="chart-row">
      <div class="chart-card">
        <div class="chart-head">
          <div>
            <strong>扫码作业趋势</strong>
            <small>近 7 天上线下扫码笔数</small>
          </div>
          <el-radio-group v-model="trendType" size="small">
            <el-radio-button value="all">全部</el-radio-button>
            <el-radio-button value="上线">上线</el-radio-button>
            <el-radio-button value="下线">下线</el-radio-button>
          </el-radio-group>
        </div>
        <div ref="trendEl" class="chart-box"></div>
      </div>
      <div class="chart-card">
        <div class="chart-head">
          <div><strong>工单状态分布</strong><small>当前生产工单</small></div>
        </div>
        <div ref="statusEl" class="chart-box"></div>
      </div>
    </div>

    <div class="bottom-row">
      <div class="panel">
        <div class="panel-head">
          <strong>同步日志</strong>
          <el-button link type="primary" size="small" @click="$router.push('/system/param')">控制参数 →</el-button>
        </div>
        <el-table :data="syncLogs" size="small" style="width: 100%">
          <el-table-column prop="bizType" label="业务" width="110" />
          <el-table-column prop="bizNo" label="计划号" min-width="160" />
          <el-table-column prop="source" label="来源" width="100" />
          <el-table-column prop="result" label="结果" width="80">
            <template #default="{ row }"><StatusTag :value="row.result" /></template>
          </el-table-column>
          <el-table-column prop="syncTime" label="时间" width="140" />
        </el-table>
      </div>
      <div class="panel guide">
        <div class="panel-head"><strong>演示路径</strong><small>按顺序点击菜单即可完整演示</small></div>
        <ol class="guide-list">
          <li><span>01</span><div><b>同步生产计划</b><small>总装管理 → 生产计划 → ERP 同步</small></div></li>
          <li><span>02</span><div><b>拆分生成工单</b><small>选择计划 → 拆分数量 → 生成工单</small></div></li>
          <li><span>03</span><div><b>生成并打印条码</b><small>工单条码 → 批量生成 → 打印预览</small></div></li>
          <li><span>04</span><div><b>扫码上线 / 下线</b><small>总装扫码 → 写入扫码记录</small></div></li>
          <li><span>05</span><div><b>查询报表导出</b><small>报表管理 → 条件查询 → 导出 CSV</small></div></li>
        </ol>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch, nextTick } from 'vue'
import * as echarts from 'echarts'
import { Refresh, Document, Tickets, Ticket, Crop, WarningFilled } from '@element-plus/icons-vue'
import StatusTag from '@/components/StatusTag.vue'
import { getDB } from '@/mock/db'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const stats = reactive({ plan: 0, order: 0, barcode: 0, scan: 0, running: 0, abnormal: 0 })
const syncLogs = ref<any[]>([])
const trendType = ref('all')
const trendEl = ref<HTMLElement>()
const statusEl = ref<HTMLElement>()
let trendChart: echarts.ECharts | null = null
let statusChart: echarts.ECharts | null = null

const greeting = computed(() => {
  const h = new Date().getHours()
  return h < 11 ? '早上好' : h < 14 ? '中午好' : h < 18 ? '下午好' : '晚上好'
})

function load() {
  const db = getDB()
  stats.plan = db.productionPlan.length
  stats.order = db.productionOrder.length
  stats.barcode = db.barcode.length
  stats.scan = db.scanRecord.length
  stats.running = db.productionOrder.filter((o: any) => o.status === '生产中').length
  stats.abnormal = db.syncLog.filter((l: any) => l.result === 'FAIL').length + db.equipCheck.filter((c: any) => c.result === '异常').length
  syncLogs.value = [...db.syncLog].sort((a: any, b: any) => String(b.syncTime).localeCompare(String(a.syncTime))).slice(0, 5)
  renderTrend()
  renderStatus()
}

function renderTrend() {
  if (!trendEl.value) return
  if (!trendChart) trendChart = echarts.init(trendEl.value)
  const db = getDB()
  const days: string[] = []
  const now = new Date('2026-12-05')
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(now); dt.setDate(dt.getDate() - i)
    days.push(dt.toISOString().slice(5, 10))
  }
  const counts = days.map(day => db.scanRecord.filter((r: any) => String(r.opTime).slice(5, 10) === day && (trendType.value === 'all' || r.opType === trendType.value)).length)
  trendChart.setOption({
    grid: { left: 34, right: 12, top: 24, bottom: 26 },
    tooltip: { trigger: 'axis', backgroundColor: '#162431', borderWidth: 0, textStyle: { color: '#fff', fontSize: 11 } },
    xAxis: { type: 'category', data: days, axisLine: { lineStyle: { color: '#dde4e9' } }, axisTick: { show: false }, axisLabel: { color: '#6c8394', fontSize: 10, fontFamily: 'Consolas' } },
    yAxis: { type: 'value', splitLine: { lineStyle: { color: '#eef2f4', type: 'dashed' } }, axisLabel: { color: '#98a9b6', fontSize: 10 } },
    series: [{
      type: 'bar', data: counts, barMaxWidth: 26,
      itemStyle: { color: '#127673', borderRadius: [3, 3, 0, 0] },
      markLine: { silent: true, symbol: 'none', lineStyle: { color: '#d2733a', type: 'dashed', width: 1 }, data: [{ type: 'average', name: '均值' }], label: { color: '#b95a28', fontSize: 10, formatter: '均值 {c}' } },
    }],
  }, true)
}

function renderStatus() {
  if (!statusEl.value) return
  if (!statusChart) statusChart = echarts.init(statusEl.value)
  const db = getDB()
  const colors: Record<string, string> = { '待生产': '#b48020', '生产中': '#2d6f97', '已完成': '#2f7d5b', '已关闭': '#98a9b6' }
  const data = ['待生产', '生产中', '已完成', '已关闭'].map(name => ({
    name, value: db.productionOrder.filter((o: any) => o.status === name).length, itemStyle: { color: colors[name] },
  }))
  statusChart.setOption({
    tooltip: { trigger: 'item', backgroundColor: '#162431', borderWidth: 0, textStyle: { color: '#fff', fontSize: 11 } },
    legend: { orient: 'vertical', right: 12, top: 'center', itemWidth: 9, itemHeight: 9, icon: 'circle', textStyle: { color: '#476174', fontSize: 11 } },
    series: [{
      type: 'pie', radius: ['52%', '76%'], center: ['37%', '50%'], data,
      label: { show: false }, itemStyle: { borderColor: '#fff', borderWidth: 3 },
      emphasis: { scale: true, scaleSize: 4 },
    }],
    graphic: [{ type: 'text', left: '32%', top: '43%', style: { text: String(stats.order), fill: '#162431', font: '650 30px Bahnschrift, sans-serif' } },
      { type: 'text', left: '35%', top: '57%', style: { text: '张工单', fill: '#98a9b6', font: '11px sans-serif' } }],
  }, true)
}

const onResize = () => { trendChart?.resize(); statusChart?.resize() }
watch(trendType, () => nextTick(renderTrend))
onMounted(() => { load(); window.addEventListener('resize', onResize) })
onBeforeUnmount(() => { window.removeEventListener('resize', onResize); trendChart?.dispose(); statusChart?.dispose() })
</script>

<style scoped>
.chart-row { display: grid; grid-template-columns: 1.45fr 1fr; gap: 14px; margin-bottom: 14px; }
.chart-card, .panel { background: #fff; border: 1px solid var(--steel-200); border-radius: var(--r-md); }
.chart-head { display: flex; justify-content: space-between; align-items: center; padding: 14px 16px 4px; }
.chart-head strong, .panel-head strong { font-family: var(--font-display); font-size: 14px; color: var(--steel-800); }
.chart-head small, .panel-head small { display: block; font-size: 10.5px; color: var(--steel-500); margin-top: 2px; }
.chart-box { height: 220px; width: 100%; }
.bottom-row { display: grid; grid-template-columns: 1.45fr 1fr; gap: 14px; }
.panel-head { display: flex; align-items: center; justify-content: space-between; padding: 13px 16px; border-bottom: 1px solid var(--steel-100); }
.panel :deep(.el-table__header-wrapper th) { font-size: 11px; }
.guide-list { list-style: none; margin: 0; padding: 8px 16px 14px; }
.guide-list li { display: flex; gap: 12px; align-items: flex-start; padding: 9px 0; border-bottom: 1px dashed var(--steel-100); }
.guide-list li:last-child { border-bottom: none; }
.guide-list li > span { font-family: var(--font-mono); font-size: 11px; color: var(--accent-600); padding-top: 2px; }
.guide-list b { display: block; font-size: 12.5px; color: var(--steel-800); }
.guide-list small { display: block; font-size: 10.5px; color: var(--steel-500); margin-top: 2px; }
@media (max-width: 1100px) { .chart-row, .bottom-row { grid-template-columns: 1fr; } }
</style>
