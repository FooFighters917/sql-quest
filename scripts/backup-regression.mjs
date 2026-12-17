import { createPinia, setActivePinia } from 'pinia'

import {
  BACKUP_APP_ID,
  BACKUP_FORMAT,
  BACKUP_SCHEMA_VERSION,
  createBackupPayload,
  parseBackupText,
  serializeBackup,
} from '../src/storage/backup.js'
import { useBackupStore } from '../src/stores/backup.js'
import { useMistakesStore } from '../src/stores/mistakes.js'
import { useProgressStore } from '../src/stores/progress.js'

let passedCount = 0
const failures = []

function check(name, condition, detail = '') {
  if (condition) {
    passedCount += 1
    console.log(`PASS ${name}`)
  } else {
    failures.push({ name, detail })
    console.error(`FAIL ${name}${detail ? `：${detail}` : ''}`)
  }
}

function createStores() {
  setActivePinia(createPinia())
  return {
    progress: useProgressStore(),
    mistakes: useMistakesStore(),
    backup: useBackupStore(),
  }
}

const sampleState = {
  records: {
    basic_select_01: {
      levelId: 'basic_select_01',
      passed: true,
      submissionCount: 2,
      firstPassedAt: 1700000002000,
      bestSql: 'SELECT * FROM students',
      durationMs: 1200,
      secret: 'do-not-export',
    },
    basic_where_01: {
      levelId: 'basic_where_01',
      passed: false,
      submissionCount: 1,
      firstPassedAt: null,
      bestSql: null,
      durationMs: 300,
    },
  },
  submissions: [
    { levelId: 'basic_select_01', passed: true, submittedAt: 1700000002000 },
    { levelId: 'basic_select_01', passed: false, submittedAt: 1700000001000 },
    { levelId: 'basic_where_01', passed: false, submittedAt: 1700000003000 },
  ],
  mistakes: [
    {
      id: 'basic_where_01__条件筛选',
      levelId: 'basic_where_01',
      knowledgePoint: '条件筛选',
      questionText: '查询北京学生',
      firstWrongSql: 'SELECT * FROM students',
      lastWrongSql: 'SELECT * FROM students',
      lastErrorMessage: '缺少筛选条件',
      wrongCount: 1,
      createdAt: 1700000003000,
      lastWrongAt: 1700000003000,
      mastered: false,
      retryCount: 0,
      lastRetryAt: null,
      retryPassedAt: null,
    },
  ],
  meta: { lastActivityAt: 1700000003000, lastLevelId: 'basic_where_01' },
}

{
  const now = 1700000004000
  const payload = createBackupPayload(sampleState, { now })
  check('导出：app 标识正确', payload.app === BACKUP_APP_ID)
  check('导出：format 标识正确', payload.format === BACKUP_FORMAT)
  check('导出：版本号为 1', payload.schemaVersion === BACKUP_SCHEMA_VERSION)
  check('导出：导出时间可注入', payload.exportedAt === new Date(now).toISOString())
  check('导出：记录 2 条', Object.keys(payload.data.records).length === 2)
  check('导出：提交按时间升序排列（3 条）', payload.data.submissions.length === 3 && payload.data.submissions[0].submittedAt === 1700000001000)
  check('导出：错题 1 条', payload.data.mistakes.length === 1)
  check('导出：附加信息保留', payload.data.meta.lastLevelId === 'basic_where_01')
  check(
    '导出：只保留学习记录字段',
    !JSON.stringify(payload).includes('secret') &&
      !Object.keys(payload.data).some((key) => !['records', 'submissions', 'mistakes', 'meta'].includes(key)),
  )

  const serialized = serializeBackup(payload)
  const parsed = parseBackupText(serialized)
  check('导入解析：合法备份解析成功', parsed.ok === true)
  if (parsed.ok) {
    check('导入解析：导出时间保留', parsed.exportedAt === payload.exportedAt)
    check('导入解析：记录数量一致', Object.keys(parsed.snapshot.records).length === 2)
    check('导入解析：提交数量一致', parsed.snapshot.submissions.length === 3)
    check('导入解析：错题数量一致', parsed.snapshot.mistakes.length === 1)
    check(
      '导入解析：提交时间仍为升序',
      parsed.snapshot.submissions.every(
        (entry, index, list) => index === 0 || list[index - 1].submittedAt <= entry.submittedAt,
      ),
    )
  }
}

{
  const payload = createBackupPayload(sampleState, { now: 1 })
  const withUnknown = {
    ...payload,
    data: {
      ...payload.data,
      records: {
        ...payload.data.records,
        ghost_level: {
          levelId: 'ghost_level',
          passed: true,
          submissionCount: 1,
          firstPassedAt: 1,
          bestSql: 'SELECT 1',
          durationMs: 0,
        },
      },
      submissions: [
        ...payload.data.submissions,
        { levelId: 'ghost_level', passed: true, submittedAt: 4 },
      ],
      mistakes: [
        ...payload.data.mistakes,
        {
          id: 'ghost_level__基础查询',
          levelId: 'ghost_level',
          knowledgePoint: '基础查询',
          questionText: '',
          firstWrongSql: '',
          lastWrongSql: '',
          lastErrorMessage: '',
          wrongCount: 1,
          createdAt: 1,
          lastWrongAt: 1,
          mastered: false,
          retryCount: 0,
          lastRetryAt: null,
          retryPassedAt: null,
        },
      ],
      meta: { lastActivityAt: 4, lastLevelId: 'ghost_level' },
    },
  }

  const { backup } = createStores()
  const inspected = backup.inspectBackup(serializeBackup(withUnknown))
  check('商店过滤：解析成功', inspected.ok === true)
  if (inspected.ok) {
    check('商店过滤：只保留已知关卡记录', Object.keys(inspected.snapshot.records).length === 2)
    check('商店过滤：跳过 1 条未知关卡记录', inspected.summary.skippedRecords === 1)
    check('商店过滤：跳过 1 条未知关卡提交', inspected.summary.skippedSubmissions === 1)
    check('商店过滤：跳过 1 条未知关卡错题', inspected.summary.skippedMistakes === 1)
    check('商店过滤：未知 lastLevelId 置空', inspected.snapshot.meta.lastLevelId === null)
  }
}

