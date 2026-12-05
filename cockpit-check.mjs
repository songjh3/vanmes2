import puppeteer from 'puppeteer-core'

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const BASE = 'http://localhost:5174/#'
const consoleErrors = []
const checkFails = []
let pass = 0, fail = 0

const browser = await puppeteer.launch({
  executablePath: EDGE, headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1600, height: 950 })
page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(`CONSOLE: ${msg.text()}`) })
page.on('pageerror', err => consoleErrors.push(`PAGEERROR: ${err.message}`))

const sleep = ms => new Promise(r => setTimeout(r, ms))
async function check(label, fn) {
  try { const r = await fn(); console.log(`[PASS] ${label}${r ? ' — ' + r : ''}`); pass++ }
  catch (e) { console.log(`[FAIL] ${label} — ${e.message}`); checkFails.push(`${label}: ${e.message}`); fail++ }
}
async function go(path) { await page.goto(BASE + path, { waitUntil: 'networkidle0' }); await sleep(500) }
async function bodyText() { return page.evaluate(() => document.body.innerText) }
async function clickText(sel, text) {
  const ok = await page.evaluate((s, t) => {
    const b = [...document.querySelectorAll(s)].find(x => x.textContent.includes(t))
    if (!b) return false
    b.click(); return true
  }, sel, text)
  if (!ok) throw new Error(`未找到按钮「${text}」(${sel})`)
}
async function fillInput(sel, value, idx = 0) {
  const handles = await page.$$(sel)
  const h = handles[idx]
  if (!h) throw new Error(`未找到输入框 ${sel} #${idx}`)
  await h.click({ clickCount: 3 })
  await page.keyboard.press('Backspace')
  await h.type(value)
}
/** 点击第 idx 个可见下拉并选中包含文本的选项 */
async function pickOption(wrapperSel, idx, text) {
  await page.evaluate((s, i) => {
    const els = [...document.querySelectorAll(s)]
    els[i]?.click()
  }, wrapperSel, idx)
  await sleep(320)
  const ok = await page.evaluate(t => {
    const items = [...document.querySelectorAll('.el-select-dropdown__item')].filter(e => e.offsetParent !== null)
    const el = items.find(x => x.textContent.includes(t))
    if (!el) return false
    el.click(); return true
  }, text)
  if (!ok) throw new Error(`下拉未找到「${text}」`)
  await sleep(320)
}
async function dbTable(name) {
  return page.evaluate(n => {
    const raw = localStorage.getItem('mes-demo-db-v1')
    return raw ? (JSON.parse(raw)[n] || []) : []
  }, name)
}

