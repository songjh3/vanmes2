import type { CrudConfig } from '@/components/CrudPage.vue'
import type { Option } from '@/types'

export const statusOptions: Option[] = [
  { label: '启用', value: '1', type: 'success' },
  { label: '停用', value: '0', type: 'neutral' },
]
export const materialTypeOptions: Option[] = [
  { label: '成品', value: '成品', type: 'info' },
  { label: '关键件', value: '关键件', type: 'warning' },
  { label: '普通件', value: '普通件' },
  { label: '原材料', value: '原材料', type: 'info' },
]
export const containerTypeOptions: Option[] = [
  { label: '工装车', value: '工装车' }, { label: '托盘', value: '托盘' }, { label: '周转箱', value: '周转箱' },
]
export const processTypeOptions: Option[] = [
  { label: '上料', value: '上料' }, { label: '装配', value: '装配' }, { label: '检测', value: '检测' },
  { label: '包装', value: '包装' }, { label: '入库', value: '入库' },
]
export const orderStatusOptions: Option[] = [
  { label: '待生产', value: '待生产', type: 'warning' }, { label: '生产中', value: '生产中', type: 'info' },
  { label: '已完成', value: '已完成', type: 'success' }, { label: '已关闭', value: '已关闭', type: 'neutral' },
]

/* ============ 基础数据 ============ */
export const factoryConfig: CrudConfig = {
  title: '工厂管理', description: '维护集团下属生产基地，车间/产线均归属工厂。', resource: 'factory',
  columns: [
    { prop: 'code', label: '工厂编码', width: 110, type: 'text' },
    { prop: 'name', label: '工厂名称', minWidth: 180 },
    { prop: 'address', label: '地址', minWidth: 260 },
    { prop: 'status', label: '状态', width: 90, type: 'status' },
    { prop: 'createTime', label: '创建时间', width: 140, type: 'date' },
  ],
  search: [{ prop: 'code', label: '工厂编码' }, { prop: 'name', label: '工厂名称' }, { prop: 'status', label: '状态', type: 'select', options: statusOptions }],
  form: [
    { prop: 'code', label: '工厂编码', required: true, span: 12 },
    { prop: 'name', label: '工厂名称', required: true, span: 12 },
    { prop: 'address', label: '工厂地址', span: 24, type: 'textarea' },
    { prop: 'status', label: '状态', type: 'select', options: statusOptions, defaultValue: '1', span: 12 },
  ],
}

export const workshopConfig: CrudConfig = {
  title: '车间管理', description: '按工厂维护车间，支持按工厂筛选。', resource: 'workshop',
  columns: [
    { prop: 'code', label: '车间编码', width: 110 },
    { prop: 'name', label: '车间名称', minWidth: 180 },
    { prop: 'factoryId', label: '所属工厂', width: 160, type: 'ref', refResource: 'factory' },
    { prop: 'status', label: '状态', width: 90, type: 'status' },
  ],
  search: [{ prop: 'code', label: '车间编码' }, { prop: 'name', label: '车间名称' }, { prop: 'factoryId', label: '所属工厂', type: 'select', refResource: 'factory' }],
  form: [
    { prop: 'factoryId', label: '所属工厂', type: 'select', refResource: 'factory', required: true, span: 12 },
    { prop: 'code', label: '车间编码', required: true, span: 12 },
    { prop: 'name', label: '车间名称', required: true, span: 24 },
    { prop: 'status', label: '状态', type: 'select', options: statusOptions, defaultValue: '1', span: 12 },
  ],
}

export const lineConfig: CrudConfig = {
  title: '产线管理', description: '车间下的生产产线，工单可指定产线。', resource: 'line',
  columns: [
    { prop: 'code', label: '产线编码', width: 110 },
    { prop: 'name', label: '产线名称', minWidth: 160 },
    { prop: 'workshopId', label: '所属车间', width: 160, type: 'ref', refResource: 'workshop' },
    { prop: 'status', label: '状态', width: 90, type: 'status' },
  ],
  search: [{ prop: 'code', label: '产线编码' }, { prop: 'name', label: '产线名称' }, { prop: 'workshopId', label: '所属车间', type: 'select', refResource: 'workshop' }],
  form: [
    { prop: 'workshopId', label: '所属车间', type: 'select', refResource: 'workshop', required: true, span: 12 },
    { prop: 'code', label: '产线编码', required: true, span: 12 },
    { prop: 'name', label: '产线名称', required: true, span: 24 },
    { prop: 'status', label: '状态', type: 'select', options: statusOptions, defaultValue: '1', span: 12 },
  ],
}

