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
export const orderStatusOptions: Option[] = [
  { label: '待生产', value: '待生产', type: 'warning' }, { label: '生产中', value: '生产中', type: 'info' },
  { label: '已完成', value: '已完成', type: 'success' }, { label: '已关闭', value: '已关闭', type: 'neutral' },
]

/* ============ 基础数据 ============ */
export const factoryConfig: CrudConfig = {
  title: '工厂管理', description: '维护集团下属生产基地，车间/产线均归属工厂。', resource: 'factory',
  addPerm: 'basic:factory:add', deletePerm: 'basic:factory:delete',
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
  title: '产线管理', description: '新增时按「工厂 → 车间」逐层选择归属，产线挂在所选车间下。', resource: 'line',
  columns: [
    { prop: 'code', label: '产线编码', width: 110 },
    { prop: 'name', label: '产线名称', minWidth: 150 },
    { prop: 'path', label: '归属路径（工厂 / 车间）', minWidth: 240, type: 'path',
      path: { leafProp: 'workshopId', steps: [
        { resource: 'factory' },
        { resource: 'workshop', parentKey: 'factoryId' },
      ] } },
    { prop: 'status', label: '状态', width: 90, type: 'status' },
  ],
  search: [{ prop: 'code', label: '产线编码' }, { prop: 'name', label: '产线名称' }, { prop: 'workshopId', label: '所属车间', type: 'select', refResource: 'workshop' }],
  form: [
    { prop: 'workshopId', label: '归属层级', type: 'cascade', required: true, span: 24,
      steps: [
        { key: 'factory', label: '工厂', resource: 'factory' },
        { key: 'workshop', label: '车间', resource: 'workshop', parentKey: 'factoryId' },
      ] },
    { prop: 'code', label: '产线编码', required: true, span: 12 },
    { prop: 'name', label: '产线名称', required: true, span: 12 },
    { prop: 'status', label: '状态', type: 'select', options: statusOptions, defaultValue: '1', span: 12 },
  ],
}

export const stationConfig: CrudConfig = {
  title: '工站管理', description: '新增时按「工厂 → 车间 → 产线」逐层选择归属，工站挂在所选产线下；工序选项取自数据字典。', resource: 'station',
  columns: [
    { prop: 'code', label: '工站编码', width: 110 },
    { prop: 'name', label: '工站名称', minWidth: 160 },
    { prop: 'path', label: '归属路径（工厂 / 车间 / 产线）', minWidth: 280, type: 'path',
      path: { leafProp: 'lineId', steps: [
        { resource: 'factory' },
        { resource: 'workshop', parentKey: 'factoryId' },
        { resource: 'line', parentKey: 'workshopId' },
      ] } },
    { prop: 'processType', label: '工序', width: 160, type: 'options', dictCode: 'process_type', multi: true },
    { prop: 'status', label: '状态', width: 90, type: 'status' },
  ],
  search: [
    { prop: 'code', label: '工站编码' }, { prop: 'name', label: '工站名称' },
    { prop: 'lineId', label: '所属产线', type: 'select', refResource: 'line' },
    { prop: 'processType', label: '工序', type: 'select', dictCode: 'process_type', multiple: true },
  ],
  form: [
    { prop: 'lineId', label: '归属层级', type: 'cascade', required: true, span: 24,
      steps: [
        { key: 'factory', label: '工厂', resource: 'factory' },
        { key: 'workshop', label: '车间', resource: 'workshop', parentKey: 'factoryId' },
        { key: 'line', label: '产线', resource: 'line', parentKey: 'workshopId' },
      ] },
    { prop: 'code', label: '工站编码', required: true, span: 12 },
    { prop: 'name', label: '工站名称', required: true, span: 12 },
    { prop: 'processType', label: '工序', type: 'select', dictCode: 'process_type', multiple: true, required: true, span: 12,
      hint: '选项来源：系统管理 → 字典管理 → 工序（可在字典中维护）' },
    { prop: 'status', label: '状态', type: 'select', options: statusOptions, defaultValue: '1', span: 12 },
  ],
}

export const materialConfig: CrudConfig = {
  title: '物料管理', description: '维护成品、关键件、普通件与原材料主数据。', resource: 'material',
  addPerm: 'basic:material:add', editPerm: 'basic:material:edit', deletePerm: 'basic:material:delete',
  columns: [
    { prop: 'code', label: '物料编码', width: 145 },
	{ prop: 'spec', label: '规格型号', width: 300 },
    { prop: 'name', label: '物料名称', minWidth: 300 },   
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
  title: '容器台账', description: '容器实例编码与位置台账，支持标签打印预览。', resource: 'container',
  actionWidth: 180,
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

export const inspectionConfigConfig: CrudConfig = {
  title: '检测配置', description: '为「物料 + 检测项」配置检测参数（最小/最大值、单位、绑定工站），编辑时物料与检测项不可修改。', resource: 'inspectionConfig',
  addPerm: 'basic:inspectionConfig:add', editPerm: 'basic:inspectionConfig:edit', deletePerm: 'basic:inspectionConfig:delete',
  columns: [
    { prop: 'materialId', label: '物料编码', width: 130, type: 'ref', refResource: 'material', refField: 'code' },
    { prop: 'materialName', label: '物料名称', minWidth: 170 },
    { prop: 'checkItem', label: '检测项', width: 120, type: 'options', dictCode: 'check_item' },
    { prop: 'minValue', label: '最小值', width: 100, type: 'num' },
    { prop: 'maxValue', label: '最大值', width: 100, type: 'num' },
    { prop: 'unit', label: '单位', width: 80 },
    { prop: 'processType', label: '绑定工序', width: 120, type: 'options', dictCode: 'process_type' },
    { prop: 'status', label: '状态', width: 85, type: 'status' },
    { prop: 'remark', label: '备注', minWidth: 150 },
  ],
  search: [
    { prop: 'materialId', label: '物料', type: 'select', refResource: 'material' },
    { prop: 'checkItem', label: '检测项', type: 'select', dictCode: 'check_item' },
  ],
  form: [
    { prop: 'materialId', label: '物料', type: 'select', refResource: 'material', labelFormat: '{code} {name}', required: true, span: 12, disabledInEdit: true },
    { prop: 'checkItem', label: '检测项', type: 'select', dictCode: 'check_item', required: true, span: 12, disabledInEdit: true },
    { prop: 'minValue', label: '最小值', type: 'number', span: 12 },
    { prop: 'maxValue', label: '最大值', type: 'number', span: 12 },
    { prop: 'unit', label: '单位', span: 12 },
    { prop: 'processType', label: '绑定工序', type: 'select', dictCode: 'process_type', dictUdf1: '2', required: true, span: 12 },
    { prop: 'status', label: '状态', type: 'select', options: statusOptions, defaultValue: '1', span: 12 },
    { prop: 'remark', label: '备注', span: 24 },
  ],
}

/* ============ 质量 / 设备 / 模具（台账类） ============ */
// 检验标准已改为自定义主子表页面（标准 + 多个检验项目），见 src/views/quality/standard.vue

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
    { prop: 'type', label: '类型', width: 80, type: 'options', options: [{ label: '目录', value: 'M' }, { label: '菜单', value: 'C' }, { label: '按钮', value: 'F' }] },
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
    { prop: 'type', label: '类型', type: 'select', options: [{ label: '目录', value: 'M' }, { label: '菜单', value: 'C' }, { label: '按钮', value: 'F' }], defaultValue: 'C', span: 12 },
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
