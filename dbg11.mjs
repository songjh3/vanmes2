import puppeteer from 'puppeteer-core'
const EDGE = 'C://Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
page.on('pageerror', e => console.log('ERR:', e.message))
const login = async (u) => {
  await page.goto('http://localhost:5174/#/login', { waitUntil: 'networkidle0' })
  await page.evaluate((username) => {
    const inputs = [...document.querySelectorAll('.el-form-item input')]
    const setVal = (el, v) => { const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set; setter.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
    setVal(inputs[0], username); setVal(inputs[1], '123456')
  }, u)
  await page.evaluate(() => document.querySelector('.submit-btn')?.click())
  await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 10000 })
}
await login('admin')
console.log('admin ok')
await page.goto('http://localhost:5174/#/system/role', { waitUntil: 'networkidle0' })
await new Promise(r => setTimeout(r, 800))
await page.evaluate(() => localStorage.removeItem('mes-demo-token'))
console.log('logged out')
try { await login('zhangqi'); console.log('zhangqi ok') } catch (e) { console.log('FAIL:', e.message) }
await browser.close()