export const stationConfig: CrudConfig = {
  title: '工站管理', description: '产线上的作业工站，扫码记录可关联到工站。', resource: 'station',
  columns: [
    { prop: 'code', label: '工站编码', width: 110 },
    { prop: 'name', label: '工站名称', minWidth: 180 },
    { prop: 'lineId', label: '所属产线', width: 150, type: 'ref', refResource: 'line' },
    { prop: 'processType', label: '工序类型', width: 100, type: 'options', options: processTypeOptions },
    { prop: 'status', label: '状态', width: 90, type: 'status' },
  ],
  search: [{ prop: 'code', label: '工站编码' }, { prop: 'name', label: '工站名称' }, { prop: 'lineId', label: '所属产线', type: 'select', refResource: 'line' }],
  form: [
    { prop: 'lineId', label: '所属产线', type: 'select', refResource: 'line', required: true, span: 12 },
    { prop: 'code', label: '工站编码', required: true, span: 12 },
    { prop: 'name', label: '工站名称', required: true, span: 12 },
    { prop: 'processType', label: '工序类型', type: 'select', options: processTypeOptions, required: true, span: 12 },
    { prop: 'status', label: '状态', type: 'select', options: statusOptions, defaultValue: '1', span: 12 },
  ],
}

export const materialConfig: CrudConfig = {
  title: '物料管理', description: '维护成品、关键件、普通件与原材料主数据。', resource: 'material',
  columns: [
    { prop: 'code', label: '物料编码', width: 110 },
    { prop: 'name', label: '物料名称', minWidth: 170 },
    { prop: 'spec', label: '规格型号', width: 140 },
    { prop: 'unit', label: '单位', width: 70 },
    { prop: 'type', label: '物料类型', width: 100, type: 'options', options: materialTypeOptions },
    { prop: 'status', label: '状态', width: 90, type: 'status' },
  ],
  search: [
    { prop: 'code', label: '物料编码' }, { prop: 'name', label: '物料名称' },
    { prop: 'type', label: '物料类型', type: 'select', options: materialTypeOptions },
  ],
  form: [
    { prop: 'code', label: '物料编码', required: true, span: 12 },
    { prop: 'name', label: '物料名称', required: true, span: 12 },
    { prop: 'spec', label: '规格型号', span: 12 },
    { prop: 'unit', label: '单位', span: 12 },
    { prop: 'type', label: '物料类型', type: 'select', options: materialTypeOptions, required: true, span: 12 },
    { prop: 'status', label: '状态', type: 'select', options: statusOptions, defaultValue: '1', span: 12 },
  ],
}

export const containerTypeConfig: CrudConfig = {
  title: '容器类型', description: '工装车 / 托盘 / 周转箱等周转容器分类。', resource: 'containerType',
  columns: [
    { prop: 'code', label: '类型编码', width: 110 },
    { prop: 'name', label: '类型名称', width: 150 },
    { prop: 'desc', label: '说明', minWidth: 220 },
    { prop: 'status', label: '状态', width: 90, type: 'status' },
  ],
  search: [{ prop: 'code', label: '类型编码' }, { prop: 'name', label: '类型名称' }],
  form: [
    { prop: 'code', label: '类型编码', required: true, span: 12 },
    { prop: 'name', label: '类型名称', required: true, span: 12 },
    { prop: 'desc', label: '说明', span: 24, type: 'textarea' },
    { prop: 'status', label: '状态', type: 'select', options: statusOptions, defaultValue: '1', span: 12 },
  ],
}

