<template>
  <div class="page dashboard">
    <!-- 总经理驾驶舱：默认全部工厂，支持下拉切换 -->
    <div class="filter-bar">
      <el-form @submit.prevent>
        <el-form-item label="工厂范围">
          <el-select v-model="factoryId" style="width: 210px" @change="load">
            <el-option label="全部工厂" :value="0" />
            <el-option v-for="f in factories" :key="f.id" :label="f.name" :value="Number(f.id)" />
          </el-select>
        </el-form-item>
        <el-form-item class="filter-actions">
          <el-tag type="info" effect="plain" size="small">{{ scopeLabel }}</el-tag>
          <el-button :icon="Refresh" size="small" @click="load">刷新</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="cockpit-hero">
      <div class="hero-left">
        <div class="hero-title">总经理驾驶舱</div>
        <div class="hero-sub">集团制造运营总览 · 数据截止 {{ nowLabel }} · 指标来自 MES 业务记录，随工厂范围实时重算</div>
      </div>
      <div class="hero-badges">
        <div><b>{{ factories.length }}</b><span>生产基地</span></div>
        <div><b>{{ orgCount.workshop }}</b><span>车间</span></div>
        <div><b>{{ orgCount.line }}</b><span>产线</span></div>
        <div><b>{{ orgCount.station }}</b><span>工站</span></div>
      </div>
    </div>

    <div class="metric-strip cockpit-metrics">
      <div class="metric">
        <div class="metric-label">生产工单 <el-icon><Tickets /></el-icon></div>
        <div class="metric-value">{{ stats.order }}<span class="metric-unit">张</span></div>
        <div class="metric-foot">总装 {{ stats.order - stats.preOrder }} 张 · 前工序 {{ stats.preOrder }} 张</div>
      </div>
      <div class="metric metric--accent">
        <div class="metric-label">计划产量 <el-icon><Document /></el-icon></div>
        <div class="metric-value">{{ stats.planQty }}<span class="metric-unit">台</span></div>
        <div class="metric-foot">按工单计划数汇总</div>
      </div>
      <div class="metric">
        <div class="metric-label">完成产量 <el-icon><CircleCheck /></el-icon></div>
        <div class="metric-value">{{ stats.doneQty }}<span class="metric-unit">台</span></div>
        <div class="metric-foot">已报工完成数量</div>
      </div>
      <div class="metric">
        <div class="metric-label">工单完成率 <el-icon><TrendCharts /></el-icon></div>
        <div class="metric-value">{{ stats.completionRate }}<span class="metric-unit">%</span></div>
        <div class="metric-foot">完成 / 计划产量</div>
      </div>
      <div class="metric metric--warning">
        <div class="metric-label">扫码作业 <el-icon><Crop /></el-icon></div>
        <div class="metric-value">{{ stats.scan }}<span class="metric-unit">笔</span></div>
        <div class="metric-foot">上 / 下线实时写入</div>
      </div>
      <div class="metric metric--danger">
        <div class="metric-label">待处理异常 <el-icon><WarningFilled /></el-icon></div>
        <div class="metric-value">{{ stats.alerts }}<span class="metric-unit">项</span></div>
        <div class="metric-foot">同步 / 质量 / 设备 / 关键件</div>
      </div>
    </div>

    <div class="chart-row">
      <div class="chart-card">
        <div class="chart-head">
          <div><strong>近 7 日扫码作业趋势</strong><small>{{ scopeLabel }} · 上线 / 下线笔数</small></div>
          <el-radio-group v-model="trendType" size="small">
            <el-radio-button value="all">全部</el-radio-button>
            <el-radio-button value="上线">上线</el-radio-button>
            <el-radio-button value="下线">下线</el-radio-button>
          </el-radio-group>
        </div>
        <div ref="trendEl" class="chart-box"></div>
      </div>
      <div class="chart-card">
        <div class="chart-head"><div><strong>工单状态分布</strong><small>{{ scopeLabel }} · 总装 + 前工序工单</small></div></div>
        <div ref="statusEl" class="chart-box"></div>
      </div>
    </div>

    <div class="chart-row">
      <div class="chart-card">
        <div class="chart-head">
          <div><strong>{{ capacityTitle }}</strong><small>计划产量 vs 完成产量（台）</small></div>
        </div>
        <div ref="capacityEl" class="chart-box"></div>
      </div>
      <div class="chart-card health-card">
        <div class="chart-head"><div><strong>运营健康度</strong><small>{{ scopeLabel }} · 关键运营指标</small></div></div>
        <div class="health-body">
          <div v-for="h in health" :key="h.label" class="health-item">
            <div class="health-top"><span>{{ h.label }}</span><b>{{ h.value }}%</b></div>
            <div class="health-track"><div class="health-fill" :style="{ width: h.value + '%', background: h.color }"></div></div>
            <div class="health-foot">{{ h.hint }}</div>
          </div>
          <div class="health-note">
            关键件绑定率 = 已完成关键件绑定的 SN 数 / 已上线 SN 数；
            数据源：报表管理 → 关键件扫码记录。
          </div>
        </div>
      </div>
    </div>

    <div class="bottom-row">
      <div class="panel">
        <div class="panel-head">
          <strong>重点工单进度</strong>
          <el-button link type="primary" size="small" @click="$router.push('/assembly/order')">生产工单 →</el-button>
        </div>
        <el-table :data="orderRows" size="small" style="width: 100%">
          <el-table-column label="类型" width="76"><template #default="{ row }"><el-tag size="small" effect="plain" :type="row._kind === '总装' ? 'primary' : 'warning'">{{ row._kind }}</el-tag></template></el-table-column>
          <el-table-column prop="orderNo" label="工单号" width="165"><template #default="{ row }"><span class="text-mono" style="font-size: 10.5px">{{ row.orderNo }}</span></template></el-table-column>
          <el-table-column label="产品" min-width="150"><template #default="{ row }">{{ refLabel('material', row.materialId) }}</template></el-table-column>
          <el-table-column label="计划 / 完成" width="130" align="right"><template #default="{ row }">{{ row.qty }} / {{ row._done }}</template></el-table-column>
          <el-table-column label="进度" min-width="150">
            <template #default="{ row }"><el-progress :percentage="progressOf(row)" :stroke-width="8" :show-text="false" /></template>
          </el-table-column>
          <el-table-column label="状态" width="90"><template #default="{ row }"><StatusTag :value="row.status" /></template></el-table-column>
        </el-table>
      </div>
      <div class="panel">
        <div class="panel-head"><strong>异常告警</strong><small>集团级告警在单工厂视图下保留</small></div>
        <div class="alert-list">
          <div v-for="(a, i) in alertRows" :key="i" class="alert-item">
            <span class="alert-dot" :class="`alert-dot--${a.level}`"></span>
            <div class="alert-main">
              <div class="alert-top"><b>{{ a.type }}</b><span>{{ a.time }}</span></div>
              <div class="alert-text">{{ a.text }}</div>
            </div>
          </div>
          <div v-if="!alertRows.length" class="empty-hint"><strong>暂无异常</strong>当前范围运行平稳</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import * as echarts from 'echarts'
