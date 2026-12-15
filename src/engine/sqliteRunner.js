/**
 * sql.js 执行结果提取：sql.js 对零行 SELECT 会返回空数组，
 * 这里用 prepared statement 补齐列名，保证空结果也能参与列数比对。
 */

const SYNTAX_ERROR_PATTERN = /syntax error|incomplete input|unrecognized token/i
const OBJECT_NOT_FOUND_PATTERN =
  /no such table|no such column|no such function|no such module|no such trigger|no such index/i

export function readSqlErrorMessage(error) {
  if (!error) return '未知错误'
  if (typeof error === 'string') return error
  return error.message || String(error)
}

export function classifySqlError(message) {
  if (SYNTAX_ERROR_PATTERN.test(message)) return 'SYNTAX_ERROR'
  if (OBJECT_NOT_FOUND_PATTERN.test(message)) return 'OBJECT_NOT_FOUND'
  return 'EXECUTION_ERROR'
}

/**
 * @param {import('sql.js').Database} db
 * @param {string} sql
 * @returns {{columns: string[], rows: Array<Array<*>>}}
 */
export function readStatementResult(db, sql) {
  const resultSets = db.exec(sql)
  if (resultSets.length) {
    const lastResult = resultSets[resultSets.length - 1]
    return { columns: lastResult.columns, rows: lastResult.values }
  }

  const statement = db.prepare(sql)
  try {
    return { columns: statement.getColumnNames(), rows: [] }
  } finally {
    statement.free()
  }
}