export const containerConfig: CrudConfig = {
  title: '容器台账', description: '容器实例编码与位置台账。', resource: 'container',
  columns: [
    { prop: 'code', label: '容器编码', width: 120 },
    { prop: 'name', label: '容器名称', minWidth: 170 },
    { prop: 'typeId', label: '容器类型', width: 120, type: 'ref', refResource: 'containerType' },
    { prop: 'location', label: '存放位置', width: 180 },
    { prop: 'status', label: '状态', width: 90, type: 'status' },
  ],
  search: [{ prop: 'code', label: '容器编码' }, { prop: 'typeId', label: '容器类型', type: 'select', refResource: 'containerType' }],
  form: [
    { prop: 'code', label: '容器编码', required: true, span: 12 },
    { prop: 'name', label: '容器名称', required: true, span: 12 },
    { prop: 'typeId', label: '容器类型', type: 'select', refResource: 'containerType', required: true, span: 12 },
    { prop: 'location', label: '存放位置', span: 12 },
    { prop: 'status', label: '状态', type: 'select', options: statusOptions, defaultValue: '1', span: 12 },
  ],
}

export const capacityConfig: CrudConfig = {
  title: '物料容器容量', description: '为「物料 + 容器类型」配置可存数量；扫码装箱与批次创建时按此校验超量。', resource: 'capacity',
  columns: [
    { prop: 'materialId', label: '物料', minWidth: 200, type: 'ref', refResource: 'material' },
    { prop: 'containerTypeId', label: '容器类型', width: 130, type: 'ref', refResource: 'containerType' },
    { prop: 'capacity', label: '可存数量', width: 110, type: 'num' },
    { prop: 'status', label: '状态', width: 90, type: 'status' },
    { prop: 'remark', label: '备注', minWidth: 150 },
  ],
  search: [
    { prop: 'materialId', label: '物料', type: 'select', refResource: 'material' },
    { prop: 'containerTypeId', label: '容器类型', type: 'select', refResource: 'containerType' },
  ],
  form: [
    { prop: 'materialId', label: '物料', type: 'select', refResource: 'material', required: true, span: 12 },
    { prop: 'containerTypeId', label: '容器类型', type: 'select', refResource: 'containerType', required: true, span: 12 },
    { prop: 'capacity', label: '可存数量', type: 'number', required: true, min: 1, span: 12 },
    { prop: 'status', label: '状态', type: 'select', options: statusOptions, defaultValue: '1', span: 12 },
    { prop: 'remark', label: '备注', span: 24 },
  ],
}

/* ============ 质量 / 设备 / 模具（台账类） ============ */
export const inspectStandardConfig: CrudConfig = {
  title: '物料检验标准', description: '定量标准维护上下限与目标值；定性标准维护合格项与缺陷等级。', resource: 'inspectStandard',
  columns: [
    { prop: 'materialId', label: '物料', minWidth: 180, type: 'ref', refResource: 'material' },
    { prop: 'type', label: '标准类型', width: 100, type: 'options', options: [{ label: '定量', value: '定量', type: 'info' }, { label: '定性', value: '定性', type: 'warning' }] },
    { prop: 'itemName', label: '检验项目', width: 170 },
    { prop: 'lower', label: '下限', width: 80, type: 'num' },
    { prop: 'target', label: '目标值', width: 80, type: 'num' },
    { prop: 'upper', label: '上限', width: 80, type: 'num' },
    { prop: 'passItem', label: '合格项', minWidth: 180 },
    { prop: 'status', label: '状态', width: 85, type: 'status' },
  ],
  search: [{ prop: 'materialId', label: '物料', type: 'select', refResource: 'material' }, { prop: 'type', label: '类型', type: 'select', options: [{ label: '定量', value: '定量' }, { label: '定性', value: '定性' }] }],
  form: [
    { prop: 'materialId', label: '物料', type: 'select', refResource: 'material', required: true, span: 12 },
    { prop: 'type', label: '标准类型', type: 'select', options: [{ label: '定量', value: '定量' }, { label: '定性', value: '定性' }], required: true, span: 12 },
    { prop: 'itemName', label: '检验项目', required: true, span: 24 },
    { prop: 'lower', label: '下限', type: 'number', span: 8 },
    { prop: 'target', label: '目标值', type: 'number', span: 8 },
    { prop: 'upper', label: '上限', type: 'number', span: 8 },
    { prop: 'passItem', label: '合格项描述', span: 24 },
    { prop: 'defectLevel', label: '缺陷等级', span: 12 },
    { prop: 'status', label: '状态', type: 'select', options: statusOptions, defaultValue: '1', span: 12 },
  ],
}