{
  const invalidCases = [
    ['空字符串', ''],
    ['非 JSON', '{not-json'],
    ['缺少应用标识', JSON.stringify({ schemaVersion: 1, data: {} })],
  ]
  for (const [name, text] of invalidCases) {
    const result = parseBackupText(text)
    check(`非法备份拒绝：${name}`, result.ok === false)
  }

  const base = createBackupPayload(sampleState, { now: 1 })

  const wrongVersion = { ...base, schemaVersion: 99 }
  check('非法备份拒绝：不支持的版本', parseBackupText(JSON.stringify(wrongVersion)).ok === false)

  const badRecords = { ...base, data: { ...base.data, records: [] } }
  check('非法备份拒绝：记录格式错误', parseBackupText(JSON.stringify(badRecords)).ok === false)

  const badSubmission = {
    ...base,
    data: {
      ...base.data,
      submissions: [{ ...base.data.submissions[0], submittedAt: 'yesterday' }],
    },
  }
  check(
    '非法备份拒绝：提交时间非法',
    parseBackupText(JSON.stringify(badSubmission)).ok === false,
  )

  const badMistake = {
    ...base,
    data: {
      ...base.data,
      mistakes: [{ ...base.data.mistakes[0], id: '' }],
    },
  }
  check('非法备份拒绝：错题缺少编号', parseBackupText(JSON.stringify(badMistake)).ok === false)

  const emptyPayload = createBackupPayload(
    { records: {}, submissions: [], mistakes: [], meta: { lastActivityAt: null, lastLevelId: null } },
    { now: 1 },
  )
  const emptyParsed = parseBackupText(serializeBackup(emptyPayload))
  check('空备份：可以解析但内容为空', emptyParsed.ok === true && emptyParsed.snapshot.submissions.length === 0)
}

{
  const { progress, mistakes, backup } = createStores()
  progress.recordSubmission('basic_select_01', false, 'SELECT 1')
  progress.recordSubmission('basic_select_01', true, 'SELECT * FROM students')
  mistakes.addOrMergeMistake({
    levelId: 'basic_select_01',
    knowledgePoint: '基础查询',
    questionText: '查询全部学生',
    wrongSql: 'SELECT 1',
    errorMessage: '列数不匹配',
  })

  const text = backup.createBackupText()
  const exported = JSON.parse(text)
  check('商店导出：包含 1 条关卡记录', Object.keys(exported.data.records).length === 1)
  check('商店导出：包含 2 次提交', exported.data.submissions.length === 2)
  check('商店导出：包含 1 条错题', exported.data.mistakes.length === 1)
  check('商店导出：lastLevelId 为最近关卡', exported.data.meta.lastLevelId === 'basic_select_01')

  const second = createStores()
  const inspected = second.backup.inspectBackup(text)
  check('商店导入：解析成功', inspected.ok === true)
  if (inspected.ok) {
    check('商店导入：摘要记录 1 条', inspected.summary.recordCount === 1)
    check('商店导入：摘要提交 2 次', inspected.summary.submissionCount === 2)
    check('商店导入：摘要错题 1 条', inspected.summary.mistakeCount === 1)
    check('商店导入：摘要已通过 1 关', inspected.summary.passedCount === 1)
    const applied = second.backup.applyBackup(inspected)
    check('商店导入：应用成功', applied.ok === true)
    check('商店导入：进度恢复', second.progress.passedCount === 1)
    check('商店导入：提交恢复 2 次', second.progress.submissions.length === 2)
    check('商店导入：错题恢复 1 条', second.mistakes.items.length === 1)
    check('商店导入：关卡记录恢复', second.progress.records.basic_select_01?.submissionCount === 2)
    check('商店导入：最近关卡恢复', second.progress.lastLevelId === 'basic_select_01')
    check('商店导入：统计与导入一致', second.backup.localSummary.submissionCount === 2)
  }

  const invalid = second.backup.inspectBackup('not-json')
  check('商店导入：非法文件返回错误', invalid.ok === false)
  check(
    '商店导入：非法文件不改变现有记录',
    second.progress.submissions.length === 2 && second.mistakes.items.length === 1,
  )

  const empty = createBackupPayload(
    { records: {}, submissions: [], mistakes: [], meta: { lastActivityAt: null, lastLevelId: null } },
    { now: 1 },
  )
  const emptyInspected = second.backup.inspectBackup(serializeBackup(empty))
  check('商店导入：空备份可解析', emptyInspected.ok === true)
  const cleared = second.backup.applyBackup(emptyInspected)
  check('商店导入：空备份覆盖成功', cleared.ok === true)
  check('商店导入：空备份清空提交', second.progress.submissions.length === 0)
  check('商店导入：空备份清空错题', second.mistakes.items.length === 0)
  check('商店导入：空备份清空关卡记录', Object.keys(second.progress.records).length === 0)
}

console.log(`\n${passedCount}/${passedCount + failures.length} backup checks passed`)
if (failures.length) {
  console.error(`${failures.length} backup check(s) failed`)
  process.exitCode = 1
}
