<template>
  <CrudPage :config="inspectionConfigConfig">
    <template #notice>
      <div class="notice-bar">
        <el-icon class="mt-3"><InfoFilled /></el-icon>
        <div>
          <b>检测配置</b>：为「物料 + 检测项」配置检测参数（最小值/最大值/单位/绑定工站）。
          新增时下拉选择物料与检测项，编辑时物料与检测项不可修改。
          检测项选项来源：系统管理 → 字典管理 → 检测项名称。
        </div>
      </div>
    </template>
  </CrudPage>
</template>

<script setup lang="ts">
import CrudPage from '@/components/CrudPage.vue'
import { inspectionConfigConfig } from '@/config/crudConfigs'
import { InfoFilled } from '@element-plus/icons-vue'
</script>
