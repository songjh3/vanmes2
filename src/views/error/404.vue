<template>
  <div class="not-found">
    <div class="code">404 <span>/</span> NO ROUTE</div>
    <h2>页面不存在或未授权</h2>
    <p>当前账号的角色可能没有该菜单权限，或路由已被移除。</p>
    <el-button type="primary" @click="$router.push('/dashboard')">返回首页</el-button>
  </div>
</template>

<style scoped>
.not-found { height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; background: var(--steel-50); }
.code { font-family: var(--font-display); font-size: 64px; font-weight: 700; color: var(--steel-800); letter-spacing: -0.03em; }
.code span { color: var(--accent-500); font-weight: 300; }
h2 { font-size: 20px; color: var(--steel-700); }
p { color: var(--steel-500); font-size: 13px; margin: 0 0 10px; }
</style>
