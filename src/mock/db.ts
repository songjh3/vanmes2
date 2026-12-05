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
        // 版本迁移：新增 BOM 管理 / 关键件维护 / 关键件换绑 菜单，首页改名「总经理驾驶舱」
        const menus: Entity[] = Array.isArray(parsed.sysMenu) ? parsed.sysMenu : []
        seedLatest.sysMenu.forEach(sm => {
          const existing = menus.find(m => Number(m.id) === Number(sm.id))
          if (!existing) menus.push({ ...sm })
          else if (Number(sm.id) === 1) existing.name = sm.name
        })
        parsed.sysMenu = menus
        // 版本迁移：按角色原有分组补齐新菜单权限
        const roles: Entity[] = Array.isArray(parsed.sysRole) ? parsed.sysRole : []
        roles.forEach(r => {
          const ids: number[] = Array.isArray(r.menuIds) ? [...r.menuIds] : []
          if (Number(r.id) === 1) r.menuIds = menus.map(m => Number(m.id))
          else {
            if (ids.includes(10)) [19, 25].forEach(id => { if (!ids.includes(id)) ids.push(id) })
            if (ids.includes(20) && !ids.includes(26)) ids.push(26)
            r.menuIds = ids
          }
        })
        parsed.sysRole = roles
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
