/**
 * 界面展示用的格式化函数：百分比、时间。
 * 统一放在这里，避免各页面各自实现导致格式不一致。
 */

/**
 * 把 0~1 的比例格式化为百分比文本；无数据时返回占位符。
 * @param {number|null|undefined} rate
 * @param {string} [placeholder]
 * @returns {string}
 */
export function formatPercent(rate, placeholder = '—') {
  if (rate === null || rate === undefined || Number.isNaN(rate)) return placeholder
  return `${(rate * 100).toFixed(1).replace(/\.0$/, '')}%`
}

/**
 * 完整时间：2026/12/17 13:32:10
 * @param {number|null|undefined} timestamp
 * @returns {string}
 */
export function formatDateTime(timestamp) {
  if (!timestamp) return '—'
  return new Date(timestamp).toLocaleString('zh-CN', { hour12: false })
}

/**
 * 简短时间：12/17 13:32
 * @param {number|null|undefined} timestamp
 * @returns {string}
 */
export function formatShortTime(timestamp) {
  if (!timestamp) return '—'
  const date = new Date(timestamp)
  const pad = (value) => String(value).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
