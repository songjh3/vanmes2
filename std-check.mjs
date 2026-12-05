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
  await sleep(320)
  if (await page.evaluate(() => !!document.querySelector('.submit-btn'))) {
    await page.click('.submit-btn')
    await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 8000 })
    await sleep(320)
  }
}
async function gotoStandard() {
  await page.goto(BASE + '/quality/standard', { waitUntil: 'networkidle0' })
  await page.waitForSelector('.table-panel .el-table__body tr', { timeout: 8000 })
  await sleep(450)
}
async function setInput(labelText, value) {
  await page.evaluate(({ labelText, value }) => {
    const item = [...document.querySelectorAll('.el-dialog .el-form-item')]
      .find(e => e.querySelector('label')?.textContent.trim().includes(labelText))
    const input = item?.querySelector('input')
    if (!input) throw new Error('未找到输入框: ' + labelText)
    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }, { labelText, value })
  await sleep(140)
}
async function clickButton(text, inFooter = false) {
  await page.evaluate(({ text, inFooter }) => {
    const root = inFooter ? document.querySelector('.el-dialog__footer') : document
    const b = [...root.querySelectorAll('button')].find(x => x.textContent.trim().includes(text))
    if (!b) throw new Error('未找到按钮: ' + text)
    b.click()
  }, { text, inFooter })
  await sleep(340)
}
async function messages() {
  return page.evaluate(() => [...document.querySelectorAll('.el-message')].map(e => e.textContent.trim()).join(' | '))
}
async function dialogInfo() {
  return page.evaluate(() => ({
    title: document.querySelector('.el-dialog__title')?.textContent.trim() || '',
    labels: [...document.querySelectorAll('.el-dialog .el-form-item label')].map(e => e.textContent.trim()),
    summary: document.querySelector('.std-summary')?.textContent.replace(/\s+/g, ' ').trim() || '',
    itemRows: document.querySelectorAll('.el-dialog .std-item-table .el-table__body tr').length,
    itemHeads: [...document.querySelectorAll('.el-dialog .std-item-table .el-table__header th')].map(e => e.textContent.trim()).filter(Boolean),
    disabledInputs: [...document.querySelectorAll('.el-dialog input')].filter(i => i.disabled).length,
    totalInputs: document.querySelectorAll('.el-dialog input').length,
    footer: [...document.querySelectorAll('.el-dialog__footer button')].map(b => b.textContent.trim()),
    hasAdd: [...document.querySelectorAll('button')].some(b => b.textContent.includes('添加检验项目')),
    hasDelete: [...document.querySelectorAll('.el-dialog .std-item-table button')].some(b => b.textContent.includes('删除')),
  }))
}
async function setKeyword(v) {
  await page.evaluate(v => {
    const inp = document.querySelector('.std-toolbar input')
    inp.value = v
    inp.dispatchEvent(new Event('input', { bubbles: true }))
  }, v)
  await sleep(350)
}