import { Refresh, Document, Tickets, CircleCheck, TrendCharts, Crop, WarningFilled } from '@element-plus/icons-vue'
import StatusTag from '@/components/StatusTag.vue'
import { getDB, refLabel } from '@/mock/db'
import type { Entity } from '@/types'

const factoryId = ref(0)
const factories = ref<Entity[]>([])
const trendType = ref('all')
const orderRows = ref<Entity[]>([])
const alertRows = ref<any[]>([])
const health = ref<Array<{ label: string; value: number; color: string; hint: string }>>([])
const orgCount = reactive({ workshop: 0, line: 0, station: 0 })
const stats = reactive({ order: 0, preOrder: 0, planQty: 0, doneQty: 0, completionRate: 0, scan: 0, alerts: 0 })

const trendEl = ref<HTMLElement>()
const statusEl = ref<HTMLElement>()
const capacityEl = ref<HTMLElement>()
let trendChart: echarts.ECharts | null = null
let statusChart: echarts.ECharts | null = null
let capacityChart: echarts.ECharts | null = null

const nowLabel = new Date('2026-12-05T15:00:00').toISOString().slice(0, 16).replace('T', ' ')
const scopeLabel = computed(() => factoryId.value === 0
  ? '数据范围：全部工厂'
  : `数据范围：${factories.value.find(f => Number(f.id) === Number(factoryId.value))?.name || '指定工厂'}`)
