import { ERROR_CATEGORY, EXEC_TIMEOUT_MS } from '../workerProtocol.js'
import { compareResultSets } from './compare.js'
import { buildConfigErrorFeedback, buildFeedback } from './feedback.js'
import { normalizeResultRules } from './resultRules.js'

/**
 * @typedef {Object} JudgeOutput
 * @property {boolean} passed 是否通过
 * @property {string|null} errorCategory 错误分类，通过时为 null
 * @property {string} feedback 面向学习者的反馈文案
 * @property {number} matchRate 最高匹配度，0~1
 * @property {Object} details 供 UI 展示的结构化细节
 */

function configError(message) {
  return {
    passed: false,
    errorCategory: ERROR_CATEGORY.CONFIG_ERROR,
    feedback: buildConfigErrorFeedback(message || '参考答案无法执行'),
    matchRate: 0,
    details: { configError: true },
    studentResult: null,
  }
}

/**
 * 四层判分入口：执行层 → 结构比对 → 内容规范化比对 → 多参考答案择优。
 * 输出字段与 progress.recordSubmission、mistakes.addOrMergeMistake 直接对齐。
 *
 * @param {Object} params
 * @param {import('../../data/levelConfigs.js').LevelConfig} params.level 关卡配置
 * @param {string} params.sql 学生 SQL
 * @param {(sql: string) => Promise<import('../workerProtocol.js').QueryResult>} params.execute 查询执行函数
 * @param {number} [params.timeoutMs]
 * @returns {Promise<JudgeOutput>}
 */
export async function judgeSubmission({ level, sql, execute, timeoutMs = EXEC_TIMEOUT_MS }) {
  const rules = normalizeResultRules(level?.resultRules)
  const referenceQueries = Array.isArray(level?.referenceQueries) ? level.referenceQueries : []

  if (!referenceQueries.length) {
    return configError('关卡缺少参考答案')
  }

  const referenceResults = []
  for (const referenceQuery of referenceQueries) {
    const result = await execute(referenceQuery)
    if (!result || result.status === 'error') {
      console.error(
        `[judge] 参考答案执行失败 level=${level?.id || 'unknown'} category=${
          result?.errorCategory || 'UNKNOWN'
        } message=${result?.message || ''}`,
      )
      return configError(result?.message || '参考答案执行失败')
    }
    referenceResults.push({ query: referenceQuery, result })
  }

  const studentResult = await execute(sql)
  if (!studentResult || studentResult.status === 'error') {
    const category = studentResult?.errorCategory || ERROR_CATEGORY.EXECUTION_ERROR
    return {
      passed: false,
      errorCategory: category,
      feedback: buildFeedback(category, {
        message: studentResult?.message,
        timeoutMs,
      }),
      matchRate: 0,
      details: { studentResult },
      studentResult,
    }
  }

  let best = null
  for (const reference of referenceResults) {
    const comparison = compareResultSets(studentResult, reference.result, rules)
    if (comparison.passed) {
      return {
        ...comparison,
        passed: true,
        errorCategory: null,
        referenceQuery: reference.query,
        studentResult,
      }
    }
    if (!best || comparison.matchRate > best.matchRate) {
      best = { ...comparison, referenceQuery: reference.query }
    }
  }

  return { ...best, passed: false, studentResult }
}
