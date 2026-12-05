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
async function clickText(sel, text) {
  const ok = await page.evaluate((s, t) => {
    const b = [...document.querySelectorAll(s)].find(x => x.textContent.includes(t))
    if (!b) return false
    b.click(); return true
  }, sel, text)
  if (!ok) throw new Error(`未找到按钮「${text}」(${sel})`)
}
async function openCreate() { await clickText('.filter-bar .el-button, .std-toolbar .el-button', '新增'); await sleep(450) }
async function closeDialog() { await page.keyboard.press('Escape'); await sleep(350) }

try {
  // ---------- 登录 ----------
  await go('/login')
  await page.click('.submit-btn')
  await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 10000 })
  await sleep(700)
  await check('登录进入总览', async () => page.url())

  // ---------- 需求 1：编码字段 ----------
  await go('/basic/factory')
  await check('工厂新增弹窗不显示「工厂编码」', async () => {
    await openCreate()
    const labels = await page.$$eval('.el-dialog .el-form-item__label', els => els.map(e => e.textContent.trim()))
    if (labels.some(l => l.includes('工厂编码'))) throw new Error('新增仍显示编码字段: ' + labels.join('/'))
    return labels.join(' / ')
  })
  await check('工厂新增保存后自动生成编码', async () => {
    await page.type('.el-dialog input.el-input__inner', '自动化验证工厂')
    await clickText('.el-dialog__footer .el-button', '保存')
    await sleep(900)
    const txt = await page.evaluate(() => document.body.innerText)
    const cells = await page.$$eval('.el-table__body tr:first-child .cell', els => els.map(e => e.textContent.trim()))
    if (!txt.includes('自动化验证工厂')) throw new Error('新增记录未出现在列表')
    const code = cells.find(c => /^F\d{3}$/.test(c))
    if (!code) throw new Error('未找到自动生成的编码: ' + cells.join(' | '))
    return `生成编码 ${code}`
  })
  await check('工厂编辑时编码字段置灰', async () => {
    await page.evaluate(() => {
      const tr = document.querySelector('.el-table__body tr')
      const b = [...tr.querySelectorAll('.el-button')].find(x => x.textContent.includes('编辑'))
      b?.click()
    })
    await sleep(450)
    const items = await page.$$eval('.el-dialog .el-form-item', els => els.map(i => ({
      label: i.querySelector('.el-form-item__label')?.textContent.trim(),
      disabled: i.querySelector('input')?.disabled ?? false,
    })))
    const code = items.find(i => i.label?.includes('工厂编码'))
    if (!code) throw new Error('编辑弹窗未显示编码字段')
    if (!code.disabled) throw new Error('编码字段未置灰')
    return '编辑弹窗编码字段 disabled=true'
  })
  await closeDialog()

  await check('检验标准新增隐藏标准编号、编辑置灰', async () => {
    await go('/quality/standard')
    await clickText('.std-toolbar .el-button', '新建检验标准')
    await sleep(450)
    const labels = await page.$$eval('.el-dialog .el-form-item__label', els => els.map(e => e.textContent.trim()))
    if (labels.some(l => l.includes('标准编号'))) throw new Error('新增仍显示标准编号')
    await closeDialog()
    await go('/quality/standard') // 重新加载，确保弹窗状态干净
    await page.evaluate(() => {
      const tr = document.querySelector('.el-table__body tr')
      const b = [...tr.querySelectorAll('.el-button')].find(x => x.textContent.includes('编辑') || x.textContent.includes('查看'))
      b?.click()
    })
    await sleep(500)
    const items = await page.$$eval('.el-dialog .el-form-item', els => els.map(i => ({
      label: i.querySelector('.el-form-item__label')?.textContent.trim(),
      disabled: i.querySelector('input')?.disabled ?? false,
    })))
    const std = items.find(i => i.label?.includes('标准编号'))
    if (!std || !std.disabled) throw new Error('查看/编辑时标准编号未置灰: ' + JSON.stringify(items))
    await closeDialog()
    return '新增隐藏 / 编辑置灰'
  })

  // ---------- 需求 2：工序字典 ----------
  await check('字典管理存在「工序」类型及字典项', async () => {
    await go('/system/dict')
    const types = await page.$$eval('.type-item', els => els.map(e => e.textContent.trim()))
    if (!types.some(t => t.includes('工序'))) throw new Error('字典类型无「工序」: ' + types.join('/'))
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('.type-item')].find(x => x.textContent.includes('工序'))
      b?.click()
    })
    await sleep(500)
    const items = await page.$$eval('.panel.items .el-table__body .cell', els => els.map(e => e.textContent.trim()))
    const need = ['上料', '装配', '检测', '包装', '入库']
    const missing = need.filter(n => !items.some(i => i === n))
    if (missing.length) throw new Error('工序字典缺少: ' + missing.join('/'))
    return `${types.length} 类 / 工序项 ${items.filter(i => need.includes(i)).length} 条命中`
  })
  await check('工站新增的工序下拉来自字典且显示来源提示', async () => {
    await go('/basic/station')
    await openCreate()
    const hint = await page.$$eval('.field-hint', els => els.map(e => e.textContent.trim()))
    if (!hint.some(h => h.includes('字典管理 → 工序'))) throw new Error('缺少数据来源提示')
    await page.evaluate(() => {
      const item = [...document.querySelectorAll('.el-dialog .el-form-item')]
        .find(i => i.querySelector('.el-form-item__label')?.textContent.includes('工序'))
      item?.querySelector('.el-select__wrapper')?.click()
    })
    await sleep(500)
    const opts = await page.$$eval('.el-select-dropdown__item', els => els.filter(e => e.offsetParent).map(e => e.textContent.trim()))
    if (opts.length !== 8) throw new Error(`工序下拉项应为 8 个字典项，实际 ${opts.length}: ${opts.join('/')}`)
    if (!opts.includes('上料') || !opts.includes('装配') || !opts.includes('钣金')) throw new Error('下拉未取到字典项: ' + opts.join('/'))
    await closeDialog()
    return `字典项 ${opts.length} 个：${opts.join('/')}`
  })
  await check('旧数据迁移自动补齐工序字典', async () => {
    await page.evaluate(() => {
      const key = 'mes-demo-db-v1'
      const db = JSON.parse(localStorage.getItem(key))
      db.sysDict = db.sysDict.filter(d => d.code !== 'process_type')
      db.sysDictItem = db.sysDictItem.filter(i => i.dictId !== 5)
      localStorage.setItem(key, JSON.stringify(db))
    })
    await page.reload({ waitUntil: 'networkidle0' }); await sleep(800)
    await go('/system/dict')
    const types = await page.$$eval('.type-item', els => els.map(e => e.textContent.trim()))
    if (!types.some(t => t.includes('工序'))) throw new Error('迁移后仍无「工序」字典')
    return '迁移补齐成功'
  })

  // ---------- 需求 3：布局 ----------
  for (const [path, name] of [
    ['/basic/factory', '工厂管理'], ['/assembly/plan', '生产计划'],
    ['/quality/standard', '检验标准'], ['/dashboard', '总经理驾驶舱'], ['/system/dict', '字典管理'],
  ]) {
    await check(`布局 · ${name}：无标题备注、按钮与重置同一行`, async () => {
      await go(path)
      const titles = await page.$$eval('.page-title, .page-desc', els => els.length)
      if (titles) throw new Error('仍存在页面标题/备注')
      const bar = await page.$('.filter-bar, .std-toolbar')
      if (!bar) throw new Error('缺少工具条')
      const groups = await page.$$eval('.filter-bar .el-form-item, .std-toolbar', els => els.map(e => e.innerText.trim()))
      const merged = groups.some(g => g.includes('重置') && /新增|新建|创建|导出|同步|接入|拆分|打印|录入/.test(g))
      if (path !== '/dashboard' && path !== '/system/dict' && !merged) {
        throw new Error('操作按钮未与重置按钮同组: ' + groups.map(g => g.slice(0, 40)).join(' || '))
      }
      const tops = await page.$$eval('.filter-bar .el-button, .std-toolbar .el-button', els => els.map(e => Math.round(e.getBoundingClientRect().top)))
      if (tops.length > 1 && Math.max(...tops) - Math.min(...tops) > 3) throw new Error('按钮换行了: ' + tops.join(','))
      return `按钮 ${tops.length} 个，同一行`
    })
  }

  // ---------- 需求 4：容器标签预览 ----------
  await check('容器台账预览按钮在编辑之前且弹出标签预览', async () => {
    await go('/basic/container')
    const acts = await page.$$eval('.el-table__body tr:first-child .cell .el-button', els => els.map(e => e.textContent.trim()))
    if (acts[0] !== '预览' || !acts.includes('编辑')) throw new Error('操作列异常: ' + acts.join('/'))
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('.el-table__body tr:first-child .el-button')].find(x => x.textContent.includes('预览'))
      b?.click()
    })
    await sleep(700)
    const title = await page.$eval('.el-dialog__title', e => e.textContent.trim())
    if (!title.includes('容器标签预览')) throw new Error('未打开标签预览: ' + title)
    const labels = await page.$$eval('.label-item', els => els.length)
    const rects = await page.$$eval('.label-item svg rect', els => els.length)
    if (!labels || !rects) throw new Error(`条码未渲染 labels=${labels} rects=${rects}`)
    return `${labels} 个标签 / ${rects} 个条码矩形`
  })

  // ---------- 需求 5：标签页右键菜单 ----------
  await check('标签右键菜单支持关闭其他', async () => {
    await go('/basic/material'); await go('/basic/line'); await go('/equipment/ledger')
    const before = await page.$$eval('.tags-scroll .tag', els => els.map(e => e.innerText.trim()))
    if (before.length < 4) throw new Error('标签数量不足: ' + before.join('/'))
    const target = await page.$eval('.tags-scroll .tag:nth-child(2)', e => e.innerText.trim())
    await page.click('.tags-scroll .tag:nth-child(2)', { button: 'right' })
    await sleep(350)
    const items = await page.$$eval('.tag-menu .tag-menu-item', els => els.map(e => e.textContent.trim()))
    for (const t of ['关闭当前', '关闭其他', '关闭左侧', '关闭右侧', '关闭全部']) {
      if (!items.includes(t)) throw new Error('菜单缺少「' + t + '」')
    }
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('.tag-menu-item')].find(x => x.textContent.includes('关闭其他'))
      b?.click()
    })
    await sleep(600)
    const after = await page.$$eval('.tags-scroll .tag', els => els.map(e => e.innerText.trim()))
    const menuGone = await page.$$eval('.tag-menu', els => els.length)
    if (menuGone) throw new Error('菜单未关闭')
    if (after.length !== 2 || !after.some(t => t.includes('总经理驾驶舱')) || !after.some(t => t.includes(target.replace(/\s/g, '')))) {
      throw new Error('关闭其他结果异常: ' + after.join(' / '))
    }
    return `${before.length} → ${after.length} 个标签（保留首页 + ${target}）`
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
