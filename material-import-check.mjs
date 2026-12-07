import puppeteer from 'puppeteer-core'

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const consoleErrors = []
let pass = 0, fail = 0

const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const page = await browser.newPage()
await page.setViewport({ width: 1600, height: 950 })
page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(`CONSOLE: ${msg.text()}`) })
page.on('pageerror', err => consoleErrors.push(`PAGEERROR: ${err.message}`))
const sleep = ms => new Promise(r => setTimeout(r, ms))
async function check(label, fn) {
  try { const r = await fn(); console.log(`[PASS] ${label}${r ? ' — ' + r : ''}`); pass++ }
  catch (e) { console.log(`[FAIL] ${label} — ${e.message}`); fail++ }
}

try {
  await page.goto('http://localhost:5174/#/login', { waitUntil: 'networkidle0' })
  await page.click('.submit-btn')
  await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 10000 })
  await sleep(700)

  await page.goto('http://localhost:5174/#/basic/material', { waitUntil: 'networkidle0' })
  await sleep(900)

  await check('物料总数 140（原 10 + 导入 130）', async () => {
    const total = await page.evaluate(() => document.querySelector('.pagination-wrap .el-pagination__total')?.textContent.trim() || document.querySelector('.table-toolbar small')?.textContent.trim())
    if (!total || !total.includes('140')) throw new Error('总数异常: ' + total)
    return total
  })
  await check('导入物料可见且类型/单位补全', async () => {
    await page.evaluate(() => {
      const input = document.querySelector('.filter-bar .el-form-item input')
      const setVal = (el, v) => { const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set; setter.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
      setVal(input, '00112100381008')
    })
    await sleep(300)
    await page.evaluate(() => [...document.querySelectorAll('.filter-bar .el-button')].find(b => b.textContent.includes('查询'))?.click())
    await sleep(700)
    const hit = await page.evaluate(() => {
      const target = document.querySelector('.el-table__body tr')
      if (!target) return null
      const cells = [...target.querySelectorAll('td')].map(td => td.textContent.trim())
      return { code: cells[2], name: cells[4], spec: cells[3], unit: cells[5], type: cells[6] }
    })
    if (!hit) throw new Error('搜索未命中导入物料')
    if (!hit.name.includes('Q16ET81')) throw new Error('名称异常: ' + hit.name)
    if (hit.type !== '成品' || hit.unit !== '台') throw new Error('类型/单位未补全: ' + hit.type + '/' + hit.unit)
    return `${hit.code} / ${hit.name.slice(0, 18)}… / ${hit.unit} / ${hit.type}`
  })
  await check('原材料/普通件分类补全', async () => {
    const results = []
    for (const [kw, expectType, expectName] of [['302201012000002', '原材料', '螺栓'], ['302303001000003', '普通件', '防护盖']]) {
      await page.evaluate((k) => {
        const input = document.querySelector('.filter-bar .el-form-item input')
        const setVal = (el, v) => { const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set; setter.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
        setVal(input, k)
      }, kw)
      await sleep(300)
      await page.evaluate(() => [...document.querySelectorAll('.filter-bar .el-button')].find(b => b.textContent.includes('查询'))?.click())
      await sleep(700)
      const row = await page.evaluate(() => document.querySelector('.el-table__body tr')?.textContent.trim() || '')
      if (!row.includes(expectName) || !row.includes(expectType)) throw new Error(`${kw} 分类异常: ${row.slice(0, 60)}`)
      results.push(`${expectName}→${expectType}`)
    }
    return results.join('，')
  })
  await check('导入物料已生成容器容量配置', async () => {
    await page.goto('http://localhost:5174/#/basic/capacity', { waitUntil: 'networkidle0' })
    await sleep(900)
    const total = await page.evaluate(() => document.querySelector('.pagination-wrap .el-pagination__total')?.textContent.trim() || '')
    // 原 10 物料 × 3 容器 = 30；导入 130 × 3 = 390 → 420
    if (!total.includes('420')) throw new Error('容量总数异常: ' + total)
    return total
  })
  await check('计划新建表单物料下拉可检索导入物料', async () => {
    await page.goto('http://localhost:5174/#/assembly/plan', { waitUntil: 'networkidle0' })
    await sleep(800)
    await page.evaluate(() => [...document.querySelectorAll('.filter-bar .el-button')].find(b => b.textContent.includes('新增计划'))?.click())
    await sleep(900)
    await page.evaluate(() => {
      const sel = [...document.querySelectorAll('.el-dialog .el-form-item .el-select')].find(s => s.closest('.el-form-item')?.querySelector('.el-form-item__label')?.textContent.trim() === '物料')
      sel?.querySelector('.el-select__wrapper')?.click()
    })
    await sleep(500)
    const hasImported = await page.evaluate(() => [...document.querySelectorAll('.el-select-dropdown__item')].filter(e => e.offsetParent !== null).some(e => e.textContent.includes('JSQ30-16ET81-K') || e.textContent.includes('Q16ET81')))
    if (!hasImported) throw new Error('物料下拉未包含导入物料')
    return '下拉可检索到导入物料'
  })
} finally {
  console.log(`\n========== 结果：${pass} 通过 / ${fail} 失败 ==========`)
  if (consoleErrors.length) console.log('控制台错误:\n' + consoleErrors.join('\n'))
  else console.log('控制台零错误')
  await browser.close()
  process.exit(fail ? 1 : 0)
}
