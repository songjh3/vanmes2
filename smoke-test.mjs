import puppeteer from 'puppeteer-core'

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const BASE = 'http://localhost:5174/#'
const errors = []
const logs = []

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})

const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900 })
page.on('console', msg => {
  if (msg.type() === 'error') errors.push(`CONSOLE: ${msg.text()}`)
  else logs.push(`${msg.type()}: ${msg.text()}`)
})
page.on('pageerror', err => errors.push(`PAGEERROR: ${err.message}`))

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)) }
async function check(label, fn) {
  try {
    const result = await fn()
    console.log(`[PASS] ${label}${result ? ' — ' + result : ''}`)
  } catch (e) {
    console.log(`[FAIL] ${label} — ${e.message}`)
    errors.push(`CHECK FAIL: ${label}: ${e.message}`)
  }
}

try {
  // 1. 登录页
  await page.goto(BASE + '/login', { waitUntil: 'networkidle0' })
  await sleep(400)
  await check('登录页渲染', async () => {
    const h = await page.$eval('.form-head h2', el => el.textContent)
    if (!h?.includes('登录')) throw new Error('登录标题缺失')
    return h
  })
  await check('演示账号按钮存在', async () => {
    const n = await page.$$eval('.account', els => els.length)
    if (n < 4) throw new Error(`只有 ${n} 个账号`)
    return `${n} 个演示账号`
  })

  // 2. 登录 admin
  await page.click('.submit-btn')
  await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 8000 })
  await sleep(600)
  await check('登录跳转仪表盘', async () => page.url())
  await check('动态菜单渲染', async () => {
    const n = await page.$$eval('.el-menu-item, .el-sub-menu__title', els => els.length)
    if (n < 10) throw new Error(`菜单项过少: ${n}`)
    return `${n} 个菜单节点`
  })
  await check('仪表盘指标卡', async () => {
    const n = await page.$$eval('.metric', els => els.length)
    if (n < 5) throw new Error(`指标卡过少: ${n}`)
    return `${n} 张`
  })
  await check('ECharts 图表渲染', async () => {
    const n = await page.$$eval('.chart-box canvas', els => els.length)
    if (n < 2) throw new Error(`图表 canvas 数量: ${n}`)
    return `${n} 个图表`
  })

  // 3. 基础数据 - 物料容器容量
  await page.goto(BASE + '/basic/capacity', { waitUntil: 'networkidle0' })
  await sleep(1000)
  await check('物料容器容量页面', async () => {
    const n = await page.$$eval('.el-table__body tr', els => els.length)
    if (!n) throw new Error('表格无数据')
    return `${n} 行`
  })

  // 4. 生产计划 + ERP 同步
  await page.goto(BASE + '/assembly/plan', { waitUntil: 'networkidle0' })
  await sleep(500)
  await check('生产计划页面', async () => {
    const n = await page.$$eval('.el-table__body tr', els => els.length)
    if (!n) throw new Error('表格无数据')
    return `${n} 行`
  })

  // 5. 条码打印预览
  await page.goto(BASE + '/assembly/barcode', { waitUntil: 'networkidle0' })
  await sleep(500)
  await check('条码列表渲染', async () => {
    const n = await page.$$eval('.el-table__body tr', els => els.length)
    if (!n) throw new Error('条码表格无数据')
    return `${n} 行`
  })
  await check('JsBarcode SVG 生成', async () => {
    // 点击第一行的"预览"
    const buttons = await page.$$('.el-table__body tr .el-button')
    let clicked = false
    for (const b of buttons) {
      const t = await b.evaluate(el => el.textContent)
      if (t?.includes('预览')) { await b.evaluate(el => el.click()); clicked = true; break }
    }
    if (!clicked) throw new Error('未找到预览按钮')
    await sleep(900)
    const svgCount = await page.$$eval('.label-barcode svg', els => els.length)
    const paths = await page.$$eval('.label-barcode svg rect, .label-barcode svg path', els => els.length)
    if (!svgCount) throw new Error('未生成条码 SVG')
    if (!paths) throw new Error('条码 SVG 无内容')
    return `${svgCount} 个条码 / ${paths} 条图形`
  })

  // 6. 报表 CSV 导出按钮
  await page.goto(BASE + '/report/scan', { waitUntil: 'networkidle0' })
  await sleep(500)
  await check('扫码报表页面', async () => {
    const n = await page.$$eval('.el-table__body tr', els => els.length)
    if (!n) throw new Error('报表无数据')
    return `${n} 行`
  })

  // 7. 角色权限页面
  await page.goto(BASE + '/system/role', { waitUntil: 'networkidle0' })
  await sleep(500)
  await check('角色权限树', async () => {
    const n = await page.$$eval('.el-tree-node', els => els.length)
    if (!n) throw new Error('权限树为空')
    return `${n} 个节点`
  })

  // 8. 截图
  await page.goto(BASE + '/dashboard', { waitUntil: 'networkidle0' })
  await sleep(800)
  await page.screenshot({ path: 'C:/Users/song/WorkBuddy/2026-12-05-10-47-42/mes-demo/smoke-dashboard.png' })
  console.log('[INFO] 截图已保存 smoke-dashboard.png')

  console.log('\n--- 控制台错误 ---')
  console.log(errors.length ? errors.join('\n') : '无')
} catch (e) {
  console.error('FATAL', e)
  errors.push(`FATAL: ${e.message}`)
} finally {
  await browser.close()
}
process.exit(errors.length ? 1 : 0)
