import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import initSqlJs from 'sql.js'

import { getLevelConfig } from '../src/data/levelConfigs.js'
import { judgeSubmission } from '../src/engine/judge/index.js'
import { classifySqlError, readSqlErrorMessage, readStatementResult } from '../src/engine/sqliteRunner.js'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const wasmBinary = readFileSync(path.join(rootDir, 'node_modules/sql.js/dist/sql-wasm.wasm'))
const wasmBuffer = wasmBinary.buffer.slice(
  wasmBinary.byteOffset,
  wasmBinary.byteOffset + wasmBinary.byteLength,
)

const SQL = await initSqlJs({
  wasmBinary: wasmBuffer,
  locateFile: () => 'sql-wasm.wasm',
})

function createExecutor(level) {
  let db = null

  function reset() {
    if (db) db.close()
    db = new SQL.Database()
    db.run(level.schemaSQL)
    db.run(level.seedSQL)
  }

  reset()

  function execute(sql) {
    const startedAt = Date.now()
    try {
      const { columns, rows } = readStatementResult(db, sql)
      return Promise.resolve({
        status: rows.length ? 'success' : 'empty',
        columns,
        rows,
        rowCount: rows.length,
        durationMs: Date.now() - startedAt,
        errorCategory: null,
        message: '',
      })
    } catch (error) {
      const message = readSqlErrorMessage(error)
      return Promise.resolve({
        status: 'error',
        columns: [],
        rows: [],
        rowCount: 0,
        durationMs: Date.now() - startedAt,
        errorCategory: classifySqlError(message),
        message,
      })
    }
  }

  return { reset, execute }
}

