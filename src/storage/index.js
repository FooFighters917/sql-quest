import { OBJECT_STORE, openDatabase } from './db.js'

/**
 * @typedef {Object} LearningSnapshot
 * @property {Object<string, Object>} records 关卡学习记录，key 为 levelId
 * @property {Array<Object>} submissions 提交流水，按时间升序
 * @property {{lastActivityAt: number|null, lastLevelId: string|null}} meta 进度附属信息
 */

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function transactionToPromise(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve(true)
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
}

async function readAll(storeName) {
  const database = await openDatabase()
  if (!database) return []
  try {
    const transaction = database.transaction(storeName, 'readonly')
    const rows = await requestToPromise(transaction.objectStore(storeName).getAll())
    return Array.isArray(rows) ? rows : []
  } catch (error) {
    return []
  }
}

/**
 * 读取学习进度快照（记录、提交流水、附属信息）。
 * @returns {Promise<LearningSnapshot>}
 */
export async function loadLearningSnapshot() {
  const [recordRows, submissionRows, metaRows] = await Promise.all([
    readAll(OBJECT_STORE.LEARNING_RECORDS),
    readAll(OBJECT_STORE.SUBMISSIONS),
    readAll(OBJECT_STORE.PROGRESS_META),
  ])

  const records = {}
  recordRows.forEach((row) => {
    if (row && row.levelId) records[row.levelId] = row
  })

  const submissions = submissionRows.map((row) => ({
    levelId: row.levelId,
    passed: Boolean(row.passed),
    submittedAt: row.submittedAt,
  }))

  const meta = { lastActivityAt: null, lastLevelId: null }
  metaRows.forEach((row) => {
    if (row && row.key in meta) meta[row.key] = row.value ?? null
  })

  return { records, submissions, meta }
}

/**
 * 覆盖写入学习进度快照。records / submissions 以 Pinia 中的状态为唯一数据源。
 * @param {{records: Object<string, Object>, submissions: Array<Object>, meta: {lastActivityAt: number|null, lastLevelId: string|null}}} state
 */
export async function saveLearningSnapshot({ records, submissions, meta }) {
  const database = await openDatabase()
  if (!database) return false

  try {
    const transaction = database.transaction(
      [OBJECT_STORE.LEARNING_RECORDS, OBJECT_STORE.SUBMISSIONS, OBJECT_STORE.PROGRESS_META],
      'readwrite',
    )
    const recordStore = transaction.objectStore(OBJECT_STORE.LEARNING_RECORDS)
    recordStore.clear()
    Object.values(records || {}).forEach((record) => {
      recordStore.put({
        levelId: record.levelId,
        passed: Boolean(record.passed),
        submissionCount: record.submissionCount || 0,
        firstPassedAt: record.firstPassedAt ?? null,
        bestSql: record.bestSql ?? null,
        durationMs: record.durationMs || 0,
      })
    })

    const submissionStore = transaction.objectStore(OBJECT_STORE.SUBMISSIONS)
    submissionStore.clear()
    ;(submissions || []).forEach((entry) => {
      submissionStore.add({
        levelId: entry.levelId,
        passed: Boolean(entry.passed),
        submittedAt: entry.submittedAt,
      })
    })

    const metaStore = transaction.objectStore(OBJECT_STORE.PROGRESS_META)
    metaStore.clear()
    metaStore.put({ key: 'lastActivityAt', value: meta?.lastActivityAt ?? null })
    metaStore.put({ key: 'lastLevelId', value: meta?.lastLevelId ?? null })

    await transactionToPromise(transaction)
    return true
  } catch (error) {
    return false
  }
}

/**
 * 读取错题条目。
 * @returns {Promise<Array<Object>>}
 */
export function loadMistakeEntries() {
  return readAll(OBJECT_STORE.MISTAKE_ENTRIES)
}

/**
 * 覆盖写入错题条目，以 Pinia mistakes.items 为唯一数据源。
 * @param {Array<Object>} items
 */
export async function saveMistakeEntries(items) {
  const database = await openDatabase()
  if (!database) return false

  try {
    const transaction = database.transaction(OBJECT_STORE.MISTAKE_ENTRIES, 'readwrite')
    const store = transaction.objectStore(OBJECT_STORE.MISTAKE_ENTRIES)
    store.clear()
    ;(items || []).forEach((item) => {
      store.put({
        id: item.id,
        levelId: item.levelId,
        knowledgePoint: item.knowledgePoint,
        questionText: item.questionText || '',
        firstWrongSql: item.firstWrongSql || '',
        lastWrongSql: item.lastWrongSql || '',
        lastErrorMessage: item.lastErrorMessage || '',
        wrongCount: item.wrongCount || 0,
        createdAt: item.createdAt || 0,
        lastWrongAt: item.lastWrongAt || 0,
        mastered: Boolean(item.mastered),
        retryCount: item.retryCount || 0,
        lastRetryAt: item.lastRetryAt ?? null,
        retryPassedAt: item.retryPassedAt ?? null,
      })
    })

    await transactionToPromise(transaction)
    return true
  } catch (error) {
    return false
  }
}
