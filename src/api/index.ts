import { getDB, table, findById, insert, update, remove, persist, nextId, param, setParam, refLabel } from '@/mock/db'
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

/* 主数据编码自动生成：新增时无需录入，系统按「资源前缀 + 流水号」生成唯一编码 */
const CODE_PREFIX: Record<string, string> = {
  factory: 'F', workshop: 'W', line: 'L', station: 'S', material: 'M',
  containerType: 'CT', container: 'CTR', samplingRule: 'SR',
  equipment: 'EQ', mold: 'MD', sysDept: 'D', sysRole: 'R',
  sysDict: 'DICT', inspectStandard: 'STD-', equipRule: 'ER', moldRule: 'MR',
}

function genAutoCode(resource: string): string {
  const prefix = CODE_PREFIX[resource]
  if (!prefix) return ''
  let seq = nextId(resource)
  let code = `${prefix}${String(seq).padStart(3, '0')}`
  while (table(resource).some(r => String(r.code) === code)) {
    seq++
    code = `${prefix}${String(seq).padStart(3, '0')}`
  }
  return code
}

export async function create(resource: string, payload: Entity): Promise<ApiResult<Entity>> {
  await delay(150)
  if (resource === 'barcode' && table('barcode').some(b => b.barcode === payload.barcode)) return fail('条码已存在，必须唯一', 409)
  const row = { ...payload }
  if (CODE_PREFIX[resource] && !row.code) row.code = genAutoCode(resource)
  if (row.code === '') delete row.code
  return ok(insert(resource, row), '新增成功')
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
      factoryId: isAssembly ? 1 : 2,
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

export async function externalPush(payload: { planNo: string; materialId: number; qty: number; startTime: string; endTime: string; bizType: string; factoryId?: number }): Promise<ApiResult<Entity>> {
  await delay(220)
  const isAssembly = payload.bizType !== '前工序计划'
  const resource = isAssembly ? 'productionPlan' : 'prePlan'
  if (table(resource).some(r => r.planNo === payload.planNo)) return fail('计划号已存在', 409)
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
  const entity = insert(resource, {
    ...payload, factoryId: payload.factoryId || (isAssembly ? 1 : 2), source: '外部接入', syncStatus: '同步成功', status: '待排产',
    createTime: now, remark: '外部 REST Mock 接入',
  })
  insert('syncLog', {
    bizType: isAssembly ? '生产计划' : '前工序计划', bizId: entity.id, bizNo: entity.planNo,
    source: '外部 REST', result: 'SUCCESS', message: '外部系统推送计划接入成功', syncTime: now,
  })
  return ok(entity, '外部计划已接入')
}

/* ---------------- 工单与条码 ---------------- */
export async function createOrderFromPlan(planId: number, payload: { qty: number; startTime: string; endTime: string; workshopId: number; lineId: number; factoryId?: number }, pre = false): Promise<ApiResult<Entity>> {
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
  barcode: string; opType: '上线' | '过站' | '下线'; operator: string; lineId: number; stationId?: number;
  containerTypeId?: number; qty?: number;
}): Promise<ApiResult<Entity>> {
  await delay(180)
  const bc = table('barcode').find(b => b.barcode === payload.barcode.trim())
  if (!bc) return fail('条码不存在，请核对后重试', 404)
  if (payload.opType === '上线' && bc.status === '已上线') return fail('该条码已上线，不可重复上线', 409)
  if (payload.opType === '下线' && bc.status !== '已上线') return fail('该条码未上线，无法下线', 409)
  if (payload.opType === '过站' && bc.status !== '已上线') return fail('该条码未上线，无法过站', 409)
  if (payload.opType === '过站' && !payload.stationId) return fail('过站扫码必须选择工站', 400)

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
    lineId: payload.lineId, stationId: payload.stationId || '',
    containerTypeId: payload.containerTypeId || '', qty: payload.qty || 1,
  })
  // 上线 → 已上线；下线 → 已下线；过站保持已上线
  update('barcode', bc.id, { status: payload.opType === '上线' ? '已上线' : payload.opType === '下线' ? '已下线' : bc.status })
  return ok(record, payload.opType === '上线' ? '上线扫码成功' : payload.opType === '过站' ? '过站扫码成功' : '下线扫码成功')
}

/** 下线装箱绑定：将一组下线 SN 绑定到容器编码 */
export async function bindContainerOffline(payload: {
  containerCode: string; containerTypeId?: number; sns: string[]; operator: string;
}): Promise<ApiResult<Entity>> {
  await delay(200)
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
  const container = table('container').find(c => c.code === payload.containerCode.trim())
  if (!container) return fail(`容器编码「${payload.containerCode}」不存在，请核对`, 404)
  if (container.status !== '1') return fail('该容器已停用，不可绑定', 409)
  if (payload.containerTypeId && Number(container.typeId) !== Number(payload.containerTypeId)) {
    return fail(`容器类型不匹配：容器为「${refLabel('containerType', container.typeId)}」，所选类型为「${refLabel('containerType', payload.containerTypeId)}」`, 409)
  }
  const bound: Entity[] = []
  for (const sn of payload.sns) {
    const bc = table('barcode').find(b => b.barcode === sn.trim())
    if (!bc) { bound.push({ barcode: sn, bound: false, reason: '条码不存在' } as any); continue }
    if (bc.status !== '已下线') { bound.push({ barcode: sn, bound: false, reason: `条码状态为「${bc.status}」，非已下线` } as any); continue }
    insert('containerBind', {
      containerId: container.id, containerCode: container.code,
      barcode: sn, orderId: bc.orderId, orderNo: bc.orderNo, materialId: bc.materialId,
      operator: payload.operator, bindTime: now, status: '已绑定',
    })
    bound.push({ barcode: sn, bound: true, reason: '' } as any)
  }
  const failCount = bound.filter(b => !(b as any).bound).length
  if (failCount > 0) return fail(`${failCount} 个 SN 绑定失败`, 409)
  return ok({ containerCode: container.code, count: bound.length }, `容器 ${container.code} 已绑定 ${bound.length} 个下线 SN`)
}