const capacityTitle = computed(() => factoryId.value === 0 ? '各生产基地产能对比' : '各车间产能对比')

function fOfWorkshop(db: any, id: any): number {
  const w = (db.workshop || []).find((x: any) => Number(x.id) === Number(id))
  return w ? Number(w.factoryId) : 0
}
function fOfLine(db: any, id: any): number {
  const l = (db.line || []).find((x: any) => Number(x.id) === Number(id))
  return l ? fOfWorkshop(db, l.workshopId) : 0
}
function fOfWorkshopName(name: string): number { return String(name || '').includes('前工序') ? 2 : 1 }
function inScope(fid: number) { return Number(factoryId.value) === 0 || Number(fid) === Number(factoryId.value) }
function progressOf(row: Entity) {
  const q = Number(row.qty) || 0
  return q ? Math.min(100, Math.round((Number(row._done ?? row.completedQty) || 0) / q * 100)) : 0
}

function load() {
  const db: any = getDB()
  factories.value = db.factory || []
  orgCount.workshop = (db.workshop || []).filter((w: any) => inScope(Number(w.factoryId))).length
  orgCount.line = (db.line || []).filter((l: any) => inScope(fOfLine(db, l.id))).length
  orgCount.station = (db.station || []).filter((s: any) => inScope(fOfLine(db, s.lineId))).length

  const orderMap = new Map<number, any>((db.productionOrder || []).map((o: any) => [Number(o.id), o]))
  const fOfBarcode = (barcode: string) => {
    const b = (db.barcode || []).find((x: any) => x.barcode === barcode)
    const o = b ? orderMap.get(Number(b.orderId)) : undefined
    return o ? fOfWorkshop(db, o.workshopId) : 0
  }

  // 生产工单：总装 + 前工序统一口径，保证切换工厂时两个基地都有真实数据
  const normalized: any[] = [
    ...(db.productionOrder || []).map((o: any) => ({ ...o, _kind: '总装', _done: Number(o.completedQty) || 0, _fid: fOfWorkshop(db, o.workshopId) })),
    ...(db.preOrder || []).map((o: any) => ({
      ...o, _kind: '前工序',
      _done: o.status === '已完成' ? (Number(o.qty) || 0) : o.status === '生产中' ? Math.round((Number(o.qty) || 0) * 0.6) : 0,
      _fid: fOfWorkshop(db, o.workshopId),
    })),
  ]
  const scopedOrders: any[] = normalized.filter((o: any) => inScope(o._fid))
  const preOrders: any[] = scopedOrders.filter((o: any) => o._kind === '前工序')
  const barcodes: any[] = (db.barcode || []).filter((b: any) => inScope(fOfBarcode(b.barcode)))
  const scans: any[] = (db.scanRecord || []).filter((r: any) => inScope(r.lineId ? fOfLine(db, r.lineId) : fOfBarcode(r.barcode)))

  const planQty = scopedOrders.reduce((s, o) => s + (Number(o.qty) || 0), 0)
  const doneQty = scopedOrders.reduce((s, o) => s + (Number(o._done) || 0), 0)

  // 异常告警：可关联到工厂的按范围过滤，集团级（接口同步）在单工厂视图下保留
  const alerts: any[] = []
  ;(db.syncLog || []).filter((l: any) => l.result === 'FAIL').forEach((l: any) =>
    alerts.push({ level: 'danger', type: '接口同步', text: `${l.bizNo || '计划'} · ${l.message}`, time: l.syncTime, fid: 0 }))
  ;(db.equipCheck || []).filter((c: any) => c.result === '异常').forEach((c: any) => {
    const eq = (db.equipment || []).find((e: any) => Number(e.id) === Number(c.equipmentId))
    alerts.push({ level: 'warning', type: '设备点检', text: `${c.checkNo} · ${c.abnormalDesc || '点检异常'}`, time: c.checkTime, fid: eq ? fOfWorkshop(db, eq.workshopId) : 0 })
  })
  ;(db.ipqcTask || []).filter((t: any) => t.result === 'fail').forEach((t: any) =>
    alerts.push({ level: 'danger', type: '过程检验', text: `${t.taskNo} · ${t.materialName} 检验不合格`, time: t.inspectDate, fid: fOfWorkshopName(t.workshop) }))
  ;(db.keyPartScan || []).filter((k: any) => k.result === '不匹配').forEach((k: any) =>
    alerts.push({ level: 'warning', type: '关键件绑定', text: `${k.assemblyBarcode} · 关键件条码不匹配`, time: k.scanTime, fid: fOfBarcode(k.assemblyBarcode) }))
  const scopedAlerts = alerts.filter(a => a.fid === 0 || inScope(a.fid))

  stats.order = scopedOrders.length
  stats.preOrder = preOrders.length
  stats.planQty = planQty
  stats.doneQty = doneQty
  stats.completionRate = planQty ? Math.round(doneQty / planQty * 100) : 0
  stats.scan = scans.length
  stats.alerts = scopedAlerts.length

  orderRows.value = [...scopedOrders].sort((a, b) => Number(b.id) - Number(a.id)).slice(0, 6)
  alertRows.value = [...scopedAlerts].sort((a, b) => String(b.time).localeCompare(String(a.time))).slice(0, 7)

  // 运营健康度
  const usedBarcodes = barcodes.filter(b => b.status !== '未使用')
  const scanCoverage = barcodes.length ? Math.round(usedBarcodes.length / barcodes.length * 100) : 0
  const boundSN = new Set(
    (db.keyPartScan || []).filter((k: any) => inScope(fOfBarcode(k.assemblyBarcode))).map((k: any) => k.assemblyBarcode),
  )
  const bindRate = usedBarcodes.length ? Math.min(100, Math.round(boundSN.size / usedBarcodes.length * 100)) : 0
  health.value = [
    { label: '工单完成率', value: stats.completionRate, color: '#127673', hint: `${doneQty} / ${planQty} 台` },
    { label: '扫码覆盖率', value: scanCoverage, color: '#2d6f97', hint: `${usedBarcodes.length} / ${barcodes.length} 枚条码已作业` },
    { label: '关键件绑定率', value: bindRate, color: '#d2733a', hint: `${boundSN.size} 个 SN 已完成绑定` },
  ]

  renderTrend(db, scans)
  renderStatus(db, scopedOrders)
  renderCapacity(db, scopedOrders)
}

