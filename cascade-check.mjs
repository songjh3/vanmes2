import puppeteer from 'puppeteer-core'

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const BASE = 'http://localhost:5174/#'
const OUT = 'C:/Users/song/WorkBuddy/2026-12-05-10-47-42/mes-demo/'
const sleep = ms => new Promise(r => setTimeout(r, ms))

let pass = 0, fail = 0
const ok = (m, extra = '') => { pass++; console.log('  [OK] ' + m + (extra ? '  ' + extra : '')) }
const bad = (m, extra = '') => { fail++; console.log('  [FAIL] ' + m + (extra ? '  ' + extra : '')) }
const must = (c, m, extra = '') => c ? ok(m, extra) : bad(m, extra)

const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900 })
const errors = []
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', e => errors.push(String(e)))

async function ensureLogin() {
  await page.goto(BASE + '/login', { waitUntil: 'networkidle0' })
  await sleep(320)
  if (await page.evaluate(() => !!document.querySelector('.submit-btn'))) {
    await page.click('.submit-btn')
    await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 8000 })
    await sleep(320)
  }
}
async function goto(route) {
  await page.goto(BASE + route, { waitUntil: 'networkidle0' })
  await page.waitForSelector('.table-panel .el-table__body tr', { timeout: 8000 })
  await sleep(420)
}
async function clickBtn(text, inFooter = false) {
  return page.evaluate(({ text, inFooter }) => {
    const root = inFooter ? document.querySelector('.el-dialog__footer') : document
    const b = [...root.querySelectorAll('button')].find(x => x.textContent.trim().includes(text))
    if (!b) return false
    b.click(); return true
  }, { text, inFooter })
}
async function setInput(labelText, value) {
  return page.evaluate(({ labelText, value }) => {
    const item = [...document.querySelectorAll('.el-dialog .el-form-item')]
      .find(e => e.querySelector('label')?.textContent.trim().includes(labelText))
    const input = item?.querySelector('input')
    if (!input) return false
    input.focus()
    const s = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    s.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
    input.blur() // 触发 el-form 的 blur 校验，清除此前的必填错误态
    return true
  }, { labelText, value })
}
/** 打开第 level 层（0-based）下拉并返回可见选项文本 */
async function openLevel(level) {
  await page.evaluate(level => {
    const row = document.querySelectorAll('.cascade-row')[level]
    row?.querySelector('.el-select__wrapper')?.click()
  }, level)
  await sleep(300)
  return page.evaluate(() => [...document.querySelectorAll('.el-select-dropdown__item')]
    .filter(e => e.offsetParent !== null).map(e => e.textContent.trim()))
}
async function pickOption(text) {
  const hit = await page.evaluate(text => {
    const o = [...document.querySelectorAll('.el-select-dropdown__item')]
      .filter(e => e.offsetParent !== null).find(e => e.textContent.trim().includes(text))
    if (!o) return false
    o.click(); return true
  }, text)
  await sleep(300)
  return hit
}
const cascadeState = () => page.evaluate(() => {
  const d = [...document.querySelectorAll('.el-dialog')].find(e => e.offsetParent !== null)
  if (!d) return null
  const rows = [...d.querySelectorAll('.cascade-row')]
  return {
    levels: rows.map(r => ({
      label: r.querySelector('.step-label > span')?.textContent.trim() || '',
      meta: r.querySelector('.step-meta')?.textContent.trim() || '',
      disabled: !!r.querySelector('.el-select.is-disabled') || !!r.querySelector('.el-select__wrapper.is-disabled'),
      placeholder: r.querySelector('.el-select__placeholder')?.textContent.trim() || '',
      selected: (r.querySelector('.el-select')?.innerText || '').replace(/\s+/g, ' ').trim(),
    })),
    path: [...d.querySelectorAll('.cascade-path .path-node')].map(e => e.textContent.trim()),
    pathText: d.querySelector('.cascade-path')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }
})
const dbState = () => page.evaluate(() => JSON.parse(localStorage.getItem('mes-demo-db-v1') || '{}'))

await ensureLogin()

