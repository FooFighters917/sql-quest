/**
 * 主线程与 SQL Worker 之间的消息契约。
 * 所有跨线程消息必须使用此处声明的常量，禁止在业务代码中硬编码字符串。
 */

export const WORKER_MESSAGE = Object.freeze({
  INIT: 'INIT',
  EXECUTE: 'EXECUTE',
  RESET: 'RESET',
  READY: 'READY',
  RESULT: 'RESULT',
  ERROR: 'ERROR',
})

/**
 * @typedef {'SYNTAX_ERROR'|'OBJECT_NOT_FOUND'|'COLUMN_COUNT_MISMATCH'|'ROW_COUNT_MISMATCH'|'COLUMN_NAME_MISMATCH'|'VALUE_MISMATCH'|'TIMEOUT'|'CONFIG_ERROR'|'EXECUTION_ERROR'} ErrorCategory
 */

export const ERROR_CATEGORY = Object.freeze({
  SYNTAX_ERROR: 'SYNTAX_ERROR',
  OBJECT_NOT_FOUND: 'OBJECT_NOT_FOUND',
  COLUMN_COUNT_MISMATCH: 'COLUMN_COUNT_MISMATCH',
  ROW_COUNT_MISMATCH: 'ROW_COUNT_MISMATCH',
  COLUMN_NAME_MISMATCH: 'COLUMN_NAME_MISMATCH',
  VALUE_MISMATCH: 'VALUE_MISMATCH',
  TIMEOUT: 'TIMEOUT',
  CONFIG_ERROR: 'CONFIG_ERROR',
  EXECUTION_ERROR: 'EXECUTION_ERROR',
})

export const RESULT_STATUS = Object.freeze({
  SUCCESS: 'success',
  ERROR: 'error',
  EMPTY: 'empty',
})

export const ENGINE_EVENT = Object.freeze({
  RECOVERED: 'recovered',
})

export const EXEC_TIMEOUT_MS = 5000

export const INIT_TIMEOUT_MS = 20000

/**
 * @typedef {Object} QueryResult
 * @property {'success'|'error'|'empty'} status
 * @property {string[]} columns
 * @property {Array<Array<*>|Object>} rows
 * @property {number} rowCount
 * @property {number} durationMs
 * @property {ErrorCategory|null} errorCategory
 * @property {string} message
 */

/**
 * @typedef {Object} EngineError
 * @property {string} category
 * @property {string} message
 * @property {number} durationMs
 */
