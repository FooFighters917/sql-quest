import { AGGREGATION_ENTRIES } from './aggregation.js'
import { BASIC_QUERY_ENTRIES } from './basics.js'
import { DEFINITION_ENTRIES } from './definition.js'
import { FILTER_ENTRIES } from './filters.js'
import { JOIN_ENTRIES } from './joins.js'
import { SORTING_ENTRIES } from './sorting.js'
import { SUBQUERY_ENTRIES } from './subqueries.js'

/**
 * @typedef {Object} HandbookPoint
 * @property {string} title 分点标题
 * @property {string} detail 分点讲解
 * @property {string} [syntax] 可选的 SQLite 语法或示例片段
 */

/**
 * @typedef {Object} HandbookExample
 * @property {string} title 示例标题
 * @property {string} sql 可在项目内置数据集上运行的 SQLite 示例
 * @property {string} note 示例说明
 */

/**
 * @typedef {Object} HandbookMistake
 * @property {string} mistake 常见错误写法或误解
 * @property {string} fix 正确做法
 */

/**
 * @typedef {Object} HandbookEntry
 * @property {string} knowledgePoint 知识点标签，与 LEVEL_META.knowledgePoint 一一对应
 * @property {string} title 知识点标题
 * @property {string} textbook 对应的数据库教材章节或能力要求
 * @property {string} summary 知识讲解总览
 * @property {HandbookPoint[]} points 按教材要求拆分的分点
 * @property {string[]} keywords 检索关键词
 * @property {HandbookExample[]} examples 示例
 * @property {HandbookMistake[]} commonMistakes 常见错误
 * @property {string} source 资料出处
 */

/**
 * 七个知识点按“查询入门 → 分组统计 → 复杂查询 → 定义与维护”的学习顺序排列，
 * 标签与关卡、错题本、学习分析的统计口径完全一致。
 * @type {HandbookEntry[]}
 */
export const HANDBOOK_ENTRIES = [
  ...BASIC_QUERY_ENTRIES,
  ...FILTER_ENTRIES,
  ...SORTING_ENTRIES,
  ...AGGREGATION_ENTRIES,
  ...JOIN_ENTRIES,
  ...SUBQUERY_ENTRIES,
  ...DEFINITION_ENTRIES,
]

export const HANDBOOK_STATS = Object.freeze({
  knowledgePointCount: HANDBOOK_ENTRIES.length,
  pointCount: HANDBOOK_ENTRIES.reduce((sum, entry) => sum + entry.points.length, 0),
  exampleCount: HANDBOOK_ENTRIES.reduce((sum, entry) => sum + entry.examples.length, 0),
})

const entryHaystacks = new Map(
  HANDBOOK_ENTRIES.map((entry) => [
    entry,
    [
      entry.knowledgePoint,
      entry.title,
      entry.textbook,
      entry.summary,
      entry.source,
      ...entry.keywords,
      ...entry.points.flatMap((point) => [point.title, point.detail, point.syntax || '']),
      ...entry.examples.flatMap((example) => [example.title, example.sql, example.note]),
      ...entry.commonMistakes.flatMap((item) => [item.mistake, item.fix]),
    ]
      .join('\n')
      .toLowerCase(),
  ]),
)

/**
 * 多个关键词以空白分隔时按“全部命中”匹配，检索范围覆盖分点、语法、示例与易错点。
 * @param {HandbookEntry} entry
 * @param {string} query
 * @returns {boolean}
 */
export function matchesHandbookEntry(entry, query) {
  const tokens = String(query ?? '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
  if (!tokens.length) return true
  const haystack = entryHaystacks.get(entry) || ''
  return tokens.every((token) => haystack.includes(token))
}

/**
 * @param {string} query
 * @returns {HandbookEntry[]}
 */
export function searchHandbookEntries(query) {
  if (!String(query ?? '').trim()) return []
  return HANDBOOK_ENTRIES.filter((entry) => matchesHandbookEntry(entry, query))
}

/**
 * @param {string} knowledgePoint
 * @returns {HandbookEntry|null}
 */
export function getHandbookEntry(knowledgePoint) {
  return HANDBOOK_ENTRIES.find((entry) => entry.knowledgePoint === knowledgePoint) || null
}
