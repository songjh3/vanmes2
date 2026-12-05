import { getDB, table, findById, insert, update, remove, persist, nextId, param, setParam } from '@/mock/db'
import type { ApiResult, PageQuery, PageResult, Entity } from '@/types'

const delay = (ms = 120) => new Promise<void>(r => setTimeout(r, ms))
const ok = <T>(data: T, message = 'success'): ApiResult<T> => ({ code: 200, message, data, timestamp: Date.now() })
const fail = <T = null>(message: string, code = 500): ApiResult<T> => ({ code, message, data: null as T, timestamp: Date.now() })

/* ---------------- 认证与权限 ---------------- */
export async function login(username: string, password: string): Promise<ApiResult<any>> {
  await delay(260)
  const user = table('sysUser').find(u => u.username === username && u.password === password)
  if (!user) return fail('账号或密码错误', 401)
  if (user.status !== '1') return fail('账号已停用，请联系管理员', 403)
  const roles = (user.roleIds as number[]).map(id => findById('sysRole', id)).filter(Boolean)
  const menuIds = new Set<number>()
  roles.forEach((r: any) => (r.menuIds || []).forEach((id: number) => menuIds.add(id)))
  const menus = table('sysMenu')
    .filter(m => menuIds.has(m.id) && m.status === '1')
    .sort((a, b) => a.order - b.order)
  const token = `mock-jwt-${btoa(unescape(encodeURIComponent(`${user.id}:${Date.now()}`)))}`
  return ok({
    token,
    user: {
      id: user.id, username: user.username, realName: user.realName,
      deptId: user.deptId, roleIds: user.roleIds,
      roleNames: roles.map((r: any) => r.name),
      menus,
    },
  })
}

export async function getUserMenu(userId: number): Promise<ApiResult<any[]>> {
  await delay(60)
  const user = findById('sysUser', userId)
  if (!user) return fail('用户不存在', 404)
  const menuIds = new Set<number>()
  ;(user.roleIds as number[]).forEach(rid => {
    const role = findById('sysRole', rid)
    ;(role?.menuIds || []).forEach((id: number) => menuIds.add(id))
  })
  return ok(table('sysMenu').filter(m => menuIds.has(m.id) && m.status === '1').sort((a, b) => a.order - b.order))
}

/* ---------------- 通用 CRUD / 分页查询 ---------------- */
function matchValue(cell: any, expected: any): boolean {
  if (expected === undefined || expected === null || expected === '') return true
  if (Array.isArray(expected)) {
    if (expected.length === 2 && (expected[0] === '' || expected[0] === null) && (expected[1] === '' || expected[1] === null)) return true
    if (expected.length === 2 && typeof expected[0] === 'string' && expected[0].includes(':')) {
      const [min, max] = expected
      const s = String(cell ?? '')
      return (!min || s >= min) && (!max || s <= max)
    }
    return expected.map(String).includes(String(cell))
  }
  if (typeof cell === 'number') return String(cell) === String(expected)
  return String(cell ?? '').toLowerCase().includes(String(expected).toLowerCase())
}

export async function list(resource: string, query: PageQuery = {}): Promise<ApiResult<PageResult>> {
  await delay(90)
  const { page = 1, pageSize = 10, _sort, _order, ...filters } = query
  let rows = [...table(resource)]
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === '') continue
    rows = rows.filter(r => matchValue(r[key], value))
  }
  if (_sort) {
    rows.sort((a, b) => {
      const av = a[_sort], bv = b[_sort]
      const cmp = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av ?? '').localeCompare(String(bv ?? ''), 'zh-CN')
      return _order === 'ascending' ? cmp : -cmp
    })
  } else {
    rows.sort((a, b) => (b.id || 0) - (a.id || 0))
  }
  const total = rows.length
  const start = (page - 1) * pageSize
  return ok({ list: rows.slice(start, start + pageSize), total, page, pageSize })
}

export async function all(resource: string, filters: Record<string, any> = {}): Promise<ApiResult<Entity[]>> {
  await delay(60)
  let rows = [...table(resource)]
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === '') continue
    rows = rows.filter(r => matchValue(r[key], value))
  }
  return ok(rows.sort((a, b) => (b.id || 0) - (a.id || 0)))
}

