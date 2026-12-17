import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import initSqlJs from 'sql.js'

import {
  COURSES_SCHEMA,
  COURSES_SEED,
  EMPLOYEES_SCHEMA,
  EMPLOYEES_SEED,
  ENROLLMENTS_SCHEMA,
  ENROLLMENTS_SEED,
  SCORES_SCHEMA,
  SCORES_SEED,
  STUDENTS_SCHEMA,
  STUDENTS_SEED,
} from '../src/data/datasets.js'
import {
  HANDBOOK_ENTRIES,
  HANDBOOK_STATS,
  getHandbookEntry,
  matchesHandbookEntry,
  searchHandbookEntries,
} from '../src/data/handbook/index.js'
import { LEVEL_META } from '../src/data/levels.js'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const wasmPath = path.join(rootDir, 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm')

if (!existsSync(wasmPath)) {
  console.error('未找到 sql.js 的 wasm 文件，请先执行 npm install')
  process.exit(1)
}

let passed = 0
let failed = 0

function check(condition, label) {
  if (condition) {
    passed += 1
  } else {
    failed += 1
    console.error(`  ✗ ${label}`)
  }
}

const SCHEMA_SQL = [
  STUDENTS_SCHEMA,
  ENROLLMENTS_SCHEMA,
  COURSES_SCHEMA,
  SCORES_SCHEMA,
  EMPLOYEES_SCHEMA,
].join('\n')

const SEED_SQL = [
  STUDENTS_SEED,
  ENROLLMENTS_SEED,
  COURSES_SEED,
  SCORES_SEED,
  EMPLOYEES_SEED,
].join('\n')

const levelLabels = [...new Set(LEVEL_META.map((level) => level.knowledgePoint))]
const handbookLabels = HANDBOOK_ENTRIES.map((entry) => entry.knowledgePoint)

check(
  JSON.stringify(handbookLabels) === JSON.stringify(levelLabels),
  '知识点标签与顺序应与 LEVEL_META 完全一致',
)
check(new Set(handbookLabels).size === HANDBOOK_ENTRIES.length, '知识点标签应唯一')
check(
  new Set(HANDBOOK_ENTRIES.map((entry) => entry.title)).size === HANDBOOK_ENTRIES.length,
  '知识点标题应唯一',
)
check(HANDBOOK_STATS.knowledgePointCount === HANDBOOK_ENTRIES.length, '知识点计数应准确')
check(
  HANDBOOK_STATS.pointCount ===
    HANDBOOK_ENTRIES.reduce((sum, entry) => sum + entry.points.length, 0),
  '教材分点计数应准确',
)
check(
  HANDBOOK_STATS.exampleCount ===
    HANDBOOK_ENTRIES.reduce((sum, entry) => sum + entry.examples.length, 0),
  '可执行示例计数应准确',
)

for (const entry of HANDBOOK_ENTRIES) {
  check(Boolean(entry.textbook && entry.textbook.trim()), `${entry.knowledgePoint} 应有教材定位`)
  check(entry.summary.trim().length >= 80, `${entry.knowledgePoint} 总览应完整`)
  check(entry.points.length >= 4, `${entry.knowledgePoint} 至少应有 4 个教材分点`)
  check(entry.examples.length >= 4, `${entry.knowledgePoint} 至少应有 4 个可执行示例`)
  check(entry.commonMistakes.length >= 4, `${entry.knowledgePoint} 至少应有 4 组易错点`)
  check(entry.keywords.length >= 12, `${entry.knowledgePoint} 应提供充分检索关键词`)
  check(entry.source.includes('https://www.runoob.com/sql/sql-tutorial.html'), `${entry.knowledgePoint} 应标注菜鸟教程出处`)
  check(entry.source.includes('教材依据'), `${entry.knowledgePoint} 应标注教材依据`)
  check(new Set(entry.points.map((point) => point.title)).size === entry.points.length, `${entry.knowledgePoint} 的分点标题应唯一`)
  check(new Set(entry.examples.map((example) => example.title)).size === entry.examples.length, `${entry.knowledgePoint} 的示例标题应唯一`)
  check(new Set(entry.commonMistakes.map((item) => item.mistake)).size === entry.commonMistakes.length, `${entry.knowledgePoint} 的易错点应去重`)

  for (const point of entry.points) {
    check(point.title.trim().length > 0 && point.detail.trim().length >= 40, `${entry.knowledgePoint} · 分点「${point.title}」应有讲解`)
  }
  for (const example of entry.examples) {
    check(example.sql.trim().length > 0 && example.note.trim().length >= 10, `${entry.knowledgePoint} · 示例「${example.title}」应有 SQL 与说明`)
  }
  for (const item of entry.commonMistakes) {
    check(item.mistake.trim().length > 0 && item.fix.trim().length > 0, `${entry.knowledgePoint} · 易错点应有纠正`)
  }
  check(getHandbookEntry(entry.knowledgePoint) === entry, `getHandbookEntry 应解析「${entry.knowledgePoint}」`)
  check(matchesHandbookEntry(entry, ''), '空关键词应匹配全部知识点')
}

check(getHandbookEntry('不存在的知识点') === null, '未知知识点应返回 null')
check(searchHandbookEntries('').length === 0, '空检索应返回空列表')
check(searchHandbookEntries('量子纠缠').length === 0, '无意义关键词应返回空列表')
check(searchHandbookEntries('主键').some((entry) => entry.knowledgePoint === '数据定义与修改'), '搜索「主键」应命中数据定义与修改')
check(searchHandbookEntries('外连接 JOIN').some((entry) => entry.knowledgePoint === '多表连接'), '多关键词应同时匹配分点与关键字')
check(searchHandbookEntries('外连接 JOIN').every((entry) => matchesHandbookEntry(entry, '外连接 JOIN')), '多关键词结果应全部满足每个词')
check(searchHandbookEntries('LOCALTIME').some((entry) => entry.knowledgePoint === '基础查询'), '检索应覆盖语法片段')
check(searchHandbookEntries('恒真条件').some((entry) => entry.knowledgePoint === '数据定义与修改'), '检索应覆盖示例说明')

const SQL = await initSqlJs({ locateFile: () => wasmPath })
let executed = 0
const summaries = []

for (const entry of HANDBOOK_ENTRIES) {
  for (const example of entry.examples) {
    const db = new SQL.Database()
    try {
      db.exec(SCHEMA_SQL)
      db.exec(SEED_SQL)
      const resultSets = db.exec(example.sql)
      const lastResult = resultSets.at(-1)
      check(resultSets.length > 0, `${entry.knowledgePoint} · ${example.title} 应返回结果集`)
      check(
        Boolean(lastResult && lastResult.columns.length > 0 && lastResult.values.length > 0),
        `${entry.knowledgePoint} · ${example.title} 最终查询应返回至少一行`,
      )
      executed += 1
    } catch (error) {
      check(false, `${entry.knowledgePoint} · ${example.title} 执行失败：${error.message}`)
    } finally {
      db.close()
    }
  }
  summaries.push(`${entry.knowledgePoint}：${entry.points.length} 个分点 / ${entry.examples.length} 个示例 / ${entry.commonMistakes.length} 组易错点`)
}

console.log(summaries.join('\n'))
console.log(`已执行示例 ${executed}/${HANDBOOK_STATS.exampleCount}，全部在独立 SQLite 内存库中运行`)
console.log(`手册回归：${passed}/${passed + failed} 通过`)

if (failed > 0) process.exit(1)