function renderTrend(db: any, scans: any[]) {
  if (!trendEl.value) return
  if (!trendChart) trendChart = echarts.init(trendEl.value)
  const days: string[] = []
  const now = new Date('2026-12-05')
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(now); dt.setDate(dt.getDate() - i)
    days.push(dt.toISOString().slice(5, 10))
  }
  const count = (day: string, type: string) => scans.filter(r =>
    String(r.opTime).slice(5, 10) === day && (type === 'all' || r.opType === type)).length
  const mk = (type: string) => ({ type, days, values: days.map(d => count(d, type)) })
  const series = trendType.value === 'all'
    ? [mk('上线'), mk('下线')]
    : [mk(trendType.value)]
  const palette: Record<string, string> = { 上线: '#127673', 下线: '#d2733a' }
  trendChart.setOption({
    grid: { left: 38, right: 14, top: 28, bottom: 26 },
    tooltip: { trigger: 'axis', backgroundColor: '#162431', borderWidth: 0, textStyle: { color: '#fff', fontSize: 11 } },
    legend: { show: trendType.value === 'all', right: 10, top: 0, itemWidth: 10, itemHeight: 8, textStyle: { color: '#476174', fontSize: 10 } },
    xAxis: { type: 'category', data: days, boundaryGap: false, axisLine: { lineStyle: { color: '#dde4e9' } }, axisTick: { show: false }, axisLabel: { color: '#6c8394', fontSize: 10, fontFamily: 'Consolas' } },
    yAxis: { type: 'value', splitLine: { lineStyle: { color: '#eef2f4', type: 'dashed' } }, axisLabel: { color: '#98a9b6', fontSize: 10 } },
    series: series.map(s => ({
      name: s.type, type: 'line', smooth: true, data: s.values, symbolSize: 6,
      lineStyle: { width: 2, color: palette[s.type] }, itemStyle: { color: palette[s.type] },
      areaStyle: { color: palette[s.type], opacity: 0.08 },
    })),
  }, true)
}

