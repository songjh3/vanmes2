<template>
  <div class="login-shell">
    <section class="brand-panel">
      <div class="brand-top">
        <div class="logo">
          <span></span><span></span><span></span>
          <strong>MES <em>EXEC</em></strong>
        </div>
        <span class="version-tag">DEMO v1.0</span>
      </div>

      <div class="brand-center">
        <div class="eyebrow"><span class="eyebrow-line"></span> MANUFACTURING EXECUTION SYSTEM</div>
        <h1>让每一次扫码<br />都成为<span>可追溯</span>的生产数据</h1>
        <p>覆盖总装、前工序、质量、设备模具与报表的完整业务闭环演示。从生产计划同步到工单条码打印，从扫码上线到关键件追溯，全流程可跑通。</p>
        <div class="feature-row">
          <div class="feature"><span class="feature-no">01</span><span>计划同步</span></div>
          <div class="feature"><span class="feature-no">02</span><span>条码追溯</span></div>
          <div class="feature"><span class="feature-no">03</span><span>闭环报表</span></div>
        </div>
      </div>

      <div class="brand-bottom">
        <div class="barcode-deco">
          <span v-for="i in 46" :key="i" :style="{ width: (i % 5 === 0 ? 3 : i % 3 === 0 ? 2 : 1) + 'px' }"></span>
        </div>
        <div class="brand-bottom-meta">
          <span>VANWARD ELECTRIC · DIGITAL MANUFACTURING</span>
          <span class="mono">7 BASES / MOCK DATA</span>
        </div>
      </div>
    </section>

    <section class="form-panel">
      <div class="form-inner">
        <div class="form-head">
          <div class="form-eyebrow">SYSTEM ACCESS</div>
          <h2>登录演示系统</h2>
          <p>使用演示账号进入，体验不同角色的菜单权限</p>
        </div>

        <el-form ref="formRef" :model="form" :rules="rules" size="large" @keyup.enter="submit">
          <el-form-item prop="username">
            <div class="field-label">账号</div>
            <el-input v-model="form.username" placeholder="请输入账号" :prefix-icon="User" autocomplete="off" />
          </el-form-item>
          <el-form-item prop="password">
            <div class="field-label">密码</div>
            <el-input v-model="form.password" type="password" placeholder="请输入密码" :prefix-icon="Lock" show-password autocomplete="off" />
          </el-form-item>
          <div class="form-row">
            <el-checkbox v-model="remember">记住账号</el-checkbox>
            <span class="hint">演示环境 · 数据保存在本机</span>
          </div>
          <el-button type="primary" class="submit-btn" :loading="loading" @click="submit">进入系统 <el-icon><ArrowRight /></el-icon></el-button>
        </el-form>

        <div class="demo-accounts">
          <div class="demo-title"><span></span> 演示账号（点击快速填入）</div>
          <div class="account-grid">
            <button v-for="acc in accounts" :key="acc.username" class="account" @click="fill(acc)">
              <strong>{{ acc.username }}</strong>
              <span>{{ acc.label }}</span>
            </button>
          </div>
          <div class="pwd-note">统一密码：<b>123456</b></div>
        </div>
      </div>
      <div class="form-foot">© 2026 MES Demo · 生产收货自动化演示环境 · 仅供演示</div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage, type FormInstance } from 'element-plus'
import { User, Lock, ArrowRight } from '@element-plus/icons-vue'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const formRef = ref<FormInstance>()
const loading = ref(false)
const remember = ref(true)
const form = reactive({ username: 'admin', password: '123456' })
const rules = {
  username: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}
const accounts = [
  { username: 'admin', label: '超级管理员' },
  { username: 'zhangqi', label: '生产主管' },
  { username: 'liying', label: '质量工程师' },
  { username: 'wanggang', label: '产线操作工' },
]

function fill(acc: { username: string }) {
  form.username = acc.username
  form.password = '123456'
}

async function submit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  loading.value = true
  try {
    await auth.login(form.username, form.password)
    ElMessage.success(`欢迎回来，${auth.user?.realName}`)
    const redirect = (route.query.redirect as string) || '/dashboard'
    router.replace(redirect)
  } catch (e: any) {
    ElMessage.error(e.message || '登录失败')
  } finally { loading.value = false }
}

onMounted(() => {
  const saved = localStorage.getItem('mes-demo-last-user')
  if (saved) form.username = saved
})
</script>

