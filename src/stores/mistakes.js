import { ref, computed } from 'vue'
import { defineStore } from 'pinia'

/**
 * @typedef {Object} MistakeItem
 * @property {string} id 唯一标识，格式 levelId__knowledgePoint
 * @property {string} levelId 关卡 ID
 * @property {string} knowledgePoint 知识点标签
 * @property {string} questionText 原题快照
 * @property {string} firstWrongSql 首次答错的 SQL
 * @property {string} lastWrongSql 最近一次答错的 SQL
 * @property {string} lastErrorMessage 最近一次失败的错误信息
 * @property {number} wrongCount 答错次数
 * @property {number} createdAt 首次收录时间戳
 * @property {number} lastWrongAt 最近一次答错时间戳
 * @property {boolean} mastered 是否已掌握
 * @property {number} retryCount 复练次数
 * @property {number|null} lastRetryAt 最近一次复练时间戳
 * @property {number|null} retryPassedAt 复练通过时间戳
 */

/**
 * @typedef {Object} MistakePayload
 * @property {string} levelId 关卡 ID
 * @property {string} knowledgePoint 知识点标签
 * @property {string} [questionText] 原题快照
 * @property {string} [wrongSql] 本次答错的 SQL
 * @property {string} [errorMessage] 本次失败的错误信息
 */

/**
 * @typedef {Object} KnowledgePointMistakeStat
 * @property {number} total 错题总数
 * @property {number} mastered 已掌握数量
 * @property {number} unmastered 未掌握数量
 */

function buildMistakeId(levelId, knowledgePoint) {
  return `${levelId}__${knowledgePoint}`
}

export const useMistakesStore = defineStore('mistakes', () => {
  const items = ref([])

  const unmastered = computed(() => items.value.filter((item) => !item.mastered))

  const masteryRate = computed(() => {
    if (!items.value.length) return null
    return (items.value.length - unmastered.value.length) / items.value.length
  })

  /** @returns {Object<string, KnowledgePointMistakeStat>} */
  const byKnowledgePoint = computed(() => {
    const result = {}
    for (const item of items.value) {
      if (!result[item.knowledgePoint]) {
        result[item.knowledgePoint] = { total: 0, mastered: 0, unmastered: 0 }
      }
      const bucket = result[item.knowledgePoint]
      bucket.total += 1
      if (item.mastered) {
        bucket.mastered += 1
      } else {
        bucket.unmastered += 1
      }
    }
    return result
  })

  /** @param {MistakePayload} payload */
  function addOrMergeMistake({
    levelId,
    knowledgePoint,
    questionText = '',
    wrongSql = '',
    errorMessage = '',
  }) {
    const now = Date.now()
    const id = buildMistakeId(levelId, knowledgePoint)
    const existing = items.value.find((item) => item.id === id)
    if (!existing) {
      const item = {
        id,
        levelId,
        knowledgePoint,
        questionText,
        firstWrongSql: wrongSql,
        lastWrongSql: wrongSql,
        lastErrorMessage: errorMessage,
        wrongCount: 1,
        createdAt: now,
        lastWrongAt: now,
        mastered: false,
        retryCount: 0,
        lastRetryAt: null,
        retryPassedAt: null,
      }
      items.value.push(item)
      return item
    }

    existing.lastWrongSql = wrongSql
    existing.lastErrorMessage = errorMessage
    existing.wrongCount += 1
    existing.lastWrongAt = now
    if (!existing.questionText) {
      existing.questionText = questionText
    }
    existing.mastered = false
    existing.retryPassedAt = null
    return existing
  }

  function recordRetry(id, passed) {
    const item = items.value.find((entry) => entry.id === id)
    if (!item) return null

    const now = Date.now()
    item.retryCount += 1
    item.lastRetryAt = now
    item.mastered = Boolean(passed)
    item.retryPassedAt = passed ? now : null
    return item
  }

  function markMastered(id) {
    const item = items.value.find((entry) => entry.id === id)
    if (!item) return null

    item.mastered = true
    return item
  }

  return {
    items,
    unmastered,
    masteryRate,
    byKnowledgePoint,
    addOrMergeMistake,
    recordRetry,
    markMastered,
  }
})
