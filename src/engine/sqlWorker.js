import initSqlJs from 'sql.js'

import { ERROR_CATEGORY, WORKER_MESSAGE } from './workerProtocol.js'
import { classifySqlError, readSqlErrorMessage, readStatementResult } from './sqliteRunner.js'
import { SQL_WASM_BASE64 } from './sql-wasm-base64.js'

/**
 * Worker 只负责 SQLite 操作：建库、注入种子、执行 SQL、重置。
 * 主线程不持有 sql.js 实例，也不接触 WASM 缓冲区。
 */

let SQL = null
let db = null
let context = { schemaSQL: '', seedSQL: '' }

function decodeBase64(base64) {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes.buffer
}

function now() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now()
}

async function loadSqlJs() {
  if (SQL) return SQL
  const wasmBinary = decodeBase64(SQL_WASM_BASE64)
  SQL = await initSqlJs({
    locateFile: () => wasmBinary,
    instantiateWasm(imports, successCallback) {
      WebAssembly.instantiate(wasmBinary, imports).then(({ instance }) => successCallback(instance))
      return {}
    },
  })
  return SQL
}

function initializeDatabase() {
  if (db) {
    db.close()
    db = null
  }
  const database = new SQL.Database()
  if (context.schemaSQL) database.run(context.schemaSQL)
  if (context.seedSQL) database.run(context.seedSQL)
  db = database
}

function executeSql(sql) {
  const startedAt = now()
  try {
    const { columns, rows } = readStatementResult(db, sql)
    return {
      type: WORKER_MESSAGE.RESULT,
      columns,
      rows,
      rowCount: rows.length,
      durationMs: Math.max(0, Math.round(now() - startedAt)),
    }
  } catch (error) {
    const message = readSqlErrorMessage(error)
    return {
      type: WORKER_MESSAGE.ERROR,
      category: classifySqlError(message),
      message,
      durationMs: Math.max(0, Math.round(now() - startedAt)),
    }
  }
}

self.onmessage = async (event) => {
  const message = event.data || {}
  const seq = message.seq

  if (message.type === WORKER_MESSAGE.INIT) {
    context = {
      schemaSQL: message.schemaSQL || '',
      seedSQL: message.seedSQL || '',
    }
    try {
      await loadSqlJs()
      initializeDatabase()
      self.postMessage({ type: WORKER_MESSAGE.READY, seq })
    } catch (error) {
      self.postMessage({
        type: WORKER_MESSAGE.ERROR,
        seq,
        category: ERROR_CATEGORY.CONFIG_ERROR,
        message: readSqlErrorMessage(error),
        durationMs: 0,
      })
    }
    return
  }

  if (message.type === WORKER_MESSAGE.RESET) {
    try {
      if (!SQL) await loadSqlJs()
      initializeDatabase()
      self.postMessage({ type: WORKER_MESSAGE.READY, seq })
    } catch (error) {
      self.postMessage({
        type: WORKER_MESSAGE.ERROR,
        seq,
        category: ERROR_CATEGORY.CONFIG_ERROR,
        message: readSqlErrorMessage(error),
        durationMs: 0,
      })
    }
    return
  }

  if (message.type === WORKER_MESSAGE.EXECUTE) {
    if (!db) {
      self.postMessage({
        type: WORKER_MESSAGE.ERROR,
        seq,
        category: ERROR_CATEGORY.CONFIG_ERROR,
        message: '练习环境尚未初始化',
        durationMs: 0,
      })
      return
    }
    self.postMessage({ ...executeSql(message.sql || ''), seq })
  }
}
