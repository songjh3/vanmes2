/** 统一响应结构 */
export interface ApiResult<T = any> {
  code: number
  message: string
  data: T
  timestamp?: number
}

/** 分页查询 */
export interface PageQuery {
  page?: number
  pageSize?: number
  [key: string]: any
}

export interface PageResult<T = any> {
  list: T[]
  total: number
  page: number
  pageSize: number
}

/** 通用实体 */
export interface Entity {
  id: number
  [key: string]: any
}

/** 菜单 */
export interface SysMenu extends Entity {
  parentId: number
  name: string
  path: string
  component: string
  icon: string
  permission: string
  type: 'M' | 'C' | 'B'
  order: number
  status: '1' | '0'
}

/** 角色 */
export interface SysRole extends Entity {
  name: string
  code: string
  remark: string
  menuIds: number[]
  status: '1' | '0'
}

/** 用户 */
export interface SysUser extends Entity {
  username: string
  password: string
  realName: string
  deptId: number
  roleIds: number[]
  phone: string
  status: '1' | '0'
}

/** 状态字典项 */
export interface Option { label: string; value: string | number; type?: string }

export const STATUS_MAP: Record<string, { label: string; type: string }> = {
  // 通用启用状态
  '1': { label: '启用', type: 'success' },
  '0': { label: '停用', type: 'neutral' },
  // 计划
  '待排产': { label: '待排产', type: 'warning' },
  '已排产': { label: '已排产', type: 'info' },
  '计划完成': { label: '计划完成', type: 'success' },
  '已关闭': { label: '已关闭', type: 'neutral' },
  // 工单
  '待生产': { label: '待生产', type: 'warning' },
  '生产中': { label: '生产中', type: 'info' },
  '已完成': { label: '已完成', type: 'success' },
  // 批次 / 检验单
  '待检验': { label: '待检验', type: 'warning' },
  '检验中': { label: '检验中', type: 'info' },
  '合格': { label: '合格', type: 'success' },
  '不合格': { label: '不合格', type: 'danger' },
  // 条码
  '未使用': { label: '未使用', type: 'neutral' },
  '已上线': { label: '已上线', type: 'info' },
  '已下线': { label: '已下线', type: 'success' },
  '已报废': { label: '已报废', type: 'danger' },
  // 同步状态
  '未同步': { label: '未同步', type: 'neutral' },
  '同步成功': { label: '同步成功', type: 'success' },
  '同步失败': { label: '同步失败', type: 'danger' },
  // 同步结果
  'SUCCESS': { label: '成功', type: 'success' },
  'FAIL': { label: '失败 / 不合格', type: 'danger' },
  // 设备/模具
  '正常': { label: '正常', type: 'success' },
  '异常': { label: '异常', type: 'danger' },
  '维修中': { label: '维修中', type: 'warning' },
  '待保养': { label: '待保养', type: 'warning' },
  '保养中': { label: '保养中', type: 'info' },
  '保养完成': { label: '保养完成', type: 'success' },
  // 检验结果
  'PASS': { label: '合格', type: 'success' },
  // 扫码/关键件匹配结果
  '上线': { label: '上线', type: 'info' },
  '下线': { label: '下线', type: 'success' },
  '匹配': { label: '匹配', type: 'success' },
  '不匹配': { label: '不匹配', type: 'danger' },
  '待处理': { label: '待处理', type: 'warning' },
}

export function statusInfo(v: any): { label: string; type: string } {
  if (v === undefined || v === null || v === '') return { label: '—', type: 'neutral' }
  return STATUS_MAP[String(v)] || { label: String(v), type: 'info' }
}