try {
  // ---------- 登录 ----------
  await go('/login')
  await page.click('.submit-btn')
  await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 10000 })
  await sleep(800)

  // ---------- 菜单与标签：新页面可见、首页改名 ----------
  await check('菜单迁移：新增 3 个页面 + 首页改名', async () => {
    const menus = await page.evaluate(() => {
      const raw = localStorage.getItem('mes-demo-user')
      return raw ? (JSON.parse(raw).menus || []) : []
    })
    const paths = menus.map(m => m.path)
    for (const p of ['/basic/bom', '/basic/keypart', '/assembly/keypart-rebind']) {
      if (!paths.includes(p)) throw new Error('菜单缺少 ' + p)
    }
    const home = menus.find(m => m.path === '/dashboard')
    if (!home || home.name !== '总经理驾驶舱') throw new Error('首页未改名: ' + JSON.stringify(home))
    return `${menus.length} 个菜单，含 3 个新增页面`
  })

  await check('侧边栏与标签显示新名称', async () => {
    const side = await page.$$eval('.el-menu-item, .el-sub-menu__title', els => els.map(e => e.textContent.trim()).join('|'))
    for (const t of ['总经理驾驶舱', 'BOM管理', '关键件维护', '关键件换绑']) {
      if (!side.includes(t)) throw new Error('侧栏缺少「' + t + '」')
    }
    const tags = await page.$$eval('.tags-scroll .tag', els => els.map(e => e.innerText.trim()))
    if (!tags.some(t => t.includes('总经理驾驶舱'))) throw new Error('默认标签未改名: ' + tags.join('/'))
    return tags.join(' / ')
  })

  // ---------- 需求 1：BOM 管理左右结构 ----------
  await check('BOM 页面默认展示演示物料与下层物料', async () => {
    await go('/basic/bom')
    const panels = await page.$$eval('.bom-layout .panel', els => els.length)
    if (panels !== 2) throw new Error('非左右结构，panel 数=' + panels)
    const tree = await page.$eval('.bom-tree-panel', e => e.innerText)
    if (!tree.includes('8991003001042') || !tree.includes('手控器组件总成')) throw new Error('左树缺少演示物料: ' + tree.slice(0, 120))
    const rows = await page.$$eval('.bom-list-panel .el-table__body tr', els => els.length)
    if (rows !== 7) throw new Error('右侧下层物料行数异常: ' + rows)
    const head = await page.$eval('.bom-list-panel .el-table__header-wrapper', e => e.innerText)
    for (const c of ['子项行', '用量', '母件系数', '件用单位', '发料方式']) {
      if (!head.includes(c)) throw new Error('表头缺少「' + c + '」')
    }
    const txt = await bodyText()
    if (!txt.includes('PLM 下发') || !txt.includes('仅提供查询')) throw new Error('缺少 PLM 只读说明')
    return `左侧树 / 右侧 ${rows} 行下层物料`
  })

  await check('BOM 仅按上层物料查询下层（M001）', async () => {
    await fillInput('.filter-bar input.el-input__inner', 'M001')
    await clickText('.filter-bar .el-button', '查询')
    await sleep(450)
    const tree = await page.$eval('.bom-tree-panel', e => e.innerText)
    if (!tree.includes('燃气热水器整机')) throw new Error('未切换到 M001 BOM: ' + tree.slice(0, 100))
    const table = await page.$eval('.bom-list-panel .el-table__body', e => e.innerText)
    if (!table.includes('M003') || !table.includes('燃烧器组件')) throw new Error('未显示 M001 下层物料: ' + table.slice(0, 150))
    const rows = await page.$$eval('.bom-list-panel .el-table__body tr', els => els.length)
    return `M001 下层 ${rows} 项`
  })

  await check('BOM 左树点击子节点可查看下一层', async () => {
    await clickText('.filter-bar .el-button', '重置')
    await sleep(450)
    const clicked = await page.evaluate(() => {
      const n = [...document.querySelectorAll('.bom-tree-panel .tree-node')].find(x => x.textContent.includes('控制盒上盖'))
      if (!n) return false
      n.closest('.el-tree-node__content')?.click()
      return true
    })
    if (!clicked) throw new Error('未找到「控制盒上盖」树节点')
    await sleep(400)
    const table = await page.$eval('.bom-list-panel .el-table__body', e => e.innerText)
    if (!table.includes('面贴膜')) throw new Error('未显示下一层物料: ' + table.slice(0, 150))
    const rows = await page.$$eval('.bom-list-panel .el-table__body tr', els => els.length)
    return `下一层 ${rows} 项`
  })

  // ---------- 需求 2：关键件维护联动 ----------
  await check('关键件维护列表与联动新增', async () => {
    await go('/basic/keypart')
    const before = await page.$$eval('.el-table__body tr', els => els.length)
    if (before < 4) throw new Error('演示配置不足: ' + before)
    await clickText('.filter-bar .el-button', '新增')
    await sleep(500)
    // 主物料 → 关键件（BOM 下层）→ 工序（字典）
    await pickOption('.el-dialog .el-select__wrapper', 0, '燃气热水器整机')
    await sleep(350)
    const childOpts = await page.evaluate(() => {
      const els = [...document.querySelectorAll('.el-dialog .el-select__wrapper')]
      els[1]?.click()
      return true
    })
    if (!childOpts) throw new Error('关键件下拉不可点')
    await sleep(350)
    const childItems = await page.$$eval('.el-select-dropdown__item', els =>
      els.filter(e => e.offsetParent !== null).map(e => e.textContent.trim()))
    if (!childItems.some(t => t.includes('燃烧器组件'))) throw new Error('关键件下拉未联动 BOM 下层: ' + childItems.join('/'))
    await page.evaluate(() => {
      const items = [...document.querySelectorAll('.el-select-dropdown__item')].filter(e => e.offsetParent !== null)
      items.find(x => x.textContent.includes('燃烧器组件'))?.click()
    })
    await sleep(300)
    // 工序下拉：应来自工序字典（8 项）
    await page.evaluate(() => {
      const els = [...document.querySelectorAll('.el-dialog .el-select__wrapper')]
      els[2]?.click()
    })
    await sleep(350)
    const procItems = await page.$$eval('.el-select-dropdown__item', els =>
      els.filter(e => e.offsetParent !== null).map(e => e.textContent.trim()))
    if (procItems.length < 6 || !procItems.some(t => t.includes('上料'))) throw new Error('工序字典选项异常: ' + procItems.join('/'))
    await page.evaluate(() => {
      const items = [...document.querySelectorAll('.el-select-dropdown__item')].filter(e => e.offsetParent !== null)
      items.find(x => x.textContent.trim() === '上料')?.click()
    })
    await sleep(300)
    await clickText('.el-dialog__footer .el-button', '保存')
    await sleep(700)
    const after = await page.$$eval('.el-table__body tr', els => els.length)
    if (after !== before + 1) throw new Error(`保存后未新增记录 ${before} → ${after}`)
    const cfg = await dbTable('keyPartConfig')
    const added = cfg.find(c => c.processType === '上料')
    if (!added || Number(added.mainMaterialId) !== 1 || Number(added.childMaterialId) !== 3) throw new Error('配置未正确落库: ' + JSON.stringify(added))
    return `${before} → ${after} 条，工序 ${procItems.length} 项来自字典`
  })

  // ---------- 需求 3：总装扫码工序联动关键件绑定 ----------
  await check('总装扫码命中工序弹窗绑定关键件', async () => {
    await go('/assembly/scan')
    // 选择「装配」工站
    await page.evaluate(() => {
      const items = [...document.querySelectorAll('.scan-grid .el-form-item')]
      const it = items.find(x => x.querySelector('.el-form-item__label')?.textContent.includes('工站'))
      it?.querySelector('.el-select__wrapper')?.click()
    })
    await sleep(350)
    const okStation = await page.evaluate(() => {
      const items = [...document.querySelectorAll('.el-select-dropdown__item')].filter(e => e.offsetParent !== null)
      const el = items.find(x => x.textContent.includes('装配站'))
      if (!el) return false
      el.click(); return true
    })
    if (!okStation) throw new Error('未找到装配工站')
    await sleep(300)
    const notice = await bodyText()
    if (!notice.includes('已配置') || !notice.includes('关键件')) throw new Error('未显示关键件配置提示')
    // 找一个主物料 = M001 且未上线的条码
    const bc = await page.evaluate(() => {
      const db = JSON.parse(localStorage.getItem('mes-demo-db-v1'))
      return (db.barcode || []).find(b => Number(b.materialId) === 1 && b.status === '未使用')
    })
    if (!bc) throw new Error('无可用 M001 条码')
    await fillInput('.scan-input-wrap input.el-input__inner', bc.barcode)
    await clickText('.scan-submit', '确认上线扫码')
    await sleep(800)
    const title = await page.$eval('.el-dialog__title', e => e.textContent.trim()).catch(() => '')
    if (!title.includes('关键件扫描绑定')) throw new Error('未弹出关键件绑定窗口: ' + title)
    const inputs = await page.$$('.el-dialog .el-table .el-input__inner')
    if (inputs.length < 2) throw new Error('关键件明细行不足: ' + inputs.length)
    const beforeKp = (await dbTable('keyPartScan')).length
    await fillInput('.el-dialog .el-table .el-input__inner', 'KP-M003-BIND-001', 0)
    await fillInput('.el-dialog .el-table .el-input__inner', 'KP-M004-BIND-001', 1)
    await clickText('.el-dialog__footer .el-button', '确认绑定')
    await sleep(800)
    const afterKp = (await dbTable('keyPartScan')).length
    if (afterKp !== beforeKp + 2) throw new Error(`绑定记录未写入 ${beforeKp} → ${afterKp}`)
    const result = await bodyText()
    if (!result.includes('关键件已绑定')) throw new Error('未提示绑定成功')
    return `工站装配 → 弹窗绑定 2 个关键件（记录 ${beforeKp} → ${afterKp}）`
  })

  // ---------- 需求 3：关键件换绑 + 报表同步 ----------
  await check('关键件换绑提交写入列表并同步报表', async () => {
    await go('/assembly/keypart-rebind')
    const sn = await page.evaluate(() => {
      const db = JSON.parse(localStorage.getItem('mes-demo-db-v1'))
      return (db.barcode || [])[0]?.barcode || ''
    })
    if (!sn) throw new Error('无可用 SN')
    const newBarcode = 'KP-M003-REBIND-CHECK'
    const inputs = '.scan-input-wrap input.el-input__inner'
    await fillInput(inputs, sn, 0)
    await fillInput(inputs, 'KP-M003-02000', 1)
    await fillInput(inputs, newBarcode, 2)
    await page.evaluate(() => {
      const items = [...document.querySelectorAll('.scan-grid .el-form-item')]
      const it = items.find(x => x.querySelector('.el-form-item__label')?.textContent.includes('更换原因'))
      it?.querySelector('.el-select__wrapper')?.click()
    })
    await sleep(350)
    const okReason = await page.evaluate(() => {
      const items = [...document.querySelectorAll('.el-select-dropdown__item')].filter(e => e.offsetParent !== null)
      const el = items.find(x => x.textContent.includes('来料不良'))
      if (!el) return false
      el.click(); return true
    })
    if (!okReason) throw new Error('未找到更换原因')
    await sleep(300)
    const before = (await dbTable('keyPartReplace')).length
    await clickText('.scan-submit', '确认换绑提交')
    await sleep(900)
    const result = await bodyText()
    if (!result.includes('换绑成功')) throw new Error('未提示换绑成功: ' + result.slice(-200))
    const after = (await dbTable('keyPartReplace')).length
    if (after !== before + 1) throw new Error(`更换记录未写入 ${before} → ${after}`)
    const list = await page.$eval('.record-panel .el-table__body', e => e.innerText)
    if (!list.includes(newBarcode)) throw new Error('本页流水未显示新记录')
    await go('/report/replace')
    const report = await page.$eval('.el-table__body', e => e.innerText)
    if (!report.includes(newBarcode)) throw new Error('关键件更换记录报表未同步')
    return `写入 ${after} 条，报表同步可见 ${newBarcode}`
  })

  // ---------- 需求 4：总经理驾驶舱 + 工厂切换 ----------
  await check('驾驶舱默认全部工厂，含 KPI 与 3 张图表', async () => {
    await go('/dashboard')
    const hero = await page.$eval('.cockpit-hero', e => e.innerText)
    if (!hero.includes('总经理驾驶舱')) throw new Error('缺少驾驶舱标识')
    const metrics = await page.$$eval('.cockpit-metrics .metric', els => els.length)
    if (metrics !== 6) throw new Error('KPI 卡数量异常: ' + metrics)
    const canvas = await page.$$eval('canvas', els => els.length)
    if (canvas < 3) throw new Error('图表数量不足: ' + canvas)
    const scope = await page.$eval('.filter-bar', e => e.innerText)
    if (!scope.includes('全部工厂')) throw new Error('默认不是全部工厂: ' + scope.slice(0, 100))
    return `${metrics} 张 KPI / ${canvas} 张图表 / 默认全部工厂`
  })

  await check('切换工厂后指标与图表按范围重算', async () => {
    const readKpi = () => page.$$eval('.cockpit-metrics .metric-value', els => els.map(e => e.textContent.trim()))
    const allKpi = await readKpi()
    await pickOption('.filter-bar .el-select__wrapper', 0, '顺德总部工厂')
    await sleep(700)
    const scope = await bodyText()
    if (!scope.includes('数据范围：顺德总部工厂')) throw new Error('范围标签未更新')
    const oneKpi = await readKpi()
    if (JSON.stringify(allKpi) === JSON.stringify(oneKpi)) throw new Error('切换工厂后 KPI 未变化: ' + allKpi.join('/'))
    const title = await bodyText()
    if (!title.includes('各车间产能对比')) throw new Error('产能对比未切换为车间维度')
    const canvas = await page.$$eval('canvas', els => els.length)
    if (canvas < 3) throw new Error('切换后图表丢失: ' + canvas)
    await pickOption('.filter-bar .el-select__wrapper', 0, '全部工厂')
    await sleep(600)
    const back = await readKpi()
    if (JSON.stringify(back) !== JSON.stringify(allKpi)) throw new Error('切回全部工厂未还原: ' + back.join('/'))
    return `全部 ${allKpi[0]} → 顺德 ${oneKpi[0]} → 全部 ${back[0]}（工单数）`
  })

  // ---------- 控制台 ----------
  await check('控制台零错误', async () => {
    if (consoleErrors.length) throw new Error(consoleErrors.join(' | '))
    return '0 error'
  })
} catch (e) {
  console.log('[FATAL]', e.message)
  checkFails.push('FATAL: ' + e.message)
  fail++
} finally {
  console.log(`\n===== 结果：${pass} PASS / ${fail} FAIL / 控制台错误 ${consoleErrors.length} =====`)
  if (checkFails.length) console.log(checkFails.map(f => ' - ' + f).join('\n'))
  await browser.close()
  if (fail) process.exit(1)
}
