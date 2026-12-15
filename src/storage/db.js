/**
 * IndexedDB 连接与对象仓库定义。
 * 数据库名、版本号与仓库结构变更时必须同步补充升级逻辑，禁止清空用户已有学习记录。
 */

export const DB_NAME = 'sql-quest'
export const DB_VERSION = 1

export const OBJECT_STORE = Object.freeze({
  LEARNING_RECORDS: 'learningRecords',
  SUBMISSIONS: 'submissions',
  MISTAKE_ENTRIES: 'mistakeEntries',
  PROGRESS_META: 'progressMeta',
})

let databasePromise = null

function upgradeDatabase(database) {
  if (!database.objectStoreNames.contains(OBJECT_STORE.LEARNING_RECORDS)) {
    database.createObjectStore(OBJECT_STORE.LEARNING_RECORDS, { keyPath: 'levelId' })
  }
  if (!database.objectStoreNames.contains(OBJECT_STORE.SUBMISSIONS)) {
    database.createObjectStore(OBJECT_STORE.SUBMISSIONS, {
      keyPath: 'id',
      autoIncrement: true,
    })
  }
  if (!database.objectStoreNames.contains(OBJECT_STORE.MISTAKE_ENTRIES)) {
    database.createObjectStore(OBJECT_STORE.MISTAKE_ENTRIES, { keyPath: 'id' })
  }
  if (!database.objectStoreNames.contains(OBJECT_STORE.PROGRESS_META)) {
    database.createObjectStore(OBJECT_STORE.PROGRESS_META, { keyPath: 'key' })
  }
}

/**
 * 打开数据库；环境不支持或打开失败时返回 null，调用方按“本次会话不持久化”处理。
 * @returns {Promise<IDBDatabase|null>}
 */
export function openDatabase() {
  if (databasePromise) return databasePromise

  databasePromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null)
      return
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => upgradeDatabase(request.result)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => resolve(null)
    request.onblocked = () => resolve(null)
  })

  return databasePromise
}
