import { ref, computed } from 'vue'
import { defineStore } from 'pinia'

import { useLevelsStore } from './levels.js'

/**
 * @typedef {Object} LevelRecord
 * @property {string} levelId 关卡 ID
 * @property {boolean} passed 是否已通过
 * @property {number} submissionCount 提交次数，仅统计提交，不含执行
 * @property {number|null} firstPassedAt 首次通过时间戳，仅首次通过时写入
 * @property {string|null} bestSql 首次通过时的 SQL 快照
 * @property {number} durationMs 累计作答间隔：同一关卡相邻两次提交的时间差之和
 */

/**
 * @typedef {Object} SubmissionEntry
 * @property {string} levelId 关卡 ID
 * @property {boolean} passed 该次提交是否通过
 * @property {number} submittedAt 提交时间戳
 */

export const useProgressStore = defineStore('progress', () => {
  const levels = useLevelsStore()

  const records = ref({})
  const submissions = ref([])
  const lastActivityAt = ref(null)
  const lastLevelId = ref(null)

  const passedCount = computed(
    () => levels.list.filter((level) => records.value[level.id]?.passed === true).length,
  )

  const completionRate = computed(() => {
    const total = levels.totalCount
    if (!total) return 0
    return passedCount.value / total
  })

  const isPassed = computed(() => (levelId) => records.value[levelId]?.passed === true)

  function ensureRecord(levelId) {
    const existing = records.value[levelId]
    if (existing) return existing

    const record = {
      levelId,
      passed: false,
      submissionCount: 0,
      firstPassedAt: null,
      bestSql: null,
      durationMs: 0,
    }
    records.value[levelId] = record
    return record
  }

  function findLastSubmission(levelId) {
    for (let index = submissions.value.length - 1; index >= 0; index -= 1) {
      if (submissions.value[index].levelId === levelId) {
        return submissions.value[index]
      }
    }
    return null
  }

  function recordSubmission(levelId, passed, sql = '') {
    const submittedAt = Date.now()
    const record = ensureRecord(levelId)
    const previous = findLastSubmission(levelId)
    if (previous) {
      record.durationMs += submittedAt - previous.submittedAt
    }

    record.submissionCount += 1
    submissions.value.push({ levelId, passed: Boolean(passed), submittedAt })
    lastActivityAt.value = submittedAt
    lastLevelId.value = levelId

    if (passed) {
      markPassed(levelId, sql)
    }
    return record
  }

  function markPassed(levelId, sql = '') {
    const record = ensureRecord(levelId)
    if (record.passed) return record

    const passedAt = Date.now()
    record.passed = true
    record.firstPassedAt = passedAt
    record.bestSql = sql || null
    lastActivityAt.value = passedAt
    lastLevelId.value = levelId
    return record
  }

  function $reset() {
    records.value = {}
    submissions.value = []
    lastActivityAt.value = null
    lastLevelId.value = null
  }

  return {
    records,
    submissions,
    lastActivityAt,
    lastLevelId,
    passedCount,
    completionRate,
    isPassed,
    recordSubmission,
    markPassed,
    $reset,
  }
})