export async function create(resource: string, payload: Entity): Promise<ApiResult<Entity>> {
  await delay(150)
  if (resource === 'barcode' && table('barcode').some(b => b.barcode === payload.barcode)) return fail('条码已存在，必须唯一', 409)
  return ok(insert(resource, payload), '新增成功')
}

export async function updateById(resource: string, id: number | string, payload: Partial<Entity>): Promise<ApiResult<Entity>> {
  await delay(140)
  const row = update(resource, id, payload)
  return row ? ok(row, '保存成功') : fail('记录不存在', 404)
}

export async function removeById(resource: string, id: number | string): Promise<ApiResult<boolean>> {
  await delay(130)
  return remove(resource, id) ? ok(true, '删除成功') : fail('记录不存在', 404)
}

export async function removeBatch(resource: string, ids: Array<number | string>): Promise<ApiResult<number>> {
  await delay(180)
  let count = 0
  ids.forEach(id => { if (remove(resource, id)) count++ })
  return ok(count, `已删除 ${count} 条`)
}

export async function getById(resource: string, id: number | string): Promise<ApiResult<Entity | undefined>> {
  await delay(50)
  return ok(findById(resource, id))
}

/* ---------------- 系统参数 ---------------- */
export async function getParams(): Promise<ApiResult<Entity[]>> {
  await delay(60)
  return ok([...table('sysParam')])
}
export async function saveParam(id: number, value: string): Promise<ApiResult<Entity | undefined>> {
  await delay(120)
  const row = findById('sysParam', id)
  if (!row) return fail('参数不存在', 404)
  row.value = value
  persist()
  return ok(row, '参数已保存并生效')
}

/* ---------------- Mock 外部同步 ---------------- */
export async function syncPlan(bizType: '生产计划' | '前工序计划', source = '手动同步'): Promise<ApiResult<any>> {
  await delay(650)
  const failMock = Math.random() < 0.18
  const isAssembly = bizType === '生产计划'
  const resource = isAssembly ? 'productionPlan' : 'prePlan'
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
  if (failMock) {
    insert('syncLog', {
      bizType, bizId: 0, bizNo: '—', source, result: 'FAIL',
      message: '上游 ERP 接口响应超时（模拟），请稍后重试', syncTime: now,
    })
    return fail('同步失败：上游接口响应超时（模拟）', 502)
  }
  const count = 1 + Math.floor(Math.random() * 3)
  const created: Entity[] = []
  for (let i = 0; i < count; i++) {
    const prefix = isAssembly ? 'PP' : 'PPRE'
    const materialId = isAssembly ? [1, 2, 1, 2][Math.floor(Math.random() * 4)] : [3, 4, 5, 8, 9, 10][Math.floor(Math.random() * 6)]
    const planNo = `${prefix}${now.slice(0, 10).replace(/-/g, '')}-${String(nextId(resource) + i).padStart(3, '0')}`
    const entity = insert(resource, {
      planNo, materialId, qty: 200 + Math.floor(Math.random() * 600),
      startTime: now, endTime: now, source: 'ERP', syncStatus: '同步成功',
      status: '待排产', remark: 'Mock 同步生成', createTime: now,
    })
    created.push(entity)
  }
  insert('syncLog', {
    bizType, bizId: created[0].id, bizNo: created[0].planNo, source, result: 'SUCCESS',
    message: `成功同步 ${created.length} 条计划记录`, syncTime: now,
  })
  return ok({ count, created }, `同步成功，新增 ${created.length} 条计划`)
}

export async function externalPush(payload: { planNo: string; materialId: number; qty: number; startTime: string; endTime: string; bizType: string }): Promise<ApiResult<Entity>> {
  await delay(220)
  const isAssembly = payload.bizType !== '前工序计划'
  const resource = isAssembly ? 'productionPlan' : 'prePlan'
  if (table(resource).some(r => r.planNo === payload.planNo)) return fail('计划号已存在', 409)
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
  const entity = insert(resource, {
    ...payload, source: '外部接入', syncStatus: '同步成功', status: '待排产',
    createTime: now, remark: '外部 REST Mock 接入',
  })
  insert('syncLog', {
    bizType: isAssembly ? '生产计划' : '前工序计划', bizId: entity.id, bizNo: entity.planNo,
    source: '外部 REST', result: 'SUCCESS', message: '外部系统推送计划接入成功', syncTime: now,
  })
  return ok(entity, '外部计划已接入')
}