const CASES = [
  {
    levelId: 'basic_select_01',
    cases: [
      { name: '标准答案 SELECT *', sql: 'SELECT * FROM students', passed: true },
      {
        name: '显式列出全部列',
        sql: 'SELECT id, name, gender, age, city, score FROM students',
        passed: true,
      },
      {
        name: '列顺序互换',
        sql: 'SELECT score, city, age, gender, name, id FROM students',
        passed: true,
      },
      { name: '行序不同（无 ORDER BY）', sql: 'SELECT * FROM students ORDER BY id DESC', passed: true },
      {
        name: '列别名',
        sql: 'SELECT id, name AS 姓名, gender, age, city, score FROM students',
        passed: true,
      },
      {
        name: '缺少一条',
        sql: 'SELECT * FROM students WHERE id <= 9',
        passed: false,
        category: 'VALUE_MISMATCH',
      },
      {
        name: '多出一条',
        sql: "SELECT * FROM students UNION ALL SELECT 11, '测试', '男', 20, '北京', 60",
        passed: false,
        category: 'VALUE_MISMATCH',
      },
      {
        name: '列数错误',
        sql: 'SELECT id, name FROM students',
        passed: false,
        category: 'COLUMN_COUNT_MISMATCH',
      },
      {
        name: '语法错误',
        sql: 'SELEC * FROM students',
        passed: false,
        category: 'SYNTAX_ERROR',
      },
    ],
  },
  {
    levelId: 'basic_select_02',
    cases: [
      { name: '标准答案', sql: 'SELECT name, city FROM students', passed: true },
      { name: '列顺序互换', sql: 'SELECT city, name FROM students', passed: true },
      { name: '列别名', sql: 'SELECT name AS 姓名, city AS 城市 FROM students', passed: true },
      { name: '表别名', sql: 'SELECT s.name, s.city FROM students AS s', passed: true },
      {
        name: '行序不同（无 ORDER BY）',
        sql: 'SELECT name, city FROM students ORDER BY id DESC',
        passed: true,
      },
      {
        name: '缺少一条',
        sql: 'SELECT name, city FROM students WHERE id <> 3',
        passed: false,
        category: 'VALUE_MISMATCH',
      },
      {
        name: '多出一条',
        sql: "SELECT name, city FROM students UNION ALL SELECT '测试', '北京'",
        passed: false,
        category: 'VALUE_MISMATCH',
      },
      {
        name: '列数错误',
        sql: 'SELECT id, name, city FROM students',
        passed: false,
        category: 'COLUMN_COUNT_MISMATCH',
      },
      {
        name: '语法错误',
        sql: 'SELEC name, city FROM students',
        passed: false,
        category: 'SYNTAX_ERROR',
      },
    ],
  },
  {
    levelId: 'basic_select_03',
    cases: [
      {
        name: '标准答案 AS next_age',
        sql: 'SELECT name, age + 10 AS next_age FROM students',
        passed: true,
      },
      {
        name: '省略 AS 的等价别名',
        sql: 'SELECT name, age + 10 next_age FROM students',
        passed: true,
      },
      {
        name: '列别名错误',
        sql: 'SELECT name, age + 10 AS nextAge FROM students',
        passed: false,
        category: 'COLUMN_NAME_MISMATCH',
      },
      {
        name: '表达式错误',
        sql: 'SELECT name, age + 5 AS next_age FROM students',
        passed: false,
        category: 'VALUE_MISMATCH',
      },
      {
        name: '缺少一条',
        sql: 'SELECT name, age + 10 AS next_age FROM students WHERE id <= 9',
        passed: false,
        category: 'VALUE_MISMATCH',
      },
      {
        name: '多出一条',
        sql: "SELECT name, age + 10 AS next_age FROM students UNION ALL SELECT '测试', 30",
        passed: false,
        category: 'VALUE_MISMATCH',
      },
      {
        name: '列数错误',
        sql: 'SELECT name FROM students',
        passed: false,
        category: 'COLUMN_COUNT_MISMATCH',
      },
      {
        name: '语法错误',
        sql: 'SELECT name, age + AS next_age FROM students',
        passed: false,
        category: 'SYNTAX_ERROR',
      },
    ],
  },
  {
    levelId: 'basic_where_01',
    cases: [
      {
        name: '标准答案 JOIN',
        sql: "SELECT s.name FROM students AS s JOIN enrollments AS e ON s.id = e.student_id WHERE e.course_id = 'C01'",
        passed: true,
      },
      {
        name: '等价写法 IN 子查询',
        sql: "SELECT name FROM students WHERE id IN (SELECT student_id FROM enrollments WHERE course_id = 'C01')",
        passed: true,
      },
      {
        name: '等价写法 EXISTS',
        sql: "SELECT s.name FROM students AS s WHERE EXISTS (SELECT 1 FROM enrollments AS e WHERE e.student_id = s.id AND e.course_id = 'C01')",
        passed: true,
      },
      {
        name: '行序不同（无 ORDER BY）',
        sql: "SELECT s.name FROM students AS s JOIN enrollments AS e ON s.id = e.student_id WHERE e.course_id = 'C01' ORDER BY s.name DESC",
        passed: true,
      },
      {
        name: '缺少一条',
        sql: "SELECT s.name FROM students AS s JOIN enrollments AS e ON s.id = e.student_id WHERE e.course_id = 'C01' AND s.id <> 3",
        passed: false,
        category: 'VALUE_MISMATCH',
      },
      {
        name: '多出一条',
        sql: "SELECT s.name FROM students AS s JOIN enrollments AS e ON s.id = e.student_id WHERE e.course_id = 'C01' UNION ALL SELECT '测试'",
        passed: false,
        category: 'VALUE_MISMATCH',
      },
      {
        name: '列数错误',
        sql: "SELECT s.id, s.name FROM students AS s JOIN enrollments AS e ON s.id = e.student_id WHERE e.course_id = 'C01'",
        passed: false,
        category: 'COLUMN_COUNT_MISMATCH',
      },
      {
        name: '语法错误',
        sql: "SELEC s.name FROM students AS s JOIN enrollments AS e ON s.id = e.student_id WHERE e.course_id = 'C01'",
        passed: false,
        category: 'SYNTAX_ERROR',
      },
      {
        name: '对象不存在',
        sql: "SELECT s.name FROM studentz AS s JOIN enrollments AS e ON s.id = e.student_id WHERE e.course_id = 'C01'",
        passed: false,
        category: 'OBJECT_NOT_FOUND',
      },
    ],
  },
  {
    levelId: 'basic_where_02',
    cases: [
      {
        name: '标准答案',
        sql: "SELECT name, score FROM students WHERE city = '北京' AND score >= 85",
        passed: true,
      },
      {
        name: '条件顺序互换',
        sql: "SELECT name, score FROM students WHERE score >= 85 AND city = '北京'",
        passed: true,
      },
      {
        name: 'BETWEEN 等价写法',
        sql: "SELECT name, score FROM students WHERE city = '北京' AND score BETWEEN 85 AND 100",
        passed: true,
      },
      {
        name: '表别名',
        sql: "SELECT s.name, s.score FROM students AS s WHERE s.city = '北京' AND s.score >= 85",
        passed: true,
      },
      {
        name: '缺少一条',
        sql: "SELECT name, score FROM students WHERE city = '北京' AND score > 90",
        passed: false,
        category: 'VALUE_MISMATCH',
      },
      {
        name: '多出一条',
        sql: "SELECT name, score FROM students WHERE city = '北京' AND score >= 76",
        passed: false,
        category: 'VALUE_MISMATCH',
      },
      {
        name: '列数错误',
        sql: "SELECT name FROM students WHERE city = '北京' AND score >= 85",
        passed: false,
        category: 'COLUMN_COUNT_MISMATCH',
      },
      {
        name: '语法错误',
        sql: "SELECT name, score FROM students WHERE city = '北京' AND",
        passed: false,
        category: 'SYNTAX_ERROR',
      },
    ],
  },
  {
    levelId: 'basic_where_03',
    cases: [
      {
        name: '标准答案',
        sql: "SELECT name, city FROM students WHERE name LIKE '张%' OR city IS NULL",
        passed: true,
      },
      {
        name: '等价写法 GLOB',
        sql: "SELECT name, city FROM students WHERE city IS NULL OR name GLOB '张*'",
        passed: true,
      },
      {
        name: '等价写法 ISNULL',
        sql: "SELECT name, city FROM students WHERE city ISNULL OR name LIKE '张%'",
        passed: true,
      },
      {
        name: '行序不同（无 ORDER BY）',
        sql: "SELECT name, city FROM students WHERE name LIKE '张%' OR city IS NULL ORDER BY city",
        passed: true,
      },
      {
        name: '缺少一条',
        sql: 'SELECT name, city FROM students WHERE city IS NULL',
        passed: false,
        category: 'VALUE_MISMATCH',
      },
      {
        name: '多出一条',
        sql: "SELECT name, city FROM students WHERE name LIKE '张%' OR city IS NULL OR name = '吴昊'",
        passed: false,
        category: 'VALUE_MISMATCH',
      },
      {
        name: '列数错误',
        sql: "SELECT name FROM students WHERE name LIKE '张%' OR city IS NULL",
        passed: false,
        category: 'COLUMN_COUNT_MISMATCH',
      },
      {
        name: '语法错误',
        sql: "SELECT name, city FROM students WHERE name LIKE '张%' OR city IS",
        passed: false,
        category: 'SYNTAX_ERROR',
      },
    ],
  },
  {
    levelId: 'basic_order_01',
    cases: [
      {
        name: '标准答案 DESC',
        sql: 'SELECT name, score FROM students ORDER BY score DESC',
        passed: true,
      },
      {
        name: '等价写法 ORDER BY 2 DESC',
        sql: 'SELECT name, score FROM students ORDER BY 2 DESC',
        passed: true,
      },
      {
        name: '列顺序互换',
        sql: 'SELECT score, name FROM students ORDER BY score DESC',
        passed: true,
      },
      {
        name: '列别名',
        sql: 'SELECT name AS 学生, score AS 分数 FROM students ORDER BY score DESC',
        passed: true,
      },
      {
        name: '排序方向错误 ASC',
        sql: 'SELECT name, score FROM students ORDER BY score ASC',
        passed: false,
        category: 'VALUE_MISMATCH',
      },
      {
        name: '缺少一条',
        sql: 'SELECT name, score FROM students WHERE id <> 7 ORDER BY score DESC',
        passed: false,
        category: 'VALUE_MISMATCH',
      },
      {
        name: '多出一条',
        sql: "SELECT name, score FROM students UNION ALL SELECT '测试', 60 ORDER BY score DESC",
        passed: false,
        category: 'VALUE_MISMATCH',
      },
      {
        name: '列数错误',
        sql: 'SELECT name FROM students ORDER BY score DESC',
        passed: false,
        category: 'COLUMN_COUNT_MISMATCH',
      },
      {
        name: '语法错误',
        sql: 'SELECT name, score FROM students ORDER BY',
        passed: false,
        category: 'SYNTAX_ERROR',
      },
    ],
  },
  {
    levelId: 'basic_order_02',
    cases: [
      {
        name: '标准答案 LIMIT 3',
        sql: 'SELECT name, score FROM students ORDER BY score DESC LIMIT 3',
        passed: true,
      },
      {
        name: '等价写法 子查询 + LIMIT',
        sql: 'SELECT name, score FROM (SELECT name, score FROM students ORDER BY score DESC) LIMIT 3',
        passed: true,
      },
      {
        name: '等价写法 OFFSET 0',
        sql: 'SELECT name, score FROM students ORDER BY score DESC LIMIT 3 OFFSET 0',
        passed: true,
      },
      {
        name: '列别名',
        sql: 'SELECT name AS 学生, score AS 分数 FROM students ORDER BY score DESC LIMIT 3',
        passed: true,
      },
      {
        name: '缺少一条（LIMIT 2）',
        sql: 'SELECT name, score FROM students ORDER BY score DESC LIMIT 2',
        passed: false,
        category: 'VALUE_MISMATCH',
      },
      {
        name: '多出一条（LIMIT 4）',
        sql: 'SELECT name, score FROM students ORDER BY score DESC LIMIT 4',
        passed: false,
        category: 'VALUE_MISMATCH',
      },
      {
        name: '排序方向错误 ASC LIMIT 3',
        sql: 'SELECT name, score FROM students ORDER BY score ASC LIMIT 3',
        passed: false,
        category: 'VALUE_MISMATCH',
      },
      {
        name: '列数错误',
        sql: 'SELECT name FROM students ORDER BY score DESC LIMIT 3',
        passed: false,
        category: 'COLUMN_COUNT_MISMATCH',
      },
      {
        name: '语法错误',
        sql: 'SELECT name, score FROM students ORDER BY score DESC LIMIT',
        passed: false,
        category: 'SYNTAX_ERROR',
      },
    ],
  },
]

