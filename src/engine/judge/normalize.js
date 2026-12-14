import { COMPARE_MODE } from './resultRules.js'

/**
 * 结果集规范化：把单元格转成与数据类型无关的稳定字符串，
 * 行序列化后再排序即可忽略行顺序差异。
 */

export const NULL_TOKEN = '\u0000NULL'
const CELL_SEPARATOR = '\u001f'

function formatNumber(value) {
  if (Number.isNaN(value)) return 'NaN'
  if (value === 0) return '0'
  return String(value)
}

/**
 * @param {*} value 单元格原始值
 * @param {'strict'|'valueOnly'} compareMode
 * @returns {string}
 */
export function normalizeCell(value, compareMode) {
  const strict = compareMode === COMPARE_MODE.STRICT
  if (value === null || value === undefined) return NULL_TOKEN
  if (typeof value === 'number') {
    const text = formatNumber(value)
    return strict ? `n:${text}` : text
  }
  if (typeof value === 'boolean') {
    const text = value ? '1' : '0'
    return strict ? `b:${text}` : text
  }
  if (value instanceof Uint8Array) {
    const hex = Array.from(value, (byte) => byte.toString(16).padStart(2, '0')).join('')
    return strict ? `blob:${hex}` : hex
  }
  const text = String(value)
  return strict ? `s:${text}` : text
}

export function normalizeColumnName(name) {
  return String(name ?? '').trim().toLowerCase()
}

export function isSameNameMultiset(left, right) {
  if (left.length !== right.length) return false
  const counts = new Map()
  right.forEach((name) => {
    const key = normalizeColumnName(name)
    counts.set(key, (counts.get(key) || 0) + 1)
  })
  for (const name of left) {
    const key = normalizeColumnName(name)
    const count = counts.get(key)
    if (!count) return false
    counts.set(key, count - 1)
  }
  return true
}

export function isSameNameSequence(left, right) {
  if (left.length !== right.length) return false
  return left.every(
    (name, index) => normalizeColumnName(name) === normalizeColumnName(right[index]),
  )
}

/**
 * 列顺序不敏感时按列名对齐，列名集合不一致时退回按列位置对齐。
 * @returns {number[]} 以期望列顺序排列的实际列下标
 */
export function resolveColumnIndexes(actualColumns, expectedColumns, rules) {
  const positional = actualColumns.map((column, index) => index)
  if (rules.columnOrderSensitive) return positional
  if (actualColumns.length !== expectedColumns.length) return positional
  if (!isSameNameMultiset(actualColumns, expectedColumns)) return positional

  const used = new Set()
  return expectedColumns.map((name) => {
    const target = normalizeColumnName(name)
    const index = actualColumns.findIndex(
      (column, columnIndex) =>
        !used.has(columnIndex) && normalizeColumnName(column) === target,
    )
    used.add(index)
    return index
  })
}

export function buildRowCells(rows, columnIndexes, compareMode) {
  return rows.map((row) =>
    columnIndexes.map((index) => normalizeCell(row[index], compareMode)),
  )
}

export function rowKey(cells) {
  return cells.join(CELL_SEPARATOR)
}

export function countMultisetIntersection(leftKeys, rightKeys) {
  const counts = new Map()
  rightKeys.forEach((key) => counts.set(key, (counts.get(key) || 0) + 1))
  let common = 0
  leftKeys.forEach((key) => {
    const remaining = counts.get(key)
    if (remaining) {
      common += 1
      counts.set(key, remaining - 1)
    }
  })
  return common
}

export function isSequenceEqual(left, right) {
  return left.length === right.length && left.every((item, index) => item === right[index])
}

export function isMultisetEqual(leftKeys, rightKeys) {
  return (
    leftKeys.length === rightKeys.length &&
    countMultisetIntersection(leftKeys, rightKeys) === leftKeys.length
  )
}

export function formatCellForDisplay(value) {
  if (value === null || value === undefined) return 'NULL'
  if (value instanceof Uint8Array) return `0x${Array.from(value, (byte) => byte.toString(16).padStart(2, '0')).join('')}`
  return String(value)
}

export function formatRowForDisplay(row) {
  return `(${row.map(formatCellForDisplay).join(', ')})`
}