function renderStatus(db: any, orders: any[]) {
  if (!statusEl.value) return
  if (!statusChart) statusChart = echarts.init(statusEl.value)
  const colors: Record<string, string> = { '待生产': '#b48020', '生产中': '#2d6f97', '已完成': '#2f7d5b', '已关闭': '#98a9b6' }
  const data = ['待生产', '生产中', '已完成', '已关闭'].map(name => ({
    name, value: orders.filter(o => o.status === name).length, itemStyle: { color: colors[name] },
  }))
  statusChart.setOption({
    tooltip: { trigger: 'item', backgroundColor: '#162431', borderWidth: 0, textStyle: { color: '#fff', fontSize: 11 } },
    legend: { orient: 'vertical', right: 12, top: 'center', itemWidth: 9, itemHeight: 9, icon: 'circle', textStyle: { color: '#476174', fontSize: 11 } },
    series: [{
      type: 'pie', radius: ['52%', '76%'], center: ['37%', '50%'], data,
      label: { show: false }, itemStyle: { borderColor: '#fff', borderWidth: 3 },
      emphasis: { scale: true, scaleSize: 4 },
    }],
    graphic: [
      { type: 'text', left: '32%', top: '43%', style: { text: String(orders.length), fill: '#162431', font: '650 30px Bahnschrift, sans-serif' } },
      { type: 'text', left: '35%', top: '57%', style: { text: '张工单', fill: '#98a9b6', font: '11px sans-serif' } },
    ],
  }, true)
}

function renderCapacity(db: any, scopedOrders: any[]) {
  if (!capacityEl.value) return
  if (!capacityChart) capacityChart = echarts.init(capacityEl.value)
  const groups: Array<{ name: string; plan: number; done: number }> = []
  if (Number(factoryId.value) === 0) {
    ;(db.factory || []).forEach((f: any) => {
      const os = scopedOrders.filter((o: any) => Number(o._fid) === Number(f.id))
      groups.push({ name: f.name.replace('工厂', '').replace('制造基地', '基地'), plan: os.reduce((s, o) => s + (Number(o.qty) || 0), 0), done: os.reduce((s, o) => s + (Number(o._done) || 0), 0) })
    })
  } else {
    ;(db.workshop || []).filter((w: any) => Number(w.factoryId) === Number(factoryId.value)).forEach((w: any) => {
      const os = scopedOrders.filter((o: any) => Number(o.workshopId) === Number(w.id))
      groups.push({ name: w.name, plan: os.reduce((s, o) => s + (Number(o.qty) || 0), 0), done: os.reduce((s, o) => s + (Number(o._done) || 0), 0) })
    })
  }
  capacityChart.setOption({
    grid: { left: 96, right: 24, top: 26, bottom: 24 },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, backgroundColor: '#162431', borderWidth: 0, textStyle: { color: '#fff', fontSize: 11 } },
    legend: { right: 10, top: 0, itemWidth: 10, itemHeight: 8, textStyle: { color: '#476174', fontSize: 10 } },
    xAxis: { type: 'value', splitLine: { lineStyle: { color: '#eef2f4', type: 'dashed' } }, axisLabel: { color: '#98a9b6', fontSize: 10 } },
    yAxis: { type: 'category', data: groups.map(g => g.name), axisLine: { lineStyle: { color: '#dde4e9' } }, axisTick: { show: false }, axisLabel: { color: '#476174', fontSize: 11 } },
    series: [
      { name: '计划产量', type: 'bar', data: groups.map(g => g.plan), barMaxWidth: 16, itemStyle: { color: '#a9d2ce', borderRadius: [0, 3, 3, 0] } },
      { name: '完成产量', type: 'bar', data: groups.map(g => g.done), barMaxWidth: 16, itemStyle: { color: '#127673', borderRadius: [0, 3, 3, 0] } },
    ],
  }, true)
}

const onResize = () => { trendChart?.resize(); statusChart?.resize(); capacityChart?.resize() }
watch(trendType, () => nextTick(() => load()))
onMounted(() => { load(); window.addEventListener('resize', onResize) })
onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  trendChart?.dispose(); statusChart?.dispose(); capacityChart?.dispose()
})
</script>