const results = []
const failures = []

function runCase(levelConfig, testCase, executor) {
  executor.reset()
  return judgeSubmission({
    level: levelConfig,
    sql: testCase.sql,
    execute: executor.execute,
  }).then((judgement) => {
    const details = judgement.details || {}
    const row = {
      levelId: levelConfig.id,
      name: testCase.name,
      columns: details.actualColumnCount ?? 0,
      rows: details.actualRowCount ?? 0,
      expectedPassed: testCase.passed,
      actualPassed: judgement.passed,
      expectedCategory: testCase.category || '-',
      actualCategory: judgement.errorCategory || '-',
      feedback: judgement.feedback,
    }
    const categoryOk =
      judgement.passed === testCase.passed &&
      (testCase.passed || (judgement.errorCategory || '-') === (testCase.category || '-'))
    row.ok = categoryOk
    results.push(row)
    if (!categoryOk) failures.push(row)
    return row
  })
}

for (const group of CASES) {
  const levelConfig = getLevelConfig(group.levelId)
  if (!levelConfig) {
    failures.push({ levelId: group.levelId, name: '关卡配置缺失' })
    continue
  }
  const executor = createExecutor(levelConfig)
  for (const testCase of group.cases) {
    await runCase(levelConfig, testCase, executor)
  }
}