/* ---------------- 工单与条码 ---------------- */
export async function createOrderFromPlan(planId: number, payload: { qty: number; startTime: string; endTime: string; workshopId: number; lineId: number }, pre = false): Promise<ApiResult<Entity>> {
  await delay(180)
  const planResource = pre ? 'prePlan' : 'productionPlan'
  const orderResource = pre ? 'preOrder' : 'productionOrder'
  const plan = findById(planResource, planId)
  if (!plan) return fail('生产计划不存在', 404)
  const used = table(orderResource).filter(o => o.planId === planId).reduce((s, o) => s + Number(o.qty || 0), 0)
  const remain = Number(plan.qty) - used
  if (Number(payload.qty) <= 0) return fail('拆分数量必须大于 0', 400)
  if (Number(payload.qty) > remain) return fail(`超出计划剩余可拆分数量 ${remain}`, 400)
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
  const prefix = pre ? 'PO' : 'WO'
  const orderNo = `${prefix}${now.slice(0, 10).replace(/-/g, '')}-${String(nextId(orderResource)).padStart(3, '0')}`
  const entity = insert(orderResource, {
    ...payload, orderNo, planId, materialId: plan.materialId,
    status: '待生产', completedQty: 0, remark: remain > Number(payload.qty) ? '拆分工单' : '', createTime: now,
  })
  const allUsed = table(orderResource).filter(o => o.planId === planId).reduce((s, o) => s + Number(o.qty || 0), 0)
  update(planResource, planId, { status: allUsed >= Number(plan.qty) ? '已排产' : '待排产' })
  return ok(entity, '工单创建成功')
}

export async function generateBarcodes(orderId: number, count: number): Promise<ApiResult<Entity[]>> {
  await delay(320)
  if (count < 1 || count > 500) return fail('生成数量须在 1 ~ 500 之间', 400)
  const order = findById('productionOrder', orderId)
  if (!order) return fail('工单不存在', 404)
  const prefix = param('BARCODE_PREFIX', 'WH')
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
  const existing = new Set(table('barcode').map(b => b.barcode))
  const created: Entity[] = []
  let seq = table('barcode').filter(b => b.orderId === orderId).length + 1
  while (created.length < count) {
    const code = `${prefix}${String(order.orderNo).slice(2)}-${String(seq).padStart(4, '0')}`
    seq++
    if (existing.has(code)) continue
    existing.add(code)
    created.push(insert('barcode', {
      barcode: code, orderId, orderNo: order.orderNo, materialId: order.materialId,
      seq: seq - 1, copies: Number(param('DEFAULT_PRINT_COPIES', '1')) || 1,
      status: '未使用', printCount: 0, createTime: now,
    }))
  }
  return ok(created, `成功生成 ${created.length} 个唯一条码`)
}

export async function scanBarcode(payload: {
  barcode: string; opType: '上线' | '下线'; operator: string; lineId: number; stationId: number;
  containerTypeId?: number; qty?: number;
}): Promise<ApiResult<Entity>> {
  await delay(180)
  const bc = table('barcode').find(b => b.barcode === payload.barcode.trim())
  if (!bc) return fail('条码不存在，请核对后重试', 404)
  if (payload.opType === '上线' && bc.status === '已上线') return fail('该条码已上线，不可重复上线', 409)
  if (payload.opType === '下线' && bc.status !== '已上线') return fail('该条码未上线，无法下线', 409)

  // 容器超量校验（控制参数生效）
  if (payload.opType === '上线' && payload.containerTypeId && payload.qty) {
    if (param('OVERFLOW_CHECK', '1') === '1') {
      const cap = table('capacity').find(c => c.materialId === bc.materialId && c.containerTypeId === payload.containerTypeId)
      if (!cap) return fail('该物料未配置此容器类型的容量，请先到「物料容器容量」维护', 409)
      if (Number(payload.qty) > Number(cap.capacity)) return fail(`超出容器容量：${cap.capacity}（可在控制参数关闭校验）`, 409)
    }
  }

  const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
  const record = insert('scanRecord', {
    barcode: bc.barcode, orderId: bc.orderId, orderNo: bc.orderNo, materialId: bc.materialId,
    opType: payload.opType, operator: payload.operator, opTime: now,
    lineId: payload.lineId, stationId: payload.stationId,
    containerTypeId: payload.containerTypeId || '', qty: payload.qty || 1,
  })
  update('barcode', bc.id, { status: payload.opType === '上线' ? '已上线' : '已下线' })
  return ok(record, payload.opType === '上线' ? '上线扫码成功' : '下线扫码成功')
}

