import { ERROR_CATEGORY, EXEC_TIMEOUT_MS } from '../workerProtocol.js'
import { compareResultSets } from './compare.js'
import {
  buildConfigErrorFeedback,
  buildFeedback,
  buildVerifyErrorFeedback,
  buildVerifyMismatchFeedback,
} from './feedback.js'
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
 * 数据修改类关卡（配置 verifyQuery）会在学生 SQL 执行后再跑校验查询，
 * 并与“重置 → 参考答案 → 校验查询”的真实结果比对，避免只凭查询结果绕过写操作。
 * 输出字段与 progress.recordSubmission、mistakes.addOrMergeMistake 直接对齐。
 *
 * @param {Object} params
 * @param {import('../../data/levelConfigs.js').LevelConfig} params.level 关卡配置
 * @param {string} params.sql 学生 SQL
 * @param {(sql: string) => Promise<import('../workerProtocol.js').QueryResult>} params.execute 查询执行函数
 * @param {() => Promise<void>} [params.reset] 重建练习数据的函数；存在时会在每次执行参考/学生 SQL 前调用
 * @param {number} [params.timeoutMs]
 * @returns {Promise<JudgeOutput>}
 */
export async function judgeSubmission({ level, sql, execute, reset, timeoutMs = EXEC_TIMEOUT_MS }) {
  const rules = normalizeResultRules(level?.resultRules)
  const referenceQueries = Array.isArray(level?.referenceQueries) ? level.referenceQueries : []
  const verifyQuery = typeof level?.verifyQuery === 'string' ? level.verifyQuery.trim() : ''
  const resetDatabase = typeof reset === 'function' ? reset : null

  if (!referenceQueries.length) {
    return configError('关卡缺少参考答案')
  }

  async function resetAndExecute(query) {
    if (resetDatabase) await resetDatabase()
    return execute(query)
  }

  const referenceResults = []
  for (const referenceQuery of referenceQueries) {
    let result
    try {
      result = await resetAndExecute(referenceQuery)
    } catch (error) {
      return configError(error?.message || '参考答案执行失败')
    }
    if (!result || result.status === 'error') {
      return configError(result?.message || '参考答案执行失败')
    }

    let verifyResult = null
    if (verifyQuery) {
      try {
        verifyResult = await execute(verifyQuery)
      } catch (error) {
        return configError(error?.message || '校验查询执行失败')
      }
      if (!verifyResult || verifyResult.status === 'error') {
        return configError(verifyResult?.message || '校验查询执行失败')
      }
    }

    referenceResults.push({ query: referenceQuery, result, verifyResult })
  }

  let studentResult
  try {
    studentResult = await resetAndExecute(sql)
  } catch (error) {
    return configError(error?.message || '练习环境初始化失败')
  }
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

  let studentVerifyResult = null
  if (verifyQuery) {
    try {
      studentVerifyResult = await execute(verifyQuery)
    } catch (error) {
      studentVerifyResult = {
        status: 'error',
        errorCategory: ERROR_CATEGORY.EXECUTION_ERROR,
        message: error?.message || '校验查询执行失败',
      }
    }
    if (!studentVerifyResult || studentVerifyResult.status === 'error') {
      const category = studentVerifyResult?.errorCategory || ERROR_CATEGORY.EXECUTION_ERROR
      return {
        passed: false,
        errorCategory: category,
        feedback: buildVerifyErrorFeedback(category, {
          message: studentVerifyResult?.message,
          timeoutMs,
        }),
        matchRate: 0,
        details: { studentResult, studentVerifyResult },
        studentResult,
      }
    }
  }

  let best = null
  let bestVerifyFailure = null
  for (const reference of referenceResults) {
    const comparison = compareResultSets(studentResult, reference.result, rules)
    if (comparison.passed) {
      if (!verifyQuery) {
        return {
          ...comparison,
          passed: true,
          errorCategory: null,
          referenceQuery: reference.query,
          studentResult,
        }
      }

      const verifyComparison = compareResultSets(studentVerifyResult, reference.verifyResult, rules)
      if (verifyComparison.passed) {
        return {
          ...comparison,
          passed: true,
          errorCategory: null,
          referenceQuery: reference.query,
          studentResult,
          details: { ...comparison.details, verify: verifyComparison.details },
        }
      }

      const verifyFailure = {
        ...verifyComparison,
        passed: false,
        errorCategory: verifyComparison.errorCategory || ERROR_CATEGORY.VALUE_MISMATCH,
        feedback: buildVerifyMismatchFeedback(verifyComparison.feedback),
        matchRate: verifyComparison.matchRate,
        referenceQuery: reference.query,
        details: {
          ...verifyComparison.details,
          resultMatched: comparison.details,
          verifyMismatch: true,
        },
      }
      if (!bestVerifyFailure || verifyFailure.matchRate > bestVerifyFailure.matchRate) {
        bestVerifyFailure = verifyFailure
      }
      continue
    }

    if (!best || comparison.matchRate > best.matchRate) {
      best = { ...comparison, referenceQuery: reference.query }
    }
  }

  if (bestVerifyFailure) {
    return { ...bestVerifyFailure, passed: false, studentResult }
  }
  return { ...best, passed: false, studentResult }
}
