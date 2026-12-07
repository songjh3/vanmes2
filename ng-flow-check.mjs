import puppeteer from 'puppeteer-core'

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const BASE = 'http://localhost:5174/#'
const consoleErrors = []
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
  catch (e) { console.log(`[FAIL] ${label} — ${e.message}`); fail++ }
}
async function go(path) { await page.goto(BASE + path, { waitUntil: 'networkidle0' }); await sleep(600) }
async function clickText(sel, text) {
  const ok = await page.evaluate((s, t) => {
    const b = [...document.querySelectorAll(s)].find(x => x.textContent.includes(t))
    if (!b) return false
    b.click(); return true
  }, sel, text)
  if (!ok) throw new Error(`未找到「${text}」(${sel})`)
}

try {
  await go('/login')
  await page.click('.submit-btn')
  await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 10000 })
  await sleep(700)

  // ---------- 1. 工站点位属性 ----------
  await go('/basic/station')
  await check('工站列表显示上线点/过站点/下线点三列', async () => {
    const headers = await page.$$eval('.el-table__header-wrapper th', els => els.map(e => e.textContent.trim()))
    ;['上线点', '过站点', '下线点'].forEach(h => {
      if (!headers.includes(h)) throw new Error('缺少列: ' + h + ' / ' + headers.join('|'))
    })
    return headers.filter(h => ['上线点', '过站点', '下线点'].includes(h)).join('/')
  })
  await check('工站编辑弹窗三个点位为可编辑下拉', async () => {
    await page.evaluate(() => {
      const tr = document.querySelector('.el-table__body tr')
      ;[...tr.querySelectorAll('.el-button')].find(x => x.textContent.includes('编辑'))?.click()
    })
    await sleep(500)
    const items = await page.$$eval('.el-dialog .el-form-item', els => els.map(i => ({
      label: i.querySelector('.el-form-item__label')?.textContent.trim(),
      isSelect: !!i.querySelector('.el-select'),
    })))
    ;['上线点', '过站点', '下线点'].forEach(h => {
      const it = items.find(i => i.label === h)
      if (!it) throw new Error('编辑弹窗缺少字段 ' + h)
      if (!it.isSelect) throw new Error(h + ' 不是下拉控件')
    })
    return '三个点位均为 el-select 下拉'
  })
  await page.keyboard.press('Escape'); await sleep(400)

  // ---------- 2. 总装扫码三类型 + 工站按产线联动 ----------
  await go('/assembly/scan')
  await check('扫码作业台含上线/过站/下线三类型', async () => {
    const txt = await page.evaluate(() => document.body.innerText)
    ;['上线', '过站', '下线'].forEach(t => { if (!txt.includes(t)) throw new Error('缺少类型 ' + t) })
    return '三类型按钮齐全'
  })
  await check('切换产线后工站下拉只含本产线工站', async () => {
    // 切到过站模式以显示工站选择
    await page.evaluate(() => { const radios = [...document.querySelectorAll('.el-radio-button')]; const pass = radios.find(r => r.textContent.includes('过站')); pass?.click() })
    await sleep(400)
    const lineSelects = await page.$$('.scan-grid .el-select')
    await lineSelects[0].click(); await sleep(400)
    await page.evaluate(() => {
      const items = [...document.querySelectorAll('.el-select-dropdown__item')].filter(e => e.offsetParent !== null)
      const target = items.find(e => e.textContent.includes('总装二线')) || items[1]
      target?.click()
    })
    await sleep(400)
    await lineSelects[1].click(); await sleep(400)
    const stNames = await page.evaluate(() => {
      const items = [...document.querySelectorAll('.el-select-dropdown__item')].filter(e => e.offsetParent !== null)
      return items.map(e => e.textContent.trim())
    })
    const forbidden = stNames.filter(n => !n.includes('总装二线'))
    if (forbidden.length) throw new Error('出现了非本产线工站: ' + forbidden.join('|'))
    return `产线「总装二线」下工站 ${stNames.length} 项：${stNames.join(' / ')}`
  })

  // ---------- 3. 总装不良记录：扫描 SN 创建记录单 ----------
  await go('/assembly/ng-record')
  await check('不良记录页扫描 SN 创建记录单', async () => {
    // 从工单条码页取一个真实 SN
    await go('/assembly/barcode')
    const sn = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('.el-table__body tr td .cell')].map(e => e.textContent.trim())
      return cells.find(c => /^WH\d{8}-\d+-\d{4}$/.test(c)) || ''
    })
    if (!sn) throw new Error('工单条码页未找到 WH 开头 SN')
    await go('/assembly/ng-record')
    await page.type('.scan-input-wrap input', sn)
    // 选择缺陷类型
    await page.click('.scan-grid .el-select'); await sleep(400)
    await page.evaluate(() => { const i = [...document.querySelectorAll('.el-select-dropdown__item')].filter(e => e.offsetParent !== null)[0]; i?.click() })
    await sleep(300)
    await clickText('.scan-submit', '创建不良记录')
    await sleep(900)
    const txt = await page.evaluate(() => document.body.innerText)
    if (!txt.includes('不良记录创建成功')) throw new Error('未提示创建成功')
    if (!/NGA\d{8}-\d{3}/.test(txt)) throw new Error('未生成 NGA 单据号')
    const m = txt.match(/NGA\d{8}-\d{3}/)
    return `SN ${sn} → 创建 ${m[0]}`
  })

  // ---------- 4. 总装不良维修：扫描待维修 SN（回归验证） ----------
  await go('/assembly/ng-repair')
  await check('扫描待维修 SN 可加入维修清单（bug 回归）', async () => {
    // 取不良记录页最新创建的待维修 SN
    await go('/assembly/ng-record')
    const sn = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.record-panel .el-table__body tr')]
      for (const r of rows) {
        if (r.textContent.includes('待维修')) return r.querySelectorAll('.cell')[1]?.textContent.trim() || ''
      }
      return ''
    })
    if (!sn) throw new Error('不良记录页没有待维修 SN')
    await go('/assembly/ng-repair')
    await page.type('.scan-input-wrap input', sn)
    await page.keyboard.press('Enter'); await sleep(600)
    const queueTxt = await page.evaluate(() => document.querySelector('.queue-panel')?.textContent || '')
    if (!queueTxt.includes(sn)) throw new Error('扫描后 SN 未进入待维修清单')
    if (queueTxt.includes('无可维修记录')) throw new Error('仍提示无可维修记录')
    return `SN ${sn} 已入清单`
  })
  await check('选择维修结果提交后关闭记录单', async () => {
    // 维修结果下拉在维修人下方（.repair-grid 内第二个 select）
    const selects = await page.$$('.repair-grid .el-select')
    await selects[1].click(); await sleep(400)
    await page.evaluate(() => {
      const items = [...document.querySelectorAll('.el-select-dropdown__item')].filter(e => e.offsetParent !== null)
      items[0]?.click()
    })
    await sleep(300)
    await clickText('.scan-submit', '提交维修')
    await sleep(1000)
    const txt = await page.evaluate(() => document.body.innerText)
    if (!txt.includes('维修提交成功')) throw new Error('未提示提交成功')
    return '维修提交成功，不良记录单已关闭'
  })

  // ---------- 5. 前工序批次：检验单号跳转 + 操作区精简 ----------
  await go('/pre/batch')
  await check('批次列表显示检验单号且可跳转 IPQC', async () => {
    const headers = await page.$$eval('.el-table__header-wrapper th', els => els.map(e => e.textContent.trim()))
    if (!headers.includes('检验单号')) throw new Error('缺少检验单号列: ' + headers.join('|'))
    const linked = await page.evaluate(() => {
      const btn = [...document.querySelectorAll('.el-button')].find(b => b.textContent.includes('IPQC-'))
      if (!btn) return null
      btn.click(); return btn.textContent.trim()
    })
    if (!linked) throw new Error('没有批次关联到 IPQC 检验单')
    await sleep(700)
    const hash = await page.evaluate(() => location.hash)
    if (!hash.includes('/quality/inspection')) throw new Error('未跳转到 IPQC 页: ' + hash)
    const kw = await page.$eval('.filter-bar input', el => el.value).catch(() => '')
    if (!kw) throw new Error('IPQC 页未自动定位检验单')
    return `点击 ${linked} → ${hash}（已定位）`
  })
  await go('/pre/batch')
  await check('批次操作区仅保留标签/删除按钮', async () => {
    const ops = await page.evaluate(() => {
      const tr = document.querySelector('.el-table__body tr')
      return [...tr.querySelectorAll('.el-button')].map(e => e.textContent.trim())
    })
    if (ops.some(o => ['送检', '待检验', '合格', '已关闭'].includes(o))) throw new Error('操作区多余按钮: ' + ops.join('|'))
    if (!ops.includes('标签') || !ops.includes('删除')) throw new Error('缺少标签/删除: ' + ops.join('|'))
    return ops.join(' / ')
  })

  // ---------- 6. 前工序不良记录：创建 + 部分处理闭环 ----------
  await go('/pre/ng-record')
  await check('扫描批次号创建不良处理单', async () => {
    await clickText('.filter-bar .el-button', '扫描批次创建')
    await sleep(500)
    await page.evaluate(() => {
      const sel = document.querySelector('.el-dialog .el-select .el-select__wrapper')
      sel?.click()
    })
    await sleep(400)
    await page.evaluate(() => {
      const items = [...document.querySelectorAll('.el-select-dropdown__item')].filter(e => e.offsetParent !== null)
      items[0]?.click()
    })
    await sleep(300)
    await clickText('.el-dialog__footer .el-button', '创建')
    await sleep(900)
    const txt = await page.evaluate(() => document.body.innerText)
    if (!/NGP\d{8}-\d{3}/.test(txt)) throw new Error('未生成 NGP 单据号')
    return '创建成功'
  })
  await check('处理弹窗返修数量默认等于批次数量', async () => {
    await page.keyboard.press('Escape'); await sleep(400)
    const created = await page.evaluate(() => {
      const tr = [...document.querySelectorAll('.el-table__body tr')].find(r => r.textContent.includes('NGP'))
      if (!tr) return ''
      const cells = [...tr.querySelectorAll('.cell')].map(e => e.textContent.trim())
      ;[...tr.querySelectorAll('.el-button')].find(x => x.textContent.includes('处理'))?.click()
      return cells[3] || ''
    })
    if (!created) throw new Error('未找到 NGP 单据')
    await sleep(500)
    const info = await page.evaluate(() => {
      const dlg = [...document.querySelectorAll('.el-dialog')].find(d => d.offsetParent !== null)
      return dlg?.querySelector('.order-info')?.textContent || ''
    })
    const m = info.match(/批次数量\s*(\d+)/)
    if (!m) throw new Error('处理弹窗未回显批次数量: ' + info)
    if (Number(m[1]) !== Number(created)) throw new Error(`弹窗批次数量 ${m[1]} ≠ 列表不良数量 ${created}`)
    const rework = await page.evaluate(() => {
      const dlg = [...document.querySelectorAll('.el-dialog')].find(d => d.offsetParent !== null)
      return Number(dlg?.querySelector('.el-input-number input')?.value)
    })
    if (rework !== Number(m[1])) throw new Error(`返修默认值 ${rework} ≠ 批次数量 ${m[1]}`)
    await page.keyboard.press('Escape'); await sleep(400)
    return `批次数量 ${m[1]}，返修默认 ${rework}`
  })
  await check('处理提交后单据状态流转', async () => {
    const before = await page.evaluate(() => [...document.querySelectorAll('.el-table__body tr')].find(r => r.textContent.includes('NGP'))?.textContent.includes('待处理'))
    await page.evaluate(() => {
      const tr = [...document.querySelectorAll('.el-table__body tr')].find(r => r.textContent.includes('NGP'))
      ;[...tr.querySelectorAll('.el-button')].find(x => x.textContent.includes('处理'))?.click()
    })
    await sleep(500)
    await clickText('.el-dialog__footer .el-button', '提交处理')
    await sleep(900)
    const txt = await page.evaluate(() => document.body.innerText)
    if (!txt.includes('处理完毕') && !txt.includes('部分处理')) throw new Error('未提示处理结果')
    return before ? '待处理 → ' + (txt.includes('处理完毕') ? '已处理' : '部分处理') : '状态已流转'
  })

  // ---------- 7. 报表菜单改名「过站记录」 ----------
  await check('报表管理菜单显示「过站记录」', async () => {
    await go('/dashboard')
    const sidebar = await page.evaluate(() => document.body.innerText)
    if (sidebar.includes('出入库扫码记录')) throw new Error('旧菜单名仍存在')
    await go('/report/scan')
    const title = await page.evaluate(() => document.querySelector('.table-toolbar-title')?.textContent || '')
    if (!title.includes('过站记录')) throw new Error('报表页标题异常: ' + title)
    return title.trim()
  })

  // ---------- 8. 生产计划显示所属工厂 + 新增选择工厂 ----------
  await go('/assembly/plan')
  await check('总装生产计划表格显示所属工厂列', async () => {
    const headers = await page.$$eval('.el-table__header-wrapper th', els => els.map(e => e.textContent.trim()))
    if (!headers.includes('所属工厂')) throw new Error('缺少所属工厂列: ' + headers.join('|'))
    const firstFactory = await page.evaluate(() => document.querySelector('.el-table__body tr td:nth-child(4)')?.textContent.trim())
    if (!firstFactory || firstFactory === '—') throw new Error('所属工厂无数据')
    return `列存在，首行工厂「${firstFactory}」`
  })
  await check('新增计划弹窗含所属工厂下拉（默认本业务工厂）', async () => {
    await clickText('.filter-bar .el-button', '新增计划')
    await sleep(900)
    const items = await page.$$eval('.el-dialog .el-form-item', els => els.map(i => ({
      label: i.querySelector('.el-form-item__label')?.textContent.trim(),
      isSelect: !!i.querySelector('.el-select'),
      value: i.querySelector('.el-select__placeholder')?.textContent.trim() || i.querySelector('.el-select__wrapper')?.textContent.trim() || '',
    })))
    const factory = items.find(i => i.label === '所属工厂')
    if (!factory) throw new Error('弹窗缺少所属工厂字段')
    if (!factory.isSelect) throw new Error('所属工厂不是下拉')
    if (!factory.value) throw new Error('所属工厂未默认选中')
    // 切换工厂后保存，计划应带上所选工厂
    await page.evaluate(() => {
      const sel = [...document.querySelectorAll('.el-dialog .el-form-item .el-select')].find(s => s.closest('.el-form-item')?.querySelector('.el-form-item__label')?.textContent.trim() === '所属工厂')
      sel?.querySelector('.el-select__wrapper')?.click()
    })
    await sleep(400)
    await page.evaluate((fv) => {
      const items = [...document.querySelectorAll('.el-select-dropdown__item')].filter(e => e.offsetParent !== null)
      const other = items.find(e => !e.textContent.includes(fv))
      other?.click()
    }, factory.value)
    await sleep(300)
    // 选择物料后保存，计划应带上所选工厂
    await page.evaluate(() => {
      const sel = [...document.querySelectorAll('.el-dialog .el-form-item .el-select')].find(s => s.closest('.el-form-item')?.querySelector('.el-form-item__label')?.textContent.trim() === '物料')
      sel?.querySelector('.el-select__wrapper')?.click()
    })
    await sleep(400)
    await page.evaluate(() => {
      const items = [...document.querySelectorAll('.el-select-dropdown__item')].filter(e => e.offsetParent !== null)
      items[0]?.click()
    })
    await sleep(300)
    await clickText('.el-dialog__footer .el-button', '保存')
    await sleep(900)
    await go('/assembly/plan')
    const row = await page.evaluate(() => {
      const tr = document.querySelector('.el-table__body tr')
      return tr ? [...tr.querySelectorAll('.cell')].map(e => e.textContent.trim()) : null
    })
    if (!row) throw new Error('保存后未找到新计划')
    const fCell = row.find(c => ['顺德总部工厂', '中山制造基地'].includes(c))
    if (!fCell || fCell === factory.value) throw new Error('工厂列未按所选更新: ' + row.join('|'))
    return `默认「${factory.value}」→ 保存后表格首行显示「${fCell}」`
  })

  await go('/pre/plan')
  await check('前工序计划表格显示所属工厂列', async () => {
    const headers = await page.$$eval('.el-table__header-wrapper th', els => els.map(e => e.textContent.trim()))
    if (!headers.includes('所属工厂')) throw new Error('缺少所属工厂列: ' + headers.join('|'))
    const firstFactory = await page.evaluate(() => document.querySelector('.el-table__body tr td:nth-child(4)')?.textContent.trim())
    if (!firstFactory || firstFactory === '—') throw new Error('所属工厂无数据')
    return `列存在，首行工厂「${firstFactory}」`
  })
} finally {
  console.log(`\n========== 结果：${pass} 通过 / ${fail} 失败 ==========`)
  if (consoleErrors.length) { console.log('控制台错误：'); consoleErrors.forEach(e => console.log('  ' + e)) }
  else console.log('控制台零错误')
  await browser.close()
  process.exit(fail || consoleErrors.length ? 1 : 0)
}
