import puppeteer from 'puppeteer-core'

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const BASE = 'http://localhost:5174/#'
const OUT = 'C:/Users/song/WorkBuddy/2026-12-05-10-47-42/mes-demo/'
const failures = []
const consoleErrors = []
const sleep = ms => new Promise(r => setTimeout(r, ms))
const pass = m => console.log('[PASS] ' + m)
const fail = m => { failures.push(m); console.log('[FAIL] ' + m) }
const must = (cond, label, extra = '') => cond ? pass(label + (extra ? ' — ' + extra : '')) : fail(label + (extra ? ' — ' + extra : ''))

const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900 })
page.on('pageerror', e => consoleErrors.push('PAGEERROR: ' + e.message))
page.on('console', m => { if (m.type() === 'error') consoleErrors.push('CONSOLE: ' + m.text()) })

async function ensureLogin() {
  await page.goto(BASE + '/login', { waitUntil: 'networkidle0' })
  await sleep(350)
  if (await page.evaluate(() => !!document.querySelector('.submit-btn'))) await page.click('.submit-btn')
  await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 8000 })
  await sleep(350)
}
async function gotoInspection() {
  await page.goto(BASE + '/quality/inspection', { waitUntil: 'networkidle0' })
  await page.waitForSelector('.table-panel .el-table__body tr', { timeout: 8000 })
  await sleep(480)
}
const heads = () => page.evaluate(() =>
  [...document.querySelectorAll('.table-panel .el-table__header th')].map(e => e.textContent.trim()).filter(Boolean))
const bodyRows = () => page.evaluate(() =>
  [...document.querySelectorAll('.table-panel .el-table__body tr')]
    .map(tr => [...tr.querySelectorAll('td')].map(td => td.textContent.trim()))
    .filter(tds => tds.length > 5))
const typeCells = () => page.evaluate(() =>
  [...document.querySelectorAll('.table-panel .el-table__body tr')]
    .map(tr => [...tr.querySelectorAll('td')])
    .filter(tds => tds.length > 5)
    .map(tds => {
      const tag = tds[2]?.querySelector('.el-tag')
      return { text: tag?.textContent.trim() || tds[2]?.textContent.trim() || '', cls: tag?.className || '' }
    }))
const legend = () => page.evaluate(() =>
  [...document.querySelectorAll('.type-legend .el-tag')].map(e => e.textContent.trim()))
const dbTypes = () => page.evaluate(() => {
  const raw = localStorage.getItem('mes-demo-db-v1')
  const db = raw ? JSON.parse(raw) : {}
  const rows = db.inspectOrder || []
  const c = { 首检: 0, 末检: 0, 抽检: 0 }
  rows.forEach(r => { if (c[r.type] !== undefined) c[r.type]++ })
  return { c, total: rows.length }
})
async function clickBtn(text) {
  return page.evaluate(text => {
    const b = [...document.querySelectorAll('button')].filter(x => x.offsetParent !== null)
      .find(x => x.textContent.trim() === text || x.textContent.trim().includes(text))
    if (!b) return false
    b.click(); return true
  }, text)
}
async function pickSelect(labelText, optionText) {
  const opened = await page.evaluate(labelText => {
    const item = [...document.querySelectorAll('.el-form-item')].find(e => e.querySelector('label')?.textContent.includes(labelText))
    if (!item) return false
    const sel = item.querySelector('.el-select__wrapper')
    if (!sel) return false
    sel.click(); return true
  }, labelText)
  if (!opened) return false
  await sleep(340)
  const picked = await page.evaluate(optionText => {
    const opts = [...document.querySelectorAll('.el-select-dropdown__item')].filter(e => e.offsetParent !== null)
    const o = optionText ? opts.find(e => e.textContent.trim() === optionText) : opts[0]
    if (!o) return false
    o.click(); return true
  }, optionText || '')
  await sleep(340)
  return picked
}
const dialogTitle = () => page.evaluate(() => {
  const d = [...document.querySelectorAll('.el-dialog')].find(e => e.offsetParent !== null)
  return d?.querySelector('.el-dialog__title')?.textContent.trim() || ''
})
const messages = () => page.evaluate(() => [...document.querySelectorAll('.el-message')].map(e => e.textContent.trim()).join(' | '))