const emptyLevel = {
  ...getLevelConfig('basic_select_01'),
  id: 'edge_empty_reference',
  referenceQueries: ['SELECT name FROM students WHERE age > 100'],
  resultRules: {},
}
const emptyExecutor = createExecutor(emptyLevel)

await runCase(
  emptyLevel,
  { name: '空结果：双方都为空', sql: 'SELECT name FROM students WHERE age > 999', passed: true },
  emptyExecutor,
)
await runCase(
  emptyLevel,
  {
    name: '空结果：参考答案为空、学生非空',
    sql: 'SELECT name FROM students LIMIT 1',
    passed: false,
    category: 'ROW_COUNT_MISMATCH',
  },
  emptyExecutor,
)

const brokenLevel = {
  ...getLevelConfig('basic_select_01'),
  id: 'edge_broken_reference',
  referenceQueries: ['SELECT * FROM missing_table'],
}
const brokenExecutor = createExecutor(brokenLevel)

await runCase(
  brokenLevel,
  {
    name: '参考答案执行失败（关卡配置异常）',
    sql: 'SELECT * FROM students',
    passed: false,
    category: 'CONFIG_ERROR',
  },
  brokenExecutor,
)

const passedCount = results.filter((row) => row.ok).length
const actualPassCount = results.filter((row) => row.actualPassed).length

