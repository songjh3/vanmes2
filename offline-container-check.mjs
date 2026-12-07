import puppeteer from 'puppeteer-core'

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const BASE = 'http://localhost:5174/#'
const results = []
const sleep = ms => new Promise(r => setTimeout(r, ms))
function check(name, cond, detail = '') {
  results.push({ name, pass: !!cond, detail })
  console.log(`${cond ? '✅' : '❌'} ${name}${detail ? ' — ' + detail : ''}`)
}

const browser = await puppeteer.launch({
  executablePath: EDGE, headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900 })
const errors = []
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })

// Load app first to generate seed data
await page.goto(`${BASE}/login`, { waitUntil: 'networkidle0' })
await page.waitForSelector('.el-form-item input', { timeout: 10000 })
await sleep(500)

// Set OFFLINE_CONTAINER_BATCH = 2 BEFORE app reads it
await page.evaluate(() => {
  const raw = localStorage.getItem('mes-demo-db-v1')
  if (!raw) return
  const db = JSON.parse(raw)
  const param = (db.sysParam || []).find(p => p.key === 'OFFLINE_CONTAINER_BATCH')
  if (param) param.value = '2'
  localStorage.setItem('mes-demo-db-v1', JSON.stringify(db))
})

// Reload so app picks up the updated parameter
await page.reload({ waitUntil: 'networkidle0' })
await page.waitForSelector('.el-form-item input', { timeout: 10000 })

// Login
await page.evaluate(() => {
  const inputs = [...document.querySelectorAll('.el-form-item input')]
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  setter.call(inputs[0], 'admin'); inputs[0].dispatchEvent(new Event('input', { bubbles: true }))
  setter.call(inputs[1], '123456'); inputs[1].dispatchEvent(new Event('input', { bubbles: true }))
})
await page.evaluate(() => document.querySelector('.submit-btn')?.click())
await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 10000 })
await sleep(600)

// Navigate to scan page
await page.goto(`${BASE}/assembly/scan`, { waitUntil: 'networkidle0' })
await page.waitForSelector('.scan-panel', { timeout: 8000 })

// 1. Check container type + qty fields hidden for 上线 (default mode)
const onlineContainerVisible = await page.evaluate(() => {
  const labels = Array.from(document.querySelectorAll('.scan-grid .el-form-item__label'))
  return labels.some(l => l.textContent.includes('容器类型'))
})
check('上线模式：容器类型/装箱数量不显示', !onlineContainerVisible)

// 2. Switch to 过站 mode
await page.evaluate(() => {
  const radios = [...document.querySelectorAll('.el-radio-button')]
  const pass = radios.find(r => r.textContent.includes('过站'))
  pass?.click()
})
await sleep(500)
const passContainerVisible = await page.evaluate(() => {
  const labels = Array.from(document.querySelectorAll('.scan-grid .el-form-item__label'))
  return labels.some(l => l.textContent.includes('容器类型'))
})
check('过站模式：容器类型/装箱数量不显示', !passContainerVisible)

// 3. Switch to 下线 mode
await page.evaluate(() => {
  const radios = [...document.querySelectorAll('.el-radio-button')]
  const offline = radios.find(r => r.textContent.includes('下线'))
  offline?.click()
})
await sleep(500)
const offlineContainerVisible = await page.evaluate(() => {
  const labels = Array.from(document.querySelectorAll('.scan-grid .el-form-item__label'))
  return labels.some(l => l.textContent.includes('容器类型'))
})
check('下线模式：容器类型/装箱数量显示', offlineContainerVisible)

// 4. Find online barcodes and scan offline
const onlineBcs = await page.evaluate(() => {
  const raw = localStorage.getItem('mes-demo-db-v1')
  const db = JSON.parse(raw)
  return (db.barcode || []).filter(b => b.status === '已上线').map(b => b.barcode)
})

if (onlineBcs.length >= 2) {
  // Scan first offline barcode
  await page.evaluate((bc) => {
    const input = document.querySelector('.scan-input-wrap .el-input__inner')
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(input, bc)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }, onlineBcs[0])
  await sleep(300)
  await page.evaluate(() => document.querySelector('.scan-submit')?.click())
  await sleep(1500)

  const dialogAfter1 = await page.evaluate(() => document.querySelector('.el-dialog__title')?.textContent || '')
  check('第1次下线扫码：容器弹窗未弹出（阈值=2）', dialogAfter1 !== '容器编码绑定')

  // Scan second online barcode
  await page.evaluate((bc) => {
    const input = document.querySelector('.scan-input-wrap .el-input__inner')
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(input, bc)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }, onlineBcs[1])
  await sleep(300)
  await page.evaluate(() => document.querySelector('.scan-submit')?.click())
  await sleep(1500)

  const dialogAfter2 = await page.evaluate(() => document.querySelector('.el-dialog__title')?.textContent || '')
  check('第2次下线扫码：容器弹窗弹出（阈值=2）', dialogAfter2 === '容器编码绑定')

  // 5. Enter container code and bind
  if (dialogAfter2 === '容器编码绑定') {
    const containerCode = await page.evaluate(() => {
      const raw = localStorage.getItem('mes-demo-db-v1')
      const db = JSON.parse(raw)
      return db.container[0]?.code || 'CT01-01'
    })

    await page.evaluate((code) => {
      const input = document.querySelector('.container-code-input .el-input__inner')
      if (input) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
        setter.call(input, code)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }
    }, containerCode)
    await sleep(300)
    await page.evaluate(() => {
      const btns = document.querySelectorAll('.el-dialog .el-button--primary')
      btns[btns.length - 1].click()
    })
    await sleep(2500)

    const bindResult = await page.evaluate(() => document.querySelector('.result-box')?.textContent || '')
    check('容器编码绑定成功', bindResult.includes('容器绑定成功'), bindResult.substring(0, 80))

    const bindCount = await page.evaluate(() => {
      const raw = localStorage.getItem('mes-demo-db-v1')
      const db = JSON.parse(raw)
      return (db.containerBind || []).length
    })
    check('containerBind 表有记录', bindCount >= 2, `共 ${bindCount} 条`)
  }
} else {
  check('有足够已上线条码可测', false, `仅 ${onlineBcs.length} 个`)
}

// 6. Console errors
check('无控制台错误', errors.length === 0, errors.join('; '))

await browser.close()

const passed = results.filter(r => r.pass).length
const total = results.length
console.log(`\n${passed}/${total} checks passed`)
process.exit(passed === total ? 0 : 1)