/* ==================== 产线：工厂 → 车间 ==================== */
console.log('\n=== 产线管理：工厂 → 车间 逐层选择 ===')
await goto('/basic/line')
const lineHeaders = await page.evaluate(() => [...document.querySelectorAll('.table-panel .el-table__header th')].map(e => e.textContent.trim()))
must(lineHeaders.some(h => h.includes('归属路径')), '列表含「归属路径」列', lineHeaders.join(' | '))
const linePathCell = await page.evaluate(() => document.querySelector('.table-panel .el-table__body .path-cell')?.textContent.replace(/\s+/g, ' ').trim() || '')
must(linePathCell.includes('顺德总部工厂') || linePathCell.includes('中山制造基地'), '列表展示完整工厂 / 车间路径', linePathCell)
must((await page.evaluate(() => document.querySelectorAll('.table-panel .el-table__body .path-cell .path-leaf').length)) > 0, '路径叶子（车间）高亮渲染')

await clickBtn('新增')
await sleep(420)
let st = await cascadeState()
must(!!st, '新增弹窗渲染逐层级联组件')
must(st.levels.length === 2, '产线为 2 层（工厂 → 车间）', st.levels.map(l => l.label).join(' → '))
must(st.levels[0].label === '工厂' && st.levels[1].label === '车间', '层级标签正确')
must(st.levels[1].disabled && st.levels[1].placeholder.includes('请先选择工厂'), '未选工厂时车间禁用并提示', st.levels[1].placeholder)
must(st.path.length === 0 && st.pathText.includes('尚未完成选择'), '未完成选择时路径占位', st.pathText)

// 必填校验
await clickBtn('保存', true)
await sleep(320)
const errText = await page.evaluate(() => [...document.querySelectorAll('.el-form-item__error')].map(e => e.textContent.trim()).join(' | '))
must(errText.includes('请按层级完成归属选择'), '必填校验：未选归属阻止保存', errText)

// 第 1 层：工厂
let opts = await openLevel(0)
must(opts.length === 2 && opts.some(o => o.includes('顺德总部工厂')) && opts.some(o => o.includes('中山制造基地')), '工厂下拉含 2 个工厂', opts.join(' | '))
must(await pickOption('顺德总部工厂'), '选中「顺德总部工厂」')
st = await cascadeState()
must(!st.levels[1].disabled, '选工厂后车间解除禁用')
must(st.levels[1].meta.includes('2'), '顺德工厂下 2 个车间可选', st.levels[1].meta)
must(st.path.length === 1 && st.path[0].includes('顺德总部工厂'), '路径显示已选工厂', st.pathText)

// 第 2 层：车间（应按工厂过滤）
opts = await openLevel(1)
must(opts.length === 2 && opts.every(o => !o.includes('前工序车间')), '车间仅含顺德工厂的 2 个，已排除中山「前工序车间」', opts.join(' | '))
must(await pickOption('总装一车间'), '选中「总装一车间」')
st = await cascadeState()
must(st.path.length === 2 && st.path[1].includes('总装一车间'), '路径显示 工厂 › 车间', st.pathText)

// 切换上级应清空下级
await openLevel(0)
await pickOption('中山制造基地')
st = await cascadeState()
must(st.path.length === 1 && st.path[0].includes('中山制造基地'), '切换工厂后车间被清空（路径只剩工厂）', st.pathText)
opts = await openLevel(1)
must(opts.length === 1 && opts[0].includes('前工序车间'), '切换后车间选项变为中山工厂的 1 个', opts.join(' | '))
await page.keyboard.press('Escape')
await sleep(160)

// 选回顺德 → 总装一车间，填字段保存
await openLevel(0)
await pickOption('顺德总部工厂')
await openLevel(1)
await pickOption('总装一车间')
const dlLabels = await page.$$eval('.el-dialog .el-form-item__label', els => els.map(e => e.textContent.trim()))
  must(!dlLabels.some(l => l.includes('产线编码')), '新增不显示产线编码（系统自动生成）', dlLabels.join('/'))
must(await setInput('产线名称', '级联测试产线'), '填写产线名称')
await sleep(160)
await page.screenshot({ path: OUT + 'cascade-line-dialog.png' })
await clickBtn('保存', true)
await sleep(700)
let db = await dbState()
const newLine = (db.line || []).find(r => r.name === '级联测试产线')
must(!!newLine && /^L\d{3}$/.test(String(newLine.code)), '新增产线已保存且编码自动生成', 'code=' + newLine?.code)
must(newLine && String(newLine.workshopId) === '1', '产线归属落库为 workshopId=1（总装一车间）', `workshopId=${newLine?.workshopId}`)
must(newLine && !('factoryId' in newLine), '未冗余写入工厂字段，归属由外键链确定')
await sleep(260)
const lineRow = await page.evaluate(() => {
  const tr = [...document.querySelectorAll('.table-panel .el-table__body tr')].find(r => r.textContent.includes('级联测试产线'))
  return tr ? tr.querySelector('.path-cell')?.textContent.replace(/\s+/g, ' ').trim() : ''
})
must(lineRow.includes('顺德总部工厂') && lineRow.includes('总装一车间'), '新行归属路径正确', lineRow)
await page.screenshot({ path: OUT + 'cascade-line-list.png' })