const lines = []
lines.push('# 首批 8 关判分回归记录')
lines.push('')
lines.push(`- 生成命令：\`npm run test:levels\``)
lines.push(`- 生成时间：${new Date().toISOString()}`)
lines.push(`- 用例总数：${results.length}，断言通过：${passedCount}，断言未通过：${results.length - passedCount}`)
lines.push(`- 判为正确：${actualPassCount}，判为错误：${results.length - actualPassCount}`)
lines.push('')
lines.push('| 关卡 | 用例 | 列数 | 行数 | 期望判定 | 实际判定 | 期望分类 | 实际分类 | 结论 |')
lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- |')
for (const row of results) {
  lines.push(
    `| ${row.levelId} | ${row.name} | ${row.columns} | ${row.rows} | ${
      row.expectedPassed ? '正确' : '错误'
    } | ${row.actualPassed ? '正确' : '错误'} | ${row.expectedCategory} | ${
      row.actualCategory
    } | ${row.ok ? '通过' : '未通过'} |`,
  )
}
lines.push('')
if (failures.length) {
  lines.push('## 未通过用例')
  lines.push('')
  for (const row of failures) {
    lines.push(`- ${row.levelId} / ${row.name}：${row.feedback || '期望与实际判定不一致'}`)
  }
} else {
  lines.push('## 未通过用例')
  lines.push('')
  lines.push('无。')
}

writeFileSync(path.join(rootDir, 'docs/level-regression.md'), `${lines.join('\n')}\n`, 'utf8')

for (const row of results) {
  const status = row.ok ? 'PASS' : 'FAIL'
  console.log(
    `${status} ${row.levelId.padEnd(18)} ${row.name.padEnd(22)} cols=${row.columns} rows=${row.rows} expected=${
      row.expectedPassed ? 'pass' : row.expectedCategory
    } actual=${row.actualPassed ? 'pass' : row.actualCategory}`,
  )
}

console.log(`\n${passedCount}/${results.length} assertions passed`)
if (failures.length) {
  console.error(`${failures.length} case(s) mismatched expectations`)
  process.exitCode = 1
}
