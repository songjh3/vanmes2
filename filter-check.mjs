import puppeteer from 'puppeteer-core'

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const BASE = 'http://localhost:5174/#'
const OUT = 'C:/Users/song/WorkBuddy/2026-12-05-10-47-42/mes-demo/'
const ROUTES = [
  '/basic/factory', '/basic/workshop', '/basic/line', '/basic/station',
  '/basic/material', '/basic/container-type', '/basic/container', '/basic/capacity',
  '/assembly/plan', '/assembly/order', '/assembly/barcode', '/assembly/scan',
  '/pre/plan', '/pre/order', '/pre/batch',
  '/quality/standard', '/quality/sampling', '/quality/inspection',
  '/equipment/ledger', '/equipment/rule', '/equipment/maintenance', '/equipment/check',
  '/mold/ledger', '/mold/rule', '/mold/maintenance', '/mold/check',
  '/report/scan', '/report/keypart', '/report/replace',
  '/system/menu', '/system/role', '/system/dept', '/system/user', '/system/dict', '/system/param',
]
const errors = []
const sleep = ms => new Promise(r => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: EDGE, headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})
const page = await browser.newPage()
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message))
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()) })

async function measure() {
  return page.evaluate(() => {
    const bar = document.querySelector('.filter-bar')
    if (!bar) return { skip: true }
    const form = bar.querySelector(':scope > .el-form')
    const items = [...bar.querySelectorAll('.el-form-item')]
    if (items.length < 2) return { skip: true }
    const rects = items.map(el => el.getBoundingClientRect())
    const bottoms = rects.map(r => Math.round(r.bottom))
    const tops = rects.map(r => Math.round(r.top))
    const barRect = bar.getBoundingClientRect()
    const last = items[items.length - 1]
    const btns = [...last.querySelectorAll('.el-button')].map(b => b.textContent.trim())
    return {
      count: items.length,
      bottomSpread: Math.max(...bottoms) - Math.min(...bottoms),
      topSpread: Math.max(...tops) - Math.min(...tops),
      barHeight: Math.round(barRect.height),
      formWrap: form ? getComputedStyle(form).flexWrap : 'N/A',
      lastPosition: getComputedStyle(last).position,
      btnTexts: btns,
      lastRight: Math.round(rects[rects.length - 1].right),
      barRight: Math.round(barRect.right),
      scrollable: form ? form.scrollWidth > form.clientWidth + 1 : false,
    }
  })
}

async function measureWithRetry() {
  let r = await measure()
  // 首页驾驶舱含 3 张 ECharts，首屏渲染较慢；路由刚切换时可能仍读到旧页面 DOM
  if (!r.skip && !r.btnTexts.some(t => t.includes('查询'))) {
    await sleep(500)
    r = await measure()
  }
  return r
}

function verdict(label, r, width) {
  if (r.skip) return null
  const sameLine = r.bottomSpread <= 2 && r.barHeight < 76
  const hasQuery = r.btnTexts.some(t => t.includes('查询'))
  const btnVisible = r.lastRight <= r.barRight + 1
  const nowrap = r.formWrap === 'nowrap'
  const ok = sameLine && hasQuery && btnVisible && nowrap && r.lastPosition === 'sticky'
  console.log(`${ok ? '[PASS]' : '[FAIL]'} ${width}px ${label} — ${r.count}项 底差${r.bottomSpread}px 顶差${r.topSpread}px 高${r.barHeight}px wrap=${r.formWrap} pos=${r.lastPosition} 按钮[${r.btnTexts.join('/')}] 右${r.lastRight}/${r.barRight} 横滚=${r.scrollable}`)
  if (!ok) errors.push(`LAYOUT FAIL ${width}px ${label} (sameLine=${sameLine}, query=${hasQuery}, visible=${btnVisible}, nowrap=${nowrap}, sticky=${r.lastPosition === 'sticky'})`)
  return ok
}

try {
  await page.setViewport({ width: 1440, height: 900 })
  await page.goto(BASE + '/login', { waitUntil: 'networkidle0' })
  await sleep(300)
  await page.click('.submit-btn')
  await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 8000 })
  await sleep(400)

  let checked = 0, skipped = 0
  console.log('=== 1440px 全页面搜索栏检查 ===')
  for (const route of ROUTES) {
    await page.goto(BASE + route, { waitUntil: 'networkidle0' })
    await sleep(220)
    const r = await measureWithRetry()
    if (r.skip) { skipped++; continue }
    checked++
    verdict(route, r, 1440)
  }
  console.log(`\n[INFO] 1440px：检查 ${checked} 个含搜索栏页面，跳过 ${skipped} 个无搜索栏页面`)

  console.log('\n=== 1024px 窄屏检查（字段最多的页面）===')
  await page.setViewport({ width: 1024, height: 900 })
  for (const route of ['/assembly/plan', '/assembly/order', '/quality/inspection', '/report/scan', '/report/keypart', '/equipment/maintenance', '/basic/factory']) {
    await page.goto(BASE + route, { waitUntil: 'networkidle0' })
    await sleep(260)
    const r = await measureWithRetry()
    verdict(route, r, 1024)
  }

  // 代表性截图
  await page.setViewport({ width: 1440, height: 900 })
  for (const [route, file] of [
    ['/assembly/plan', 'filter-assembly-plan.png'],
    ['/quality/inspection', 'filter-inspection.png'],
    ['/report/scan', 'filter-report.png'],
    ['/basic/factory', 'filter-basic.png'],
  ]) {
    await page.goto(BASE + route, { waitUntil: 'networkidle0' })
    await sleep(400)
    await page.screenshot({ path: OUT + file })
  }
  console.log('\n[INFO] 已保存 4 张搜索栏截图')
} catch (e) {
  console.error('FATAL', e)
  errors.push('FATAL: ' + e.message)
} finally {
  await browser.close()
}
console.log('\n--- 错误汇总 ---')
console.log(errors.length ? errors.join('\n') : '无')
process.exit(errors.length ? 1 : 0)