export const samplingRuleConfig: CrudConfig = {
  title: '抽样规则', description: '支持固定数量、按比例、按批量区间抽样，并配置合格/不合格判定数。', resource: 'samplingRule',
  columns: [
    { prop: 'code', label: '规则编码', width: 110 },
    { prop: 'name', label: '规则名称', minWidth: 180 },
    { prop: 'method', label: '抽样方式', width: 120, type: 'options', options: [{ label: '固定数量', value: '固定数量' }, { label: '按比例', value: '按比例' }, { label: '按批量区间', value: '按批量区间' }] },
    { prop: 'fixedQty', label: '固定数量', width: 100, type: 'num' },
    { prop: 'ratio', label: '比例(%)', width: 90, type: 'num' },
    { prop: 'acceptNum', label: '合格判定数', width: 110, type: 'num' },
    { prop: 'rejectNum', label: '不合格判定数', width: 120, type: 'num' },
    { prop: 'status', label: '状态', width: 85, type: 'status' },
  ],
  search: [{ prop: 'name', label: '规则名称' }, { prop: 'method', label: '抽样方式', type: 'select', options: [{ label: '固定数量', value: '固定数量' }, { label: '按比例', value: '按比例' }, { label: '按批量区间', value: '按批量区间' }] }],
  form: [
    { prop: 'code', label: '规则编码', required: true, span: 12 },
    { prop: 'name', label: '规则名称', required: true, span: 12 },
    { prop: 'method', label: '抽样方式', type: 'select', options: [{ label: '固定数量', value: '固定数量' }, { label: '按比例', value: '按比例' }, { label: '按批量区间', value: '按批量区间' }], required: true, span: 12 },
    { prop: 'fixedQty', label: '固定数量', type: 'number', span: 12 },
    { prop: 'ratio', label: '抽样比例(%)', type: 'number', span: 12 },
    { prop: 'batchMin', label: '批量下限', type: 'number', span: 12 },
    { prop: 'batchMax', label: '批量上限', type: 'number', span: 12 },
    { prop: 'acceptNum', label: '合格判定数', type: 'number', span: 12 },
    { prop: 'rejectNum', label: '不合格判定数', type: 'number', span: 12 },
    { prop: 'status', label: '状态', type: 'select', options: statusOptions, defaultValue: '1', span: 12 },
  ],
}

const cycleOptions: Option[] = [{ label: '按天', value: '按天' }, { label: '按次数', value: '按次数' }]

export const equipmentConfig: CrudConfig = {
  title: '设备台账', description: '设备编码、型号、所属车间/产线及运行状态。', resource: 'equipment',
  columns: [
    { prop: 'code', label: '设备编码', width: 105 },
    { prop: 'name', label: '设备名称', minWidth: 160 },
    { prop: 'model', label: '型号', width: 120 },
    { prop: 'workshopId', label: '所属车间', width: 140, type: 'ref', refResource: 'workshop' },
    { prop: 'lineId', label: '所属产线', width: 130, type: 'ref', refResource: 'line' },
    { prop: 'location', label: '位置', width: 160 },
    { prop: 'status', label: '状态', width: 90, type: 'status' },
  ],
  search: [{ prop: 'code', label: '设备编码' }, { prop: 'name', label: '设备名称' }, { prop: 'status', label: '状态', type: 'select', options: [{ label: '正常', value: '正常' }, { label: '维修中', value: '维修中' }] }],
  form: [
    { prop: 'code', label: '设备编码', required: true, span: 12 },
    { prop: 'name', label: '设备名称', required: true, span: 12 },
    { prop: 'model', label: '型号', span: 12 },
    { prop: 'workshopId', label: '所属车间', type: 'select', refResource: 'workshop', span: 12 },
    { prop: 'lineId', label: '所属产线', type: 'select', refResource: 'line', span: 12 },
    { prop: 'location', label: '位置', span: 12 },
    { prop: 'status', label: '状态', type: 'select', options: [{ label: '正常', value: '正常' }, { label: '维修中', value: '维修中' }], defaultValue: '正常', span: 12 },
  ],
}

