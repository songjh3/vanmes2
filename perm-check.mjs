import puppeteer from 'puppeteer-core'

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const BASE = 'http://localhost:5174/#'
const OUT = 'C:/Users/song/WorkBuddy/2026-12-05-10-47-42/mes-demo/'
const ROUTES = [
  '/basic/factory', '/basic/workshop', '/basic/line', '/basic/station',
  '/basic/material', '/basic/container-type', '/basic/container', '/basic/capacity',
  '/assembly/plan', '/assembly/order', '/assembly/barcode', '/assembly/scan',
  '/pre/plan', '/pre/order', '/pre/batch',
  '/quality/standard', '/quality/sampling', '/quality/inspection',
  '/equipment/ledger', '/equipment/rule', '/equipment/maintenance', '/equipment/check',
  '/mold/ledger', '/mold/rule', '/mold/maintenance', '/mold/check',
  '/report/scan', '/report/keypart', '/report/replace',
  '/system/menu', '/system/role', '/system/dept', '/system/user', '/system/dict', '/system/param',
]
const errors = []
const sleep = ms => new Promise(r => setTimeout(r, ms))
const fail = m => { errors.push(m); console.log('[FAIL] ' + m) }
const pass = m => console.log('[PASS] ' + m)

const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const page = await browser.newPage()
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message))
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()) })

async function ensureLogin() {
  await page.goto(BASE + '/login', { waitUntil: 'networkidle0' })
  await sleep(300)
  const needLogin = await page.evaluate(() => !!document.querySelector('.submit-btn'))
  if (!needLogin) return
  await page.click('.submit-btn')
  await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 8000 })
  await sleep(320)
}

async function buttonLayout() {
  return page.evaluate(() => {
    const groups = []
    const add = (label, root) => {
      if (!root) return
      const btns = [...root.querySelectorAll('.el-button')]
      if (btns.length < 2) return
      const tops = btns.map(b => Math.round(b.getBoundingClientRect().top))
      groups.push({ label, count: btns.length, spread: Math.max(...tops) - Math.min(...tops) })
    }
    add('page-actions', document.querySelector('.page-actions'))
    add('table-toolbar', document.querySelector('.table-toolbar'))
    document.querySelectorAll('td.el-table__cell').forEach((td, i) => {
      if (td.querySelectorAll('.el-button').length >= 2) add('td' + i, td)
    })
    document.querySelectorAll('.el-dialog__footer').forEach((f, i) => add('dialog-footer' + i, f))
    const cs = sel => { const e = document.querySelector(sel); return e ? getComputedStyle(e).flexWrap : 'N/A' }
    return {
      groups,
      wrap: {
        pageActions: cs('.page-actions'),
        toolbar: cs('.table-toolbar'),
        opCell: cs('td.el-table__cell .cell:has(.el-button)'),
        dialogFooter: cs('.el-dialog__footer'),
      },
    }
  })
}

async function checkAllButtons(width, routes) {
  await page.setViewport({ width, height: 900 })
  let bad = 0, groups = 0
  for (const route of routes) {
    await page.goto(BASE + route, { waitUntil: 'networkidle0' })
    await sleep(170)
    const r = await buttonLayout()
    const wrapped = r.groups.filter(g => g.spread > 2)
    groups += r.groups.length
    if (wrapped.length) { bad++; fail(`${width}px ${route} 按钮换行：${wrapped.map(w => `${w.label}(${w.count}个,${w.spread}px)`).join(' ')}`) }
    if (r.wrap.pageActions === 'wrap') fail(`${width}px ${route} .page-actions flex-wrap=wrap`)
    if (r.wrap.opCell === 'wrap') fail(`${width}px ${route} 操作单元格 flex-wrap=wrap`)
  }
  pass(`${width}px 检查 ${routes.length} 个页面 / ${groups} 个按钮组，换行 0 处`)
}

async function openPermFor(username) {
  await page.goto(BASE + '/system/user', { waitUntil: 'networkidle0' })
  await sleep(450)
  const ok = await page.evaluate(u => {
    const tr = [...document.querySelectorAll('.el-table__body tr')].find(r => r.textContent.includes(u))
    if (!tr) return false
    const btn = [...tr.querySelectorAll('.el-button')].find(b => b.textContent.includes('数据权限'))
    if (!btn) return false
    btn.click()
    return true
  }, username)
  if (!ok) throw new Error(`未找到 ${username} 的数据权限按钮`)
  await page.waitForSelector('.perm-grid', { visible: true, timeout: 6000 })
  await sleep(260)
}