// 编辑回显：应由 workshopId 反查出整条链
await page.evaluate(() => {
  const tr = [...document.querySelectorAll('.table-panel .el-table__body tr')].find(r => r.textContent.includes('级联测试产线'))
  ;[...tr.querySelectorAll('button')].find(b => b.textContent.trim() === '编辑')?.click()
})
await sleep(560)
st = await cascadeState()
must(st.levels.length === 2, '编辑弹窗仍为 2 层级联')
must(st.levels[0].selected.includes('顺德总部工厂') && st.levels[1].selected.includes('总装一车间'), '编辑反查回显 工厂 + 车间', `工厂=${st.levels[0].selected} 车间=${st.levels[1].selected}`)
must(st.path.length === 2, '编辑回显路径完整', st.pathText)
await clickBtn('取消', true)
await sleep(300)

/* ==================== 工站：工厂 → 车间 → 产线 ==================== */
console.log('\n=== 工站管理：工厂 → 车间 → 产线 逐层选择 ===')
await goto('/basic/station')
await page.waitForFunction(() => document.querySelectorAll('.table-panel .el-table__body tr').length > 0, { timeout: 8000 })
const stHeaders = await page.evaluate(() => [...document.querySelectorAll('.table-panel .el-table__header th')].map(e => e.textContent.trim()))
must(stHeaders.some(h => h.includes('归属路径')), '列表含「归属路径」列', stHeaders.join(' | '))
const stPathCell = await page.evaluate(() => document.querySelector('.table-panel .el-table__body .path-cell')?.textContent.replace(/\s+/g, ' ').trim() || '')
must(stPathCell.split('›').length === 3, '列表展示 3 级路径（工厂 / 车间 / 产线）', stPathCell)

await clickBtn('新增')
await sleep(440)
st = await cascadeState()
must(st.levels.length === 3, '工站为 3 层（工厂 → 车间 → 产线）', st.levels.map(l => l.label).join(' → '))
must(st.levels[0].label === '工厂' && st.levels[1].label === '车间' && st.levels[2].label === '产线', '层级标签正确')
must(st.levels[1].disabled && st.levels[2].disabled, '未选上级时车间与产线均禁用')
must(st.levels[2].placeholder.includes('请先选择车间'), '产线提示先选车间', st.levels[2].placeholder)

await openLevel(0)
await pickOption('顺德总部工厂')
st = await cascadeState()
must(!st.levels[1].disabled && st.levels[2].disabled, '选工厂后车间可用、产线仍锁定')
must(st.levels[1].meta.includes('2'), '顺德工厂下 2 个车间', st.levels[1].meta)

await openLevel(1)
opts = await page.evaluate(() => [...document.querySelectorAll('.el-select-dropdown__item')]
  .filter(e => e.offsetParent !== null).map(e => e.textContent.trim()))
must(opts.length === 2 && opts.every(o => !o.includes('前工序车间')), '车间按工厂过滤', opts.join(' | '))
await pickOption('总装一车间')
st = await cascadeState()
must(!st.levels[2].disabled, '选车间后产线解除禁用')

await openLevel(2)
opts = await page.evaluate(() => [...document.querySelectorAll('.el-select-dropdown__item')]
  .filter(e => e.offsetParent !== null).map(e => e.textContent.trim()))
const expectedLineCodes = await page.evaluate(() => {
  const d = JSON.parse(localStorage.getItem('mes-demo-db-v1') || '{}')
  return (d.line || []).filter(r => String(r.workshopId) === '1').map(r => r.code)
})
must(opts.length === expectedLineCodes.length && opts.every(o => expectedLineCodes.some(c => o.includes(c)))
  && opts.every(o => !/L0[3-6]/.test(o)),
  '产线仅含总装一车间下的产线（含本次新增测试线），已排除其它车间', `期望=${expectedLineCodes.join(',')} 实际=${opts.join(' | ')}`)
must(await pickOption('总装一线'), '选中「总装一线」')
st = await cascadeState()
must(st.path.length === 3, '路径显示 工厂 › 车间 › 产线', st.pathText)
must(st.path[0].includes('顺德总部工厂') && st.path[1].includes('总装一车间') && st.path[2].includes('总装一线'), '三级路径内容正确', st.path.join(' › '))

