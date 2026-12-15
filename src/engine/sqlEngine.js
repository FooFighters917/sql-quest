import SqlWorker from './sqlWorker.js?worker&inline'

import {
  ENGINE_EVENT,
  ERROR_CATEGORY,
  EXEC_TIMEOUT_MS,
  INIT_TIMEOUT_MS,
  RESULT_STATUS,
  WORKER_MESSAGE,
} from './workerProtocol.js'

/**
 * 主线程 SQL 引擎客户端：只负责消息收发、请求序号、超时熔断与 Worker 重建。
 * 任何 SQLite 操作都不在主线程执行。
 */

function createEngineError(category, message, durationMs = 0) {
  return { category, message, durationMs }
}

function toQueryResult(message) {
  const columns = Array.isArray(message.columns) ? message.columns : []
  const rows = Array.isArray(message.rows) ? message.rows : []
  return {
    status: rows.length ? RESULT_STATUS.SUCCESS : RESULT_STATUS.EMPTY,
    columns,
    rows,
    rowCount: typeof message.rowCount === 'number' ? message.rowCount : rows.length,
    durationMs: message.durationMs || 0,
    errorCategory: null,
    message: '',
  }
}

function toErrorResult(error) {
  const engineError = error || {}
  return {
    status: RESULT_STATUS.ERROR,
    columns: [],
    rows: [],
    rowCount: 0,
    durationMs: engineError.durationMs || 0,
    errorCategory: engineError.category || ERROR_CATEGORY.EXECUTION_ERROR,
    message: engineError.message || 'SQL 执行失败',
  }
}

export function createSqlEngine(options = {}) {
  const timeoutMs = options.timeoutMs ?? EXEC_TIMEOUT_MS
  const initTimeoutMs = options.initTimeoutMs ?? INIT_TIMEOUT_MS

  const listeners = new Set()

  let worker = null
  let pendingRequest = null
  let sequence = 0
  let context = { schemaSQL: '', seedSQL: '' }
  let readyPromise = null
  let recoveryPromise = null
  let disposed = false
  let queue = Promise.resolve()

  function emit(event) {
    listeners.forEach((listener) => listener(event))
  }

  function teardownWorker() {
    if (!worker) return
    worker.onmessage = null
    worker.onerror = null
    worker.terminate()
    worker = null
  }

  function settlePending(error) {
    const current = pendingRequest
    if (!current) return
    pendingRequest = null
    if (current.timer) clearTimeout(current.timer)
    current.reject(error)
  }

  function handleMessage(event) {
    const message = event.data || {}
    const current = pendingRequest
    if (!current || message.seq !== current.id) return

    pendingRequest = null
    if (current.timer) clearTimeout(current.timer)

    if (message.type === WORKER_MESSAGE.READY || message.type === WORKER_MESSAGE.RESULT) {
      current.resolve(message)
      return
    }

    if (message.type === WORKER_MESSAGE.ERROR) {
      current.reject(
        createEngineError(
          message.category || ERROR_CATEGORY.EXECUTION_ERROR,
          message.message || 'SQL 执行失败',
          message.durationMs,
        ),
      )
    }
  }

  function handleWorkerError(event) {
    settlePending(
      createEngineError(ERROR_CATEGORY.CONFIG_ERROR, event?.message || 'SQL Worker 启动失败'),
    )
  }

  function request(message, { kind, timeout }) {
    return new Promise((resolve, reject) => {
      if (disposed) {
        reject(createEngineError(ERROR_CATEGORY.CONFIG_ERROR, 'SQL 引擎已销毁'))
        return
      }
      if (!worker) {
        reject(createEngineError(ERROR_CATEGORY.CONFIG_ERROR, 'SQL Worker 不可用'))
        return
      }

      sequence += 1
      const id = sequence
      const timer = timeout
        ? setTimeout(() => {
            handleTimeout(id)
          }, timeout)
        : null

      pendingRequest = { id, kind, resolve, reject, timer }
      worker.postMessage({ ...message, seq: id })
    })
  }

  function handleTimeout(id) {
    const current = pendingRequest
    if (!current || current.id !== id) return

    pendingRequest = null
    if (current.timer) clearTimeout(current.timer)

    const isExecute = current.kind === 'execute'
    teardownWorker()
    readyPromise = null

    if (!isExecute) {
      current.reject(
        createEngineError(ERROR_CATEGORY.CONFIG_ERROR, '练习环境初始化超时，请重试'),
      )
      return
    }

    current.reject(
      createEngineError(
        ERROR_CATEGORY.TIMEOUT,
        `查询超过 ${Math.round(timeoutMs / 1000)} 秒未返回`,
        timeoutMs,
      ),
    )
  }

  function start() {
    teardownWorker()
    const instance = new SqlWorker()
    worker = instance
    instance.onmessage = handleMessage
    instance.onerror = handleWorkerError

    const initPromise = request(
      {
        type: WORKER_MESSAGE.INIT,
        schemaSQL: context.schemaSQL,
        seedSQL: context.seedSQL,
      },
      { kind: 'init', timeout: initTimeoutMs },
    )
    initPromise.catch(() => {})
    readyPromise = initPromise
    return initPromise
  }

  function recover() {
    if (recoveryPromise) return recoveryPromise
    const promise = start()
      .then(() => {
        emit({ type: ENGINE_EVENT.RECOVERED })
      })
      .finally(() => {
        if (recoveryPromise === promise) recoveryPromise = null
      })
    recoveryPromise = promise
    return promise
  }

  function ensureReady() {
    if (!readyPromise) {
      return Promise.reject(
        createEngineError(ERROR_CATEGORY.CONFIG_ERROR, '练习环境尚未初始化'),
      )
    }
    return readyPromise
  }

  async function runExecute(sql) {
    try {
      await ensureReady()
    } catch (error) {
      return toErrorResult(error)
    }

    try {
      const message = await request(
        { type: WORKER_MESSAGE.EXECUTE, sql, timeoutMs },
        { kind: 'execute', timeout: timeoutMs },
      )
      return toQueryResult(message)
    } catch (error) {
      if (error.category === ERROR_CATEGORY.TIMEOUT) {
        try {
          await recover()
        } catch (recoveryError) {
          return toErrorResult(recoveryError)
        }
        return toErrorResult(error)
      }
      return toErrorResult(error)
    }
  }

  function enqueue(task) {
    const run = queue.then(task, task)
    queue = run.then(
      () => undefined,
      () => undefined,
    )
    return run
  }

  function init({ schemaSQL = '', seedSQL = '' } = {}) {
    context = { schemaSQL, seedSQL }
    return enqueue(() => start())
  }

  function reset() {
    return enqueue(() => start())
  }

  function execute(sql) {
    if (disposed) {
      return Promise.resolve(
        toErrorResult(createEngineError(ERROR_CATEGORY.CONFIG_ERROR, 'SQL 引擎已销毁')),
      )
    }
    return enqueue(() => runExecute(sql))
  }

  function subscribe(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  function dispose() {
    disposed = true
    settlePending(createEngineError(ERROR_CATEGORY.CONFIG_ERROR, 'SQL 引擎已销毁'))
    teardownWorker()
    listeners.clear()
  }

  return {
    init,
    execute,
    reset,
    subscribe,
    dispose,
    timeoutMs,
  }
}
