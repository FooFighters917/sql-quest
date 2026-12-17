/**
 * sql.js 执行结果提取：通过语句迭代器逐条执行 SQL，
 * 保留最后一条查询的列名（包括零行 SELECT），并避免对 DDL/DML 重复 prepare。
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
  const text = typeof sql === 'string' ? sql : String(sql ?? '')
  if (!text.trim()) return { columns: [], rows: [] }

  const statements = db.iterateStatements(text)
  let lastResult = null
  let current = statements.next()
  while (!current.done) {
    const statement = current.value
    try {
      const columns = statement.getColumnNames()
      if (columns.length) {
        const rows = []
        while (statement.step()) rows.push(statement.get())
        lastResult = { columns, rows }
      } else {
        statement.step()
      }
    } finally {
      statement.free()
    }
    current = statements.next()
  }

  return lastResult || { columns: [], rows: [] }
}
