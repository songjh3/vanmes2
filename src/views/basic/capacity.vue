<template>
  <CrudPage :config="capacityConfig">
    <template #notice>
      <div class="notice-bar">
        <el-icon class="mt-3"><InfoFilled /></el-icon>
        <div>
          <b>容量校验规则</b>：扫码上线与批次创建时，系统按「物料 + 容器类型」查找可存数量进行超量校验。
          校验开关由「系统管理 → 控制参数 → 容器超量校验」控制。当前配置共 {{ total }} 条组合。
        </div>
      </div>
    </template>
  </CrudPage>
</template>
<script setup lang="ts">
import { ref, onMounted } from 'vue'
import CrudPage from '@/components/CrudPage.vue'
import { capacityConfig } from '@/config/crudConfigs'
import { all } from '@/api'
import { InfoFilled } from '@element-plus/icons-vue'

const total = ref(0)
onMounted(async () => {
  const res = await all('capacity')
  total.value = res.data.length
})
</script>