export const equipmentRuleConfig: CrudConfig = {
  title: '设备保养规则', description: '按天或按次数配置保养周期与保养项模板。', resource: 'equipRule',
  columns: [
    { prop: 'equipmentId', label: '设备', minWidth: 180, type: 'ref', refResource: 'equipment' },
    { prop: 'cycleType', label: '周期类型', width: 100, type: 'options', options: cycleOptions },
    { prop: 'cycleValue', label: '周期值', width: 90, type: 'num' },
    { prop: 'items', label: '保养项模板', minWidth: 220 },
    { prop: 'nextDate', label: '下次保养日期', width: 130, type: 'date' },
    { prop: 'status', label: '状态', width: 85, type: 'status' },
  ],
  search: [{ prop: 'equipmentId', label: '设备', type: 'select', refResource: 'equipment' }],
  form: [
    { prop: 'equipmentId', label: '设备', type: 'select', refResource: 'equipment', required: true, span: 12 },
    { prop: 'cycleType', label: '周期类型', type: 'select', options: cycleOptions, required: true, span: 12 },
    { prop: 'cycleValue', label: '周期值', type: 'number', required: true, span: 12 },
    { prop: 'nextDate', label: '下次保养日期', type: 'date', span: 12 },
    { prop: 'items', label: '保养项模板', type: 'textarea', span: 24 },
    { prop: 'status', label: '状态', type: 'select', options: statusOptions, defaultValue: '1', span: 12 },
  ],
}

export const moldConfig: CrudConfig = {
  title: '模具台账', description: '模具编码、型号、存放位置与使用寿命/次数。', resource: 'mold',
  columns: [
    { prop: 'code', label: '模具编码', width: 105 },
    { prop: 'name', label: '模具名称', minWidth: 170 },
    { prop: 'model', label: '型号', width: 120 },
    { prop: 'location', label: '存放位置', width: 140 },
    { prop: 'life', label: '使用寿命', width: 110, type: 'num' },
    { prop: 'usedCount', label: '已用次数', width: 110, type: 'num' },
    { prop: 'status', label: '状态', width: 90, type: 'status' },
  ],
  search: [{ prop: 'code', label: '模具编码' }, { prop: 'name', label: '模具名称' }],
  form: [
    { prop: 'code', label: '模具编码', required: true, span: 12 },
    { prop: 'name', label: '模具名称', required: true, span: 12 },
    { prop: 'model', label: '型号', span: 12 },
    { prop: 'location', label: '存放位置', span: 12 },
    { prop: 'life', label: '使用寿命', type: 'number', span: 12 },
    { prop: 'usedCount', label: '已用次数', type: 'number', span: 12 },
    { prop: 'status', label: '状态', type: 'select', options: [{ label: '正常', value: '正常' }, { label: '维修中', value: '维修中' }], defaultValue: '正常', span: 12 },
  ],
}

export const moldRuleConfig: CrudConfig = {
  title: '模具保养规则', description: '按天或按次数配置模具保养周期与保养项模板。', resource: 'moldRule',
  columns: [
    { prop: 'moldId', label: '模具', minWidth: 180, type: 'ref', refResource: 'mold' },
    { prop: 'cycleType', label: '周期类型', width: 100, type: 'options', options: cycleOptions },
    { prop: 'cycleValue', label: '周期值', width: 90, type: 'num' },
    { prop: 'items', label: '保养项模板', minWidth: 220 },
    { prop: 'nextDate', label: '下次保养日期', width: 130, type: 'date' },
    { prop: 'status', label: '状态', width: 85, type: 'status' },
  ],
  search: [{ prop: 'moldId', label: '模具', type: 'select', refResource: 'mold' }],
  form: [
    { prop: 'moldId', label: '模具', type: 'select', refResource: 'mold', required: true, span: 12 },
    { prop: 'cycleType', label: '周期类型', type: 'select', options: cycleOptions, required: true, span: 12 },
    { prop: 'cycleValue', label: '周期值', type: 'number', required: true, span: 12 },
    { prop: 'nextDate', label: '下次保养日期', type: 'date', span: 12 },
    { prop: 'items', label: '保养项模板', type: 'textarea', span: 24 },
    { prop: 'status', label: '状态', type: 'select', options: statusOptions, defaultValue: '1', span: 12 },
  ],
}

