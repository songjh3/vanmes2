import type { Entity } from '@/types'

/* ---------------- 确定性伪随机，保证演示数据稳定 ---------------- */
let _seed = 20261205
function rnd() {
  _seed |= 0; _seed = (_seed + 0x6D2B79F5) | 0
  let t = Math.imul(_seed ^ (_seed >>> 15), 1 | _seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const pick = <T>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)]
const int = (min: number, max: number) => Math.floor(rnd() * (max - min + 1)) + min
const pad = (n: number, len = 3) => String(n).padStart(len, '0')
const BASE = new Date('2026-12-05T08:00:00')
function d(offsetDays: number, hour = 8) {
  const dt = new Date(BASE)
  dt.setDate(dt.getDate() + offsetDays)
  dt.setHours(hour, int(0, 59), 0, 0)
  return dt.toISOString().slice(0, 16).replace('T', ' ')
}
function day(offsetDays: number) {
  const dt = new Date(BASE)
  dt.setDate(dt.getDate() + offsetDays)
  return dt.toISOString().slice(0, 10)
}

export interface DBShape {
  [key: string]: Entity[]
}

export function createSeedData(): DBShape {
  _seed = 20261205
  const db: DBShape = {}

  /* ---------------- 基础数据 ---------------- */
  db.factory = [
    { id: 1, code: 'F01', name: '顺德总部工厂', address: '广东省佛山市顺德区高新技术产业开发区', status: '1', createTime: d(-120) },
    { id: 2, code: 'F02', name: '中山制造基地', address: '广东省中山市火炬开发区制造大道 18 号', status: '1', createTime: d(-100) },
  ]

  db.workshop = [
    { id: 1, factoryId: 1, code: 'W01', name: '总装一车间', status: '1' },
    { id: 2, factoryId: 1, code: 'W02', name: '总装二车间', status: '1' },
    { id: 3, factoryId: 2, code: 'W03', name: '前工序车间', status: '1' },
  ]

  db.line = [
    { id: 1, workshopId: 1, code: 'L01', name: '总装一线', status: '1' },
    { id: 2, workshopId: 1, code: 'L02', name: '总装二线', status: '1' },
    { id: 3, workshopId: 2, code: 'L03', name: '总装三线', status: '1' },
    { id: 4, workshopId: 3, code: 'L04', name: '钣金前工序线', status: '1' },
    { id: 5, workshopId: 3, code: 'L05', name: '铜管前工序线', status: '1' },
    { id: 6, workshopId: 3, code: 'L06', name: '注塑前工序线', status: '0' },
  ]

  const stationTypes = ['上料', '装配', '检测', '包装', '入库']
  // 工站可完成多道工序（多对多关系），部分工站配置多工序
  const stationMultiProcess: Record<number, string> = {
    2: '装配,检测',   // 装配站也可做检测
    4: '包装,入库',   // 包装站也可做入库
    8: '装配,检测',   // 第二条线的装配站
    11: '上料,装配',  // 上料站也可做装配
  }
  // 工站点位池：上线点 / 过站点 / 下线点 三个属性，编辑时可下拉调整
  const pointPool = ['P01 首点位', 'P02 备点位', 'P03 备用点位']
  db.station = []
  let sid = 1
  for (const line of db.line) {
    for (let i = 1; i <= 3; i++) {
      db.station.push({
        id: sid++, lineId: line.id, code: `S${pad(sid - 1)}`,
        name: `${line.name}·${stationTypes[i - 1]}站`,
        processType: stationMultiProcess[sid] || stationTypes[i - 1], status: line.status,
        onlinePoint: pointPool[(sid - 1) % pointPool.length],
        passPoint: pointPool[(sid - 2 + pointPool.length) % pointPool.length],
        offlinePoint: pointPool[(sid - 3 + pointPool.length * 2) % pointPool.length],
      })
    }
  }

  const materialDefs: Array<[string, string, string, string, string]> = [
    ['M001', '燃气热水器整机', 'JSQ30-16L', '台', '成品'],
    ['M002', '燃气壁挂炉整机', 'L1PB26-B', '台', '成品'],
    ['M003', '燃烧器组件', 'BRN-16A', '套', '关键件'],
    ['M004', '热交换器', 'HEX-CU16', '件', '关键件'],
    ['M005', '风机电机', 'FAN-220V', '台', '关键件'],
    ['M006', '控制器 PCBA', 'PCB-CTRL-V3', '块', '关键件'],
    ['M007', '进出水管组件', 'PIPE-INOUT', '套', '普通件'],
    ['M008', '外壳钣金件', 'SHELL-16L', '件', '普通件'],
    ['M009', '无氧铜管', 'CU-DN15', '米', '原材料'],
    ['M010', 'ABS 塑料粒子', 'ABS-757', 'kg', '原材料'],
  ]
  db.material = materialDefs.map((m, i) => ({
    id: i + 1, code: m[0], name: m[1], spec: m[2], unit: m[3], type: m[4],
    status: '1', createTime: d(-90 + i),
  }))

  /* ---------- Excel 导入物料（真实物料清单 130 项，类型/单位自动补全） ---------- */
  const importedDefs: Array<[string, string, string, string, string]> = [
    ['00112100381008', 'Q16ET81智能恒温强排式燃气热水器(水晶白、12T、空壳机)', 'JSQ30-16ET81-K', '台', '成品'],
    ['00112100381010', 'Q16ET81智能恒温强排式燃气热水器(卡其金、12T、空壳机)', 'JSQ30-16ET81-K', '台', '成品'],
    ['00112100381016', 'Q16L6智能恒温强排式燃气热水器 （流沙金、12T、空壳机）', 'JSQ30-16L6-K', '台', '成品'],
    ['00112100381018', 'Q16L3智能恒温强排式燃气热水器(流沙金、12T、空壳机)', 'JSQ30-16L3-K', '台', '成品'],
    ['00112100381019', 'JSQ30-16L3-K 智能恒温强排式燃气热水器(咖啡棕、空壳机)', 'JSQ30-16L3-K', '台', '成品'],
    ['00112190381001', 'JSQ28-14GT29-K智能恒温强排式燃气热水器(咖啡棕、空壳机)', 'JSQ28-14GT29-K', '台', '成品'],
    ['00112240381003', 'Q17L5智能恒温强排式燃气热水器 （流沙金、12T、空壳机）', 'JSQ32-17L5-K', '台', '成品'],
    ['006100400000002', '燃气采暖热水炉（空壳机）', 'L1PB20-C18B1', '台', '成品'],
    ['006100400000003', '燃气采暖热水炉（空壳机）', 'L1PB32-C30B1', '台', '成品'],
    ['006100400000004', '燃气采暖热水炉（空壳机）', 'L1PB26-C24B1', '台', '成品'],
    ['006100500000002', '燃气采暖炉热水炉(空壳机)', 'L1PB26-S24B5', '台', '成品'],
    ['00610050091001', '燃气采暖热水炉(空壳机)', 'L1PB20-S18B2', '台', '成品'],
    ['00610050101002', '燃气采暖热水炉(空壳机)', 'L1PB26-S24B', '台', '成品'],
    ['00610060101001', '燃气采暖炉热水炉(空壳机)', 'L1PB24-L24BL(空壳机)', '台', '成品'],
    ['00610060161001', '燃气采暖热水炉(空壳机)', 'LL1PBD18-L18B2', '台', '成品'],
    ['00610070091001', '燃气采暖热水炉(空壳机)', 'L1PB20-Y18B2', '台', '成品'],
    ['00610090101001', '燃气采暖热水炉(空壳机)', 'L1PB24-T24BL(空壳机)', '台', '成品'],
    ['00610090161001', '燃气采暖热水炉(空壳机)', 'LL1PBD18-T18B2', '台', '成品'],
    ['00610100021002', '燃气采暖热水炉(空壳机)', 'L1PB20-E18B', '台', '成品'],
    ['00610100091001', '燃气采暖热水炉(空壳机)', 'L1PB20-E18B2', '台', '成品'],
    ['00610130091001', '燃气采暖热水炉(空壳机)', 'L1PB20-H18B', '台', '成品'],
    ['00610130091002', '燃气采暖热水炉(空壳机)', 'L1PB20-H18B2', '台', '成品'],
    ['006101400000002', '燃气采暖热水炉(空壳机)', 'LL1GBQ24-X24B5', '台', '成品'],
    ['006101400000003', '冷凝式燃气暖浴两用炉(空壳机)', 'LL1GBQ20-X20B5', '台', '成品'],
    ['006101500000002', '燃气采暖热水炉（空壳机）', 'L1PB26-D24B2（松果金）', '台', '成品'],
    ['006101500000003', '燃气采暖热水炉', 'L1PB26-D24B2K（星空灰）', '台', '成品'],
    ['006101500000004', '燃气采暖热水炉(空壳机)', 'L1PB26-D24B4L', '台', '成品'],
    ['00610170161001', '燃气采暖热水炉（空壳机）', 'LL1PBD18-U18B4', '台', '成品'],
    ['006101900000002', 'CRL24-2568华润燃气采暖热水炉（空壳机)', 'LL1PBD24-2568', '台', '成品'],
    ['006102000000002', '燃气采暖热水炉（空壳机）', 'L1PB26-MD24', '台', '成品'],
    ['006102100000002', '燃气采暖热水炉(空壳机)', 'LL1GBQ24-Q24B5', '台', '成品'],
    ['006102100000003', '冷凝式燃气暖浴两用炉(空壳机)', 'LL1GBQ20-Q20B5', '台', '成品'],
    ['00610230101001', '舒时特燃气采暖热水炉空壳机', 'EVE26', '台', '成品'],
    ['00610240361001', '舒时特燃气采暖热水炉空壳机', 'BWA28', '台', '成品'],
    ['006102700000002', '燃气采暖热水炉（空壳机）', 'L1PB24-24BK3(KKJ)', '台', '成品'],
    ['006102800000002', '燃气采暖热水炉(空壳机)', 'LL1PBD24-V24B5', '台', '成品'],
    ['006102800000003', 'LL1PBD18-V18B5s冷凝式燃气暖浴两用炉(空壳机12T)', 'LL1PBD18-V18B5sK', '台', '成品'],
    ['006102800000004', 'LL1PBD24-V24B5s冷凝式燃气暖浴两用炉(空壳机12T)', 'LL1PBD24-V24B5sK', '台', '成品'],
    ['00610280181001', '燃气采暖热水炉(空壳机)', 'LL1PBD18-V18B4', '台', '成品'],
    ['006104200000002', '燃气采暖热水炉(空壳机)', 'LL1PBD30-P30B2', '台', '成品'],
    ['006104200000003', '燃气采暖热水炉(空壳机)', 'LL1PBD18-P18B2', '台', '成品'],
    ['006104200000004', '燃气采暖热水炉(空壳机)', 'LL1PBD24-P24B2', '台', '成品'],
    ['006104300000002', '燃气采暖热水炉（空壳机）', 'L1PB26-V01-K', '台', '成品'],
    ['006104300000003', '燃气采暖热水炉（空壳机）', 'L1PB26-V02-K', '台', '成品'],
    ['006104400000002', '燃气采暖热水炉', 'L1PB20-V1', '台', '成品'],
    ['006104400000003', '燃气采暖热水炉', 'L1PB20-H1', '台', '成品'],
    ['006104400000004', '燃气采暖热水炉', 'LL1PBD18-S1', '台', '成品'],
    ['006104500000002', '燃气采暖热水炉(空壳机)', 'LL1PBD24-N24B4L', '台', '成品'],
    ['00620090351001', '燃气采暖热水炉(空壳机)', 'LL1PBD24-T24B2', '件', '关键件'],
    ['00620130101002', '燃气采暖炉空壳机（海外）', 'L1PB26-H24B2', '件', '关键件'],
    ['00620260101001', '燃气采暖热水炉空壳机', 'L1PB26-VA24B(空壳机)', '件', '关键件'],
    ['00620260101002', '燃气采暖热水炉空壳机', 'L1PB26-VB24B(空壳机)', '件', '关键件'],
    ['00620260101003', '燃气采暖热水炉空壳机', 'L1PB26-VD24B(空壳机)', '件', '关键件'],
    ['00620260181001', '燃气采暖热水炉空壳机', 'LL1GBQ24-VA24B 空壳机', '件', '关键件'],
    ['006203100000002', '燃气采暖热水炉(空壳机)', 'LL1GBQ24T01-VB24BK 空壳机', '件', '关键件'],
    ['00620310101001', '燃气采暖炉空壳机（海外）', 'L1PB26-VB24B', '件', '关键件'],
    ['00620310181001', '燃气采暖热水炉空壳机', 'LL1GBQ24-VB24B 空壳机', '件', '关键件'],
    ['00620320101001', '燃气采暖炉空壳机（海外）', 'L1PB26-VE24B', '件', '关键件'],
    ['00630270081001', '16B141燃气采暖热水炉（空壳机、12T）-R03', 'L1PB16-16B141（KKJ）', '件', '关键件'],
    ['00630270371001', '燃气采暖热水炉', 'L1PB20-2511-K', '件', '关键件'],
    ['00630270371002', '燃气采暖热水炉', 'L1PB20-2515-K', '件', '关键件'],
    ['00630270441001', '燃气采暖热水炉', 'L1PB16-2519-K', '件', '关键件'],
    ['00630270451001', '燃气采暖热水炉', 'L1PB53-2518-K', '件', '关键件'],
    ['00630400091001', '西屋燃气采暖热水炉（空壳机  12T）', 'L1PB20-AWH18WE1', '件', '关键件'],
    ['00630400161001', '西屋冷凝式燃气暖浴两用炉（空壳机  12T）', 'LL1PBD18-AWH18WL1', '件', '关键件'],
    ['00710010011001', '80kW商用锅炉空壳机（中燃宝）', 'LL1GBQ80-ZRB80BL（KKJ）', '台', '成品'],
    ['00710010021001', '120kW商用锅炉空壳机（中燃宝）', 'LL1GBQ80-ZRB80A1', '台', '成品'],
    ['00710020061001', '280kW商用锅炉空壳机', 'LL1GBQ280WHTB', '台', '成品'],
    ['101103150100010', 'JSQ24-365T12智能恒温强排式燃气热水器电商专供(WIFI版、水晶白、12T)', 'JSQ24-365T12', '台', '成品'],
    ['101103150100019', 'JSQ24-225T12S智能恒温强排式燃气热水器(WIFI版、防冻、月牙白、12T、防电墙)', 'JSQ24-225T12S', '台', '成品'],
    ['101103150100024', 'JSQ24-365T12智能恒温强排式燃气热水器电商专供(双直联、防冻、水晶白、12T)', 'JSQ24-365T12', '台', '成品'],
    ['101103150100028', 'JSQ24-361W12智能恒温强排式燃气热水器(WIFI双防、水晶白、12T)', 'JSQ24-361W12', '台', '成品'],
    ['101103150100030', 'JSQ24-365T12智能恒温强排式燃气热水器(双直联、双防、水晶白、12T)', 'JSQ24-365T12', '台', '成品'],
    ['101103150100032', 'JSQ24-365T12智能恒温强排式燃气热水器电商专供(双云、防冻、水晶白、12T)', 'JSQ24-365T12', '台', '成品'],
    ['101103150100035', 'JSQ24-365T12智能恒温强排式燃气热水器(双云、比例、水晶白、12T)', 'JSQ24-365T12', '台', '成品'],
    ['101103150200005', 'JSQ24-365T12-20Y智能恒温强排式燃气热水器电商专供(WIFI版、水晶白、20Y)', 'JSQ24-365T12-20Y', '台', '成品'],
    ['101103150200010', 'JSQ24-365T12-20Y智能恒温强排式燃气热水器(WIFI防冻、水晶白)', 'JSQ24-365T12-20Y', '台', '成品'],
    ['101103150200011', 'JSQ24-225T12S-20Y智能恒温强排式燃气热水器(WIFI双防 月牙白)', 'JSQ24-225T12S-20Y', '台', '成品'],
    ['101103150200016', 'JSQ24-365T12-20Y智能恒温强排式燃气热水器电商专供(双直联、防冻、水晶白、20Y)', 'JSQ24-365T12-20Y', '台', '成品'],
    ['101103150200022', 'JSQ24-365T12-20Y智能恒温强排式燃气热水器(双云、防冻、水晶白)', 'JSQ24-365T12-20Y', '台', '成品'],
    ['101103170100008', 'JSQ25-522J13智能恒温强排式燃气热水器(WIFI版、高光白、12T)', 'JSQ25-522J13', '台', '成品'],
    ['101103170100010', 'JSQ25-S2W13智能恒温强排式燃气热水器电商专供(星空灰、WIFI版、12T)', 'JSQ25-S2W13', '台', '成品'],
    ['101103170100044', 'JSQ25-365T13智能恒温强排式燃气热水器电商专供(WIFI版、水晶白、12T)', 'JSQ25-365T13', '台', '成品'],
    ['101103170100061', 'JSQ25-S6D13智能恒温强排式燃气热水器(莫兰迪灰、WIFI版、12T)', 'JSQ25-S6D13', '台', '成品'],
    ['101103170100070', 'JSLQ21-WLS3W13冷凝恒温强排式燃气热水器(HW定制、象牙白、12T)', 'JSLQ21-WLS3W13', '台', '成品'],
    ['101103170100072', 'JSQ25-365T13 智能恒温强排式燃气热水器电商专供(WIFI版、防冻、水晶白、12T)', 'JSQ25-365T13', '台', '成品'],
    ['101103170100075', 'JSQ25-365T13智能恒温强排式燃气热水器电商专供(双直联、防冻、水晶白、12T)', 'JSQ25-365T13', '台', '成品'],
    ['101103170100102', 'JSQ25-365T13 智能恒温强排式燃气热水器电商专供(双云、双防、水晶白、12T) ', 'JSQ25-365T13', '台', '成品'],
    ['101103170100103', 'JSQ25-365T13智能恒温强排式燃气热水器电商专供(双云、防冻、水晶白、12T)', 'JSQ25-365T13', '台', '成品'],
    ['101103170100118', ' JSQ25-365T13智能恒温强排式燃气热水器(双云、比例、水晶白、12T)', 'JSQ25-365T13', '台', '成品'],
    ['101103170200007', 'JSQ25-365T13-20Y智能恒温强排式燃气热水器电商专供(WIFI版、水晶白、20Y)', 'JSQ25-365T13-20Y', '台', '成品'],
    ['101103170200014', 'JSQ25-365T13-20Y智能恒温强排式燃气热水器(WIFI防冻、水晶白)', 'JSQ25-365T13-20Y', '台', '成品'],
    ['101103170200016', 'JSQ25-365T13-20Y智能恒温强排式燃气热水器电商专供(双直联、防冻、水晶白、20Y)', 'JSQ25-365T13-20Y', '台', '成品'],
    ['101103170200018', 'JSQ25-365T13-20Y智能恒温强排式燃气热水器(双直联、双防、水晶白、20Y)', 'JSQ25-365T13-20Y', '台', '成品'],
    ['101103170200023', 'JSQ25-365T13-20Y智能恒温强排式燃气热水器(双云、防冻、水晶白)', 'JSQ25-365T13-20Y', '台', '成品'],
    ['101103230100050', 'JSQ30-CF5C16智能恒温强排式燃气热水器(WIFI、幻彩极光、12T)', 'JSQ30-CF5C16', '台', '成品'],
    ['101103230100073', 'JSQ30-S6D16智能恒温强排式燃气热水器(莫兰迪灰、WIFI版、12T)', 'JSQ30-S6D16', '台', '成品'],
    ['101103230100085', 'JSLQ27-WLS6W16冷凝恒温强排式燃气热水器(WIFI版、水晶白、12T)', 'JSLQ27-WLS6W16', '台', '成品'],
    ['101103230100091', 'JSLQ27-WLS3W16冷凝恒温强排式燃气热水器(HW定制、象牙白、12T)', 'JSLQ27-WLS3W16', '台', '成品'],
    ['101103230100097', 'JSQ30-365T16智能恒温强排式燃气热水器(菱钻白、12T、燃烧防冻、WiFi版）', 'JSQ30-365T16', '台', '成品'],
    ['302201012000002', '冷凝换热器固定螺栓', 'SUS 304，M5X105', '件', '原材料'],
    ['302301015000002', '遥控器总成', 'DS60Q6SJ_DL03', '件', '关键件'],
    ['302301017000003', '电源板总成', 'DS60W30W1_DL01', '件', '关键件'],
    ['302301017000004', '电源板总成', 'DS60Q8D_DL01', '件', '关键件'],
    ['302301017000014', '电源板总成', 'DS50C7_DL03', '件', '关键件'],
    ['302301017000015', '电源板总成', 'DS60U8UW_DL01', '件', '关键件'],
    ['302301017000016', '电源板总成', 'DS60P8P1_DL01', '件', '关键件'],
    ['302301017000018', '电源板总成', 'DS50X2_DL03a', '件', '关键件'],
    ['302301017000019', '电源板总成', 'DS50X2_DL03b', '件', '关键件'],
    ['302301023000002', '显示板总成', 'DS60W30W1_DL02 V01.01.01', '件', '关键件'],
    ['302301023000003', '显示板总成', 'DS60Q8D_DL02 V01.01.01', '件', '关键件'],
    ['302301023000005', '显示板总成', 'DS50X0_DL18a V01.01.01', '件', '关键件'],
    ['302301023000010', '显示板总成', 'DS60U8UW_DL02 V01.01.01', '件', '关键件'],
    ['302301023000011', '显示板总成', 'DS60Q6SJ_DL02 V01.01.01', '件', '关键件'],
    ['302301023000013', '显示板总成', 'DS60P8P1_DL02 V01.01.01', '件', '关键件'],
    ['302301023000017', '显示板总成', 'DS50X2_DL04a V01.01.01 HM', '件', '关键件'],
    ['302301023000018', '显示板总成', 'DS50X2_DL04b V01.01.01 JD', '件', '关键件'],
    ['302303001000003', '防护盖', '表面英文烫金', '件', '普通件'],
    ['302303001000008', '左维修盖', '烫印金色', '件', '普通件'],
    ['302301001000006', '电热管', '220V,800W/1200W/2000W,310S,卧式', '件', '关键件'],
    ['302301001000010', '电热管', '220V,2000W,310S,卧式', '件', '关键件'],
    ['302301001000013', '电热管', '220V,1000W/2000W/3000W,310S,卧式', '件', '关键件'],
    ['302301001000014', '电热管', '220V,2100W,310S,卧式', '件', '关键件'],
    ['302301001000022', '电热管', '220V,1000W/2000W/3000W,310S,卧式', '件', '关键件'],
    ['302301001000030', '电热管', '1000W+2000W，X0款+镁棒支架', '件', '关键件'],
    ['302301001000036', '电热管', '220V,2000W,310S,单立', '件', '关键件'],
    ['302301001000045', '电热管', '220V,3000W,310S,卧式', '件', '关键件'],
    ['302301001000046', '电热管', '220V,3000W,310S,卧式,镀钛', '件', '关键件'],
    ['302301001000069', '电热管', '220V,2000W,310S', '件', '关键件'],
    ['302301001000073', '电热管', '220V,3000W', '件', '关键件'],
  ]
  importedDefs.forEach((m, i) => {
    db.material.push({
      id: db.material.length + 1, code: m[0], name: m[1], spec: m[2], unit: m[3], type: m[4],
      status: '1', createTime: d(-80 + (i % 45)), remark: 'Excel 导入',
    })
  })

  /* ---------------- BOM（PLM 下发，MES 只读同步） ---------------- */
  db.bom = [
    {
      id: 1, code: 'BOM-8991003001042', parentMaterialId: 0,
      parentCode: '8991003001042', parentName: '手控器组件总成', parentSpec: 'SK-16L / 手控器',
      version: 'V1.2', source: 'PLM 下发', status: '生效',
      effectiveDate: day(-34), syncTime: d(-1, 9),
      remark: '演示 BOM：由 PLM 下发至 MES，本页面仅查询，不提供维护',
    },
    { id: 2, code: 'BOM-M001', parentMaterialId: 1, parentCode: 'M001', parentName: '燃气热水器整机', parentSpec: 'JSQ30-16L', version: 'V2.0', source: 'PLM 下发', status: '生效', effectiveDate: day(-60), syncTime: d(-2, 8), remark: '' },
    { id: 3, code: 'BOM-M002', parentMaterialId: 2, parentCode: 'M002', parentName: '燃气壁挂炉整机', parentSpec: 'L1PB26-B', version: 'V1.1', source: 'PLM 下发', status: '生效', effectiveDate: day(-45), syncTime: d(-2, 8), remark: '' },
  ]

  type BomItemSeed = {
    id: number; bomId: number; lineNo: string; parentNo: string
    childCode: string; childName: string; spec: string
    qty: string; parentFactor: string; roundType: string; unit: string
    lossRate: string; issueMethod: string; materialId: number
  }
  const B = (id: number, bomId: number, lineNo: string, parentNo: string, childCode: string, childName: string,
    spec: string, qty: string, parentFactor: string, roundType: string, unit: string,
    lossRate: string, issueMethod: string, materialId = 0): BomItemSeed =>
    ({ id, bomId, lineNo, parentNo, childCode, childName, spec, qty, parentFactor, roundType, unit, lossRate, issueMethod, materialId })

  db.bomItem = [
    // 演示 BOM：手控器组件总成（结构对齐参考截图）
    B(1, 1, '10', '', '3991003004005', '控制盒上盖', 'ABS / 阻燃 V0', '1', '1', '—', '件', '0.00%', '按单发料'),
    B(2, 1, '30', '', '3992004003020', '电子元件组件', 'PCBA 总成', '1', '1', '—', '套', '0.00%', '不支领'),
    B(3, 1, '40', '', '399300400094', '控制盒底盖', 'ABS / 阻燃 V0', '1', '1', '—', '件', '0.00%', '按单发料'),
    B(4, 1, '50', '', '2046021266', '三功效阀', 'DN15 / 黄铜', '3.00', '1,000.00', '向上取整', '升', '0.00%', '按单发料'),
    B(5, 1, '60', '', '2046050300084', '助焊剂', '免清洗 / 1L', '1.60', '1,000.00', '—', '升', '0.00%', '按单发料'),
    B(6, 1, '70', '', '2019110010084', '锡焊丝', 'Sn99.3Cu0.7 / Φ0.8', '2.7000', '1,000.0000', '—', '公斤', '0.00%', '按单发料'),
    B(7, 1, '100', '', '2070210403', '十字槽盘头自攻螺钉(平圆)', 'M4×10 / 镀锌', '1', '1', '—', '颗', '0.00%', '按单发料'),
    // 演示 BOM 的下级展开（左侧树支持多级展开）
    B(8, 1, '11', '10', '3991003004006', '面贴膜', 'PET / 丝印', '1', '1', '—', '片', '0.00%', '按单发料'),
    B(9, 1, '12', '10', '3991003004007', '上盖密封垫', '硅胶 / Φ40', '1', '1', '—', '件', '0.00%', '按单发料'),
    B(10, 1, '31', '30', '3992004003021', '主控板 PCBA', 'CTRL-V3', '1', '1', '—', '块', '0.00%', '不支领', 6),
    B(11, 1, '32', '30', '3992004003022', '显示板 PCBA', 'DISP-16L', '1', '1', '—', '块', '0.00%', '不支领'),
    B(12, 1, '41', '40', '399300400095', '底盖密封垫', '硅胶 / Φ40', '1', '1', '—', '件', '0.00%', '按单发料'),
    // 燃气热水器整机 BOM：下层含关键件，供「关键件维护」选取
    B(13, 2, '10', '', 'M003', '燃烧器组件', 'BRN-16A', '1', '1', '—', '套', '0.00%', '按单发料', 3),
    B(14, 2, '20', '', 'M004', '热交换器', 'HEX-CU16', '1', '1', '—', '件', '0.00%', '按单发料', 4),
    B(15, 2, '30', '', 'M005', '风机电机', 'FAN-220V', '1', '1', '—', '台', '0.00%', '按单发料', 5),
    B(16, 2, '40', '', 'M006', '控制器 PCBA', 'PCB-CTRL-V3', '1', '1', '—', '块', '0.00%', '按单发料', 6),
    B(17, 2, '50', '', 'M007', '进出水管组件', 'PIPE-INOUT', '1', '1', '—', '套', '0.00%', '按单发料', 7),
    B(18, 2, '60', '', 'M008', '外壳钣金件', 'SHELL-16L', '1', '1', '—', '件', '0.00%', '按单发料', 8),
    B(19, 2, '70', '', 'M009', '无氧铜管', 'CU-DN15', '2.50', '1', '—', '米', '0.00%', '按单发料', 9),
    // 燃气壁挂炉整机 BOM
    B(20, 3, '10', '', 'M003', '燃烧器组件', 'BRN-16A', '1', '1', '—', '套', '0.00%', '按单发料', 3),
    B(21, 3, '20', '', 'M004', '热交换器', 'HEX-CU16', '1', '1', '—', '件', '0.00%', '按单发料', 4),
    B(22, 3, '30', '', 'M005', '风机电机', 'FAN-220V', '1', '1', '—', '台', '0.00%', '按单发料', 5),
    B(23, 3, '40', '', 'M006', '控制器 PCBA', 'PCB-CTRL-V3', '1', '1', '—', '块', '0.00%', '按单发料', 6),
    B(24, 3, '50', '', 'M007', '进出水管组件', 'PIPE-INOUT', '1', '1', '—', '套', '0.00%', '按单发料', 7),
    B(25, 3, '60', '', 'M008', '外壳钣金件', 'SHELL-16L', '1', '1', '—', '件', '0.00%', '按单发料', 8),
  ]

  /* ---------------- 关键件维护：主物料 + BOM 下层物料 + 工序 ---------------- */
  db.keyPartConfig = [
    { id: 1, mainMaterialId: 1, childMaterialId: 3, processType: '装配', status: '1', createTime: d(-12, 9), remark: '燃烧器组件上线装配时绑定' },
    { id: 2, mainMaterialId: 1, childMaterialId: 4, processType: '装配', status: '1', createTime: d(-12, 9), remark: '' },
    { id: 3, mainMaterialId: 1, childMaterialId: 6, processType: '检测', status: '1', createTime: d(-10, 10), remark: '检测工位核对控制器条码' },
    { id: 4, mainMaterialId: 2, childMaterialId: 5, processType: '装配', status: '1', createTime: d(-8, 14), remark: '' },
  ]

  db.containerType = [
    { id: 1, code: 'CT01', name: '工装车', desc: '总装线边周转', status: '1' },
    { id: 2, code: 'CT02', name: '托盘', desc: '关键件防磕碰周转', status: '1' },
    { id: 3, code: 'CT03', name: '周转箱', desc: '小件通用周转', status: '1' },
  ]

  db.container = []
  let cid = 1
  for (const ct of db.containerType) {
    for (let i = 1; i <= 4; i++) {
      db.container.push({
        id: cid++, code: `${ct.code}-${pad(i)}`,
        name: `${ct.name} ${pad(i)} 号`,
        typeId: ct.id, location: pick(['总装一车间线边', '总装二车间线边', '前工序车间缓存区', '成品仓']),
        status: '1',
      })
    }
  }

  db.capacity = []
  let capId = 1
  for (const m of db.material) {
    const base = m.type === '成品' ? 30 : m.type === '关键件' ? 120 : 300
    for (const ct of db.containerType) {
      const factor = ct.id === 1 ? 1 : ct.id === 2 ? 0.6 : 0.35
      db.capacity.push({
        id: capId++, materialId: m.id, containerTypeId: ct.id,
        capacity: Math.max(1, Math.round(base * factor)), status: '1', remark: '',
      })
    }
  }

  /* ---------------- 总装：生产计划 / 工单 / 条码 ---------------- */
  db.productionPlan = []
  const planProd = [1, 1, 2, 1, 2, 1, 1, 2, 1, 1, 2, 1]
  for (let i = 0; i < 12; i++) {
    const source = i < 5 ? 'ERP' : i < 8 ? '外部接入' : '手工'
    const sync = source === '手工' ? '未同步' : i === 10 ? '同步失败' : '同步成功'
    db.productionPlan.push({
      id: i + 1, planNo: `PP${day(-14 + i).replace(/-/g, '')}-${pad(i + 1)}`,
      materialId: planProd[i], qty: int(200, 900),
      factoryId: 1,
      startTime: d(-14 + i, 8), endTime: d(-11 + i, 18),
      source, syncStatus: sync,
      status: i < 6 ? '已排产' : i < 10 ? '待排产' : '计划完成',
      remark: sync === '同步失败' ? 'ERP 接口超时，待重试' : '',
      createTime: d(-14 + i),
    })
  }

  db.productionOrder = []
  let orderId = 1
  for (let i = 0; i < 10; i++) {
    const plan = db.productionPlan[i]
    const qty = Math.round(plan.qty * (i % 3 === 2 ? 0.5 : 1))
    const status = i < 2 ? '已完成' : i < 5 ? '生产中' : '待生产'
    db.productionOrder.push({
      id: orderId, orderNo: `WO${day(-12 + i).replace(/-/g, '')}-${pad(orderId)}`,
      planId: plan.id, materialId: plan.materialId, qty,
      startTime: d(-12 + i, 8), endTime: d(-9 + i, 18),
      workshopId: i % 2 === 0 ? 1 : 2, lineId: (i % 3) + 1, factoryId: 1,
      status, completedQty: status === '已完成' ? qty : status === '生产中' ? Math.round(qty * 0.6) : 0,
      remark: '', createTime: d(-12 + i),
    })
    orderId++
  }
  // 拆分工单示例
  db.productionOrder.push({
    id: orderId, orderNo: `WO${day(-4).replace(/-/g, '')}-${pad(orderId)}`,
    planId: 11, materialId: 2, qty: 240,
    startTime: d(-4, 8), endTime: d(-2, 18), workshopId: 2, lineId: 3, factoryId: 1,
    status: '待生产', completedQty: 0, remark: '由生产计划拆分', createTime: d(-4),
  })
  orderId++

  db.barcode = []
  let bcId = 1
  for (const order of db.productionOrder) {
    const count = order.qty <= 250 ? 6 : 8
    for (let s = 1; s <= count; s++) {
      let status = '未使用'
      if (order.status === '已完成') status = '已下线'
      else if (order.status === '生产中' && s <= 4) status = '已上线'
      db.barcode.push({
        id: bcId++,
        barcode: `WH${order.orderNo.slice(2)}-${pad(s, 4)}`,
        orderId: order.id, orderNo: order.orderNo, materialId: order.materialId,
        seq: s, copies: 1, status, printCount: status === '未使用' ? 0 : int(1, 3),
        createTime: order.createTime,
      })
    }
  }

  db.scanRecord = []
  let scanId = 1
  const operators = ['张琪', '李英', '王刚', '陈静', '刘伟']
  for (const bc of db.barcode.filter(b => b.status !== '未使用')) {
    db.scanRecord.push({
      id: scanId++, barcode: bc.barcode, orderId: bc.orderId, orderNo: bc.orderNo,
      materialId: bc.materialId, opType: '上线', operator: pick(operators),
      opTime: d(-6 + (bc.id % 6), 8 + (bc.id % 9)),
      lineId: (bc.orderId % 3) + 1, stationId: (bc.orderId % 3) * 3 + 1,
    })
    // 过站记录：已上线 SN 依次经过中间工站
    db.scanRecord.push({
      id: scanId++, barcode: bc.barcode, orderId: bc.orderId, orderNo: bc.orderNo,
      materialId: bc.materialId, opType: '过站', operator: pick(operators),
      opTime: d(-5 + (bc.id % 6), 10 + (bc.id % 7)),
      lineId: (bc.orderId % 3) + 1, stationId: (bc.orderId % 3) * 3 + 2,
    })
    if (bc.status === '已下线') {
      db.scanRecord.push({
        id: scanId++, barcode: bc.barcode, orderId: bc.orderId, orderNo: bc.orderNo,
        materialId: bc.materialId, opType: '下线', operator: pick(operators),
        opTime: d(-3 + (bc.id % 4), 14 + (bc.id % 5)),
        lineId: (bc.orderId % 3) + 1, stationId: (bc.orderId % 3) * 3 + 3,
      })
    }
  }

  /* ---------------- 前工序 ---------------- */
  db.prePlan = []
  for (let i = 0; i < 8; i++) {
    const source = i < 4 ? '外部接入' : '手工'
    db.prePlan.push({
      id: i + 1, planNo: `PPRE${day(-10 + i).replace(/-/g, '')}-${pad(i + 1)}`,
      materialId: [3, 4, 5, 8, 9, 10, 7, 6][i], qty: int(300, 1200),
      factoryId: 2,
      startTime: d(-10 + i, 8), endTime: d(-8 + i, 18),
      source, syncStatus: source === '手工' ? '未同步' : i === 6 ? '同步失败' : '同步成功',
      status: i < 4 ? '已排产' : '待排产', remark: '', createTime: d(-10 + i),
    })
  }

  db.preOrder = []
  let poId = 1
  for (let i = 0; i < 7; i++) {
    const plan = db.prePlan[i]
    db.preOrder.push({
      id: poId, orderNo: `PO${day(-9 + i).replace(/-/g, '')}-${pad(poId)}`,
      planId: plan.id, materialId: plan.materialId, qty: plan.qty,
      startTime: d(-9 + i, 8), endTime: d(-7 + i, 18),
      workshopId: 3, lineId: i % 2 === 0 ? 4 : 5, factoryId: 2,
      status: i < 2 ? '已完成' : i < 5 ? '生产中' : '待生产',
      remark: '', createTime: d(-9 + i),
    })
    poId++
  }

  db.preBatch = []
  let batchId = 1
  for (const order of db.preOrder) {
    const batches = order.qty > 800 ? 2 : 1
    for (let b = 1; b <= batches; b++) {
      const qty = Math.round(order.qty / batches / 10) * 10
      const status = order.status === '已完成' ? '合格' : order.status === '生产中' ? (b === 1 ? '合格' : '待检验') : '待生产'
      db.preBatch.push({
        id: batchId++, batchNo: `B${day(-8 + order.id).replace(/-/g, '')}-${pad(batchId, 3)}`,
        orderId: order.id, orderNo: order.orderNo, materialId: order.materialId,
        qty, containerTypeId: int(1, 3), status,
        inspectResult: status === '合格' ? 'PASS' : status === '不合格' ? 'FAIL' : '',
        createTime: d(-8 + order.id),
      })
    }
  }

  /* ---------------- 总装不良记录 / 不良维修 ---------------- */
  db.assemblyNgRecord = []
  const NG_TYPES = ['外观缺陷', '尺寸超差', '功能不良', '装配错位', '标识错误']
  const onlineBarcodes = db.barcode.filter(b => b.status === '已上线' || b.status === '已下线')
  let anrId = 1
  for (let i = 0; i < 12; i++) {
    const bc = onlineBarcodes[i % onlineBarcodes.length]
    const closed = i % 4 === 0
    db.assemblyNgRecord.push({
      id: anrId++, no: `NGA${day(-6 + i).replace(/-/g, '')}-${pad(anrId, 3)}`,
      sn: bc.barcode, orderId: bc.orderId, orderNo: bc.orderNo, materialId: bc.materialId,
      defectType: NG_TYPES[i % NG_TYPES.length], qty: 1,
      status: closed ? (i % 8 === 0 ? '已报废' : '维修通过') : '待维修',
      creator: pick(operators), createTime: d(-6 + i, 9 + (i % 6)),
      handler: closed ? pick(operators) : '', handleTime: closed ? d(-5 + i, 14 + (i % 4)) : '',
      remark: closed ? '不良维修完成' : '',
    })
  }

  /* ---------------- 前工序不良处理单 ---------------- */
  db.preNgRecord = []
  const usableBatches = db.preBatch.filter(b => b.status === '合格' || b.status === '待检验')
  let pnrId = 1
  for (let i = 0; i < 8; i++) {
    const batch = usableBatches[i % usableBatches.length]
    const qty = batch.qty
    const done = i % 4 === 0
    const partial = !done && i % 4 === 2
    const reworkQty = done ? qty : partial ? Math.round(qty / 2) : 0
    const scrapQty = done && i % 8 === 4 ? qty : partial ? 0 : 0
    db.preNgRecord.push({
      id: pnrId++, no: `NGP${day(-5 + i).replace(/-/g, '')}-${pad(pnrId, 3)}`,
      batchId: batch.id, batchNo: batch.batchNo, orderId: batch.orderId, orderNo: batch.orderNo,
      materialId: batch.materialId, qty, reworkQty, scrapQty,
      status: done ? '已处理' : partial ? '部分处理' : '待处理',
      creator: pick(operators), createTime: d(-5 + i, 10 + (i % 5)),
      handler: done || partial ? pick(operators) : '',
      handleTime: done || partial ? d(-4 + i, 15 + (i % 4)) : '',
      remark: '',
    })
  }

  /* ---------------- 质量：检验标准（主子表：一个标准含多个检验项目） ---------------- */
  const STD_TYPES = ['来料', '过程', '成品']
  const STD_ITEM_POOL = [
    { name: '外观', itemType: 'qualitative', criteria: '表面无划痕、无污渍、无变形', unit: '', min: null, max: null },
    { name: '标识清晰度', itemType: 'qualitative', criteria: '标识完整、印刷清晰', unit: '', min: null, max: null },
    { name: '密封性能', itemType: 'qualitative', criteria: '无渗漏、开启正常', unit: '', min: null, max: null },
    { name: '包装完整性', itemType: 'qualitative', criteria: '包装完好无破损', unit: '', min: null, max: null },
    { name: '装配间隙', itemType: 'quantitative', criteria: '', unit: 'mm', min: 0, max: 0.5 },
    { name: '关键尺寸', itemType: 'quantitative', criteria: '', unit: 'mm', min: 19.8, max: 20.2 },
    { name: '耐压强度', itemType: 'quantitative', criteria: '', unit: 'MPa', min: 1.2, max: 2.0 },
    { name: '壁厚', itemType: 'quantitative', criteria: '', unit: 'mm', min: 1.5, max: 2.5 },
    { name: '绝缘电阻', itemType: 'quantitative', criteria: '', unit: 'MΩ', min: 100, max: 500 },
    { name: '燃气热负荷', itemType: 'quantitative', criteria: '', unit: 'kW', min: 15.5, max: 16.5 },
  ]
  db.inspectStandard = []
  for (let i = 0; i < 18; i++) {
    const m = db.material[i % db.material.length]
    const count = [4, 5, 6, 7][i % 4]
    const itemList = Array.from({ length: count }, (_, j) => ({
      id: `it-${i + 1}-${j + 1}`,
      ...STD_ITEM_POOL[(i * 3 + j) % STD_ITEM_POOL.length],
    }))
    db.inspectStandard.push({
      id: i + 1,
      code: `STD-${String(i + 1).padStart(3, '0')}`,
      name: `${m.name}检验标准`,
      materialId: m.id,
      type: STD_TYPES[i % 3],
      version: `V${(i % 3) + 1}.${i % 5}`,
      status: i % 9 === 0 ? '停用' : '生效',
      items: itemList.length,
      itemList,
      createTime: d(-60 + i),
    })
  }

  db.samplingRule = [
    { id: 1, code: 'SR01', name: '固定 5 件抽检', method: '固定数量', fixedQty: 5, ratio: null, batchMin: null, batchMax: null, acceptNum: 0, rejectNum: 1, status: '1' },
    { id: 2, code: 'SR02', name: '按批量 5% 抽样', method: '按比例', fixedQty: null, ratio: 5, batchMin: null, batchMax: null, acceptNum: 1, rejectNum: 2, status: '1' },
    { id: 3, code: 'SR03', name: '批量 1-100 抽样', method: '按批量区间', fixedQty: 8, ratio: null, batchMin: 1, batchMax: 100, acceptNum: 1, rejectNum: 2, status: '1' },
    { id: 4, code: 'SR04', name: '批量 101-500 抽样', method: '按批量区间', fixedQty: 13, ratio: null, batchMin: 101, batchMax: 500, acceptNum: 2, rejectNum: 3, status: '1' },
    { id: 5, code: 'SR05', name: '首检全检', method: '固定数量', fixedQty: 1, ratio: null, batchMin: null, batchMax: null, acceptNum: 0, rejectNum: 1, status: '1' },
  ]

  /* ---------------- 过程检验 IPQC 单据（对齐 QMS 过程检验任务） ---------------- */
  db.ipqcTask = []
  db.nqRecord = []
  const IPQC_INSPECTORS = ['张检验', '李检验', '王检验', '赵检验', '刘检验']
  const IPQC_WORKSHOPS = ['总装一车间', '总装二车间', '前工序车间']
  const IPQC_LINES = ['总装一线', '总装二线', '总装三线', '钣金前工序线', '铜管前工序线']
  const DISPOSITIONS = ['rework', 'return', 'reject', 'concession', 'segregation', 'scrap']
  const fmtStdRange = (it: any) => {
    if (it.itemType !== 'quantitative') return it.criteria || '合格 / 不合格'
    const mn = it.min ?? '?', mx = it.max ?? '?'
    return `${mn} ~ ${mx}${it.unit ? ' ' + it.unit : ''}`
  }
  const DEFAULT_STD_ITEMS = [
    { id: 'd1', name: '外观', itemType: 'qualitative', criteria: '表面无划痕、无污渍、无变形', unit: '', min: null, max: null },
    { id: 'd2', name: '关键尺寸', itemType: 'quantitative', criteria: '', unit: 'mm', min: 19.8, max: 20.2 },
    { id: 'd3', name: '密封性能', itemType: 'qualitative', criteria: '无渗漏、开启正常', unit: '', min: null, max: null },
    { id: 'd4', name: '耐压强度', itemType: 'quantitative', criteria: '', unit: 'MPa', min: 1.2, max: 2.0 },
  ]
  /* 演示报告样本：submitted 全部项目已填，draft 仅填前 2 项并留一个未完成样本 */
  const makeDemoSample = (t: any, fillCount: number, no: string) => {
    const std = db.inspectStandard.find(s => s.materialId === t.materialId && s.status === '生效')
    const items: any[] = std?.itemList?.length ? std.itemList : DEFAULT_STD_ITEMS
    return {
      id: `smp-${t.id}-${no}`, sampleNo: no,
      standardId: std?.id || '', standardCode: std?.code || '',
      sn: fillCount >= 999 ? `${t.taskNo}-${no}` : '',
      itemResults: items.map((it: any, idx: number) => {
        const r: any = {
          itemId: it.id || it.name, itemName: it.name,
          itemType: it.itemType || 'qualitative', standardValue: fmtStdRange(it),
          min: it.min ?? null, max: it.max ?? null, unit: it.unit || '', criteria: it.criteria || '',
          actualValue: '', result: '', defectDescription: '',
        }
        if (idx < fillCount) {
          const res = (t.result === 'fail' && idx === items.length - 1) ? 'fail' : 'pass'
          if (r.itemType === 'quantitative') {
            const mn = Number(it.min ?? 0), mx = Number(it.max ?? 0)
            r.actualValue = res === 'fail' ? mx + 1 : (mn + mx) / 2
          } else r.actualValue = res
          r.result = res
        }
        return r
      }),
      overallResult: t.result === 'fail' ? 'fail' : 'pass',
    }
  }
  const makeDemoSamples = (t: any, count: number, fillCount: number) =>
    Array.from({ length: count }, (_, k) => {
      const s: any = makeDemoSample(t, fillCount, `S${k + 1}`)
      if (fillCount < 999 && k === 0) s.sn = `${t.taskNo}-S1`
      if (fillCount < 999 && k === count - 1) {
        s.itemResults.forEach((r: any) => { r.actualValue = ''; r.result = '' })
        s.overallResult = 'pass'
      }
      return s
    })

  for (let i = 1; i <= 30; i++) {
    const m = db.material[i % db.material.length]
    const status = pick(['pending', 'inspecting', 'completed', 'completed', 'completed'])
    const result = status === 'completed' ? pick(['pass', 'pass', 'pass', 'fail']) : ''
    const reportStatus = status === 'completed' ? 'submitted'
      : (status === 'inspecting' && i % 2 === 0 ? 'draft' : 'none')
    // 检验单关联真实的前工序批次号（批次页「检验单号」跳转依据）
    const seedBatch = db.preBatch[(i - 1) % db.preBatch.length]
    const t: any = {
      id: i,
      taskNo: `IPQC-${day(0).replace(/-/g, '')}-${pad(i)}`,
      type: 'process',
      materialId: m.id, materialCode: m.code, materialName: m.name,
      batchNo: seedBatch.batchNo, refId: seedBatch.id, lotSize: int(100, 999), sampleSize: int(10, 59),
      status, inspector: pick(IPQC_INSPECTORS), inspectDate: day(-int(0, 29)),
      result,
      disposition: status === 'completed' && result === 'fail' ? pick(DISPOSITIONS) : '',
      remark: '', reportStatus,
      planNo: `PL-2026${pad(int(1, 5), 2)}-${pad(i, 4)}`,
      workOrderNo: `WO-2026${pad(int(1, 5), 2)}-${pad(i, 4)}`,
      workshop: pick(IPQC_WORKSHOPS), productionLine: pick(IPQC_LINES),
      processType: pick(['first', 'last', 'sampling']),
      samples: [],
    }
    if (reportStatus === 'submitted') t.samples = makeDemoSamples(t, 3, 999)
    else if (reportStatus === 'draft') t.samples = makeDemoSamples(t, 3, 2)
    db.ipqcTask.push(t)
  }

  /* ---------------- 设备 ---------------- */
  const equipNames: Array<[string, string]> = [
    ['燃气检测台', 'GDT-2000'], ['自动装配线', 'ZP-X8'], ['激光打标机', 'LS-M30'],
    ['气密性检测仪', 'QM-600'], ['数控折弯机', 'WC-100T'], ['铜管切割机', 'QG-50'],
    ['注塑机', 'IZ-160'], ['喷涂线', 'PT-L2'], ['老化测试房', 'LH-20'],
    ['空压机', 'KY-75'], ['输送线', 'SS-30'], ['视觉检测设备', 'VI-500'],
  ]
  db.equipment = equipNames.map((e, i) => ({
    id: i + 1, code: `EQ${pad(i + 1)}`, name: e[0], model: e[1],
    workshopId: i < 4 ? 1 : i < 8 ? 2 : 3, lineId: (i % 6) + 1,
    location: `车间${i < 4 ? 1 : i < 8 ? 2 : 3}·设备位${pad(i + 1)}`,
    status: i === 9 ? '维修中' : '正常', purchaseDate: day(-300 + i * 12),
  }))

  db.equipRule = []
  let erId = 1
  for (const eq of db.equipment) {
    if (eq.id % 3 === 0) continue
    db.equipRule.push({
      id: erId++, equipmentId: eq.id, cycleType: eq.id % 2 === 0 ? '按次数' : '按天',
      cycleValue: eq.id % 2 === 0 ? 500 : 30,
      items: '清洁保养、润滑检查、紧固校准',
      nextDate: day(int(3, 25)), status: '1',
    })
  }

  db.equipMaintenance = []
  let emId = 1
  for (const rule of db.equipRule.slice(0, 8)) {
    const status = emId % 4 === 0 ? '待保养' : emId % 4 === 1 ? '保养中' : '保养完成'
    db.equipMaintenance.push({
      id: emId, orderNo: `EM${day(-6 + emId).replace(/-/g, '')}-${pad(emId, 3)}`,
      equipmentId: rule.equipmentId, ruleId: rule.id, items: rule.items,
      result: status === '保养完成' ? '正常' : '', maintainer: pick(['王刚', '刘伟', '陈静']),
      maintainTime: status === '保养完成' ? d(-6 + emId, 10) : '',
      status, remark: '',
    })
    emId++
  }

  db.equipCheck = []
  let ecId = 1
  for (const eq of db.equipment) {
    for (let k = 0; k < 2; k++) {
      const abnormal = eq.status === '维修中' && k === 1
      db.equipCheck.push({
        id: ecId++, checkNo: `EC${day(-5 + ecId).replace(/-/g, '')}-${pad(ecId, 3)}`,
        equipmentId: eq.id, items: '安全装置、运行状态、外观',
        result: abnormal ? '异常' : '正常',
        abnormalDesc: abnormal ? '压力表读数异常，已停机报修' : '',
        checker: pick(['王刚', '刘伟', '李英']), checkTime: d(-5 + ecId, 8 + k),
        status: abnormal ? '待处理' : '已完成',
      })
    }
  }

  /* ---------------- 模具 ---------------- */
  const moldDefs: Array<[string, string, string]> = [
    ['外壳冲压模', 'MJ-16L-A', '模具架 A-01'], ['外壳冲压模 B', 'MJ-16L-B', '模具架 A-02'],
    ['控制面板注塑模', 'MJ-PCB-01', '模具架 B-01'], ['接管注塑模', 'MJ-PIPE-02', '模具架 B-02'],
    ['燃烧器压铸模', 'MJ-BRN-01', '模具架 C-01'], ['热交换器成型模', 'MJ-HEX-01', '模具架 C-02'],
    ['包装泡沫模', 'MJ-FOAM-01', '模具架 D-01'], ['标识铭牌模', 'MJ-LOGO-01', '模具架 D-02'],
  ]
  db.mold = moldDefs.map((m, i) => ({
    id: i + 1, code: `MD${pad(i + 1)}`, name: m[0], model: m[1], location: m[2],
    status: i === 6 ? '维修中' : '正常',
    life: int(80000, 200000), usedCount: int(12000, 90000),
    purchaseDate: day(-500 + i * 20),
  }))

  db.moldRule = []
  let mrId = 1
  for (const mold of db.mold) {
    if (mold.id % 4 === 0) continue
    db.moldRule.push({
      id: mrId++, moldId: mold.id, cycleType: mold.id % 2 === 0 ? '按次数' : '按天',
      cycleValue: mold.id % 2 === 0 ? 2000 : 60,
      items: '型腔清洁、刃口检查、防锈处理', nextDate: day(int(5, 30)), status: '1',
    })
  }

  db.moldMaintenance = []
  let mmId = 1
  for (const rule of db.moldRule) {
    const status = mmId % 3 === 0 ? '待保养' : '保养完成'
    db.moldMaintenance.push({
      id: mmId, orderNo: `MM${day(-5 + mmId).replace(/-/g, '')}-${pad(mmId, 3)}`,
      moldId: rule.moldId, ruleId: rule.id, items: rule.items,
      result: status === '保养完成' ? '正常' : '', maintainer: pick(['刘伟', '陈静']),
      maintainTime: status === '保养完成' ? d(-5 + mmId, 14) : '', status, remark: '',
    })
    mmId++
  }

  db.moldCheck = []
  let mcId = 1
  for (const mold of db.mold) {
    const abnormal = mold.status === '维修中'
    db.moldCheck.push({
      id: mcId++, checkNo: `MC${day(-4 + mcId).replace(/-/g, '')}-${pad(mcId, 3)}`,
      moldId: mold.id, items: '型腔状态、磨损情况、定位精度',
      result: abnormal ? '异常' : '正常',
      abnormalDesc: abnormal ? '型腔边缘磨损超标，安排维修' : '',
      checker: pick(['陈静', '李英']), checkTime: d(-4 + mcId, 9),
      status: abnormal ? '待处理' : '已完成',
    })
  }

  /* ---------------- 扫码报表：关键件 ---------------- */
  const keyMaterials = db.material.filter(m => m.type === '关键件')
  db.keyPartScan = []
  let kpId = 1
  for (let i = 0; i < 26; i++) {
    const asm = db.barcode.filter(b => b.status === '已上线')[i % Math.max(1, db.barcode.filter(b => b.status === '已上线').length)] || db.barcode[0]
    const km = keyMaterials[i % keyMaterials.length]
    db.keyPartScan.push({
      id: kpId++, assemblyBarcode: asm.barcode, orderNo: asm.orderNo,
      materialId: km.id, keyPartBarcode: `KP-${km.code}-${pad(1000 + i, 5)}`,
      scanner: pick(operators), scanTime: d(-5 + Math.floor(i / 5), 9 + (i % 8)),
      result: i % 9 === 7 ? '不匹配' : '匹配',
    })
  }

  db.keyPartReplace = []
  let krId = 1
  for (let i = 0; i < 22; i++) {
    const km = keyMaterials[i % keyMaterials.length]
    const asm = db.barcode[(i * 3) % db.barcode.length]
    db.keyPartReplace.push({
      id: krId++, assemblyBarcode: asm.barcode, orderNo: asm.orderNo,
      materialId: km.id,
      oldBarcode: `KP-${km.code}-${pad(2000 + i, 5)}`,
      newBarcode: `KP-${km.code}-${pad(3000 + i, 5)}`,
      reason: pick(['扫码不匹配', '来料不良', '装配错位', '追溯更正']),
      operator: pick(operators), opTime: d(-4 + Math.floor(i / 5), 10 + (i % 7)),
    })
  }

  /* ---------------- 系统管理 ---------------- */
  const M = (id: number, parentId: number, name: string, path: string, component: string, icon: string, order: number, type: 'M' | 'C' | 'F' = 'C', permission = '') =>
    ({ id, parentId, name, path, component, icon, permission, type, order, status: '1' as const })

  db.sysMenu = [
    M(1, 0, '工作台', '/dashboard', 'dashboard/index', 'DataLine', 1),
    M(10, 0, '基础数据', '/basic', 'Layout', 'Files', 2, 'M'),
    M(11, 10, '工厂管理', '/basic/factory', 'basic/factory', 'OfficeBuilding', 1),
    M(12, 10, '车间管理', '/basic/workshop', 'basic/workshop', 'HomeFilled', 2),
    M(13, 10, '产线管理', '/basic/line', 'basic/line', 'Sort', 3),
    M(14, 10, '工站管理', '/basic/station', 'basic/station', 'Location', 4),
    M(15, 10, '物料管理', '/basic/material', 'basic/material', 'Box', 5),
    M(16, 10, '容器类型', '/basic/container-type', 'basic/containerType', 'FolderOpened', 6),
    M(17, 10, '容器台账', '/basic/container', 'basic/container', 'Collection', 7),
    M(18, 10, '物料容器容量', '/basic/capacity', 'basic/capacity', 'SetUp', 8),
    M(19, 10, 'BOM管理', '/basic/bom', 'basic/bom', 'Connection', 9),
    M(25, 10, '关键件维护', '/basic/keypart', 'basic/keyPart', 'Box', 10),
    M(108, 10, '检测配置', '/basic/inspection-config', 'basic/inspectionConfig', 'Checked', 11),
    M(20, 0, '总装管理', '/assembly', 'Layout', 'Setting', 3, 'M'),
    M(21, 20, '生产计划', '/assembly/plan', 'assembly/plan', 'Document', 1),
    M(22, 20, '生产工单', '/assembly/order', 'assembly/order', 'Tickets', 2),
    M(23, 20, '工单条码', '/assembly/barcode', 'assembly/barcode', 'Ticket', 3),
    M(24, 20, '总装扫码', '/assembly/scan', 'assembly/scan', 'Crop', 4),
    M(26, 20, '关键件换绑', '/assembly/keypart-rebind', 'assembly/keyPartRebind', 'RefreshRight', 5),
    M(27, 20, '不良记录', '/assembly/ng-record', 'assembly/ngRecord', 'Warning', 6),
    M(28, 20, '不良维修', '/assembly/ng-repair', 'assembly/ngRepair', 'Tools', 7),
    M(30, 0, '前工序管理', '/pre', 'Layout', 'Tools', 4, 'M'),
    M(31, 30, '前工序计划', '/pre/plan', 'pre/plan', 'DocumentCopy', 1),
    M(32, 30, '前工序工单', '/pre/order', 'pre/order', 'Tickets', 2),
    M(33, 30, '前工序批次', '/pre/batch', 'pre/batch', 'Files', 3),
    M(34, 30, '不良记录', '/pre/ng-record', 'pre/ngRecord', 'Warning', 4),
    M(40, 0, '质量管理', '/quality', 'Layout', 'CircleCheck', 5, 'M'),
    M(41, 40, '检验标准', '/quality/standard', 'quality/standard', 'DocumentChecked', 1),
    M(42, 40, '抽样规则', '/quality/sampling', 'quality/sampling', 'Histogram', 2),
    M(43, 40, '过程检验 IPQC', '/quality/inspection', 'quality/inspection', 'EditPen', 3),
    M(50, 0, '设备管理', '/equipment', 'Layout', 'Monitor', 6, 'M'),
    M(51, 50, '设备台账', '/equipment/ledger', 'equipment/ledger', 'Monitor', 1),
    M(52, 50, '保养规则', '/equipment/rule', 'equipment/rule', 'AlarmClock', 2),
    M(53, 50, '设备保养单', '/equipment/maintenance', 'equipment/maintenance', 'Calendar', 3),
    M(54, 50, '设备点检单', '/equipment/check', 'equipment/check', 'CircleCheck', 4),
    M(60, 0, '模具管理', '/mold', 'Layout', 'Coin', 7, 'M'),
    M(61, 60, '模具台账', '/mold/ledger', 'mold/ledger', 'Coin', 1),
    M(62, 60, '保养规则', '/mold/rule', 'mold/rule', 'AlarmClock', 2),
    M(63, 60, '模具保养单', '/mold/maintenance', 'mold/maintenance', 'Calendar', 3),
    M(64, 60, '模具点检单', '/mold/check', 'mold/check', 'CircleCheck', 4),
    M(70, 0, '报表管理', '/report', 'Layout', 'TrendCharts', 8, 'M'),
    M(71, 70, '过站记录', '/report/scan', 'report/scan', 'DataAnalysis', 1),
    M(72, 70, '关键件扫码记录', '/report/keypart', 'report/keypart', 'Connection', 2),
    M(73, 70, '关键件更换记录', '/report/replace', 'report/replace', 'RefreshRight', 3),
    M(74, 70, '生产检测记录', '/report/inspection', 'report/inspection', 'Checked', 4),
    M(80, 0, '系统管理', '/system', 'Layout', 'Setting', 9, 'M'),
    M(81, 80, '菜单管理', '/system/menu', 'system/menu', 'Menu', 1),
    M(82, 80, '角色管理', '/system/role', 'system/role', 'UserFilled', 2),
    M(83, 80, '部门管理', '/system/dept', 'system/dept', 'OfficeBuilding', 3),
    M(84, 80, '人员管理', '/system/user', 'system/user', 'User', 4),
    M(85, 80, '字典管理', '/system/dict', 'system/dict', 'Reading', 5),
    M(86, 80, '控制参数', '/system/param', 'system/param', 'Operation', 6),
  ]

  /* ---------- 按钮级权限点（type=F，挂在所属页面菜单下） ---------- */
  const F = (id: number, parentId: number, name: string, permission: string) =>
    M(id, parentId, name, '', '', 'Pointer', 99, 'F', permission)
  db.sysMenu.push(
    F(87, 11, '新增', 'basic:factory:add'),
    F(88, 11, '删除', 'basic:factory:delete'),
    F(89, 15, '新增', 'basic:material:add'),
    F(90, 15, '编辑', 'basic:material:edit'),
    F(91, 15, '删除', 'basic:material:delete'),
    F(92, 17, '标签打印', 'basic:container:label'),
    F(93, 21, '新增计划', 'assembly:plan:add'),
    F(94, 22, '拆分工单', 'assembly:order:split'),
    F(95, 22, '工单流转', 'assembly:order:advance'),
    F(96, 24, '扫码上线', 'assembly:scan:online'),
    F(97, 24, '扫码过站', 'assembly:scan:pass'),
    F(98, 24, '扫码下线', 'assembly:scan:offline'),
    F(99, 24, '关键件绑定', 'assembly:scan:keypart'),
    F(100, 27, '创建不良记录', 'assembly:ng:create'),
    F(101, 28, '提交维修', 'assembly:ng:repair'),
    F(102, 33, '批次标签', 'pre:batch:label'),
    F(103, 34, '不良处理', 'pre:ng:handle'),
    F(104, 43, 'IPQC 录入', 'quality:ipqc:edit'),
    F(105, 71, '导出报表', 'report:export'),
    F(112, 74, '导出报表', 'report:inspection:export'),
    F(106, 82, '保存角色权限', 'system:role:perm'),
    F(107, 84, '人员数据权限', 'system:user:dataperm'),
    F(109, 108, '新增', 'basic:inspectionConfig:add'),
    F(110, 108, '编辑', 'basic:inspectionConfig:edit'),
    F(111, 108, '删除', 'basic:inspectionConfig:delete'),
  )

  db.sysRole = [
    { id: 1, name: '超级管理员', code: 'ADMIN', remark: '系统全部权限', menuIds: db.sysMenu.map(m => m.id), status: '1' },
    { id: 2, name: '生产主管', code: 'PRODUCTION', remark: '基础数据、总装、前工序、报表', menuIds: [1, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 25, 108, 20, 21, 22, 23, 24, 26, 27, 28, 30, 31, 32, 33, 34, 70, 71, 72, 73, 74, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 109, 110, 111, 105, 112], status: '1' },
    { id: 3, name: '质量工程师', code: 'QUALITY', remark: '基础数据、质量、报表（物料页仅查看）', menuIds: [1, 10, 15, 19, 25, 108, 27, 28, 34, 40, 41, 42, 43, 70, 71, 72, 73, 74, 104, 105, 109, 110, 111, 112], status: '1' },
    { id: 4, name: '产线操作工', code: 'OPERATOR', remark: '扫码作业与报表查询', menuIds: [1, 20, 23, 24, 26, 27, 28, 30, 33, 34, 70, 71, 72, 73, 96, 97, 98, 99, 101, 102], status: '1' },
  ]

  db.sysDept = [
    { id: 1, parentId: 0, name: '制造中心', code: 'ROOT', leader: '宋建合', orderNum: 1, phone: '0757-26668888', email: 'admin@example.com', status: '1' },
    { id: 2, parentId: 1, name: '生产部', code: 'PROD', leader: '张琪', orderNum: 1, phone: '0757-26668801', email: 'prod@example.com', status: '1' },
    { id: 3, parentId: 1, name: '质量管理部', code: 'QA', leader: '李英', orderNum: 2, phone: '0757-26668802', email: 'qa@example.com', status: '1' },
    { id: 4, parentId: 1, name: '设备管理部', code: 'EQ', leader: '王刚', orderNum: 3, phone: '0757-26668803', email: 'eq@example.com', status: '1' },
    { id: 5, parentId: 2, name: '总装一车间', code: 'W01', leader: '陈静', orderNum: 1, phone: '0757-26668804', email: 'asm1@example.com', status: '1' },
    { id: 6, parentId: 2, name: '前工序车间', code: 'W03', leader: '刘伟', orderNum: 2, phone: '0757-26668805', email: 'pre@example.com', status: '1' },
  ]

  const seq = (n: number) => Array.from({ length: n }, (_, i) => i + 1)
  const dp = (f: number[], w: number[], l: number[], s: number[]) => ({ factory: f, workshop: w, line: l, station: s })
  db.sysUser = [
    { id: 1, username: 'admin', password: '123456', realName: '系统管理员', deptId: 1, roleIds: [1], phone: '13800000001', status: '1', dataPermissions: dp([1, 2], seq(3), seq(6), seq(18)) },
    { id: 2, username: 'zhangqi', password: '123456', realName: '张琪', deptId: 2, roleIds: [2], phone: '13800000002', status: '1', dataPermissions: dp([1], [1, 2], [1, 2, 3], seq(9)) },
    { id: 3, username: 'liying', password: '123456', realName: '李英', deptId: 3, roleIds: [3], phone: '13800000003', status: '1', dataPermissions: dp([1], [1], [1, 2], seq(6)) },
    { id: 4, username: 'wanggang', password: '123456', realName: '王刚', deptId: 4, roleIds: [4], phone: '13800000004', status: '1', dataPermissions: dp([1], [1], [1], [1, 2, 3]) },
    { id: 5, username: 'chenjing', password: '123456', realName: '陈静', deptId: 5, roleIds: [4], phone: '13800000005', status: '1', dataPermissions: dp([1], [2], [3], [7, 8, 9]) },
    { id: 6, username: 'liuwei', password: '123456', realName: '刘伟', deptId: 6, roleIds: [2], phone: '13800000006', status: '0', dataPermissions: dp([], [], [], []) },
  ]

  const dictDefs: Array<[string, string, Array<[string, string, string?, string?]>]> = [
    ['material_type', '物料类型', [['成品', '成品'], ['关键件', '关键件'], ['普通件', '普通件'], ['原材料', '原材料']]],
    ['order_status', '工单状态', [['待生产', '待生产'], ['生产中', '生产中'], ['已完成', '已完成'], ['已关闭', '已关闭']]],
    ['scan_type', '扫码类型', [['上线', '上线'], ['过站', '过站'], ['下线', '下线']]],
    ['check_result', '点检结果', [['正常', '正常'], ['异常', '异常']]],
    ['process_type', '工序', [
      ['上料', '上料', '0', '过站'], ['钣金', '钣金', '0', '过站'], ['焊接', '焊接', '0', '过站'], ['注塑', '注塑', '0', '过站'],
      ['装配', '装配', '1', '关键件站'], ['检测', '检测', '2', '检测站'], ['包装', '包装', '0', '过站'], ['入库', '入库', '0', '过站'],
    ]],
    ['check_item', '检测项名称', [
      ['卤检1', '卤检1'], ['卤检2', '卤检2'], ['外观检测', '外观检测'], ['检大漏', '检大漏'],
      ['抽真空', '抽真空'], ['冷媒充注', '冷媒充注'], ['安规检测', '安规检测'], ['商检', '商检'],
    ]],
  ]
  db.sysDict = []
  db.sysDictItem = []
  let diId = 1
  dictDefs.forEach((dct, i) => {
    db.sysDict.push({ id: i + 1, code: dct[0], name: dct[1], status: '1', remark: '' })
    dct[2].forEach((item, k) => {
      const dictItem: Entity = { id: diId++, dictId: i + 1, label: item[0], value: item[1], sort: k + 1, status: '1' }
      if (item[2] !== undefined) { dictItem.udf1Value = item[2]; dictItem.udf1Comment = item[3] || '' }
      db.sysDictItem.push(dictItem)
    })
  })

  db.sysParam = [
    { id: 1, key: 'BARCODE_PREFIX', name: '条码前缀', value: 'WH', remark: '工单条码生成前缀' },
    { id: 2, key: 'OVERFLOW_CHECK', name: '容器超量校验', value: '1', remark: '1 开启 / 0 关闭；扫码装箱时校验容量' },
    { id: 3, key: 'DEFAULT_PRINT_COPIES', name: '默认打印份数', value: '2', remark: '打印预览默认份数' },
    { id: 4, key: 'DEFAULT_SAMPLING_RULE', name: '默认抽样规则', value: '1', remark: '检验单默认抽样规则 ID' },
    { id: 5, key: 'SYSTEM_NAME', name: '系统名称', value: 'MES 制造执行系统', remark: '顶部显示名称' },
    { id: 6, key: 'OFFLINE_CONTAINER_BATCH', name: '下线装箱弹窗阈值', value: '0', remark: '下线扫码每满 N 个弹窗扫描容器编码绑定；0=不弹窗' },
  ]

  db.syncLog = []
  for (let i = 0; i < 14; i++) {
    const fail = i === 10 || i === 6
    db.syncLog.push({
      id: i + 1, bizType: i % 2 === 0 ? '生产计划' : '前工序计划',
      bizId: i + 1, bizNo: i % 2 === 0 ? db.productionPlan[i % 12]?.planNo : db.prePlan[i % 8]?.planNo,
      source: i % 3 === 0 ? '手动同步' : i % 3 === 1 ? '定时任务' : '外部 REST',
      result: fail ? 'FAIL' : 'SUCCESS',
      message: fail ? '上游接口响应超时（模拟）' : `成功同步 ${int(1, 8)} 条计划记录`,
      syncTime: d(-6 + Math.floor(i / 2), 9 + (i % 8)),
    })
  }

  db.containerBind = []

  /* ---------------- 检测配置 ---------------- */
  db.inspectionConfig = [
    { id: 1, materialId: 1, materialName: '燃气热水器整机', checkItem: '卤检1', minValue: 0, maxValue: 0.05, unit: 'MPa', processType: '检测', status: '1', remark: '气密性检测' },
    { id: 2, materialId: 1, materialName: '燃气热水器整机', checkItem: '外观检测', minValue: 0, maxValue: 0, unit: '', processType: '检测', status: '1', remark: '外观全检' },
    { id: 3, materialId: 1, materialName: '燃气热水器整机', checkItem: '检大漏', minValue: 0, maxValue: 0.01, unit: 'MPa', processType: '检测', status: '1', remark: '大漏检测' },
    { id: 4, materialId: 2, materialName: '燃气壁挂炉整机', checkItem: '冷媒充注', minValue: 450, maxValue: 550, unit: 'g', processType: '检测', status: '1', remark: '冷媒定量充注' },
    { id: 5, materialId: 2, materialName: '燃气壁挂炉整机', checkItem: '抽真空', minValue: -0.1, maxValue: 0, unit: 'MPa', processType: '检测', status: '1', remark: '真空度检测' },
    { id: 6, materialId: 2, materialName: '燃气壁挂炉整机', checkItem: '安规检测', minValue: 0, maxValue: 0, unit: '', processType: '检测', status: '1', remark: '安全规范全检' },
    { id: 7, materialId: 1, materialName: '燃气热水器整机', checkItem: '商检', minValue: 0, maxValue: 0, unit: '', processType: '检测', status: '1', remark: '商检项目' },
  ]

  /* ---------------- 生产检测记录（一个 SN 多个检测项目） ---------------- */
  db.inspectionRecord = []
  const checkItems = ['卤检1', '卤检2', '外观检测', '检大漏', '抽真空', '冷媒充注', '安规检测', '商检']
  const usedBarcodes = db.barcode.filter(b => b.status === '已下线' || b.status === '已上线')
  const snCount = Math.min(8, usedBarcodes.length)
  let irId = 1
  for (let s = 0; s < snCount; s++) {
    const bc = usedBarcodes[s]
    const materialId = bc.materialId
    const material = db.material.find(m => m.id === materialId)
    const materialName = material?.name || '—'
    // 每个 SN 取 3~5 个检测项目
    const itemCount = 3 + (s % 3)
    const snHasFail = s % 3 === 2 // 每 3 个 SN 有 1 个含不合格项
    for (let j = 0; j < itemCount; j++) {
      const cfg = db.inspectionConfig.find(c => c.materialId === materialId) || db.inspectionConfig[j % db.inspectionConfig.length]
      const item = checkItems[(s * 3 + j) % checkItems.length]
      const isQuantitative = cfg.minValue !== 0 || cfg.maxValue !== 0
      let measured = isQuantitative ? Number((cfg.minValue + Math.random() * (cfg.maxValue - cfg.minValue)).toFixed(2)) : ''
      let pass = isQuantitative ? measured >= cfg.minValue && measured <= cfg.maxValue : Math.random() > 0.15
      // 含不合格的 SN：强制第 2 项不合格
      if (snHasFail && j === 1) { pass = false; if (isQuantitative) measured = cfg.maxValue * 1.2 }
      db.inspectionRecord.push({
        id: irId++,
        barcode: bc.barcode,
        materialId, materialName,
        checkItem: item,
        minValue: cfg.minValue, maxValue: cfg.maxValue, unit: cfg.unit,
        measuredValue: measured,
        result: pass ? '合格' : '不合格',
        stationId: cfg.stationId, stationName: cfg.stationName,
        operator: ['张琪', '李英', '王刚', '陈静'][s % 4],
        inspectTime: d(-s, 8 + (s % 10)),
        remark: pass ? '' : '超标，需复检',
      })
    }
  }

  return db
}
