import puppeteer from 'puppeteer-core'

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const BASE = 'http://localhost:5174/#'
const OUT = 'C:/Users/song/WorkBuddy/2026-12-05-10-47-42/mes-demo/'
const sleep = ms => new Promise(r => setTimeout(r, ms))

let pass = 0, fail = 0
const ok = (m, extra = '') => { pass++; console.log('  [OK] ' + m + (extra ? '  ' + extra : '')) }
const bad = (m, extra = '') => { fail++; console.log('  [FAIL] ' + m + (extra ? '  ' + extra : '')) }
const must = (c, m, extra = '') => c ? ok(m, extra) : bad(m, extra)

const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900 })
const errors = []
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', e => errors.push(String(e)))

await page.goto(BASE + '/login', { waitUntil: 'networkidle0' })
await sleep(300)
await page.click('.submit-btn')
await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 8000 })
await sleep(400)

console.log('=== 展开态：侧栏栏目已移除 ===')
const expanded = await page.evaluate(() => {
  const bar = document.querySelector('.sidebar')
  const brand = document.querySelector('.brand')
  const firstItem = document.querySelector('.menu-scroll .el-menu-item, .menu-scroll .el-sub-menu__title')
  const brandBox = brand.getBoundingClientRect()
  const itemBox = firstItem?.getBoundingClientRect()
  return {
    chip: !!document.querySelector('.factory-chip'),
    chipDot: !!document.querySelector('.chip-dot'),
    chipTag: !!document.querySelector('.chip-tag'),
    sidebarText: bar.textContent.replace(/\s+/g, ' ').trim(),
    menuItems: document.querySelectorAll('.menu-scroll .el-menu-item').length,
    subMenus: document.querySelectorAll('.menu-scroll .el-sub-menu').length,
    firstItemTop: itemBox ? Math.round(itemBox.top) : -1,
    brandBottom: Math.round(brandBox.bottom),
    gap: itemBox ? Math.round(itemBox.top - brandBox.bottom) : -1,
  }
})
must(!expanded.chip && !expanded.chipDot && !expanded.chipTag, 'factory-chip / chip-dot / chip-tag DOM 已移除')
must(!expanded.sidebarText.includes('顺德总部工厂'), '侧栏不再显示「顺德总部工厂」')
must(!expanded.sidebarText.includes('在线'), '侧栏不再显示「在线」')
must(expanded.menuItems > 0 && expanded.subMenus > 0, '菜单正常渲染', `菜单项=${expanded.menuItems} 分组=${expanded.subMenus}`)
must(expanded.gap >= 0 && expanded.gap < 30, '品牌区与首个菜单间距合理（无异常留白）', `gap=${expanded.gap}px`)
console.log('  侧栏文本：', expanded.sidebarText.slice(0, 160))
await page.screenshot({ path: OUT + 'sidebar-expanded.png' })

console.log('\n=== 折叠态：按钮边界回归 ===')
await page.evaluate(() => document.querySelector('.collapse-btn').click())
await sleep(520)
const collapsed = await page.evaluate(() => {
  const bar = document.querySelector('.sidebar').getBoundingClientRect()
  const btn = document.querySelector('.collapse-btn').getBoundingClientRect()
  return {
    isCollapsed: document.querySelector('.app-shell').classList.contains('is-collapsed'),
    sidebarRight: Math.round(bar.right), btnRight: Math.round(btn.right),
    overflow: Math.round(btn.right - bar.right),
    chipVisible: !!(document.querySelector('.factory-chip') && document.querySelector('.factory-chip').offsetParent !== null),
  }
})
must(collapsed.isCollapsed, '折叠状态生效')
must(collapsed.overflow <= 1, '折叠按钮未越出侧栏右边界', `btn=${collapsed.btnRight} / sidebar=${collapsed.sidebarRight}`)
must(!collapsed.chipVisible, '折叠态也不存在厂区状态卡片')
await page.screenshot({ path: OUT + 'sidebar-collapsed.png' })

console.log('\n=== 控制台 ===')
must(errors.length === 0, '控制台零错误', errors.length ? errors.slice(0, 3).join(' | ') : '')

console.log(`\n结果：${pass} 通过 / ${fail} 失败`)
await browser.close()
process.exit(fail ? 1 : 0)