/* ============ 系统管理 ============ */
export const menuConfig: CrudConfig = {
  title: '菜单管理', description: '树形菜单结构，维护路由、组件与权限标识；角色按菜单授权。', resource: 'sysMenu',
  columns: [
    { prop: 'id', label: 'ID', width: 65, type: 'num' },
    { prop: 'name', label: '菜单名称', minWidth: 170 },
    { prop: 'path', label: '路由路径', width: 180 },
    { prop: 'component', label: '组件', width: 170 },
    { prop: 'icon', label: '图标', width: 130 },
    { prop: 'type', label: '类型', width: 80, type: 'options', options: [{ label: '目录', value: 'M' }, { label: '菜单', value: 'C' }, { label: '按钮', value: 'B' }] },
    { prop: 'order', label: '排序', width: 70, type: 'num' },
    { prop: 'status', label: '状态', width: 85, type: 'status' },
  ],
  search: [{ prop: 'name', label: '菜单名称' }, { prop: 'path', label: '路由路径' }],
  form: [
    { prop: 'parentId', label: '上级菜单', type: 'select', refResource: 'sysMenu', defaultValue: 0, span: 12 },
    { prop: 'name', label: '菜单名称', required: true, span: 12 },
    { prop: 'path', label: '路由路径', required: true, span: 12 },
    { prop: 'component', label: '组件路径', span: 12 },
    { prop: 'icon', label: '图标名', span: 12 },
    { prop: 'type', label: '类型', type: 'select', options: [{ label: '目录', value: 'M' }, { label: '菜单', value: 'C' }, { label: '按钮', value: 'B' }], defaultValue: 'C', span: 12 },
    { prop: 'order', label: '排序', type: 'number', defaultValue: 1, span: 12 },
    { prop: 'permission', label: '权限标识', span: 12 },
    { prop: 'status', label: '状态', type: 'select', options: statusOptions, defaultValue: '1', span: 12 },
  ],
}

export const deptConfig: CrudConfig = {
  title: '部门管理', description: '树形部门结构，人员归属部门。', resource: 'sysDept',
  columns: [
    { prop: 'id', label: 'ID', width: 65, type: 'num' },
    { prop: 'name', label: '部门名称', minWidth: 200 },
    { prop: 'code', label: '部门编码', width: 120 },
    { prop: 'parentId', label: '上级部门', width: 160, type: 'ref', refResource: 'sysDept' },
    { prop: 'leader', label: '负责人', width: 110 },
    { prop: 'status', label: '状态', width: 85, type: 'status' },
  ],
  search: [{ prop: 'name', label: '部门名称' }, { prop: 'code', label: '部门编码' }],
  form: [
    { prop: 'parentId', label: '上级部门', type: 'select', refResource: 'sysDept', defaultValue: 0, span: 12 },
    { prop: 'name', label: '部门名称', required: true, span: 12 },
    { prop: 'code', label: '部门编码', required: true, span: 12 },
    { prop: 'leader', label: '负责人', span: 12 },
    { prop: 'status', label: '状态', type: 'select', options: statusOptions, defaultValue: '1', span: 12 },
  ],
}

export const userConfig: CrudConfig = {
  title: '人员管理', description: '用户账号、所属部门、角色分配、数据权限与状态管理。', resource: 'sysUser',
  actionWidth: 250,
  columns: [
    { prop: 'username', label: '账号', width: 120 },
    { prop: 'realName', label: '姓名', width: 120 },
    { prop: 'deptId', label: '所属部门', width: 150, type: 'ref', refResource: 'sysDept' },
    { prop: 'roleIds', label: '角色', width: 170 },
    { prop: 'phone', label: '手机号', width: 140 },
    { prop: 'dataPermissions', label: '数据权限', width: 120 },
    { prop: 'status', label: '状态', width: 85, type: 'status' },
  ],
  search: [{ prop: 'username', label: '账号' }, { prop: 'realName', label: '姓名' }, { prop: 'status', label: '状态', type: 'select', options: statusOptions }],
  form: [
    { prop: 'username', label: '账号', required: true, span: 12 },
    { prop: 'realName', label: '姓名', required: true, span: 12 },
    { prop: 'deptId', label: '所属部门', type: 'select', refResource: 'sysDept', span: 12 },
    { prop: 'password', label: '密码', defaultValue: '123456', span: 12 },
    { prop: 'phone', label: '手机号', span: 12 },
    { prop: 'status', label: '状态', type: 'select', options: statusOptions, defaultValue: '1', span: 12 },
  ],
}
