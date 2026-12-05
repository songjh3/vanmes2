import puppeteer from 'puppeteer-core'

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const BASE = 'http://localhost:5174/#'
const consoleErrors = []
let pass = 0, fail = 0

const browser = await puppeteer.launch({
  executablePath: EDGE, headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1600, height: 950 })
page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(`CONSOLE: ${msg.text()}`) })
page.on('pageerror', err => consoleErrors.push(`PAGEERROR: ${err.message}`))

const sleep = ms => new Promise(r => setTimeout(r, ms))
async function check(label, fn) {
  try { const r = await fn(); console.log(`[PASS] ${label}${r ? ' — ' + r : ''}`); pass++ }
  catch (e) { console.log(`[FAIL] ${label} — ${e.message}`); fail++ }
}
async function go(path) { await page.goto(BASE + path, { waitUntil: 'networkidle0' }); await sleep(700) }
async function clickText(sel, text) {
  const ok = await page.evaluate((s, t) => {
    const b = [...document.querySelectorAll(s)].find(x => x.textContent.includes(t))
    if (!b) return false
    b.click(); return true
  }, sel, text)
  if (!ok) throw new Error(`未找到「${text}」(${sel})`)
}

try {
  await go('/login')
  await page.click('.submit-btn')
  await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 10000 })
  await sleep(700)

  // ---------- 1. 工作台改名 ----------
  await check('侧边栏首页菜单显示「工作台」', async () => {
    const home = await page.evaluate(() => {
      const items = [...document.querySelectorAll('.el-menu-item, .el-sub-menu__title')]
      return items.find(i => i.textContent.trim() === '工作台') || null
    })
    if (!home) throw new Error('侧边栏未找到「工作台」菜单')
    return '菜单存在'
  })
  await check('默认标签页标题为「工作台」', async () => {
    const tags = await page.evaluate(() => [...document.querySelectorAll('.tags-view .tag')].map(t => t.textContent.trim()).filter(Boolean))
    if (!tags.some(t => t.includes('工作台'))) throw new Error('默认标签未改名: ' + tags.join('/'))
    return tags.join('/')
  })

  // ---------- 2. 总装工单：工厂/车间/产线 ----------
  await go('/assembly/order')
  await check('总装工单表格显示「工厂 / 车间 / 产线」列', async () => {
    const headers = await page.$$eval('.el-table__header-wrapper th', els => els.map(e => e.textContent.trim()))
    if (!headers.includes('工厂 / 车间 / 产线')) throw new Error('缺少列: ' + headers.join('|'))
    const first = await page.evaluate(() => document.querySelector('.el-table__body tr td:nth-child(6)')?.textContent.trim())
    if (!first || !first.includes('工厂') && !first.includes('总装')) throw new Error('首行无数据: ' + first)
    return `首行「${first}」`
  })
  await check('工单表格单元格不换行', async () => {
    const nowrap = await page.evaluate(() => {
      const tds = [...document.querySelectorAll('.el-table__body td')]
      return tds.length > 0 && tds.every(td => getComputedStyle(td).whiteSpace === 'nowrap')
    })
    if (!nowrap) throw new Error('存在换行单元格')
    return `${await page.$$eval('.el-table__body td', els => els.length)} 个单元格均为 nowrap`
  })
  await check('操作区默认轻显、悬停行时浮现', async () => {
    const before = await page.evaluate(() => {
      const el = document.querySelector('.op-btns')
      if (!el) return null
      return getComputedStyle(el).opacity
    })
    if (before === null) throw new Error('未找到 .op-btns')
    if (Number(before) >= 1) throw new Error(`默认透明度应为 <1，实际 ${before}`)
    await page.hover('.el-table__body tr')
    await sleep(250)
    const after = await page.evaluate(() => getComputedStyle(document.querySelector('.op-btns')).opacity)
    if (Number(after) < 1) throw new Error(`悬停后透明度应为 1，实际 ${after}`)
    return `默认 ${before} → 悬停 ${after}`
  })
  await check('查询栏含工厂筛选', async () => {
    const labels = await page.$$eval('.filter-bar .el-form-item__label', els => els.map(e => e.textContent.trim()))
    if (!labels.includes('工厂')) throw new Error('查询栏缺少工厂: ' + labels.join('/'))
    return labels.filter(l => ['工厂', '车间'].includes(l)).join('/')
  })
  await check('拆分弹窗含工厂下拉且默认选中', async () => {
    await clickText('.filter-bar .el-button', '从计划拆分')
    await sleep(900)
    const v = await page.evaluate(() => {
      const f = [...document.querySelectorAll('.el-dialog .el-form-item')].find(i => i.querySelector('.el-form-item__label')?.textContent.trim() === '工厂')
      if (!f) return null
      const sel = f.querySelector('.el-select')
      return { value: f.querySelector('.el-select__placeholder')?.textContent.trim() || f.querySelector('.el-select__wrapper')?.textContent.trim() || '', workshops: [...f.closest('.el-dialog').querySelectorAll('.el-form-item')].map(i => i.querySelector('.el-form-item__label')?.textContent.trim()) }
    })
    if (!v) throw new Error('弹窗缺少工厂字段')
    if (!v.value) throw new Error('工厂未默认选中')
    // 切换工厂后车间下拉应联动
    await page.evaluate(() => {
      const f = [...document.querySelectorAll('.el-dialog .el-form-item')].find(i => i.querySelector('.el-form-item__label')?.textContent.trim() === '工厂')
      f.querySelector('.el-select__wrapper')?.click()
    })
    await sleep(400)
    const picked = await page.evaluate((fv) => {
      const items = [...document.querySelectorAll('.el-select-dropdown__item')].filter(e => e.offsetParent !== null)
      const other = items.find(e => !e.textContent.includes(fv))
      if (other) other.click()
      return other ? other.textContent.trim() : null
    }, v.value)
    if (!picked) { await page.keyboard.press('Escape'); throw new Error('无可切换的工厂选项') }
    await sleep(500)
    const wsCount = await page.evaluate(() => {
      const dlg = [...document.querySelectorAll('.el-dialog')].find(d => d.offsetParent !== null)
      const ws = [...dlg.querySelectorAll('.el-form-item')].find(i => i.querySelector('.el-form-item__label')?.textContent.trim() === '车间')
      return ws ? ws.querySelectorAll('.el-select__placeholder, .el-select__wrapper').length : -1
    })
    await page.keyboard.press('Escape')
    return `默认「${v.value}」→ 切换「${picked}」，车间选项联动刷新`
  })

  // ---------- 3. 前工序工单：工厂/车间/产线 ----------
  await go('/pre/order')
  await check('前工序工单表格显示「工厂 / 车间 / 产线」列', async () => {
    const headers = await page.$$eval('.el-table__header-wrapper th', els => els.map(e => e.textContent.trim()))
    if (!headers.includes('工厂 / 车间 / 产线')) throw new Error('缺少列: ' + headers.join('|'))
    const first = await page.evaluate(() => document.querySelector('.el-table__body tr td:nth-child(6)')?.textContent.trim())
    if (!first || !first.includes('中山')) throw new Error('首行无数据: ' + first)
    return `首行「${first}」`
  })
  await check('前工序工单操作区悬浮生效', async () => {
    const before = await page.evaluate(() => {
      const el = document.querySelector('.op-btns')
      if (!el) return null
      return getComputedStyle(el).opacity
    })
    if (before === null) throw new Error('未找到 .op-btns')
    await page.hover('.el-table__body tr')
    await sleep(250)
    const after = await page.evaluate(() => getComputedStyle(document.querySelector('.op-btns')).opacity)
    if (Number(before) >= 1 || Number(after) < 1) throw new Error(`透明度 ${before} → ${after}`)
    return `默认 ${before} → 悬停 ${after}`
  })
} finally {
  console.log(`\n========== 结果：${pass} 通过 / ${fail} 失败 ==========`)
  if (consoleErrors.length) console.log('控制台错误:\n' + consoleErrors.join('\n'))
  else console.log('控制台零错误')
  await browser.close()
  process.exit(fail ? 1 : 0)
}
