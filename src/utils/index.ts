/** CSV 导出（带 BOM，Excel 中文不乱码） */
export function exportCSV(filename: string, headers: Array<{ label: string; prop: string }>, rows: any[]) {
  const esc = (v: any) => {
    const s = v === undefined || v === null ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [
    headers.map(h => esc(h.label)).join(','),
    ...rows.map(r => headers.map(h => esc(r[h.prop])).join(',')),
  ]
  const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${filename}_${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** 时间戳格式化 */
export function now() {
  return new Date().toISOString().slice(0, 16).replace('T', ' ')
}

/** 数字千分位 */
export function fmtNum(n: any) {
  const v = Number(n)
  return Number.isFinite(v) ? v.toLocaleString('zh-CN') : '0'
}

/** 生成唯一编号 */
export function makeNo(prefix: string, seq: number, len = 3) {
  return `${prefix}${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(seq).padStart(len, '0')}`
}