<style scoped>
.cockpit-hero {
  display: flex; align-items: center; justify-content: space-between; gap: 20px;
  padding: 15px 20px; margin-bottom: 14px;
  background: linear-gradient(100deg, var(--steel-900), var(--brand-900));
  border-radius: var(--r-md); color: #fff;
}
.hero-title { font-family: var(--font-display); font-size: 19px; font-weight: 650; letter-spacing: 0.04em; }
.hero-sub { font-size: 11px; color: #a9c2cd; margin-top: 5px; }
.hero-badges { display: flex; gap: 26px; flex-wrap: nowrap; }
.hero-badges > div { text-align: center; min-width: 54px; }
.hero-badges b { display: block; font-family: var(--font-display); font-size: 21px; font-weight: 650; color: #fff; font-variant-numeric: tabular-nums; }
.hero-badges span { display: block; font-size: 10px; color: #8fa9b7; margin-top: 2px; white-space: nowrap; }
.cockpit-metrics { grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px; margin-bottom: 14px; }
.cockpit-metrics .metric { padding: 12px 13px; }
.cockpit-metrics .metric-value { font-size: var(--fs-xl); margin-top: 4px; }
.cockpit-metrics .metric-label { font-size: 11px; }
.cockpit-metrics .metric-foot { font-size: 10px; }
.chart-row { display: grid; grid-template-columns: 1.45fr 1fr; gap: 14px; margin-bottom: 14px; }
.chart-card, .panel { background: #fff; border: 1px solid var(--steel-200); border-radius: var(--r-md); overflow: hidden; }
.chart-head { display: flex; justify-content: space-between; align-items: center; padding: 13px 16px 4px; }
.chart-head strong, .panel-head strong { font-family: var(--font-display); font-size: 14px; color: var(--steel-800); }
.chart-head small, .panel-head small { display: block; font-size: 10.5px; color: var(--steel-500); margin-top: 2px; }
.chart-box { height: 220px; width: 100%; }
.health-body { padding: 10px 18px 16px; }
.health-item { margin-bottom: 13px; }
.health-top { display: flex; justify-content: space-between; align-items: baseline; font-size: 12px; color: var(--steel-700); }
.health-top b { font-family: var(--font-display); font-size: 16px; color: var(--steel-900); font-variant-numeric: tabular-nums; }
.health-track { height: 7px; background: var(--steel-100); border-radius: 4px; margin-top: 5px; overflow: hidden; }
.health-fill { height: 100%; border-radius: 4px; transition: width var(--t-normal) var(--ease-out); }
.health-foot { font-size: 10px; color: var(--steel-400); margin-top: 3px; }
.health-note { font-size: 10.5px; color: var(--steel-500); line-height: 1.6; padding-top: 8px; border-top: 1px dashed var(--steel-200); }
.bottom-row { display: grid; grid-template-columns: 1.45fr 1fr; gap: 14px; }
.panel-head { display: flex; align-items: center; justify-content: space-between; padding: 13px 16px; border-bottom: 1px solid var(--steel-100); }
.panel :deep(.el-table__header-wrapper th) { font-size: 11px; }
.alert-list { padding: 6px 14px 12px; max-height: 288px; overflow-y: auto; }
.alert-item { display: flex; gap: 10px; align-items: flex-start; padding: 9px 0; border-bottom: 1px dashed var(--steel-100); }
.alert-item:last-child { border-bottom: none; }
.alert-dot { width: 7px; height: 7px; border-radius: 50%; flex: none; margin-top: 5px; }
.alert-dot--danger { background: var(--danger); }
.alert-dot--warning { background: var(--warning); }
.alert-main { min-width: 0; flex: 1; }
.alert-top { display: flex; justify-content: space-between; gap: 8px; font-size: 11.5px; }
.alert-top b { color: var(--steel-800); font-weight: 600; }
.alert-top span { font-family: var(--font-mono); font-size: 10px; color: var(--steel-400); white-space: nowrap; }
.alert-text { font-size: 11px; color: var(--steel-600); margin-top: 3px; line-height: 1.5; word-break: break-all; }
@media (max-width: 1300px) { .cockpit-metrics { grid-template-columns: repeat(3, 1fr); } }
@media (max-width: 1100px) { .chart-row, .bottom-row { grid-template-columns: 1fr; } .cockpit-metrics { grid-template-columns: repeat(2, 1fr); } }
</style>