export async function createKeyPartScan(payload: Entity): Promise<ApiResult<Entity>> {
  await delay(160)
  if (!table('barcode').some(b => b.barcode === payload.assemblyBarcode)) return fail('总装条码不存在', 404)
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
  return ok(insert('keyPartScan', { ...payload, scanTime: now }), '关键件扫码记录已保存')
}

export async function createKeyPartReplace(payload: Entity): Promise<ApiResult<Entity>> {
  await delay(160)
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
  return ok(insert('keyPartReplace', { ...payload, opTime: now }), '更换记录已保存')
}

/* ---------------- 前工序批次 ---------------- */
export async function createPreBatch(orderId: number, payload: { qty: number; containerTypeId: number }): Promise<ApiResult<Entity>> {
  await delay(180)
  const order = findById('preOrder', orderId)
  if (!order) return fail('前工序工单不存在', 404)
  const used = table('preBatch').filter(b => b.orderId === orderId).reduce((s, b) => s + Number(b.qty || 0), 0)
  const remain = Number(order.qty) - used
  if (Number(payload.qty) <= 0) return fail('批次数量必须大于 0', 400)
  if (Number(payload.qty) > remain) return fail(`超出工单剩余可创建数量 ${remain}`, 400)
  if (param('OVERFLOW_CHECK', '1') === '1') {
    const cap = table('capacity').find(c => c.materialId === order.materialId && c.containerTypeId === payload.containerTypeId)
    if (cap && Number(payload.qty) > Number(cap.capacity)) return fail(`批次数量超出该容器容量 ${cap.capacity}`, 409)
  }
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
  const batchNo = `B${now.slice(0, 10).replace(/-/g, '')}-${String(nextId('preBatch')).padStart(3, '0')}`
  return ok(insert('preBatch', {
    ...payload, batchNo, orderId, orderNo: order.orderNo, materialId: order.materialId,
    status: '待生产', inspectResult: '', createTime: now,
  }), '批次创建成功')
}

/** 批次状态机：待生产 → 待检验 → 合格/不合格 → 已关闭 */
export async function changeBatchStatus(id: number, target: '待生产' | '待检验' | '合格' | '不合格' | '已关闭'): Promise<ApiResult<Entity>> {
  await delay(140)
  const batch = findById('preBatch', id)
  if (!batch) return fail('批次不存在', 404)
  const allowed: Record<string, string[]> = {
    '待生产': ['待检验'], '待检验': ['合格', '不合格'],
    '合格': ['已关闭'], '不合格': ['已关闭'], '已关闭': [],
  }
  if (!allowed[batch.status]?.includes(target)) return fail(`状态流转非法：${batch.status} → ${target}`, 409)
  return ok(update('preBatch', id, { status: target, inspectResult: target === '合格' ? 'PASS' : target === '不合格' ? 'FAIL' : batch.inspectResult })!, '状态已更新')
}

/** 工单状态机：待生产 → 生产中 → 已完成 → 已关闭 */
export async function changeOrderStatus(id: number, target: string, pre = false): Promise<ApiResult<Entity>> {
  await delay(140)
  const resource = pre ? 'preOrder' : 'productionOrder'
  const order = findById(resource, id)
  if (!order) return fail('工单不存在', 404)
  const allowed: Record<string, string[]> = {
    '待生产': ['生产中'], '生产中': ['已完成'], '已完成': ['已关闭'], '已关闭': [],
  }
  if (!allowed[order.status]?.includes(target)) return fail(`状态流转非法：${order.status} → ${target}`, 409)
  return ok(update(resource, id, { status: target })!, '状态已更新')
}