async function dialogState() {
  return page.evaluate(() => {
    const panels = [...document.querySelectorAll('.perm-grid > .perm-panel')]
    const tabs = [...document.querySelectorAll('.perm-tabs .el-tabs__item')].map(t => t.textContent.trim())
    const readPanel = p => ({
      title: p.querySelector('.perm-title')?.textContent.trim(),
      items: p.querySelectorAll('.perm-item').length,
      first: p.querySelector('.perm-item .perm-name')?.textContent.trim() || '',
    })
    return {
      tabs,
      left: readPanel(panels[0]),
      right: readPanel(panels[1]),
      foot: document.querySelector('.perm-foot')?.textContent.trim(),
      dialogBtns: [...document.querySelectorAll('.perm-dialog .el-dialog__footer .el-button')].map(b => b.textContent.trim()),
    }
  })
}

try {
  await page.setViewport({ width: 1440, height: 900 })
  await ensureLogin()

  console.log('=== A. 全页面操作区按钮不换行（1440px）===')
  await checkAllButtons(1440, ROUTES)
  console.log('\n=== B. 窄屏按钮不换行（1024px，代表性页面）===')
  await checkAllButtons(1024, ['/system/user', '/assembly/order', '/pre/order', '/pre/batch', '/quality/inspection', '/assembly/plan', '/report/scan', '/basic/factory'])

  console.log('\n=== C. 人员管理 · 数据权限弹窗 ===')
  await page.setViewport({ width: 1440, height: 900 })
  await page.goto(BASE + '/system/user', { waitUntil: 'networkidle0' })
  await sleep(450)
  const listInfo = await page.evaluate(() => {
    const tr = [...document.querySelectorAll('.el-table__body tr')].find(r => r.textContent.includes('zhangqi'))
    const btns = tr ? [...tr.querySelectorAll('.el-button')].map(b => b.textContent.trim()) : []
    const tops = tr ? [...tr.querySelectorAll('.el-button')].map(b => Math.round(b.getBoundingClientRect().top)) : []
    const tags = [...document.querySelectorAll('.el-table__body .el-tag')].map(t => t.textContent.trim()).filter(t => t.includes('已授权'))
    return { btns, spread: tops.length ? Math.max(...tops) - Math.min(...tops) : 0, tags }
  })
  if (listInfo.btns.length !== 3 || !listInfo.btns.some(b => b.includes('数据权限'))) fail(`操作列按钮异常：${listInfo.btns.join('/')}`)
  else if (listInfo.spread > 2) fail(`操作列按钮换行 ${listInfo.spread}px`)
  else pass(`操作列 3 个按钮同行：${listInfo.btns.join(' / ')}`)
  if (!listInfo.tags.length) fail('列表未显示「数据权限」已授权数量列')
  else pass(`列表数据权限列：${listInfo.tags.join('、')}`)
  await page.screenshot({ path: OUT + 'perm-list.png' })

  await openPermFor('zhangqi')
  let s = await dialogState()
  if (s.tabs.length !== 4) fail(`Tab 数量 ${s.tabs.length}，应为 4`)
  else pass(`4 个 Tab：${s.tabs.join(' | ')}`)
  if (!s.left.title?.includes('未授权') || !s.right.title?.includes('已授权')) fail('左右清单标题不符合要求')
  else pass(`左「${s.left.title}」/ 右「${s.right.title}」`)
  if (!s.left.items || !s.right.items) fail(`初始左右清单应有数据，实际 左${s.left.items} 右${s.right.items}`)
  else pass(`初始清单：未授权 ${s.left.items} 项 / 已授权 ${s.right.items} 项`)
  await page.screenshot({ path: OUT + 'perm-dialog.png' })

  console.log('\n=== D. 部分勾选授权 / 全量授权 / 移除 ===')
  const beforeRight = s.right.items
  await page.evaluate(() => {
    const p = document.querySelector('.perm-grid > .perm-panel:first-child')
    const item = p.querySelector('.perm-item')
    item?.click()
  })
  await sleep(180)
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('.perm-actions .el-button')].find(x => x.textContent.includes('授权') && !x.textContent.includes('全部'))
    b?.click()
  })
  await sleep(260)
  s = await dialogState()
  if (s.right.items !== beforeRight + 1) fail(`部分授权后右侧应 ${beforeRight + 1} 项，实际 ${s.right.items}`)
  else pass(`部分勾选授权生效：右侧 ${beforeRight} → ${s.right.items} 项`)

  await page.evaluate(() => {
    const b = [...document.querySelectorAll('.perm-actions .el-button')].find(x => x.textContent.includes('全部授权'))
    b?.click()
  })
  await sleep(220)
  s = await dialogState()
  if (s.left.items !== 0) fail(`全部授权后左侧应 0 项，实际 ${s.left.items}`)
  else pass(`全部授权生效：左侧 ${s.left.items} 项 / 右侧 ${s.right.items} 项`)

  await page.evaluate(() => {
    const t = [...document.querySelectorAll('.perm-tabs .el-tabs__item')].find(x => x.textContent.includes('产线'))
    t?.click()
  })
  await sleep(260)
  s = await dialogState()
  if (!s.tabs.some(t => t.includes('产线'))) fail('产线 Tab 缺失')
  else pass(`切换到产线 Tab：左 ${s.left.items} / 右 ${s.right.items} 项，示例「${s.left.first || s.right.first}」`)

  console.log('\n=== E. 保存 + 回显 + 旧数据迁移 ===')
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('.el-dialog__footer .el-button')].find(x => x.textContent.includes('保存数据权限'))
    b?.click()
  })
  await sleep(650)
  const closed = await page.evaluate(() => {
    const g = document.querySelector('.perm-grid')
    if (!g) return true
    return g.offsetParent === null || g.getBoundingClientRect().height === 0
  })
  if (!closed) fail('保存后弹窗未关闭')
  else pass('保存成功，弹窗关闭')

  await openPermFor('zhangqi')
  s = await dialogState()
  if (s.left.items !== 0) fail(`重新打开工厂 Tab 回显异常：左侧 ${s.left.items} 项`)
  else pass(`重新打开回显：工厂维度左侧 ${s.left.items} / 右侧 ${s.right.items} 项（已持久化）`)

  // 模拟旧版本 localStorage 数据（无 dataPermissions），验证迁移
  await page.evaluate(() => {
    const raw = localStorage.getItem('mes-demo-db-v1')
    if (!raw) return
    const db = JSON.parse(raw)
    ;(db.sysUser || []).forEach(u => { delete u.dataPermissions })
    localStorage.setItem('mes-demo-db-v1', JSON.stringify(db))
  })
  await page.reload({ waitUntil: 'networkidle0' })
  await sleep(450)
  await ensureLogin()
  await openPermFor('zhangqi')
  s = await dialogState()
  if (!s.right.items) fail('旧数据迁移后右侧已授权清单为空（默认值未补齐）')
  else pass(`旧数据迁移生效：右侧已授权 ${s.right.items} 项（自动补齐默认数据权限）`)

  console.log('\n=== F. 打印预览工具栏不换行 ===')
  await page.goto(BASE + '/assembly/barcode', { waitUntil: 'networkidle0' })
  await sleep(450)
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('.el-table__body tr .el-button')].find(x => x.textContent.includes('预览'))
    b?.click()
  })
  await sleep(800)
  const printInfo = await page.evaluate(() => {
    const bar = document.querySelector('.print-toolbar')
    if (!bar) return null
    const kids = [...bar.querySelectorAll(':scope > *')]
    const tops = kids.map(k => Math.round(k.getBoundingClientRect().top))
    return { wrap: getComputedStyle(bar).flexWrap, spread: Math.max(...tops) - Math.min(...tops), kids: kids.length }
  })
  if (!printInfo) fail('未打开打印预览工具栏')
  else if (printInfo.wrap !== 'nowrap' || printInfo.spread > 2) fail(`打印工具栏换行 wrap=${printInfo.wrap} 顶差=${printInfo.spread}px`)
  else pass(`打印预览工具栏 ${printInfo.kids} 个区块同行，flex-wrap=${printInfo.wrap}`)

  await page.goto(BASE + '/system/user', { waitUntil: 'networkidle0' })
  await sleep(400)
  await openPermFor('zhangqi')
  await page.screenshot({ path: OUT + 'perm-dialog-final.png' })
  console.log('\n[INFO] 截图：perm-list.png / perm-dialog.png / perm-dialog-final.png')
} catch (e) {
  console.error('FATAL', e)
  errors.push('FATAL: ' + e.message)
} finally {
  await browser.close()
}
console.log('\n--- 错误汇总 ---')
console.log(errors.length ? errors.join('\n') : '无')
process.exit(errors.length ? 1 : 0)