/* ---------------- 总装不良记录 / 不良维修 ---------------- */
export async function createAssemblyNgRecord(payload: { sn: string; defectType: string; remark?: string; operator: string }): Promise<ApiResult<Entity>> {
  await delay(180)
  const bc = table('barcode').find(b => b.barcode === payload.sn.trim())
  if (!bc) return fail('总装 SN 不存在，请核对后重试', 404)
  if (table('assemblyNgRecord').some(r => r.sn === bc.barcode && r.status === '待维修')) return fail('该 SN 已存在待维修的不良记录，不可重复创建', 409)
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
  const no = `NGA${now.slice(0, 10).replace(/-/g, '')}-${String(nextId('assemblyNgRecord')).padStart(3, '0')}`
  return ok(insert('assemblyNgRecord', {
    no, sn: bc.barcode, orderId: bc.orderId, orderNo: bc.orderNo, materialId: bc.materialId,
    defectType: payload.defectType, qty: 1, status: '待维修',
    creator: payload.operator, createTime: now, handler: '', handleTime: '', remark: payload.remark || '',
  }), '不良记录单创建成功')
}

export async function submitAssemblyNgRepair(payload: { items: Array<{ id: number; result: '维修通过' | '已报废' }>; operator: string }): Promise<ApiResult<Entity[]>> {
  await delay(220)
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
  const results: Entity[] = []
  for (const item of payload.items) {
    const row = table('assemblyNgRecord').find(r => Number(r.id) === Number(item.id))
    if (!row) return fail('不良记录不存在', 404)
    if (row.status !== '待维修') return fail(`不良记录「${row.no}」已处理，不可重复维修`, 409)
    update('assemblyNgRecord', row.id, {
      status: item.result, handler: payload.operator, handleTime: now,
      remark: item.result === '维修通过' ? '维修通过' : '维修不通过，作报废处理',
    })
    results.push({ ...row, status: item.result, handler: payload.operator, handleTime: now })
  }
  return ok(results, `已处理 ${results.length} 条不良记录`)
}

/* ---------------- 前工序不良处理单 ---------------- */
export async function createPreNgRecord(payload: { batchNo: string; operator: string }): Promise<ApiResult<Entity>> {
  await delay(180)
  const batch = table('preBatch').find(b => b.batchNo === payload.batchNo.trim())
  if (!batch) return fail('前工序批次号不存在，请核对后重试', 404)
  if (table('preNgRecord').some(r => r.batchNo === batch.batchNo)) return fail('该批次已存在不良处理单，不可重复创建', 409)
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
  const no = `NGP${now.slice(0, 10).replace(/-/g, '')}-${String(nextId('preNgRecord')).padStart(3, '0')}`
  return ok(insert('preNgRecord', {
    no, batchId: batch.id, batchNo: batch.batchNo, orderId: batch.orderId, orderNo: batch.orderNo,
    materialId: batch.materialId, qty: Number(batch.qty), reworkQty: 0, scrapQty: 0,
    status: '待处理', creator: payload.operator, createTime: now, handler: '', handleTime: '', remark: '',
  }), '不良处理单创建成功')
}

export async function handlePreNgRecord(payload: { id: number; reworkQty: number; scrapQty: number; operator: string }): Promise<ApiResult<Entity>> {
  await delay(200)
  const row = table('preNgRecord').find(r => Number(r.id) === Number(payload.id))
  if (!row) return fail('不良处理单不存在', 404)
  if (row.status === '已处理') return fail('该不良处理单已处理完毕', 409)
  const rework = Number(payload.reworkQty) || 0
  const scrap = Number(payload.scrapQty) || 0
  if (rework < 0 || scrap < 0) return fail('返修 / 报废数量不能为负数', 400)
  const remain = Number(row.qty) - Number(row.reworkQty) - Number(row.scrapQty)
  if (rework + scrap <= 0) return fail('请至少填写一项处理数量', 400)
  if (rework + scrap > remain) return fail(`处理数量超出剩余未处理数量 ${remain}`, 400)
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
  const done = Number(row.reworkQty) + rework + Number(row.scrapQty) + scrap >= Number(row.qty)
  const patch: Record<string, any> = {
    reworkQty: Number(row.reworkQty) + rework,
    scrapQty: Number(row.scrapQty) + scrap,
    status: done ? '已处理' : '部分处理',
    handler: row.handler ? row.handler : payload.operator,
    handleTime: row.handleTime ? row.handleTime : now,
  }
  update('preNgRecord', row.id, patch)
  return ok({ ...row, ...patch }, done ? '处理完毕，单据已关闭' : '处理已提交，单据仍为部分处理')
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
/* 检验单据已改为「过程检验 IPQC」：任务、检验报告与不合格记录均通过通用 CRUD / updateById 持久化 */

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
    ipqcTask: table('ipqcTask').length,
    scanRecord: table('scanRecord').length,
    syncLog: table('syncLog').length,
    db: getDB(),
  }
}
