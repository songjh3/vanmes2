import { createSeedData, type DBShape } from './seed'
import type { Entity } from '@/types'

const STORAGE_KEY = 'mes-demo-db-v1'

let db: DBShape = load()

function load(): DBShape {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.factory)) {
        // 版本迁移：为旧版本数据补齐「数据权限」字段，保留用户已有演示数据
        const users: Entity[] = parsed.sysUser || []
        if (users.some(u => !u.dataPermissions)) {
          const seedUsers = createSeedData().sysUser
          users.forEach(u => {
            const s = seedUsers.find(x => x.id === u.id)
            if (!u.dataPermissions) u.dataPermissions = s?.dataPermissions || { factory: [], workshop: [], line: [], station: [] }
          })
        }
        // 版本迁移：检验标准升级为「主子表」结构（标准 + 多个检验项目）
        const standards: Entity[] = parsed.inspectStandard || []
        if (standards.some(s => !Array.isArray(s.itemList))) {
          parsed.inspectStandard = createSeedData().inspectStandard
        }
        // 版本迁移：移除旧的「检验单据」，改为过程检验 IPQC 任务数据
        if (!Array.isArray(parsed.ipqcTask)) parsed.ipqcTask = createSeedData().ipqcTask
        if (!Array.isArray(parsed.nqRecord)) parsed.nqRecord = []
        delete parsed.inspectOrder
        delete parsed.inspectItem
        // 版本迁移：补齐「工序」字典（工站维护时工序选项的数据来源）
        const dicts: Entity[] = parsed.sysDict || []
        if (!dicts.some(d => d.code === 'process_type')) {
          const seed = createSeedData()
          const procDict = seed.sysDict.find(d => d.code === 'process_type')
          if (procDict) {
            const newId = Math.max(0, ...dicts.map(d => Number(d.id) || 0)) + 1
            const items: Entity[] = parsed.sysDictItem || []
            let itemId = Math.max(0, ...items.map(i => Number(i.id) || 0)) + 1
            dicts.push({ ...procDict, id: newId })
            seed.sysDictItem
              .filter(i => i.dictId === procDict.id)
              .forEach(i => items.push({ ...i, id: itemId++, dictId: newId }))
            parsed.sysDictItem = items
          }
          parsed.sysDict = dicts
        }
        // 版本迁移：补齐 BOM 主子表与关键件配置（PLM 下发演示数据）
        const seedLatest = createSeedData()
        if (!Array.isArray(parsed.bom)) parsed.bom = seedLatest.bom
        if (!Array.isArray(parsed.bomItem)) parsed.bomItem = seedLatest.bomItem
        if (!Array.isArray(parsed.keyPartConfig)) parsed.keyPartConfig = seedLatest.keyPartConfig
        // 版本迁移：补齐不良记录表（总装不良记录 / 前工序不良处理单）
        if (!Array.isArray(parsed.assemblyNgRecord)) parsed.assemblyNgRecord = seedLatest.assemblyNgRecord
        if (!Array.isArray(parsed.preNgRecord)) parsed.preNgRecord = seedLatest.preNgRecord
        // 版本迁移：IPQC 检验单关联真实前工序批次号（批次页「检验单号」跳转依据）
        const ipqcs: Entity[] = Array.isArray(parsed.ipqcTask) ? parsed.ipqcTask : []
        if (ipqcs.length && ipqcs.some(t => t.refId === undefined)) {
          const seedIpqcs = seedLatest.ipqcTask || []
          ipqcs.forEach(t => {
            const seedT = seedIpqcs.find(x => Number(x.id) === Number(t.id))
            const seedBatch = seedLatest.preBatch?.find(b => b.batchNo === t.batchNo)
            if (seedT) { t.refId = seedT.refId; t.batchNo = seedT.batchNo }
            else if (seedBatch) t.refId = seedBatch.id
            else t.refId = ''
          })
          parsed.ipqcTask = ipqcs
        }
        // 版本迁移：生产计划 / 前工序计划补齐「所属工厂」字段
        const backfillFactory = (rows: Entity[], defaultFactory: number) => {
          if (!Array.isArray(rows)) return
          rows.forEach(r => { if (r.factoryId === undefined) r.factoryId = defaultFactory })
        }
        backfillFactory(parsed.productionPlan, 1)
        backfillFactory(parsed.prePlan, 2)
        // 版本迁移：生产工单 / 前工序工单补齐「所属工厂」（按车间推导，缺省回退默认工厂）
        const backfillOrderFactory = (rows: Entity[], defaultFactory: number) => {
          if (!Array.isArray(rows)) return
          const workshopFactory = new Map<number, number>()
          const workshops: Entity[] = Array.isArray(parsed.workshop) ? parsed.workshop : []
          workshops.forEach(w => workshopFactory.set(Number(w.id), Number(w.factoryId)))
          rows.forEach(r => {
            if (r.factoryId === undefined) {
              const ws = Number(r.workshopId)
              r.factoryId = workshopFactory.get(ws) ?? defaultFactory
            }
          })
        }
        backfillOrderFactory(parsed.productionOrder, 1)
        backfillOrderFactory(parsed.preOrder, 2)
        // 版本迁移：工站补齐上线点 / 过站点 / 下线点属性
        const stations: Entity[] = Array.isArray(parsed.station) ? parsed.station : []
        if (stations.some(s => s.onlinePoint === undefined)) {
          stations.forEach((s, i) => {
            const seedSt = seedLatest.station.find(x => Number(x.id) === Number(s.id))
            if (seedSt) {
              if (s.onlinePoint === undefined) s.onlinePoint = seedSt.onlinePoint
              if (s.passPoint === undefined) s.passPoint = seedSt.passPoint
              if (s.offlinePoint === undefined) s.offlinePoint = seedSt.offlinePoint
            } else if (s.onlinePoint === undefined) {
              s.onlinePoint = ''; s.passPoint = ''; s.offlinePoint = ''
            }
          })
          parsed.station = stations
        }
        // 版本迁移：扫码类型字典补齐「过站」
        const sdicts: Entity[] = Array.isArray(parsed.sysDict) ? parsed.sysDict : []
        const sdItems: Entity[] = Array.isArray(parsed.sysDictItem) ? parsed.sysDictItem : []
        const scanDict = sdicts.find(d => d.code === 'scan_type')
        if (scanDict && !sdItems.some(i => i.dictId === Number(scanDict.id) && i.value === '过站')) {
          sdItems.push({ id: Math.max(0, ...sdItems.map(i => Number(i.id) || 0)) + 1, dictId: Number(scanDict.id), label: '过站', value: '过站', sort: 2, status: '1' })
          parsed.sysDictItem = sdItems
        }
        // 版本迁移：新增 BOM 管理 / 关键件维护 / 关键件换绑 菜单，首页改名「工作台」
        const menus: Entity[] = Array.isArray(parsed.sysMenu) ? parsed.sysMenu : []
        seedLatest.sysMenu.forEach(sm => {
          const existing = menus.find(m => Number(m.id) === Number(sm.id))
          if (!existing) menus.push({ ...sm })
          else if (Number(sm.id) === 1) existing.name = sm.name
        })
        // 版本迁移：报表菜单「出入库扫码记录」改名「过站记录」
        const scanMenu = menus.find(m => Number(m.id) === 71)
        if (scanMenu && scanMenu.name === '出入库扫码记录') scanMenu.name = '过站记录'
        // 版本迁移：按钮级权限点（type=F）合并进本地菜单，并按种子角色补齐按钮授权
        const seedRolePerms: Record<number, number[]> = {
          2: [87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 109, 110, 111, 105, 112],
          3: [104, 105, 109, 110, 111, 112],
          4: [96, 97, 98, 99, 101, 102],
        }
        const roles: Entity[] = Array.isArray(parsed.sysRole) ? parsed.sysRole : []
        roles.forEach(r => {
          const ids: number[] = Array.isArray(r.menuIds) ? [...r.menuIds] : []
          if (Number(r.id) === 1) r.menuIds = menus.map(m => Number(m.id))
          else {
            // 原有分组补齐：BOM / 关键件维护 / 换绑 / 不良记录 / 维修 / 前工序不良
            if (ids.includes(70)) [71, 72, 73, 74].forEach(id => { if (!ids.some(i => Number(i) === id)) ids.push(id) })
            if (ids.includes(20) && !ids.some(i => Number(i) === 26)) ids.push(26)
            if (ids.includes(20)) [27, 28].forEach(id => { if (!ids.some(i => Number(i) === id)) ids.push(id) })
            if (ids.includes(30) && !ids.some(i => Number(i) === 34)) ids.push(34)
            // 按钮级权限点补齐
            const add = seedRolePerms[Number(r.id)] || []
            add.forEach(b => { if (!ids.some(i => Number(i) === b)) ids.push(b) })
            r.menuIds = ids
          }
        })
        parsed.sysMenu = menus
        parsed.sysRole = roles

        // 版本迁移：Excel 导入的 130 项物料同步进本地数据（按编码去重），并补齐容器容量配置
        const seedMatCodes = new Set(seedLatest.material.filter(m => m.remark === 'Excel 导入').map(m => String(m.code)))
        const localMats: Entity[] = Array.isArray(parsed.material) ? parsed.material : []
        const localCodes = new Set(localMats.map(m => String(m.code)))
        let matId = Math.max(0, ...localMats.map(m => Number(m.id) || 0))
        const ctTypes: Entity[] = Array.isArray(parsed.containerType) ? parsed.containerType : []
        const localCap: Entity[] = Array.isArray(parsed.capacity) ? parsed.capacity : []
        seedLatest.material.filter(m => m.remark === 'Excel 导入' && !localCodes.has(String(m.code))).forEach(sm => {
          matId++
          localMats.push({ ...sm, id: matId })
          const base = sm.type === '成品' ? 30 : sm.type === '关键件' ? 120 : 300
          ctTypes.forEach((ct, ci) => {
            const factor = ct.id === 1 ? 1 : ct.id === 2 ? 0.6 : 0.35
            localCap.push({ id: Math.max(0, ...localCap.map(c => Number(c.id) || 0)) + 1, materialId: matId, containerTypeId: ct.id, capacity: Math.max(1, Math.round(base * factor)), status: '1', remark: '' })
          })
        })
        parsed.material = localMats
        if (localCap.length) parsed.capacity = localCap
        // 版本迁移：补齐「容器绑定」表（下线装箱绑定记录）
        if (!Array.isArray(parsed.containerBind)) parsed.containerBind = []
        // 版本迁移：补齐「检测配置」表与「检测项名称」字典
        if (!Array.isArray(parsed.inspectionConfig)) parsed.inspectionConfig = seedLatest.inspectionConfig || []
        // 版本迁移：检测配置 stationId/stationName → processType
        const insCfgs: Entity[] = Array.isArray(parsed.inspectionConfig) ? parsed.inspectionConfig : []
        if (insCfgs.some(c => c.stationId !== undefined)) {
          insCfgs.forEach(c => { c.processType = '检测'; delete c.stationId; delete c.stationName })
          parsed.inspectionConfig = insCfgs
        }
        // 版本迁移：补齐「生产检测记录」表
        if (!Array.isArray(parsed.inspectionRecord)) parsed.inspectionRecord = seedLatest.inspectionRecord || []
        // 版本迁移：补齐 inspectionRecord.barcode 字段（旧数据无条码）
        const insRecords: Entity[] = Array.isArray(parsed.inspectionRecord) ? parsed.inspectionRecord : []
        if (insRecords.some(r => !r.barcode)) {
          const usedBarcodes: Entity[] = Array.isArray(parsed.barcode) ? parsed.barcode.filter(b => b.status !== '未使用') : []
          let bcIdx = 0
          insRecords.forEach(r => {
            if (!r.barcode) {
              if (bcIdx < usedBarcodes.length) { r.barcode = usedBarcodes[bcIdx++].barcode }
              else { r.barcode = `WH${String(Math.max(0, ...insRecords.map(x => Number(x.id) || 0)) + r.id).padStart(4, '0')}` }
            }
          })
          parsed.inspectionRecord = insRecords
        }
        const dicts2: Entity[] = Array.isArray(parsed.sysDict) ? parsed.sysDict : []
        if (!dicts2.some(d => d.code === 'check_item')) {
          const seed = createSeedData()
          const ciDict = seed.sysDict.find(d => d.code === 'check_item')
          if (ciDict) {
            const newId = Math.max(0, ...dicts2.map(d => Number(d.id) || 0)) + 1
            const items: Entity[] = parsed.sysDictItem || []
            let itemId = Math.max(0, ...items.map(i => Number(i.id) || 0)) + 1
            dicts2.push({ ...ciDict, id: newId })
            seed.sysDictItem
              .filter(i => i.dictId === ciDict.id)
              .forEach(i => items.push({ ...i, id: itemId++, dictId: newId }))
            parsed.sysDictItem = items
          }
          parsed.sysDict = dicts2
        }
        // 版本迁移：为 process_type 字典项补 udf1Value+udf1Comment（值=注释）
        const procDict2 = dicts2.find(d => d.code === 'process_type')
        if (procDict2) {
          const procItems: Entity[] = Array.isArray(parsed.sysDictItem) ? parsed.sysDictItem : []
          const seedProcItems = createSeedData().sysDictItem.filter(i => i.dictId === procDict2.id)
          procItems.forEach(item => {
            if (item.dictId === Number(procDict2.id)) {
              // 旧数据 udf1(number) → udf1Value(string)+udf1Comment(string)
              if (item.udf1 !== undefined && item.udf1Value === undefined) {
                item.udf1Value = String(item.udf1)
                const seedItem = seedProcItems.find(si => si.value === item.value)
                item.udf1Comment = seedItem?.udf1Comment || ''
                delete item.udf1
              }
              // 已有 udf1Value 但注释文案旧版（关键件站/检测站）→ 同步为新文案
              if (item.udf1Value !== undefined && item.udf1Comment) {
                if (item.udf1Comment === '关键件站') item.udf1Comment = '关键件'
                if (item.udf1Comment === '检测站') item.udf1Comment = '检测'
              }
            }
          })
          parsed.sysDictItem = procItems
        }
        // 版本迁移：部门补齐 orderNum / phone / email 字段
        const depts: Entity[] = Array.isArray(parsed.sysDept) ? parsed.sysDept : []
        if (depts.some(d => d.orderNum === undefined)) {
          const seedDepts = seedLatest.sysDept || []
          depts.forEach(d => {
            const sd = seedDepts.find(x => Number(x.id) === Number(d.id))
            if (sd) {
              if (d.orderNum === undefined) d.orderNum = sd.orderNum ?? 0
              if (d.phone === undefined) d.phone = sd.phone || ''
              if (d.email === undefined) d.email = sd.email || ''
            } else {
              if (d.orderNum === undefined) d.orderNum = 0
              if (d.phone === undefined) d.phone = ''
              if (d.email === undefined) d.email = ''
            }
          })
          parsed.sysDept = depts
        }
        return parsed
      }
    }
  } catch { /* 损坏数据回退种子 */ }
  const seed = createSeedData()
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(seed)) } catch { /* 隐私模式忽略 */ }
  return seed
}

