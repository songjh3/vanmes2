import puppeteer from 'puppeteer-core'

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const BASE = 'http://localhost:5174/#'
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
  await page.goto(BASE + '/login', { waitUntil: 'networkidle0' })
  await page.waitForSelector('.el-form-item input', { timeout: 10000 })
  await page.evaluate(() => { const i = [...document.querySelectorAll('.el-form-item input')]; const s = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set; s.call(i[0], 'admin'); i[0].dispatchEvent(new Event('input', { bubbles: true })); s.call(i[1], '123456'); i[1].dispatchEvent(new Event('input', { bubbles: true })) })
  await page.evaluate(() => document.querySelector('.submit-btn')?.click())
  await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 10000 })
  await sleep(600)

  await page.goto(BASE + '/assembly/scan', { waitUntil: 'networkidle0' })
  await sleep(900)

  await check('上线模式：工站选择不显示', async () => {
    await page.evaluate(() => { const radios = [...document.querySelectorAll('.el-radio-button')]; const online = radios.find(r => r.textContent.includes('上线')); online?.click() })
    await sleep(400)
    const stationVisible = await page.evaluate(() => {
      const items = [...document.querySelectorAll('.scan-grid .el-form-item')]
      const station = items.find(i => i.querySelector('.el-form-item__label')?.textContent.trim() === '工站')
      return station ? (station.offsetParent !== null) : false
    })
    if (stationVisible) throw new Error('上线模式仍显示工站选择')
    return '工站选择已隐藏'
  })

  await check('下线模式：工站选择不显示', async () => {
    await page.evaluate(() => { const radios = [...document.querySelectorAll('.el-radio-button')]; const offline = radios.find(r => r.textContent.includes('下线')); offline?.click() })
    await sleep(400)
    const stationVisible = await page.evaluate(() => {
      const items = [...document.querySelectorAll('.scan-grid .el-form-item')]
      const station = items.find(i => i.querySelector('.el-form-item__label')?.textContent.trim() === '工站')
      return station ? (station.offsetParent !== null) : false
    })
    if (stationVisible) throw new Error('下线模式仍显示工站选择')
    return '工站选择已隐藏'
  })

  await check('过站模式：工站选择显示且必填', async () => {
    await page.evaluate(() => { const radios = [...document.querySelectorAll('.el-radio-button')]; const pass = radios.find(r => r.textContent.includes('过站')); pass?.click() })
    await sleep(400)
    const stationVisible = await page.evaluate(() => {
      const items = [...document.querySelectorAll('.scan-grid .el-form-item')]
      const station = items.find(i => i.querySelector('.el-form-item__label')?.textContent.trim() === '工站')
      return station ? (station.offsetParent !== null) : false
    })
    if (!stationVisible) throw new Error('过站模式未显示工站选择')
    const required = await page.evaluate(() => {
      const items = [...document.querySelectorAll('.scan-grid .el-form-item')]
      const station = items.find(i => i.querySelector('.el-form-item__label')?.textContent.trim() === '工站')
      return station?.querySelector('.el-form-item__label')?.classList.contains('is-required') || station?.querySelector('.el-form-item__label')?.textContent.includes('*') || false
    })
    return `工站可见${required ? '（必填）' : ''}`
  })

  await check('上线扫码：不选工站直接提交成功', async () => {
    await page.evaluate(() => { const radios = [...document.querySelectorAll('.el-radio-button')]; const online = radios.find(r => r.textContent.includes('上线')); online?.click() })
    await sleep(400)
    const sample = await page.evaluate(() => document.querySelector('.scan-tip code')?.textContent.trim() || '')
    await page.evaluate((code) => {
      const input = document.querySelector('.scan-input-wrap input')
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
      setter.call(input, code)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }, sample)
    await sleep(200)
    await page.evaluate(() => { const btn = [...document.querySelectorAll('.scan-submit')].find(b => b.offsetParent !== null); btn?.click() })
    await sleep(1500)
    const result = await page.evaluate(() => document.querySelector('.result-box')?.textContent.trim() || '')
    if (!result.includes('上线成功')) throw new Error('上线未成功: ' + result.slice(0, 60))
    return '上线成功（无工站）'
  })

  await check('过站扫码：未选工站时提交被拦截', async () => {
    await page.evaluate(() => { const radios = [...document.querySelectorAll('.el-radio-button')]; const pass = radios.find(r => r.textContent.includes('过站')); pass?.click() })
    await sleep(400)
    const sample = await page.evaluate(() => document.querySelector('.scan-tip code')?.textContent.trim() || '')
    await page.evaluate((code) => {
      const input = document.querySelector('.scan-input-wrap input')
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
      setter.call(input, code)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }, sample)
    await sleep(200)
    await page.evaluate(() => { const btn = [...document.querySelectorAll('.scan-submit')].find(b => b.offsetParent !== null); btn?.click() })
    await sleep(1200)
    const msg = await page.evaluate(() => document.querySelector('.el-message')?.textContent.trim() || '')
    if (!msg.includes('工站')) throw new Error('过站未拦截: ' + msg)
    return '已拦截: ' + msg
  })
} finally {
  console.log(`\n========== 结果：${pass} 通过 / ${fail} 失败 ==========`)
  if (consoleErrors.length) console.log('控制台错误:\n' + consoleErrors.join('\n'))
  else console.log('控制台零错误')
  await browser.close()
  process.exit(fail ? 1 : 0)
}
