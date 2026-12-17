import { computed } from 'vue'
import { defineStore } from 'pinia'

import { DIFFICULTY, DIFFICULTY_LABELS } from '../data/levels.js'
import { useLevelsStore } from './levels.js'
import { useMistakesStore } from './mistakes.js'
import { useProgressStore } from './progress.js'

/**
 * @typedef {Object} KnowledgeMastery
 * @property {string} knowledgePoint 知识点标签
 * @property {number} total 该知识点下关卡总数
 * @property {number} passed 该知识点下已通过关卡数
 * @property {number} rate 掌握度，passed / total
 */

/**
 * @typedef {Object} WeakKnowledgePoint
 * @property {string} knowledgePoint 知识点标签
 * @property {number} total 该知识点下关卡总数
 * @property {number} passed 该知识点下已通过关卡数
 * @property {number} rate 掌握度，passed / total
 * @property {number} mistakeCount 该知识点错题总数
 * @property {number} unmasteredCount 该知识点未掌握错题数
 */

/**
 * @typedef {Object} DifficultyMastery
 * @property {string} difficulty 难度枚举值
 * @property {string} label 难度中文名
 * @property {number} total 该难度下关卡总数
 * @property {number} passed 该难度下已通过关卡数
 * @property {number} rate 完成率，passed / total
 */

const WEAK_KNOWLEDGE_POINT_LIMIT = 3

export const useStatsStore = defineStore('stats', () => {
  const progress = useProgressStore()
  const mistakes = useMistakesStore()
  const levels = useLevelsStore()

  const totalSubmissions = computed(() => progress.submissions.length)

  const passedSubmissions = computed(
    () => progress.submissions.filter((entry) => entry.passed).length,
  )

  const completionRate = computed(() => {
    const total = levels.totalCount
    if (!total) return 0
    return progress.passedCount / total
  })

  const accuracyRate = computed(() => {
    if (!totalSubmissions.value) return null
    return passedSubmissions.value / totalSubmissions.value
  })

  /** @returns {DifficultyMastery[]} */
  const difficultyMastery = computed(() =>
    Object.values(DIFFICULTY).map((difficulty) => {
      const group = levels.list.filter((level) => level.difficulty === difficulty)
      const passed = group.filter((level) => progress.isPassed(level.id)).length
      return {
        difficulty,
        label: DIFFICULTY_LABELS[difficulty] || difficulty,
        total: group.length,
        passed,
        rate: group.length ? passed / group.length : 0,
      }
    }),
  )

  /** @returns {KnowledgeMastery[]} */
  const knowledgeMastery = computed(() => {
    const knowledgePoints = [...new Set(levels.list.map((level) => level.knowledgePoint))]
    return knowledgePoints.map((knowledgePoint) => {
      const group = levels.byKnowledgePoint(knowledgePoint)
      const passed = group.filter((level) => progress.isPassed(level.id)).length
      return {
        knowledgePoint,
        total: group.length,
        passed,
        rate: group.length ? passed / group.length : 0,
      }
    })
  })

  /**
   * 掌握度升序、错题数降序排列后取前 limit 个知识点，并附带判定依据。
   * 无任何提交记录时返回空数组，空态由 isEmpty 统一处理。
   * @returns {(limit?: number) => WeakKnowledgePoint[]}
   */
  const weakKnowledgePoints = computed(() => (limit = WEAK_KNOWLEDGE_POINT_LIMIT) => {
    if (!totalSubmissions.value) return []
    const mistakeStats = mistakes.byKnowledgePoint
    return knowledgeMastery.value
      .map((entry) => {
        const bucket = mistakeStats[entry.knowledgePoint]
        return {
          ...entry,
          mistakeCount: bucket ? bucket.total : 0,
          unmasteredCount: bucket ? bucket.unmastered : 0,
        }
      })
      .sort((a, b) => a.rate - b.rate || b.mistakeCount - a.mistakeCount)
      .slice(0, limit)
  })

  /** 薄弱知识点下尚未通过的关卡，按关卡声明顺序返回 */
  const recommendedLevels = computed(() => {
    const weakPoints = weakKnowledgePoints.value().map((entry) => entry.knowledgePoint)
    if (!weakPoints.length) return []
    return levels.list.filter(
      (level) => weakPoints.includes(level.knowledgePoint) && !progress.isPassed(level.id),
    )
  })

  const isEmpty = computed(() => totalSubmissions.value === 0)

  return {
    completionRate,
    accuracyRate,
    passedSubmissions,
    totalSubmissions,
    difficultyMastery,
    knowledgeMastery,
    weakKnowledgePoints,
    recommendedLevels,
    isEmpty,
  }
})
