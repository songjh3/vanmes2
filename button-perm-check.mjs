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
async function loginAs(username) {
  console.log(`  [debug] 登录 ${username}`)
  await page.goto(BASE + '/login', { waitUntil: 'networkidle0' })
  // 等待登录表单渲染完成
  await page.waitForSelector('.el-form-item input', { timeout: 10000 })
  await sleep(500)
  await page.evaluate((u) => {
    const inputs = [...document.querySelectorAll('.el-form-item input')]
    if (inputs.length < 2) throw new Error('login form not ready')
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(inputs[0], u)
    inputs[0].dispatchEvent(new Event('input', { bubbles: true }))
    setter.call(inputs[1], '123456')
    inputs[1].dispatchEvent(new Event('input', { bubbles: true }))
  }, username)
  await page.evaluate(() => document.querySelector('.submit-btn')?.click())
  await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 10000 })
  await sleep(600)
}
async function logout() {
  await page.evaluate(() => { localStorage.removeItem('mes-demo-token'); localStorage.removeItem('mes-demo-user') })
  await page.reload({ waitUntil: 'networkidle0' })
  await sleep(500)
}

let fatal = null
try {
  // ---------- 1. admin：角色权限树含按钮节点 ----------
  await loginAs('admin')
  await check('角色权限树展示按钮节点与权限码', async () => {
    await page.goto(BASE + '/system/role', { waitUntil: 'networkidle0' })
    await sleep(900)
    const info = await page.evaluate(() => {
      const tags = [...document.querySelectorAll('.el-tree .el-tag')].filter(t => t.textContent.trim() === '按钮')
      const codes = [...document.querySelectorAll('.perm-code')].map(c => c.textContent.trim())
      const meta = document.querySelector('.role-item-meta span')?.textContent.trim() || ''
      return { buttons: tags.length, codes, meta }
    })
    if (info.buttons < 20) throw new Error('按钮节点不足: ' + info.buttons)
    if (!info.codes.includes('basic:material:add')) throw new Error('缺少权限码 basic:material:add')
    if (!info.meta.includes('按钮')) throw new Error('角色元信息未统计按钮: ' + info.meta)
    return `${info.buttons} 个按钮节点 · ${info.meta}`
  })
  await check('侧边栏不含按钮节点', async () => {
    const leak = await page.evaluate(() => [...document.querySelectorAll('.sidebar .el-menu-item, .sidebar .el-sub-menu__title')].some(i => i.textContent.includes('basic:')))
    if (leak) throw new Error('侧边栏出现按钮节点')
    return '侧栏仅目录/菜单'
  })

  // ---------- 2. 生产主管：物料页有新增，扫码三类型可用 ----------
  await logout()
  await loginAs('zhangqi')
  await check('生产主管物料页显示「新增」', async () => {
    await page.goto(BASE + '/basic/material', { waitUntil: 'networkidle0' })
    await sleep(900)
    const add = await page.evaluate(() => [...document.querySelectorAll('.filter-bar .el-button')].some(b => b.textContent.includes('新增') && b.offsetParent !== null))
    if (!add) throw new Error('生产主管看不到新增按钮')
    return '按钮可见'
  })
  await check('生产主管扫码三类型按钮可用', async () => {
    await page.goto(BASE + '/assembly/scan', { waitUntil: 'networkidle0' })
    await sleep(900)
    const dis = await page.evaluate(() => [...document.querySelectorAll('.el-radio-button')].filter(r => r.offsetParent !== null).map(r => ({ t: r.textContent.trim(), d: r.classList.contains('is-disabled') })))
    const disabled = dis.filter(r => r.d)
    if (disabled.length) throw new Error('存在禁用类型: ' + JSON.stringify(disabled))
    return dis.map(r => r.t).join('/')
  })

  // ---------- 3. 质量工程师：物料页仅查看（无新增） ----------
  await logout()
  await loginAs('liying')
  await check('质量工程师物料页无「新增/编辑/删除」', async () => {
    await page.goto(BASE + '/basic/material', { waitUntil: 'networkidle0' })
    await sleep(900)
    const ops = await page.evaluate(() => ({
      add: [...document.querySelectorAll('.filter-bar .el-button')].some(b => b.textContent.includes('新增') && b.offsetParent !== null),
      edit: [...document.querySelectorAll('.el-table__body .el-button')].some(b => b.textContent.trim() === '编辑' && b.offsetParent !== null),
      del: [...document.querySelectorAll('.el-table__body .el-button')].some(b => b.textContent.trim() === '删除' && b.offsetParent !== null),
    }))
    if (ops.add || ops.edit || ops.del) throw new Error('越权按钮可见: ' + JSON.stringify(ops))
    return '页面可见，写操作按钮全部隐藏'
  })
  await check('质量工程师 IPQC 页可导出', async () => {
    await page.goto(BASE + '/quality/inspection', { waitUntil: 'networkidle0' })
    await sleep(900)
    const exp = await page.evaluate(() => [...document.querySelectorAll('.filter-bar .el-button')].some(b => b.textContent.includes('导出') && b.offsetParent !== null))
    if (!exp) throw new Error('导出按钮被隐藏')
    return '导出可见'
  })

  // ---------- 4. 产线操作工：扫码可用、维修提交/批次标签可用 ----------
  await logout()
  await loginAs('wanggang')
  await check('操作工扫码三类型可用', async () => {
    await page.goto(BASE + '/assembly/scan', { waitUntil: 'networkidle0' })
    await sleep(900)
    const dis = await page.evaluate(() => [...document.querySelectorAll('.el-radio-button')].filter(r => r.offsetParent !== null && r.classList.contains('is-disabled')).length)
    if (dis) throw new Error(`${dis} 个类型被禁用`)
    return '三类型全部可用'
  })
  await check('操作工不良维修页显示「提交维修」', async () => {
    await page.goto(BASE + '/assembly/ng-repair', { waitUntil: 'networkidle0' })
    await sleep(900)
    const btn = await page.evaluate(() => [...document.querySelectorAll('.el-button')].some(b => b.textContent.includes('提交维修') && b.offsetParent !== null))
    if (!btn) throw new Error('提交维修按钮被隐藏')
    return '按钮可见'
  })
  await check('操作工前工序批次页显示「标签」', async () => {
    await page.goto(BASE + '/pre/batch', { waitUntil: 'networkidle0' })
    await sleep(900)
    const btn = await page.evaluate(() => [...document.querySelectorAll('.el-table__body .el-button')].some(b => b.textContent.trim() === '标签' && b.offsetParent !== null))
    if (!btn) throw new Error('批次标签按钮被隐藏')
    return '按钮可见'
  })

  // ---------- 5. admin：角色权限树含按钮节点且可交互 ----------
  await logout()
  await loginAs('admin')
  await check('角色权限树可展开/收起按钮节点', async () => {
    await page.goto(BASE + '/system/role', { waitUntil: 'networkidle0' })
    await sleep(900)
    const expand = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll('.el-tree-node')]
      const target = nodes.find(n => n.textContent.includes('basic:factory:add'))
      if (!target) return 'not-found'
      const expandIcon = target.querySelector('.el-tree-node__expand-icon')
      if (expandIcon && !expandIcon.classList.contains('expanded')) expandIcon.click()
      return 'found'
    })
    if (expand === 'not-found') throw new Error('未找到按钮节点')
    return '按钮节点可交互'
  })
} catch (e) { fatal = e }
finally {
  console.log(`\n========== 结果：${pass} 通过 / ${fail} 失败 ==========`)
  if (fatal) console.log('致命错误: ' + fatal.message)
  if (consoleErrors.length) console.log('控制台错误:\n' + consoleErrors.join('\n'))
  else console.log('控制台零错误')
  await browser.close()
  process.exit(fail || fatal ? 1 : 0)
}