try {
  await ensureLogin()
  await gotoInspection()

  // 1. 表头：检验类型紧跟检验单号
  const hs = await heads()
  must(hs.includes('检验单号') && hs.includes('检验类型'), '表头含「检验单号」与「检验类型」', hs.join(' / '))
  must(hs.indexOf('检验类型') === hs.indexOf('检验单号') + 1, '「检验类型」紧跟在编号列之后', 'idx=' + hs.indexOf('检验类型'))

  // 2. 页头副标题明确三类
  const desc = await page.evaluate(() => document.querySelector('.page-desc')?.textContent.trim() || '')
  must(['首检', '末检', '抽检'].every(t => desc.includes(t)), '页头副标题明确首检/末检/抽检三类', desc)

  // 3. 列表三类标签与三色配色
  const cells = await typeCells()
  const kinds = [...new Set(cells.map(c => c.text))].filter(Boolean).sort()
  must(kinds.length === 3 && ['首检', '末检', '抽检'].every(t => kinds.includes(t)), '列表数据覆盖三个类型', kinds.join(','))
  const colorOf = t => (cells.find(c => c.text === t)?.cls || '')
  must(colorOf('首检').includes('danger'), '首检 = danger 红色标签', colorOf('首检'))
  must(colorOf('末检').includes('warning'), '末检 = warning 橙色标签', colorOf('末检'))
  must(colorOf('抽检').includes('primary'), '抽检 = primary 蓝色标签', colorOf('抽检'))

  // 4. 类型分布统计与 localStorage 实际数据一致
  const leg = await legend()
  const { c } = await dbTypes()
  must(leg.length === 3, '工具栏显示三个类型分布标签', leg.join(' / '))
  must(['首检', '末检', '抽检'].every(t => leg.some(s => s.startsWith(t) && s.includes(String(c[t])))),
    '三类分布计数与实际数据一致', `首检${c.首检} 末检${c.末检} 抽检${c.抽检}`)

  // 5. 查询栏 label 与选项顺序
  const qLabels = await page.evaluate(() => [...document.querySelectorAll('.filter-bar .el-form-item label')].map(e => e.textContent.trim()))
  must(qLabels.includes('检验类型'), '查询栏列名为「检验类型」', qLabels.join(','))
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('.filter-bar .el-form-item')].find(e => e.querySelector('label')?.textContent.includes('检验类型'))
    el?.querySelector('.el-select__wrapper')?.click()
  })
  await sleep(340)
  const opts = await page.evaluate(() => [...document.querySelectorAll('.el-select-dropdown__item')]
    .filter(e => e.offsetParent !== null && e.textContent.trim()).map(e => e.textContent.trim()))
  must(opts.length === 3 && opts[0] === '首检' && opts[1] === '末检' && opts[2] === '抽检',
    '筛选选项仅三类且顺序为 首检/末检/抽检', opts.join(','))

  // 6. 按「首检」筛选生效
  const picked = await page.evaluate(() => {
    const o = [...document.querySelectorAll('.el-select-dropdown__item')].filter(e => e.offsetParent !== null)
      .find(e => e.textContent.trim() === '首检')
    if (!o) return false
    o.click(); return true
  })
  await sleep(300)
  await clickBtn('查询')
  await sleep(500)
  const filtered = await typeCells()
  must(filtered.length > 0 && filtered.every(x => x.text === '首检'), '按首检筛选后所有行均为首检', 'rows=' + filtered.length)
  await clickBtn('重置')
  await sleep(450)

  // 7. 查询栏仍单行不换行（label 变宽后回归）
  const fb = await page.evaluate(() => {
    const el = document.querySelector('.filter-bar')
    const items = [...el.querySelectorAll('.el-form-item')]
    const tops = items.map(i => Math.round(i.getBoundingClientRect().top))
    return { wrap: getComputedStyle(el.querySelector('.el-form')).flexWrap, height: Math.round(el.getBoundingClientRect().height), sameTop: new Set(tops).size === 1 }
  })
  must(fb.wrap === 'nowrap' && fb.sameTop, '查询栏单行不换行', JSON.stringify(fb))

  // 8. 截图（列表态）
  await page.screenshot({ path: OUT + 'ipqc-list.png', fullPage: false })

  // 9. 新建弹窗：三个 radio 顺序 + 类型说明
  await clickBtn('新建检验单')
  await sleep(420)
  const dlg = await page.evaluate(() => {
    const d = [...document.querySelectorAll('.el-dialog')].find(e => e.offsetParent !== null)
    return {
      title: d?.querySelector('.el-dialog__title')?.textContent.trim() || '',
      radios: [...(d?.querySelectorAll('.el-radio') || [])].map(e => e.textContent.trim()),
      hint: [...(d?.querySelectorAll('.el-form-item') || [])].some(e => e.textContent.includes('类型说明')),
      hintText: [...(d?.querySelectorAll('.el-form-item') || [])].find(e => e.textContent.includes('类型说明'))?.textContent.replace(/\s+/g, ' ').trim() || '',
    }
  })
  must(dlg.title === '新建检验单', '打开新建检验单弹窗', dlg.title)
  must(dlg.radios.length === 3 && dlg.radios[0] === '首检' && dlg.radios[1] === '末检' && dlg.radios[2] === '抽检',
    '新建检验类型仅三项且顺序正确', dlg.radios.join(','))
  must(dlg.hint && ['首检', '末检', '抽检'].every(t => dlg.hintText.includes(t)), '弹窗含类型说明', dlg.hintText)
  await page.screenshot({ path: OUT + 'ipqc-create.png', fullPage: false })

  // 10. 选择首检 + 关联单据 → 创建 → 列表回显
  await page.evaluate(() => {
    const r = [...document.querySelectorAll('.el-dialog .el-radio')].find(e => e.textContent.trim() === '首检')
    r?.click()
  })
  await sleep(220)
  const pickedRef = await pickSelect('关联单据', '')
  must(pickedRef, '已选择关联单据')
  await clickBtn('创建')
  await sleep(700)
  const msg = await messages()
  must(msg.includes('检验单已创建'), '创建成功提示', msg.slice(0, 90))
  const first = await typeCells()
  must(first[0]?.text === '首检', '新建首检单出现在首行且类型正确', first[0]?.text)
  const leg2 = await legend()
  const c2 = (await dbTypes()).c
  must(leg2.some(s => s.startsWith('首检') && s.includes(String(c2.首检))), '类型分布统计实时 +1', leg2.join(' / '))

  // 11. 详情：检验类型用标签回显
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('.table-panel .el-table__body tr')]
      .flatMap(tr => [...tr.querySelectorAll('button')]).find(x => x.textContent.trim() === '详情')
    b?.click()
  })
  await sleep(480)
  const detail = await page.evaluate(() => {
    const d = [...document.querySelectorAll('.el-dialog')].find(e => e.offsetParent !== null)
    return {
      title: d?.querySelector('.el-dialog__title')?.textContent.trim() || '',
      labels: [...(d?.querySelectorAll('.el-descriptions__label') || [])].map(e => e.textContent.trim()),
      typeTag: [...(d?.querySelectorAll('.el-descriptions .el-tag') || [])].map(e => e.textContent.trim()),
    }
  })
  must(detail.title === '检验单详情' && detail.labels.includes('检验类型'), '详情含「检验类型」描述项', detail.labels.join(','))
  must(detail.typeTag.includes('首检'), '详情检验类型以标签回显', detail.typeTag.join(','))
  await page.screenshot({ path: OUT + 'ipqc-detail.png', fullPage: false })
  await page.evaluate(() => { const b = [...document.querySelectorAll('.el-dialog__footer button')].find(x => x.textContent.includes('关闭')); b?.click() })
  await sleep(300)

  // 12. 判定弹窗标题带类型
  const hasJudge = await page.evaluate(() => {
    const b = [...document.querySelectorAll('.table-panel .el-table__body tr')]
      .flatMap(tr => [...tr.querySelectorAll('button')]).find(x => x.textContent.trim() === '判定')
    if (!b) return false
    b.click(); return true
  })
  if (hasJudge) {
    await sleep(420)
    const jt = await dialogTitle()
    must(jt.includes('检验判定') && ['首检', '末检', '抽检'].some(t => jt.includes(t)), '判定弹窗标题带检验类型', jt)
    await page.evaluate(() => { const b = [...document.querySelectorAll('.el-dialog__footer button')].find(x => x.textContent.includes('取消')); b?.click() })
    await sleep(280)
  } else must(true, '判定弹窗（当前无可判定单据，跳过）')

  // 13. 刷新后持久化（刷新回首页 → 再进检验单据）
  await page.reload({ waitUntil: 'networkidle0' })
  await sleep(600)
  await gotoInspection()
  const after = await typeCells()
  must(after[0]?.text === '首检', '刷新后新建的首检单仍持久化', after[0]?.text)

  // 14. 控制台
  must(consoleErrors.length === 0, '控制台零错误', consoleErrors.slice(0, 3).join(' | '))

} catch (e) {
  fail('脚本异常: ' + (e?.stack || e?.message || String(e)))
} finally {
  console.log('\n==== RESULT ====')
  console.log('FAILURES: ' + failures.length)
  console.log('CONSOLE ERRORS: ' + consoleErrors.length)
  if (failures.length) console.log(failures.join('\n'))
  await browser.close()
  process.exit(failures.length ? 1 : 0)
}