export function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(db)) } catch { /* ignore */ }
}

export function getDB(): DBShape { return db }

export function table(name: string): Entity[] {
  if (!db[name]) db[name] = []
  return db[name]
}

export function nextId(name: string): number {
  const rows = table(name)
  return rows.length ? Math.max(...rows.map(r => Number(r.id) || 0)) + 1 : 1
}

export function findById(name: string, id: number | string): Entity | undefined {
  return table(name).find(r => String(r.id) === String(id))
}

export function insert(name: string, row: Entity): Entity {
  const entity = { ...row, id: nextId(name) }
  table(name).unshift(entity)
  persist()
  return entity
}

export function update(name: string, id: number | string, patch: Partial<Entity>): Entity | undefined {
  const row = findById(name, id)
  if (!row) return undefined
  Object.assign(row, patch)
  persist()
  return row
}

export function remove(name: string, id: number | string): boolean {
  const idx = table(name).findIndex(r => String(r.id) === String(id))
  if (idx < 0) return false
  table(name).splice(idx, 1)
  persist()
  return true
}

export function resetDB() {
  db = createSeedData()
  persist()
}

export function param(key: string, fallback = ''): string {
  const row = table('sysParam').find(p => p.key === key)
  return row ? String(row.value) : fallback
}

export function setParam(key: string, value: string) {
  const row = table('sysParam').find(p => p.key === key)
  if (row) { row.value = value; persist() }
}

export function refLabel(resource: string, id: any, field = 'name'): string {
  if (id === undefined || id === null || id === '') return '—'
  const row = findById(resource, id)
  return row ? String(row[field] ?? row.code ?? row.id) : String(id)
}
