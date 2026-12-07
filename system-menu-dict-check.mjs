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

// Login
await page.goto(`${BASE}/login`, { waitUntil: 'networkidle0' })
await page.waitForSelector('.el-form-item input', { timeout: 10000 })
await page.evaluate(() => { localStorage.clear() })
await page.goto(`${BASE}/login`, { waitUntil: 'networkidle0' })
await page.waitForSelector('.el-form-item input', { timeout: 10000 })
await page.evaluate(() => {
  const inputs = [...document.querySelectorAll('.el-form-item input')]
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  setter.call(inputs[0], 'admin'); inputs[0].dispatchEvent(new Event('input', { bubbles: true }))
  setter.call(inputs[1], '123456'); inputs[1].dispatchEvent(new Event('input', { bubbles: true }))
})
await page.evaluate(() => document.querySelector('.submit-btn')?.click())
await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 10000 })
await sleep(600)

// ====== Menu Management ======
await page.goto(`${BASE}/system/menu`, { waitUntil: 'networkidle0' })
await sleep(1000)

// 1. Menu tree table exists
const hasMenuTree = await page.evaluate(() => {
  return !!document.querySelector('.el-table .el-table__expand-icon')
})
check('菜单管理：树形表格存在（有展开图标）', hasMenuTree)

// 2. Some node has children (check for any expand icon in table)
const menuRoot = await page.evaluate(() => {
  const expandIcons = document.querySelectorAll('.el-table .el-table__expand-icon')
  return { hasChildren: expandIcons.length > 0 }
})
check('菜单管理：有节点含展开图标', menuRoot.hasChildren)

// 3. Expand root and check children
if (menuRoot.hasChildren) {
  await page.evaluate(() => document.querySelector('.el-table__expand-icon')?.click())
  await sleep(500)
  const rowCount = await page.evaluate(() => document.querySelectorAll('.el-table__row').length)
  check('菜单管理：展开后可见子菜单', rowCount >= 5, `共 ${rowCount} 行`)
}

// 4. Inline sort column
const hasSortInput = await page.evaluate(() => !!document.querySelector('.el-table__row .el-input-number'))
check('菜单管理：排序列可内联编辑', hasSortInput)

// 5. Toolbar buttons
const menuToolbar = await page.evaluate(() => {
  return Array.from(document.querySelectorAll('.toolbar .el-button')).map(b => b.textContent.trim())
})
check('菜单管理：工具栏含「新增」「展开/折叠」',
  menuToolbar.some(b => b.includes('新增')) && menuToolbar.some(b => b.includes('展开') || b.includes('折叠')),
  menuToolbar.join(', '))

// 6. Click "新增" and check dialog
await page.evaluate(() => {
  const btns = document.querySelectorAll('.toolbar .el-button')
  Array.from(btns).find(b => b.textContent.includes('新增'))?.click()
})
await sleep(500)
const menuDialog = await page.evaluate(() => {
  const dlg = document.querySelector('.el-dialog')
  return dlg && dlg.style.display !== 'none' && dlg.querySelector('.el-dialog__title')?.textContent.includes('新增')
})
check('菜单管理：点击新增弹出对话框', menuDialog)

// 7. Dialog has tree-select for parent menu (el-tree-select renders as el-select)
const menuTreeSelect = await page.evaluate(() => {
  const dlg = document.querySelector('.el-dialog')
  if (!dlg) return false
  const items = [...dlg.querySelectorAll('.el-form-item')]
  const parentItem = items.find(i => i.querySelector('.el-form-item__label')?.textContent?.trim() === '上级菜单')
  return !!parentItem?.querySelector('.el-select')
})
check('菜单管理：对话框含上级菜单树选择器', menuTreeSelect)

// 8. Dialog has menu type radio
const menuTypeRadio = await page.evaluate(() => {
  const dlg = document.querySelector('.el-dialog')
  if (!dlg) return false
  return [...dlg.querySelectorAll('.el-radio')].some(r => r.textContent.includes('目录') || r.textContent.includes('菜单') || r.textContent.includes('按钮'))
})
check('菜单管理：对话框含菜单类型选择（目录/菜单/按钮）', menuTypeRadio)

// ====== Dict Management ======
await page.goto(`${BASE}/system/dict`, { waitUntil: 'networkidle0' })
await sleep(1000)

// 9. Dict layout has left and right panels
const dictLayout = await page.evaluate(() => {
  return !!document.querySelector('.dict-left') && !!document.querySelector('.dict-right')
})
check('字典管理：左右双栏布局', dictLayout)

// 10. Left side has dict type table
const dictTypeTable = await page.evaluate(() => {
  const left = document.querySelector('.dict-left')
  if (!left) return false
  return !!left.querySelector('.el-table')
})
check('字典管理：左侧字典类型表格', dictTypeTable)

// 11. Left table has rows
const dictTypeRows = await page.evaluate(() => {
  return document.querySelectorAll('.dict-left .el-table__row').length
})
check('字典管理：左侧字典类型有数据', dictTypeRows >= 3, `共 ${dictTypeRows} 行`)

// 12. Right side has dict items table
const dictItemTable = await page.evaluate(() => {
  const right = document.querySelector('.dict-right')
  if (!right) return false
  return !!right.querySelector('.el-table')
})
check('字典管理：右侧字典项表格', dictItemTable)

// 13. Click a dict type row and check items load
if (dictTypeRows >= 2) {
  await page.evaluate(() => {
    const rows = document.querySelectorAll('.dict-left .el-table__row')
    if (rows[1]) rows[1].click()
  })
  await sleep(500)
  const itemRows = await page.evaluate(() => document.querySelectorAll('.dict-right .el-table__row').length)
  check('字典管理：点击类型后右侧加载字典项', itemRows >= 1, `共 ${itemRows} 项`)
}

// 14. No 万和电气 text
const noWanhe = await page.evaluate(() => {
  return !document.body.textContent.includes('万和电气')
})
check('无「万和电气」文案', noWanhe)

// 15. Console errors
check('无控制台错误', errors.length === 0, errors.join('; '))

await browser.close()

const passed = results.filter(r => r.pass).length
const total = results.length
console.log(`\n${passed}/${total} checks passed`)
process.exit(passed === total ? 0 : 1)
