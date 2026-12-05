import puppeteer from 'puppeteer-core'

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const BASE = 'http://localhost:5174/#'
const OUT = 'C:/Users/song/WorkBuddy/2026-12-05-10-47-42/mes-demo/'
const failures = []
const consoleErrors = []
const sleep = ms => new Promise(r => setTimeout(r, ms))
const pass = m => console.log('[PASS] ' + m)
const fail = m => { failures.push(m); console.log('[FAIL] ' + m) }
const must = (c, label, extra = '') => c ? pass(label + (extra ? ' — ' + extra : '')) : fail(label + (extra ? ' — ' + extra : ''))

const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const page = await browser.newPage()
await page.setViewport({ width: 1600, height: 980 })
page.on('pageerror', e => consoleErrors.push('PAGEERROR: ' + e.message))
page.on('console', m => { if (m.type() === 'error') consoleErrors.push('CONSOLE: ' + m.text()) })

async function ensureLogin() {
  await page.goto(BASE + '/login', { waitUntil: 'networkidle0' })
  await sleep(350)
  if (await page.evaluate(() => !!document.querySelector('.submit-btn'))) await page.click('.submit-btn')
  await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 8000 })
  await sleep(350)
}
async function gotoIpqc() {
  await page.goto(BASE + '/quality/inspection', { waitUntil: 'networkidle0' })
  await page.waitForSelector('.table-panel .el-table__body tr', { timeout: 8000 })
  await sleep(520)
}
const msg = () => page.evaluate(() => [...document.querySelectorAll('.el-message')].map(e => e.textContent.trim()).join(' | '))
const heads = () => page.evaluate(() => [...document.querySelectorAll('.table-panel .el-table__header th')].map(e => e.textContent.trim()).filter(Boolean))
async function clickBtn(text, dialogOnly = false) {
  return page.evaluate(({ text, dialogOnly }) => {
    const root = dialogOnly ? ([...document.querySelectorAll('.el-dialog')].find(e => e.offsetParent !== null) || document) : document
    const b = [...root.querySelectorAll('button')].filter(x => x.offsetParent !== null)
      .find(x => x.textContent.trim() === text || x.textContent.trim().includes(text))
    if (!b) return false
    b.click(); return true
  }, { text, dialogOnly })
}
const dlg = () => page.evaluate(() => {
  const d = [...document.querySelectorAll('.el-dialog')].find(e => e.offsetParent !== null)
  return d ? {
    title: d.querySelector('.el-dialog__title')?.textContent.trim() || '',
    descLabels: [...d.querySelectorAll('.el-descriptions__label')].map(e => e.textContent.trim()),
    stdBar: !!d.querySelector('.ipqc-std-bar'),
    sampleTabs: d.querySelectorAll('.ipqc-sample-tab').length,
    projectRows: [...d.querySelectorAll('.el-table__body tr')].filter(tr => tr.querySelectorAll('td').length >= 6).length,
    footer: [...d.querySelectorAll('.el-dialog__footer button')].map(b => b.textContent.trim()),
    overall: d.querySelector('.ipqc-overall')?.textContent.replace(/\s+/g, ' ').trim() || '',
    readonlyTip: !!d.querySelector('.ipqc-readonly-tip'),
    disabledInputs: [...d.querySelectorAll('input')].filter(i => i.disabled).length,
    totalInputs: d.querySelectorAll('input').length,
  } : null
})
async function db() {
  return page.evaluate(() => {
    const raw = localStorage.getItem('mes-demo-db-v1')
    return raw ? JSON.parse(raw) : {}
  })
}
async function setNativeInput(selectorFn, value) {
  // selectorFn 在页面上下文执行，返回目标 input
  return page.evaluate(({ value }) => {
    const input = (() => {
      const trs = [...document.querySelectorAll('.el-dialog .el-table__body tr')].filter(tr => tr.querySelectorAll('td').length >= 6)
      return trs.length ? trs[trs.length - 1].querySelector('.el-input-number input') : null
    })()
    if (!input) return false
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(input, String(value))
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
    return true
  }, { value })
}