/* ---------------- 质量 ---------------- */
export async function createInspection(payload: { type: string; refType: string; refId: number; materialId: number; samplingRuleId: number }): Promise<ApiResult<Entity>> {
  await delay(170)
  const rule = findById('samplingRule', payload.samplingRuleId)
  if (!rule) return fail('抽样规则不存在', 404)
  const refResource = payload.refType === '前工序批次' ? 'preBatch' : 'productionOrder'
  const ref = findById(refResource, payload.refId)
  if (!ref) return fail('关联单据不存在', 404)
  const batchSize = Number(ref.qty || 1)
  let sampleQty = Number(rule.fixedQty || 1)
  if (rule.method === '按比例') sampleQty = Math.max(1, Math.ceil(batchSize * Number(rule.ratio || 5) / 100))
  if (rule.method === '按批量区间') sampleQty = Number(rule.fixedQty || 1)
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
  const inspectNo = `IQ${now.slice(0, 10).replace(/-/g, '')}-${String(nextId('inspectOrder')).padStart(3, '0')}`
  return ok(insert('inspectOrder', {
    ...payload, inspectNo, refNo: ref.orderNo || ref.batchNo, sampleQty,
    passQty: 0, failQty: 0, result: '', inspector: '', inspectTime: '',
    status: '待检验', remark: '', createTime: now,
  }), '检验单已创建')
}

export async function judgeInspection(id: number, passQty: number, failQty: number, inspector: string): Promise<ApiResult<Entity>> {
  await delay(160)
  const order = findById('inspectOrder', id)
  if (!order) return fail('检验单不存在', 404)
  if (['合格', '不合格', '已关闭'].includes(order.status)) return fail('该检验单已判定', 409)
  const rule = findById('samplingRule', order.samplingRuleId)
  const rejectNum = Number(rule?.rejectNum ?? 1)
  const result = failQty > rejectNum ? 'FAIL' : 'PASS'
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
  const updated = update('inspectOrder', id, {
    passQty, failQty, result, inspector, inspectTime: now,
    status: result === 'PASS' ? '合格' : '不合格',
  })!
  if (order.refType === '前工序批次') {
    update('preBatch', order.refId, { status: result === 'PASS' ? '合格' : '不合格', inspectResult: result })
  }
  return ok(updated, result === 'PASS' ? '判定合格' : '判定不合格')
}

/* ---------------- 设备 / 模具保养单生成 ---------------- */
export async function generateMaintenance(kind: 'equipment' | 'mold', ruleId: number): Promise<ApiResult<Entity>> {
  await delay(180)
  const ruleResource = kind === 'equipment' ? 'equipRule' : 'moldRule'
  const orderResource = kind === 'equipment' ? 'equipMaintenance' : 'moldMaintenance'
  const refField = kind === 'equipment' ? 'equipmentId' : 'moldId'
  const prefix = kind === 'equipment' ? 'EM' : 'MM'
  const rule = findById(ruleResource, ruleId)
  if (!rule) return fail('保养规则不存在', 404)
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
  const orderNo = `${prefix}${now.slice(0, 10).replace(/-/g, '')}-${String(nextId(orderResource)).padStart(3, '0')}`
  const entity = insert(orderResource, {
    orderNo, [refField]: rule[refField], ruleId, items: rule.items,
    result: '', maintainer: '', maintainTime: '', status: '待保养', remark: '',
  })
  const next = new Date()
  next.setDate(next.getDate() + (rule.cycleType === '按天' ? Number(rule.cycleValue) : 30))
  update(ruleResource, ruleId, { nextDate: next.toISOString().slice(0, 10) })
  return ok(entity, '保养单已生成')
}

export function getSnapshot() {
  return {
    productionPlan: table('productionPlan').length,
    productionOrder: table('productionOrder').length,
    barcode: table('barcode').length,
    preBatch: table('preBatch').length,
    inspectOrder: table('inspectOrder').length,
    scanRecord: table('scanRecord').length,
    syncLog: table('syncLog').length,
    db: getDB(),
  }
}
