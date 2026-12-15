/**
 * JSON 备份的生成与校验。
 * 备份内容仅包含学习记录（关卡进度、提交流水、错题本、进度附加信息），不含其他数据。
 */

export const BACKUP_APP_ID = 'sql-quest'
export const BACKUP_FORMAT = 'sql-quest-backup'
export const BACKUP_SCHEMA_VERSION = 1
export const MAX_BACKUP_TEXT_LENGTH = 5 * 1024 * 1024

/**
 * @typedef {Object} BackupSnapshot
 * @property {Object<string, Object>} records 关卡学习记录
 * @property {Array<Object>} submissions 提交流水
 * @property {Array<Object>} mistakes 错题条目
 * @property {{lastActivityAt: number|null, lastLevelId: string|null}} meta 进度附加信息
 */

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function requireObject(value, label) {
  if (!isPlainObject(value)) throw new Error(`${label}格式不正确`)
  return value
}

function readString(value, fallback = '') {
  return typeof value === 'string' ? value : fallback
}

function readNullableString(value) {
  return typeof value === 'string' ? value : null
}

function readOptionalTimestamp(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function readNonNegativeInteger(value, fallback = 0) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.trunc(value)
    : fallback
}

function normalizeRecord(levelId, raw) {
  const record = requireObject(raw, `关卡记录 ${levelId}`)
  const resolvedLevelId = readString(record.levelId, levelId).trim() || levelId
  return {
    levelId: resolvedLevelId,
    passed: record.passed === true,
    submissionCount: readNonNegativeInteger(record.submissionCount),
    firstPassedAt: readOptionalTimestamp(record.firstPassedAt),
    bestSql: readNullableString(record.bestSql),
    durationMs: readNonNegativeInteger(record.durationMs),
  }
}

function normalizeSubmission(raw, index) {
  const entry = requireObject(raw, `第 ${index + 1} 条提交记录`)
  if (!readString(entry.levelId).trim()) throw new Error(`第 ${index + 1} 条提交记录缺少关卡编号`)
  if (typeof entry.submittedAt !== 'number' || !Number.isFinite(entry.submittedAt)) {
    throw new Error(`第 ${index + 1} 条提交记录缺少有效提交时间`)
  }
  return {
    levelId: entry.levelId.trim(),
    passed: entry.passed === true,
    submittedAt: entry.submittedAt,
  }
}

function normalizeMistake(raw, index) {
  const item = requireObject(raw, `第 ${index + 1} 条错题`)
  if (!readString(item.id).trim()) throw new Error(`第 ${index + 1} 条错题缺少编号`)
  if (!readString(item.levelId).trim()) throw new Error(`第 ${index + 1} 条错题缺少关卡编号`)
  if (!readString(item.knowledgePoint).trim()) {
    throw new Error(`第 ${index + 1} 条错题缺少知识点`)
  }
  return {
    id: item.id.trim(),
    levelId: item.levelId.trim(),
    knowledgePoint: item.knowledgePoint.trim(),
    questionText: readString(item.questionText),
    firstWrongSql: readString(item.firstWrongSql),
    lastWrongSql: readString(item.lastWrongSql),
    lastErrorMessage: readString(item.lastErrorMessage),
    wrongCount: readNonNegativeInteger(item.wrongCount),
    createdAt: readOptionalTimestamp(item.createdAt) ?? 0,
    lastWrongAt: readOptionalTimestamp(item.lastWrongAt) ?? 0,
    mastered: item.mastered === true,
    retryCount: readNonNegativeInteger(item.retryCount),
    lastRetryAt: readOptionalTimestamp(item.lastRetryAt),
    retryPassedAt: readOptionalTimestamp(item.retryPassedAt),
  }
}

/**
 * @param {Object} state
 * @param {Object<string, Object>} [state.records]
 * @param {Array<Object>} [state.submissions]
 * @param {Array<Object>} [state.mistakes]
 * @param {{lastActivityAt?: number|null, lastLevelId?: string|null}} [state.meta]
 * @param {{now?: number}} [options]
 * @returns {Object}
 */
