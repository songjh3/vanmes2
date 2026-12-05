import puppeteer from 'puppeteer-core'

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const BASE = 'http://localhost:5174/#'
const OUT = 'C:/Users/song/WorkBuddy/2026-12-05-10-47-42/mes-demo/'
const sleep = ms => new Promise(r => setTimeout(r, ms))

const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900 })
await page.goto(BASE + '/login', { waitUntil: 'networkidle0' })
await sleep(300)
await page.click('.submit-btn')
await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 8000 })
await sleep(350)

const measure = () => page.evaluate(() => {
  const bar = document.querySelector('.sidebar')
  const btn = document.querySelector('.collapse-btn')
  const brand = document.querySelector('.brand')
  const r = e => { const b = e.getBoundingClientRect(); return { left: Math.round(b.left), right: Math.round(b.right), top: Math.round(b.top), w: Math.round(b.width) } }
  const br = bar.getBoundingClientRect()
  const bt = btn.getBoundingClientRect()
  return {
    collapsed: document.querySelector('.app-shell').classList.contains('is-collapsed'),
    sidebar: r(bar), btn: r(btn), brand: r(brand),
    overflowRight: Math.round(bt.right - br.right),
    overflowLeft: Math.round(br.left - bt.left),
  }
})

console.log('=== 折叠按钮边界 ===')
console.log('展开态：', JSON.stringify(await measure()))
await page.evaluate(() => document.querySelector('.collapse-btn').click())
await sleep(500)
const collapsed = await measure()
console.log('折叠态：', JSON.stringify(collapsed))
console.log(collapsed.overflowRight > 1 ? '[BUG] 折叠按钮超出侧边栏右边界 ' + collapsed.overflowRight + 'px' : '[OK] 未超出')
await page.screenshot({ path: OUT + 'diag-collapsed.png' })

console.log('\n=== 刷新子页面 ===')
for (const route of ['/assembly/plan', '/system/user', '/report/scan', '/quality/inspection']) {
  await page.goto(BASE + route, { waitUntil: 'networkidle0' })
  await sleep(300)
  await page.reload({ waitUntil: 'networkidle0' })
  await sleep(450)
  const r = await page.evaluate(() => ({
    hash: location.hash,
    title: document.querySelector('.page-title')?.textContent.trim() || '(无标题)',
    is404: document.body.innerText.includes('404') || document.body.innerText.includes('页面不存在'),
    hasTable: !!document.querySelector('.el-table'),
  }))
  console.log(`${route} → hash=${r.hash} title=${r.title} 404=${r.is404} 表格=${r.hasTable}`)
}

console.log('\n=== 刷新边界 ===')
await page.goto(BASE + '/no-such-page', { waitUntil: 'networkidle0' })
await sleep(350)
let b = await page.evaluate(() => ({ hash: location.hash, is404: document.body.innerText.includes('404') || document.body.innerText.includes('页面不存在') }))
console.log(`未知路径 → hash=${b.hash} 404=${b.is404}`)

await page.goto(BASE + '/assembly/plan', { waitUntil: 'networkidle0' })
await sleep(350)
b = await page.evaluate(() => ({ hash: location.hash, title: document.querySelector('.page-title')?.textContent.trim(), hasTable: !!document.querySelector('.el-table') }))
console.log(`首页→业务页 → hash=${b.hash} title=${b.title} 表格=${b.hasTable}`)

await page.evaluate(() => { localStorage.removeItem('mes-demo-token'); localStorage.removeItem('mes-demo-user') })
await page.goto(BASE + '/system/user', { waitUntil: 'networkidle0' })
await page.reload({ waitUntil: 'networkidle0' })
await sleep(400)
b = await page.evaluate(() => ({ hash: location.hash, hasLogin: !!document.querySelector('.submit-btn') }))
console.log(`未登录刷新子页面 → hash=${b.hash} 登录页=${b.hasLogin}`)
await page.click('.submit-btn')
await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 8000 })
await sleep(300)
console.log(`未登录刷新后登录 → hash=${await page.evaluate(() => location.hash)}`)
await browser.close()