try {
  await ensureLogin()
  await gotoIpqc()

  /* ---------- A. 列表结构 ---------- */
  const basic = await page.evaluate(() => ({
    title: document.querySelector('.page-title')?.textContent.trim() || '',
    desc: document.querySelector('.page-desc')?.textContent.trim() || '',
    menu: [...document.querySelectorAll('.el-menu-item')].map(e => e.textContent.trim()).find(t => t.includes('IPQC')) || '',
    totalText: document.querySelector('.table-toolbar-title small')?.textContent.trim() || '',
    hasFilterBar: !!document.querySelector('.filter-bar'),
  }))
  must(!basic.title && !basic.desc, '页面 H1 标题与备注已移除', `title="${basic.title}" desc="${basic.desc}"`)
  must(basic.hasFilterBar, '查询栏工具条存在（操作按钮与重置同行）')
  must(basic.menu.includes('过程检验 IPQC'), '侧栏菜单已改名', basic.menu)
  must(basic.totalText.includes('30'), '种子共 30 条 IPQC 任务', basic.totalText)

  const hs = await heads()
  must(['任务编号', '检验报告', '物料编码', '物料名称', '检验类型', '计划编号', '工单编号', '车间', '产线', '批次号', '批量', '抽样数', '状态', '检验结果', '处置方式', '检验员', '检验日期'].every(h => hs.includes(h)),
    '表头 17 列对齐参考站', hs.join(' / '))
  must(hs.indexOf('检验报告') === hs.indexOf('任务编号') + 1, '「检验报告」紧跟任务编号')

  const types = await page.evaluate(() => [...new Set([...document.querySelectorAll('.table-panel .el-table__body tr')]
    .flatMap(tr => [...tr.querySelectorAll('.el-tag')]).map(e => e.textContent.trim())
    .filter(t => ['首检', '末检', '抽检'].includes(t)))])
  must(types.length === 3, '列表覆盖首检/末检/抽检三类', types.join(','))

  const reportBtns = await page.evaluate(() => [...new Set([...document.querySelectorAll('.table-panel .el-table__body button')]
    .map(b => b.textContent.trim()).filter(t => t.includes('报告')))])
  must(reportBtns.includes('查看报告') && reportBtns.includes('填写报告'), '报告列含查看/填写两种状态', reportBtns.join(','))

  /* ---------- B. 筛选 ---------- */
  await page.evaluate(() => {
    const inp = document.querySelector('.filter-bar input')
    const s = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    s.call(inp, 'IPQC-20261205-001')
    inp.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await sleep(420)
  const kwRows = await page.evaluate(() => [...document.querySelectorAll('.table-panel .el-table__body tr')].filter(tr => tr.querySelectorAll('td').length >= 4).length)
  must(kwRows === 1, '按任务编号关键字筛选生效', 'rows=' + kwRows)
  await clickBtn('重置')
  await sleep(320)

  const fb = await page.evaluate(() => {
    const el = document.querySelector('.filter-bar')
    const items = [...el.querySelectorAll('.el-form-item')]
    return { wrap: getComputedStyle(el.querySelector('.el-form')).flexWrap, sameTop: new Set(items.map(i => Math.round(i.getBoundingClientRect().top))).size === 1 }
  })
  must(fb.wrap === 'nowrap' && fb.sameTop, '查询栏单行不换行', JSON.stringify(fb))
  await page.screenshot({ path: OUT + 'ipqc-doc-list.png' })

  /* ---------- C. 打开填写报告 ---------- */
  const openedEdit = await page.evaluate(() => {
    const b = [...document.querySelectorAll('.table-panel .el-table__body button')].find(x => x.textContent.trim() === '填写报告')
    if (b) { b.click(); return true } return false
  })
  await sleep(650)
  const d0 = await dlg()
  must(openedEdit && d0?.title === '填写检验报告', '打开「填写检验报告」弹窗', d0?.title)
  must(d0?.descLabels.length === 9, '任务信息 9 个描述项', String(d0?.descLabels.length))
  must(d0?.stdBar === true, '含「检验标准」选择条')
  must(d0?.projectRows >= 4, '按检验标准带出检验项目', 'rows=' + d0?.projectRows)
  must(d0?.sampleTabs >= 2 && d0?.sampleTabs <= 6, '默认生成 2~6 个样本', 'tabs=' + d0?.sampleTabs)
  must(d0?.footer.some(b => b.includes('保存草稿')) && d0?.footer.some(b => b.includes('提交报告')), '页脚含草稿/提交按钮', d0?.footer.join(','))
  await page.screenshot({ path: OUT + 'ipqc-doc-report.png' })

  // 未完成直接提交 → 警告
  await clickBtn('提交报告', true)
  await sleep(380)
  must((await msg()).includes('样本未完成录入'), '未完成时提交被拦截', (await msg()).slice(0, 80))

  // 汇总录入矩阵
  await clickBtn('汇总录入', true)
  await sleep(420)
  const matrix = await page.evaluate(() => ({
    hasSnRow: [...document.querySelectorAll('.el-dialog .el-table__body tr')].some(tr => tr.textContent.includes('样本 SN')),
    headCols: [...document.querySelectorAll('.el-dialog .el-table__header th')].map(e => e.textContent.trim()).filter(Boolean).length,
  }))
  must(matrix.hasSnRow, '汇总矩阵首行为「样本 SN」行')
  must(matrix.headCols >= 4, '矩阵按样本展开列', 'cols=' + matrix.headCols)
  await page.screenshot({ path: OUT + 'ipqc-doc-matrix.png' })
  await clickBtn('逐样本', true)
  await sleep(350)

  // 删除样本至 1 个（先删除，避免把已录入的 SN 样本一并删掉）
  for (let k = 0; k < 10; k++) {
    const n = await page.evaluate(() => document.querySelectorAll('.ipqc-sample-tab').length)
    if (n <= 1) break
    await page.evaluate(() => document.querySelector('.ipqc-sample-tab-close')?.click())
    await sleep(170)
  }
  must(await page.evaluate(() => document.querySelectorAll('.ipqc-sample-tab').length === 1), '样本可删除至 1 个')

  // 样本 SN 录入（此时仅剩 1 个样本）
  await page.evaluate(() => {
    const inp = document.querySelector('.ipqc-sn-bar input')
    if (!inp) return
    const s = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    s.call(inp, 'SN-TEST-0001')
    inp.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await sleep(250)

  // 逐行填入合格结论（定性选合格 / 定量填范围中点）
  const itemInfo = await page.evaluate(() => [...document.querySelectorAll('.el-dialog .el-table__body tr')]
    .filter(tr => tr.querySelectorAll('td').length >= 6)
    .map(tr => {
      const tds = tr.querySelectorAll('td')
      const std = tds[2]?.textContent.trim() || ''
      const qualitative = !!tds[3]?.querySelector('.el-select')
      const m = std.match(/(-?[\d.]+)\s*~\s*(-?[\d.]+)/)
      return { std, qualitative, min: m ? Number(m[1]) : null, max: m ? Number(m[2]) : null }
    }))
  for (let i = 0; i < itemInfo.length; i++) {
    const it = itemInfo[i]
    if (it.qualitative) {
      await page.evaluate(i => {
        const trs = [...document.querySelectorAll('.el-dialog .el-table__body tr')].filter(tr => tr.querySelectorAll('td').length >= 6)
        trs[i].querySelectorAll('td')[3].querySelector('.el-select__wrapper')?.click()
      }, i)
      await sleep(230)
      await page.evaluate(() => {
        const o = [...document.querySelectorAll('.el-select-dropdown__item')].filter(e => e.offsetParent !== null)
          .find(e => e.textContent.trim() === '合格')
        o?.click()
      })
      await sleep(200)
    } else if (it.min !== null && it.max !== null) {
      const mid = (it.min + it.max) / 2
      const ok = await page.evaluate(({ i, mid }) => {
        const trs = [...document.querySelectorAll('.el-dialog .el-table__body tr')].filter(tr => tr.querySelectorAll('td').length >= 6)
        const input = trs[i].querySelectorAll('td')[3].querySelector('.el-input-number input')
        if (!input) return false
        const s = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
        s.call(input, String(mid))
        input.dispatchEvent(new Event('input', { bubbles: true }))
        input.dispatchEvent(new Event('change', { bubbles: true }))
        return true
      }, { i, mid })
      if (!ok) fail('定量行 ' + i + ' 未找到数值输入')
      await sleep(200)
    }
  }
  await sleep(400)
  const d1 = await dlg()
  must(d1?.overall.includes('合格') && !d1?.overall.includes('待完成'), '全部录入后综合结果为「合格」', d1?.overall)

  // 保存草稿（弹窗保持打开）
  const draftNo = await page.evaluate(() => {
    const d = [...document.querySelectorAll('.el-dialog')].find(e => e.offsetParent !== null)
    return d?.querySelector('.el-descriptions__content')?.textContent.trim() || ''
  })
  await clickBtn('保存草稿', true)
  await sleep(620)
  must((await msg()).includes('草稿已保存'), '保存草稿成功', (await msg()).slice(0, 90))
  must((await dlg()) !== null, '保存草稿后弹窗保持打开')
  const draftState = await page.evaluate(no => {
    const d = JSON.parse(localStorage.getItem('mes-demo-db-v1') || '{}')
    const t = (d.ipqcTask || []).find(x => x.taskNo === no)
    return t ? {
      reportStatus: t.reportStatus, samples: t.samples?.length || 0,
      sn: t.samples?.[0]?.sn || '',
      filled: (t.samples?.[0]?.itemResults || []).filter(r => r.result !== '').length,
    } : null
  }, draftNo)
  must(draftState?.reportStatus === 'draft' && draftState?.samples === 1 && draftState?.sn === 'SN-TEST-0001' && draftState?.filled > 0,
    '草稿按任务号持久化（1 样本 / SN / 已填结果）', JSON.stringify(draftState))
  await clickBtn('取消', true)
  await sleep(320)

  // 重新打开该草稿 → 完整回显
  const reopened = await page.evaluate(no => {
    const trs = [...document.querySelectorAll('.table-panel .el-table__body tr')].filter(tr => tr.querySelectorAll('td').length >= 4)
    const tr = trs.find(t => t.textContent.includes(no))
    const b = [...(tr?.querySelectorAll('button') || [])].find(x => x.textContent.includes('报告'))
    if (b) { b.click(); return true } return false
  }, draftNo)
  await sleep(600)
  const dDraft = await dlg()
  must(reopened && dDraft?.sampleTabs === 1, '重新打开草稿回显样本数', 'tabs=' + dDraft?.sampleTabs)
  const snBack = await page.evaluate(() => document.querySelector('.ipqc-sn-bar input')?.value || document.querySelector('.ipqc-sn-bar-value')?.textContent.trim() || '')
  must(snBack === 'SN-TEST-0001', '草稿样本 SN 回显', snBack)
  await clickBtn('取消', true)
  await sleep(320)

  // 打开一个已提交报告 → 只读
  const openedView = await page.evaluate(() => {
    const b = [...document.querySelectorAll('.table-panel .el-table__body button')].find(x => x.textContent.trim() === '查看报告')
    if (b) { b.click(); return true } return false
  })
  await sleep(600)
  const d2 = await dlg()
  must(openedView && d2?.title === '检验报告查看', '打开「检验报告查看」只读弹窗', d2?.title)
  must(d2?.readonlyTip === true, '显示只读提示条')
  must(d2?.footer.length === 1 && d2?.footer[0].includes('关闭'), '只读页脚仅「关闭」', d2?.footer.join(','))
  must(d2?.disabledInputs > 0 && d2?.disabledInputs === d2?.totalInputs, '所有输入控件禁用', `${d2?.disabledInputs}/${d2?.totalInputs}`)
  must(!d2?.footer.some(b => b.includes('提交报告')), '只读模式隐藏提交按钮')
  await page.screenshot({ path: OUT + 'ipqc-doc-view.png' })
  await clickBtn('关闭', true)
  await sleep(320)

  /* ---------- D. 批量操作 ---------- */
  const pickedPass = await page.evaluate(() => {
    const trs = [...document.querySelectorAll('.table-panel .el-table__body tr')].filter(tr => tr.querySelectorAll('td').length >= 4)
    const tr = trs.find(t => t.textContent.includes('填写报告'))
    if (!tr) return null
    const cb = tr.querySelector('.el-checkbox')
    cb?.click()
    return tr.textContent.match(/IPQC-\d+-\d+/)?.[0] || 'picked'
  })
  await sleep(260)
  must(!!pickedPass, '勾选一条可编辑任务', pickedPass)
  await clickBtn('批量合格')
  await sleep(420)
  await page.evaluate(() => {
    const box = [...document.querySelectorAll('.el-message-box')].find(e => e.offsetParent !== null)
    const b = [...(box?.querySelectorAll('button') || [])].find(x => x.textContent.includes('确定'))
    b?.click()
  })
  await sleep(700)
  const passState = await page.evaluate(no => {
    const d = JSON.parse(localStorage.getItem('mes-demo-db-v1') || '{}')
    const t = (d.ipqcTask || []).find(x => x.taskNo === no)
    return t ? { status: t.status, result: t.result, reportStatus: t.reportStatus, samples: t.samples?.length || 0 } : null
  }, pickedPass)
  must(passState?.status === 'completed' && passState?.result === 'pass' && passState?.reportStatus === 'submitted',
    '批量合格写入状态/结果/报告', JSON.stringify(passState))

  const pickedFail = await page.evaluate(() => {
    const trs = [...document.querySelectorAll('.table-panel .el-table__body tr')].filter(tr => tr.querySelectorAll('td').length >= 4)
    const tr = trs.find(t => t.textContent.includes('填写报告'))
    if (!tr) return null
    const cb = tr.querySelector('.el-checkbox')
    cb?.click()
    return tr.textContent.match(/IPQC-\d+-\d+/)?.[0] || 'picked'
  })
  await sleep(260)
  await clickBtn('批量不合格')
  await sleep(420)
  const failDlg = await page.evaluate(() => ({
    title: [...document.querySelectorAll('.el-dialog')].find(e => e.offsetParent !== null)?.querySelector('.el-dialog__title')?.textContent.trim() || '',
    labels: [...([...document.querySelectorAll('.el-dialog')].find(e => e.offsetParent !== null)?.querySelectorAll('.el-form-item label') || [])].map(e => e.textContent.trim()),
  }))
  must(failDlg.title === '不合格信息登记', '打开批量不合格弹窗', failDlg.title)
  must(failDlg.labels.some(l => l.includes('缺陷类型')), '弹窗含缺陷类型/描述/报告人', failDlg.labels.join(','))
  // 填表单
  await page.evaluate(() => {
    const d = [...document.querySelectorAll('.el-dialog')].find(e => e.offsetParent !== null)
    const items = [...d.querySelectorAll('.el-form-item')]
    const text = (idx, v) => {
      const inp = items[idx]?.querySelector('input, textarea')
      if (!inp) return
      const s = Object.getOwnPropertyDescriptor(inp.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype, 'value').set
      s.call(inp, v)
      inp.dispatchEvent(new Event('input', { bubbles: true }))
    }
    const sel = items[0]?.querySelector('.el-select__wrapper')
    if (sel) sel.click()
    return true
  })
  await sleep(320)
  await page.evaluate(() => {
    const o = [...document.querySelectorAll('.el-select-dropdown__item')].filter(e => e.offsetParent !== null)
      .find(e => e.textContent.trim() === '外观缺陷')
    o?.click()
  })
  await sleep(250)
  await page.evaluate(() => {
    const d = [...document.querySelectorAll('.el-dialog')].find(e => e.offsetParent !== null)
    const items = [...d.querySelectorAll('.el-form-item')]
    const setV = (inp, v) => {
      const s = Object.getOwnPropertyDescriptor(inp.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype, 'value').set
      s.call(inp, v)
      inp.dispatchEvent(new Event('input', { bubbles: true }))
    }
    const ta = items[1]?.querySelector('textarea'); if (ta) setV(ta, '表面划伤，批量复检')
    const ri = items[2]?.querySelector('input'); if (ri) setV(ri, '张检验')
  })
  await sleep(220)
  await clickBtn('确认并生成不合格记录', true)
  await sleep(750)
  const failState = await page.evaluate(no => {
    const d = JSON.parse(localStorage.getItem('mes-demo-db-v1') || '{}')
    const t = (d.ipqcTask || []).find(x => x.taskNo === no)
    return { task: t ? { status: t.status, result: t.result } : null, nq: (d.nqRecord || []).length }
  }, pickedFail)
  must(failState.task?.result === 'fail', '批量不合格标记任务', JSON.stringify(failState.task))
  must(failState.nq >= 1, '自动生成不合格记录', 'nqRecord=' + failState.nq)

  /* ---------- E. 导出 / 持久化 / 控制台 ---------- */
  await clickBtn('导出 CSV')
  await sleep(420)
  must((await msg()).includes('已导出'), 'CSV 导出成功提示', (await msg()).slice(0, 60))

  const before = (await db()).ipqcTask?.length || 0
  await page.reload({ waitUntil: 'networkidle0' })
  await sleep(650)
  await gotoIpqc()
  const after = (await db()).ipqcTask?.length || 0
  must(after === before && after === 30, '刷新后 IPQC 任务持久化', `${before} → ${after}`)
  const persisted = await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('mes-demo-db-v1') || '{}')
    return (d.ipqcTask || []).some(t => t.reportStatus === 'submitted' && t.samples?.length)
  })
  must(persisted, '报告样本随任务持久化')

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
