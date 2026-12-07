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

// Navigate to dept page
await page.goto(`${BASE}/system/dept`, { waitUntil: 'networkidle0' })
await sleep(1000)

// 1. Check tree table exists (el-table with tree structure - expand icons)
const hasTreeTable = await page.evaluate(() => {
  const table = document.querySelector('.el-table')
  if (!table) return false
  // Tree tables have expand icons in rows
  return !!table.querySelector('.el-table__expand-icon')
})
check('部门管理：树形表格存在（有展开图标）', hasTreeTable)

// 2. Check tree structure (万和电气制造中心 should have children)
const treeStructure = await page.evaluate(() => {
  const rows = document.querySelectorAll('.el-table__row')
  const firstRow = rows[0]
  if (!firstRow) return { hasChildren: false, name: '' }
  const name = firstRow.querySelector('td')?.textContent?.trim() || ''
  // Check if there's an expand icon
  const expandIcon = firstRow.querySelector('.el-table__expand-icon')
  return { hasChildren: !!expandIcon, name }
})
check('部门管理：根节点「万和电气制造中心」有展开图标', treeStructure.hasChildren, treeStructure.name)

// 3. Expand root node and check children
if (treeStructure.hasChildren) {
  await page.evaluate(() => {
    const expandIcon = document.querySelector('.el-table__expand-icon')
    expandIcon?.click()
  })
  await sleep(500)
  const childCount = await page.evaluate(() => {
    const rows = document.querySelectorAll('.el-table__row')
    return rows.length
  })
  check('部门管理：展开后可见子部门', childCount >= 4, `共 ${childCount} 行`)
}

// 4. Check inline sort column (el-input-number in table)
const hasSortInput = await page.evaluate(() => {
  return !!document.querySelector('.el-table__row .el-input-number')
})
check('部门管理：排序列可内联编辑', hasSortInput)

// 5. Check toolbar buttons
const toolbarButtons = await page.evaluate(() => {
  const btns = document.querySelectorAll('.toolbar .el-button')
  return Array.from(btns).map(b => b.textContent.trim())
})
check('部门管理：工具栏含「新增」「保存排序」「展开/折叠」', 
  toolbarButtons.some(b => b.includes('新增')) && 
  toolbarButtons.some(b => b.includes('保存排序')) && 
  toolbarButtons.some(b => b.includes('展开') || b.includes('折叠')),
  toolbarButtons.join(', '))

// 6. Click "新增" button and check dialog
await page.evaluate(() => {
  const btns = document.querySelectorAll('.toolbar .el-button')
  const addBtn = Array.from(btns).find(b => b.textContent.includes('新增'))
  addBtn?.click()
})
await sleep(500)
const dialogOpen = await page.evaluate(() => {
  const dlg = document.querySelector('.el-dialog')
  return dlg && dlg.style.display !== 'none' && dlg.querySelector('.el-dialog__title')?.textContent.includes('新增')
})
check('部门管理：点击新增弹出对话框', dialogOpen)

// 7. Check dialog has tree-select for parent dept (el-tree-select renders as el-select with tree in dropdown)
const hasTreeSelect = await page.evaluate(() => {
  const dlg = document.querySelector('.el-dialog')
  if (!dlg) return false
  // Find the "上级部门" form item and check it has an el-select (tree-select renders as select)
  const items = [...dlg.querySelectorAll('.el-form-item')]
  const parentItem = items.find(i => i.querySelector('.el-form-item__label')?.textContent?.trim() === '上级部门')
  return !!parentItem?.querySelector('.el-select')
})
check('部门管理：对话框含上级部门树选择器', hasTreeSelect)

// 8. Navigate to user page and check dept tree sidebar
await page.goto(`${BASE}/system/user`, { waitUntil: 'networkidle0' })
await sleep(1000)

const hasDeptSidebar = await page.evaluate(() => {
  return !!document.querySelector('.dept-tree-panel')
})
check('人员管理：左侧部门树面板存在', hasDeptSidebar)

// 9. Check dept tree has nodes
const deptTreeNodeCount = await page.evaluate(() => {
  return document.querySelectorAll('.dept-tree-panel .el-tree-node').length
})
check('人员管理：部门树有节点', deptTreeNodeCount >= 3, `共 ${deptTreeNodeCount} 个节点`)

// 10. Click a dept node and check if user table filters
if (deptTreeNodeCount >= 3) {
  // Click "生产部" (should be 2nd node)
  await page.evaluate(() => {
    const nodes = document.querySelectorAll('.dept-tree-panel .el-tree-node__content')
    if (nodes[1]) nodes[1].click()
  })
  await sleep(1000)
  
  const deptSelected = await page.evaluate(() => {
    const tree = document.querySelector('.dept-tree-panel .el-tree')
    return !!tree?.querySelector('.is-current')
  })
  check('人员管理：点击部门节点高亮选中', deptSelected)
}

// 11. Console errors
check('无控制台错误', errors.length === 0, errors.join('; '))

await browser.close()

const passed = results.filter(r => r.pass).length
const total = results.length
console.log(`\n${passed}/${total} checks passed`)
process.exit(passed === total ? 0 : 1)