<style scoped>
.login-shell { min-height: 100dvh; display: grid; grid-template-columns: minmax(420px, 1.08fr) minmax(420px, 0.92fr); background: #fff; }
.brand-panel { position: relative; overflow: hidden; display: flex; flex-direction: column; justify-content: space-between; padding: 36px 48px 30px; background: linear-gradient(155deg, #0e1e28 0%, #142c36 48%, #0d3b3d 100%); color: #fff; }
.brand-panel::before {
  content: ''; position: absolute; inset: 0; opacity: 0.5; pointer-events: none;
  background-image: linear-gradient(rgba(255,255,255,0.032) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.032) 1px, transparent 1px);
  background-size: 46px 46px;
  mask-image: linear-gradient(120deg, transparent 5%, #000 70%);
}
.brand-panel::after { content: ''; position: absolute; width: 360px; height: 360px; right: -170px; top: 30%; border: 1px solid rgba(123,194,187,0.18); border-radius: 50%; box-shadow: 0 0 0 60px rgba(123,194,187,0.035), 0 0 0 120px rgba(123,194,187,0.02); }
.brand-top, .brand-center, .brand-bottom { position: relative; z-index: 1; }
.brand-top { display: flex; align-items: center; justify-content: space-between; }
.logo { display: flex; align-items: center; gap: 5px; }
.logo span { width: 4px; border-radius: 1px; background: var(--accent-500); }
.logo span:nth-child(1) { height: 13px; opacity: 0.75; }
.logo span:nth-child(2) { height: 24px; }
.logo span:nth-child(3) { height: 17px; background: var(--brand-300); }
.logo strong { margin-left: 10px; font-family: var(--font-display); font-size: 19px; letter-spacing: 0.09em; }
.logo em { color: var(--brand-300); font-style: normal; font-weight: 400; }
.version-tag { font-family: var(--font-mono); font-size: 10px; letter-spacing: 0.08em; color: #8fb3b1; border: 1px solid rgba(143,179,177,0.35); padding: 4px 8px; border-radius: 2px; }
.brand-center { max-width: 540px; }
.eyebrow { display: flex; align-items: center; gap: 10px; font-family: var(--font-mono); font-size: 10px; letter-spacing: 0.16em; color: #79b4b0; margin-bottom: 22px; }
.eyebrow-line { width: 28px; height: 1px; background: var(--accent-500); }
.brand-center h1 { font-size: clamp(30px, 3.4vw, 48px); line-height: 1.22; font-weight: 650; letter-spacing: -0.02em; }
.brand-center h1 span { color: #f3a874; }
.brand-center p { margin: 20px 0 30px; color: #a4bec9; font-size: 13.5px; line-height: 1.9; max-width: 470px; }
.feature-row { display: flex; gap: 28px; }
.feature { display: flex; align-items: baseline; gap: 8px; font-size: 12px; color: #d7e5e9; }
.feature-no { font-family: var(--font-mono); color: var(--accent-500); font-size: 11px; }
.brand-bottom { display: flex; flex-direction: column; gap: 14px; }
.barcode-deco { display: flex; align-items: flex-end; gap: 3px; height: 34px; opacity: 0.42; }
.barcode-deco span { display: block; height: 100%; background: #9fc9c5; }
.brand-bottom-meta { display: flex; justify-content: space-between; font-family: var(--font-mono); font-size: 9.5px; letter-spacing: 0.06em; color: #72949f; }
.form-panel { display: flex; flex-direction: column; justify-content: center; align-items: center; padding: 40px 32px 24px; position: relative; }
.form-inner { width: min(100%, 380px); }
.form-eyebrow { font-family: var(--font-mono); font-size: 10px; letter-spacing: 0.16em; color: var(--brand-600); margin-bottom: 8px; }
.form-head h2 { font-size: 27px; color: var(--steel-900); }
.form-head p { margin: 8px 0 28px; color: var(--steel-500); font-size: 12.5px; }
.field-label { font-size: 12px; font-weight: 600; color: var(--steel-700); margin-bottom: 7px; }
.form-panel :deep(.el-input__wrapper) { box-shadow: none; border: 1px solid var(--steel-200); border-radius: var(--r-sm); padding: 10px 12px; background: var(--steel-50); transition: all var(--t-fast); }
.form-panel :deep(.el-input__wrapper.is-focus) { background: #fff; border-color: var(--brand-500); box-shadow: 0 0 0 3px var(--brand-100); }
.form-panel :deep(.el-form-item) { margin-bottom: 20px; }
.form-row { display: flex; justify-content: space-between; align-items: center; font-size: 11.5px; color: var(--steel-500); margin-bottom: 6px; }
.hint { color: var(--steel-400); }
.submit-btn { width: 100%; height: 44px; margin-top: 12px; font-size: 14px; letter-spacing: 0.04em; }
.demo-accounts { margin-top: 32px; border-top: 1px solid var(--steel-200); padding-top: 20px; }
.demo-title { display: flex; align-items: center; gap: 7px; font-size: 11px; color: var(--steel-500); margin-bottom: 12px; }
.demo-title span { width: 6px; height: 6px; border-radius: 50%; background: var(--accent-500); }
.account-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.account { text-align: left; border: 1px solid var(--steel-200); background: #fff; border-radius: var(--r-sm); padding: 9px 11px; cursor: pointer; transition: all var(--t-fast); }
.account:hover { border-color: var(--brand-400); background: var(--brand-50); transform: translateY(-1px); }
.account strong { display: block; font-family: var(--font-mono); font-size: 11.5px; color: var(--steel-800); }
.account span { display: block; font-size: 10px; color: var(--steel-500); margin-top: 2px; }
.pwd-note { margin-top: 12px; font-size: 11px; color: var(--steel-500); text-align: center; }
.pwd-note b { color: var(--accent-600); font-family: var(--font-mono); }
.form-foot { position: absolute; bottom: 16px; font-size: 10px; color: var(--steel-400); text-align: center; }
@media (max-width: 900px) { .login-shell { grid-template-columns: 1fr; } .brand-panel { display: none; } }
</style>