export function createBackupPayload(
  { records = {}, submissions = [], mistakes = [], meta = {} } = {},
  { now = Date.now() } = {},
) {
  const exportedRecords = {}
  Object.entries(records || {}).forEach(([levelId, raw]) => {
    if (!raw) return
    const record = normalizeRecord(levelId, raw)
    exportedRecords[record.levelId] = record
  })

  const exportedSubmissions = (Array.isArray(submissions) ? submissions : [])
    .map((entry, index) => normalizeSubmission(entry, index))
    .sort((left, right) => left.submittedAt - right.submittedAt)

  const exportedMistakes = (Array.isArray(mistakes) ? mistakes : []).map((item, index) =>
    normalizeMistake(item, index),
  )

  return {
    app: BACKUP_APP_ID,
    format: BACKUP_FORMAT,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date(now).toISOString(),
    data: {
      records: exportedRecords,
      submissions: exportedSubmissions,
      mistakes: exportedMistakes,
      meta: {
        lastActivityAt: readOptionalTimestamp(meta.lastActivityAt),
        lastLevelId: readNullableString(meta.lastLevelId),
      },
    },
  }
}

/**
 * @param {Object} payload
 * @returns {string}
 */
export function serializeBackup(payload) {
  return `${JSON.stringify(payload, null, 2)}\n`
}

/**
 * @param {string} text
 * @returns {{ok: true, exportedAt: string|null, snapshot: BackupSnapshot} | {ok: false, error: string}}
 */
export function parseBackupText(text) {
  try {
    if (typeof text !== 'string') throw new Error('备份内容必须是文本')
    if (!text.trim()) throw new Error('备份文件为空')
    if (text.length > MAX_BACKUP_TEXT_LENGTH) throw new Error('备份文件过大，无法导入')

    let parsed
    try {
      parsed = JSON.parse(text)
    } catch (error) {
      throw new Error('备份文件不是合法的 JSON')
    }

    const root = requireObject(parsed, '备份文件')
    if (root.app !== BACKUP_APP_ID && root.format !== BACKUP_FORMAT) {
      throw new Error('不是 SQL Quest 的学习记录备份文件')
    }
    if (root.schemaVersion !== BACKUP_SCHEMA_VERSION) {
      throw new Error(`不支持的备份版本：${root.schemaVersion ?? '未知'}`)
    }

    const data = requireObject(root.data, '备份数据')
    const recordsRaw = data.records === undefined ? {} : requireObject(data.records, '关卡记录')
    if (data.submissions !== undefined && !Array.isArray(data.submissions)) {
      throw new Error('提交流水格式不正确')
    }
    if (data.mistakes !== undefined && !Array.isArray(data.mistakes)) {
      throw new Error('错题数据格式不正确')
    }
    const metaRaw = data.meta === undefined ? {} : requireObject(data.meta, '进度附加信息')

    const records = {}
    Object.entries(recordsRaw).forEach(([levelId, raw]) => {
      const record = normalizeRecord(levelId, raw)
      records[record.levelId] = record
    })

    const submissions = (data.submissions || [])
      .map((entry, index) => normalizeSubmission(entry, index))
      .sort((left, right) => left.submittedAt - right.submittedAt)

    const mistakes = (data.mistakes || []).map((item, index) => normalizeMistake(item, index))

    return {
      ok: true,
      exportedAt: typeof root.exportedAt === 'string' ? root.exportedAt : null,
      snapshot: {
        records,
        submissions,
        mistakes,
        meta: {
          lastActivityAt: readOptionalTimestamp(metaRaw.lastActivityAt),
          lastLevelId: readNullableString(metaRaw.lastLevelId),
        },
      },
    }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : '备份文件解析失败' }
  }
}