try {
  await ensureLogin()
  // 清理上一轮遗留的演示标准，保证从干净的种子数据开始
  await page.evaluate(() => {
    const raw = localStorage.getItem('mes-demo-db-v1')
    if (!raw) return
    const db = JSON.parse(raw)
    db.inspectStandard = (db.inspectStandard || []).filter(r => !/演示标准/.test(String(r.name || '')))
    localStorage.setItem('mes-demo-db-v1', JSON.stringify(db))
  })
  await page.reload({ waitUntil: 'networkidle0' })
  await sleep(650)
  await gotoStandard()

  // 1. 列表结构
  const list = await page.evaluate(() => ({
    heads: [...document.querySelectorAll('.table-panel .el-table__header th')].map(e => e.textContent.trim()).filter(Boolean),
    rows: document.querySelectorAll('.table-panel .el-table__body tr').length,
    first: document.querySelector('.table-panel .el-table__body tr')?.textContent.replace(/\s+/g, ' ').trim() || '',
    newBtn: [...document.querySelectorAll('button')].some(b => b.textContent.includes('新建检验标准')),
    actions: [...document.querySelectorAll('.table-panel .el-table__body tr:first-child button')].map(b => b.textContent.trim()),
  }))
  must(list.heads.length === 8 && list.heads.includes('检验项数') && list.heads.includes('操作'), '列表 8 列结构', list.heads.join('/'))
  must(list.rows === 10, '首分页 10 条', 'rows=' + list.rows)
  must(list.newBtn, '新建检验标准按钮存在')
  must(list.actions.includes('编辑') && list.actions.includes('查看'), '操作列含编辑 / 查看', list.actions.join('/'))
  must(/STD-001/.test(list.first), '首行为 STD-001 主子表数据', list.first.slice(0, 78))
  await page.screenshot({ path: OUT + 'std-list.png' })

  // 2. 新建弹窗
  await clickButton('新建检验标准')
  let d = await dialogInfo()
  must(d.title === '新建检验标准', '弹窗标题', d.title)
  must(d.labels.length === 5 && !d.labels.includes('标准编号') && d.labels.includes('适用物料') && d.labels.includes('检验类型'), '新增隐藏标准编号（自动生成），其余 5 个字段', d.labels.join('/'))
  must(d.itemRows === 2 && d.itemHeads.some(h => h.includes('判定标准')), '检验项目主子表默认 2 行', 'rows=' + d.itemRows)
  must(/共 2 项/.test(d.summary) && /定性 1 项/.test(d.summary) && /定量 1 项/.test(d.summary), '汇总条定性/定量统计', d.summary)
  must(d.hasAdd && d.hasDelete && d.footer.includes('保存检验标准'), '添加 / 删除 / 保存按钮齐全', d.footer.join('/'))
  await page.screenshot({ path: OUT + 'std-dialog.png' })

  // 3. 必填与业务校验
  await setInput('标准名称', '')
  await clickButton('保存检验标准')
  let msg = await messages()
  must(msg.includes('请填写标准名称'), '校验：标准名称必填', msg)
  await setInput('标准名称', '演示标准 A')

  await clickButton('保存检验标准')
  msg = await messages()
  must(msg.includes('请选择适用物料'), '校验：适用物料必填', msg)

  await page.evaluate(() => {
    const item = [...document.querySelectorAll('.el-dialog .el-form-item')]
      .find(e => e.querySelector('label')?.textContent.trim().includes('适用物料'))
    const inp = item?.querySelector('input')
    if (inp) { inp.focus(); inp.click() }
  })
  await sleep(500)
  const picked = await page.evaluate(() => {
    const opts = [...document.querySelectorAll('.el-select-dropdown__item')].filter(e => e.offsetParent !== null)
    if (!opts.length) return false
    opts[0].click(); return true
  })
  must(picked, '适用物料下拉可选')
  await sleep(350)

  const setMax = async v => page.evaluate(v => {
    const tr = document.querySelectorAll('.el-dialog .std-item-table .el-table__body tr')[1]
    const inputs = tr?.querySelectorAll('.el-input-number input') || []
    if (inputs.length < 2) return { count: inputs.length }
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(inputs[1], String(v))
    inputs[1].dispatchEvent(new Event('input', { bubbles: true }))
    inputs[1].dispatchEvent(new Event('change', { bubbles: true }))
    return { count: inputs.length, min: inputs[0].value, max: inputs[1].value }
  }, v)
  const numState = await setMax(5)
  must(numState.count >= 2, '定量行含最小值 / 最大值输入', JSON.stringify(numState))
  await sleep(300)
  await clickButton('保存检验标准')
  msg = await messages()
  must(msg.includes('最小值不能大于最大值'), '校验：定量最小值不能大于最大值', msg)
  await setMax(25)
  await sleep(300)

  await clickButton('添加检验项目')
  d = await dialogInfo()
  must(d.itemRows === 3, '添加检验项目后 3 项', 'rows=' + d.itemRows)
  await clickButton('保存检验标准')
  msg = await messages()
  must(msg.includes('第 3 行检验项目名称不能为空'), '校验：检验项目名称必填', msg)
  await page.evaluate(() => {
    const tr = document.querySelectorAll('.el-dialog .std-item-table .el-table__body tr')[2]
    const inp = tr?.querySelector('input')
    if (inp) { inp.value = '包装外观'; inp.dispatchEvent(new Event('input', { bubbles: true })) }
  })
  await sleep(220)

  // 4. 保存并回显
  await clickButton('保存检验标准')
  await sleep(520)
  const saved = await page.evaluate(() => ({
    total: document.querySelector('.std-count')?.textContent.replace(/\s+/g, ' ').trim() || '',
    overlayHidden: getComputedStyle(document.querySelector('.el-overlay')).display === 'none',
  }))
  must(saved.overlayHidden, '保存后弹窗关闭')
  must(/共 19 条记录/.test(saved.total), '新建成功，总数 19 条', saved.total)
  await setKeyword('演示标准 A')
  const searched = await page.evaluate(() => ({
    rows: document.querySelectorAll('.table-panel .el-table__body tr').length,
    text: document.querySelector('.table-panel .el-table__body tr')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }))
  must(searched.rows === 1 && searched.text.includes('演示标准 A'), '关键字搜索命中新建标准', searched.text.slice(0, 86))

  // 5. 查看模式
  await page.evaluate(() => {
    const tr = document.querySelector('.table-panel .el-table__body tr')
    ;[...tr.querySelectorAll('button')].find(b => b.textContent.trim() === '查看')?.click()
  })
  await sleep(560)
  d = await dialogInfo()
  must(d.title === '检验标准详情', '查看模式标题', d.title)
  must(d.totalInputs > 0 && d.disabledInputs === d.totalInputs, '查看模式全部输入只读', `${d.disabledInputs}/${d.totalInputs}`)
  must(!d.hasAdd && !d.hasDelete && !d.footer.includes('保存检验标准') && d.footer.includes('关闭'), '查看模式仅保留关闭', d.footer.join('/'))
  await page.screenshot({ path: OUT + 'std-view.png' })

  // 6. 编辑
  await clickButton('关闭', true)
  await page.evaluate(() => {
    const tr = document.querySelector('.table-panel .el-table__body tr')
    ;[...tr.querySelectorAll('button')].find(b => b.textContent.trim() === '编辑')?.click()
  })
  await sleep(560)
  d = await dialogInfo()
  must(d.title === '编辑检验标准', '编辑模式标题', d.title)
  await setInput('标准名称', '演示标准 B')
  await clickButton('保存检验标准', true)
  await sleep(460)
  await setKeyword('演示标准 B')
  const edited = await page.evaluate(() => document.querySelector('.table-panel .el-table__body tr')?.textContent.replace(/\s+/g, ' ').trim() || '')
  must(edited.includes('演示标准 B'), '编辑后名称回显', edited.slice(0, 86))

  // 7. 刷新持久化
  await page.reload({ waitUntil: 'networkidle0' })
  await sleep(720)
  const afterReload = await page.evaluate(() => location.hash)
  must(afterReload.includes('dashboard'), '刷新回首页，无 404', afterReload)
  await gotoStandard()
  await setKeyword('演示标准 B')
  const persisted = await page.evaluate(() => document.querySelector('.table-panel .el-table__body tr')?.textContent.replace(/\s+/g, ' ').trim() || '')
  must(persisted.includes('演示标准 B'), '刷新后数据持久化（localStorage）', persisted.slice(0, 86))

  must(consoleErrors.length === 0, '控制台零错误', consoleErrors.length ? consoleErrors.join(' | ') : '')
} catch (e) {
  fail('脚本异常: ' + e.message)
} finally {
  await browser.close()
}
console.log('RESULT: ' + (failures.length ? `FAILED (${failures.length})` : 'ALL PASSED'))
process.exit(failures.length ? 1 : 0)