// 切换车间应清空产线并重新过滤
await openLevel(1)
await pickOption('总装二车间')
st = await cascadeState()
must(st.path.length === 2, '切换车间后产线被清空', st.pathText)
await openLevel(2)
opts = await page.evaluate(() => [...document.querySelectorAll('.el-select-dropdown__item')]
  .filter(e => e.offsetParent !== null).map(e => e.textContent.trim()))
must(opts.length === 1 && opts[0].includes('总装三线'), '产线重新过滤为总装二车间下 1 条', opts.join(' | '))
await page.keyboard.press('Escape')
await sleep(160)

// 回到总装一车间 → 总装一线，保存
await openLevel(1)
await pickOption('总装一车间')
await openLevel(2)
await pickOption('总装一线')
const dsLabels = await page.$$eval('.el-dialog .el-form-item__label', els => els.map(e => e.textContent.trim()))
  must(!dsLabels.some(l => l.includes('工站编码')), '新增不显示工站编码（系统自动生成）', dsLabels.join('/'))
must(await setInput('工站名称', '级联测试工站'), '填写工站名称')
// 工序类型（必填 select）
await page.evaluate(() => {
  const item = [...document.querySelectorAll('.el-dialog .el-form-item')]
    .find(e => e.querySelector('label')?.textContent.trim().includes('工序'))
  item?.querySelector('.el-select__wrapper')?.click()
})
await sleep(300)
await pickOption('装配')
await sleep(200)
await page.screenshot({ path: OUT + 'cascade-station-dialog.png' })
await clickBtn('保存', true)
await sleep(760)
db = await dbState()
const newStation = (db.station || []).find(r => r.name === '级联测试工站')
must(!!newStation && /^S\d{3}$/.test(String(newStation.code)), '新增工站已保存且编码自动生成', 'code=' + newStation?.code)
must(newStation && String(newStation.lineId) === '1', '工站归属落库为 lineId=1（总装一线）', `lineId=${newStation?.lineId}`)
must(newStation && !('workshopId' in newStation) && !('factoryId' in newStation), '未冗余写入上级字段，归属由 lineId 外键链确定')
const stRow = await page.evaluate(() => {
  const tr = [...document.querySelectorAll('.table-panel .el-table__body tr')].find(r => r.textContent.includes('级联测试工站'))
  return tr ? tr.querySelector('.path-cell')?.textContent.replace(/\s+/g, ' ').trim() : ''
})
must(stRow.includes('顺德总部工厂') && stRow.includes('总装一车间') && stRow.includes('总装一线'), '新行三级归属路径正确', stRow)
await page.screenshot({ path: OUT + 'cascade-station-list.png' })

// 编辑回显三级
await page.evaluate(() => {
  const tr = [...document.querySelectorAll('.table-panel .el-table__body tr')].find(r => r.textContent.includes('级联测试工站'))
  ;[...tr.querySelectorAll('button')].find(b => b.textContent.trim() === '编辑')?.click()
})
await sleep(600)
st = await cascadeState()
must(st.levels[0].selected.includes('顺德总部工厂') && st.levels[1].selected.includes('总装一车间') && st.levels[2].selected.includes('总装一线'),
  '编辑反查回显 工厂 + 车间 + 产线', `${st.levels[0].selected} / ${st.levels[1].selected} / ${st.levels[2].selected}`)
must(st.path.length === 3, '编辑回显三级路径完整', st.pathText)
await clickBtn('取消', true)
await sleep(300)

/* ==================== 刷新持久化 & 控制台 ==================== */
console.log('\n=== 持久化与控制台 ===')
await goto('/basic/line')
must(await page.evaluate(() => [...document.querySelectorAll('.table-panel .el-table__body tr')].some(r => r.textContent.includes('级联测试产线'))), '刷新后新增产线仍在（localStorage 持久化）')
await goto('/basic/station')
await page.waitForFunction(() => document.querySelectorAll('.table-panel .el-table__body tr').length > 0, { timeout: 8000 })
must(await page.evaluate(() => [...document.querySelectorAll('.table-panel .el-table__body tr')].some(r => r.textContent.includes('级联测试工站'))), '刷新后新增工站仍在')
must(errors.length === 0, '控制台零错误', errors.length ? errors.slice(0, 3).join(' | ') : '')

console.log(`\n结果：${pass} 通过 / ${fail} 失败`)
await browser.close()
process.exit(fail ? 1 : 0)
