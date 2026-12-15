import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import initSqlJs from 'sql.js'

import { getLevelConfig, LEVEL_CONTENT, listConfiguredLevels } from '../src/data/levelConfigs.js'
import { DATASET_INFO } from '../src/data/datasets.js'
import { DIFFICULTY, DIFFICULTY_LABELS, LEVEL_META } from '../src/data/levels.js'
import { judgeSubmission } from '../src/engine/judge/index.js'
import { compareResultSets } from '../src/engine/judge/compare.js'
import { normalizeResultRules } from '../src/engine/judge/resultRules.js'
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

  function close() {
    if (db) {
      db.close()
      db = null
    }
  }

  return { reset, execute, close }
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

const WRONG_CASES = {
  advanced_group_01: [
    {
      name: '漏写 HAVING，多出 C01 一行',
      sql: "SELECT course_id, ROUND(AVG(score), 2) AS avg_score FROM scores WHERE term = '2024-1' GROUP BY course_id ORDER BY avg_score DESC",
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '列别名不是 avg_score',
      sql: "SELECT course_id, ROUND(AVG(score), 2) AS average FROM scores WHERE term = '2024-1' GROUP BY course_id HAVING AVG(score) > 82 ORDER BY average DESC",
      passed: false,
      category: 'COLUMN_NAME_MISMATCH',
    },
    {
      name: '平均分升序排列',
      sql: "SELECT course_id, ROUND(AVG(score), 2) AS avg_score FROM scores WHERE term = '2024-1' GROUP BY course_id HAVING AVG(score) > 82 ORDER BY avg_score ASC",
      passed: false,
      category: 'VALUE_MISMATCH',
    },
  ],
  advanced_group_02: [
    {
      name: '只返回两列',
      sql: "SELECT course_id, COUNT(*) AS score_count FROM scores WHERE term = '2024-2' GROUP BY course_id ORDER BY course_id",
      passed: false,
      category: 'COLUMN_COUNT_MISMATCH',
    },
    {
      name: '学期条件写错',
      sql: "SELECT course_id, COUNT(*) AS score_count, ROUND(AVG(score), 2) AS avg_score, MAX(score) AS max_score, MIN(score) AS min_score FROM scores WHERE term = '2024-1' GROUP BY course_id ORDER BY course_id",
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '按课程编号降序',
      sql: "SELECT course_id, COUNT(*) AS score_count, ROUND(AVG(score), 2) AS avg_score, MAX(score) AS max_score, MIN(score) AS min_score FROM scores WHERE term = '2024-2' GROUP BY course_id ORDER BY course_id DESC",
      passed: false,
      category: 'VALUE_MISMATCH',
    },
  ],
  advanced_group_03: [
    {
      name: '取了前 3 门而不是前 2 门',
      sql: "SELECT course_id, ROUND(AVG(score), 2) AS avg_score FROM scores WHERE term = '2024-1' GROUP BY course_id ORDER BY avg_score DESC LIMIT 3",
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '没有限定学期',
      sql: 'SELECT course_id, ROUND(AVG(score), 2) AS avg_score FROM scores GROUP BY course_id ORDER BY avg_score DESC LIMIT 2',
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '平均分升序排列',
      sql: "SELECT course_id, ROUND(AVG(score), 2) AS avg_score FROM scores WHERE term = '2024-1' GROUP BY course_id ORDER BY avg_score ASC LIMIT 2",
      passed: false,
      category: 'VALUE_MISMATCH',
    },
  ],
  advanced_join_01: [
    {
      name: '没有限定学期，返回 30 行',
      sql: 'SELECT st.name, sc.course_id, sc.score FROM scores AS sc JOIN students AS st ON st.id = sc.student_id ORDER BY sc.student_id, sc.course_id',
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '少选了成绩列',
      sql: "SELECT st.name, sc.course_id FROM scores AS sc JOIN students AS st ON st.id = sc.student_id WHERE sc.term = '2024-1' ORDER BY sc.student_id, sc.course_id",
      passed: false,
      category: 'COLUMN_COUNT_MISMATCH',
    },
    {
      name: '学生编号降序',
      sql: "SELECT st.name, sc.course_id, sc.score FROM scores AS sc JOIN students AS st ON st.id = sc.student_id WHERE sc.term = '2024-1' ORDER BY sc.student_id DESC, sc.course_id",
      passed: false,
      category: 'VALUE_MISMATCH',
    },
  ],
  advanced_join_02: [
    {
      name: '用 LEFT JOIN 多出没有成绩的课程',
      sql: 'SELECT c.course_name, ROUND(AVG(s.score), 2) AS avg_score FROM courses AS c LEFT JOIN scores AS s ON s.course_id = c.course_id GROUP BY c.course_id, c.course_name ORDER BY avg_score DESC',
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '列别名不是 avg_score',
      sql: 'SELECT c.course_name, ROUND(AVG(s.score), 2) AS average FROM courses AS c JOIN scores AS s ON s.course_id = c.course_id GROUP BY c.course_id, c.course_name ORDER BY average DESC',
      passed: false,
      category: 'COLUMN_NAME_MISMATCH',
    },
    {
      name: '按课程编号升序而不是按平均分排序',
      sql: 'SELECT c.course_name, ROUND(AVG(s.score), 2) AS avg_score FROM courses AS c JOIN scores AS s ON s.course_id = c.course_id GROUP BY c.course_id, c.course_name ORDER BY c.course_id',
      passed: false,
      category: 'VALUE_MISMATCH',
    },
  ],
  advanced_join_03: [
    {
      name: 'LEFT JOIN 后用 COUNT(*) 把空行计成 1',
      sql: 'SELECT c.course_id, c.course_name, COUNT(*) AS score_count FROM courses AS c LEFT JOIN scores AS s ON s.course_id = c.course_id GROUP BY c.course_id, c.course_name ORDER BY c.course_id',
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '用内连接丢掉没有成绩的课程',
      sql: 'SELECT c.course_id, c.course_name, COUNT(s.id) AS score_count FROM courses AS c JOIN scores AS s ON s.course_id = c.course_id GROUP BY c.course_id, c.course_name ORDER BY c.course_id',
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '列别名不是 score_count',
      sql: 'SELECT c.course_id, c.course_name, COUNT(s.id) AS cnt FROM courses AS c LEFT JOIN scores AS s ON s.course_id = c.course_id GROUP BY c.course_id, c.course_name ORDER BY c.course_id',
      passed: false,
      category: 'COLUMN_NAME_MISMATCH',
    },
  ],
  advanced_subquery_01: [
    {
      name: '子查询没有限定学期，平均分口径错误',
      sql: "SELECT st.name, sc.course_id, sc.score FROM scores AS sc JOIN students AS st ON st.id = sc.student_id WHERE sc.term = '2024-1' AND sc.score > (SELECT AVG(score) FROM scores) ORDER BY sc.score DESC, sc.student_id ASC, sc.course_id ASC",
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '成绩升序排列',
      sql: "SELECT st.name, sc.course_id, sc.score FROM scores AS sc JOIN students AS st ON st.id = sc.student_id WHERE sc.term = '2024-1' AND sc.score > (SELECT AVG(score) FROM scores WHERE term = '2024-1') ORDER BY sc.score ASC, sc.student_id ASC, sc.course_id ASC",
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '外层忘记限定学期',
      sql: "SELECT st.name, sc.course_id, sc.score FROM scores AS sc JOIN students AS st ON st.id = sc.student_id WHERE sc.score > (SELECT AVG(score) FROM scores WHERE term = '2024-1') ORDER BY sc.score DESC, sc.student_id ASC, sc.course_id ASC",
      passed: false,
      category: 'VALUE_MISMATCH',
    },
  ],
  advanced_subquery_02: [
    {
      name: '学期写成了 2024-2',
      sql: "SELECT name, city FROM students WHERE id IN (SELECT student_id FROM scores WHERE term = '2024-2' AND score >= 90) ORDER BY id",
      passed: false,
      category: 'ROW_COUNT_MISMATCH',
    },
    {
      name: '直接 JOIN 产生重复学生行',
      sql: "SELECT st.name, st.city FROM students AS st JOIN scores AS sc ON sc.student_id = st.id WHERE sc.term = '2024-1' AND sc.score >= 90 ORDER BY st.id",
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '只返回姓名一列',
      sql: "SELECT name FROM students WHERE id IN (SELECT student_id FROM scores WHERE term = '2024-1' AND score >= 90) ORDER BY id",
      passed: false,
      category: 'COLUMN_COUNT_MISMATCH',
    },
  ],
  advanced_dml_01: [
    {
      name: '只查询加 2 分后的结果，没有真的更新数据',
      sql: "SELECT name, score + 2 AS score FROM students WHERE city = '北京' ORDER BY id",
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '更新范围过大，非北京学生也被加分',
      sql: `UPDATE students SET score = score + 2;
SELECT name, score FROM students WHERE city = '北京' ORDER BY id`,
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '只更新没有查询',
      sql: "UPDATE students SET score = score + 2 WHERE city = '北京'",
      passed: false,
      category: 'COLUMN_COUNT_MISMATCH',
    },
  ],
  advanced_dml_02: [
    {
      name: '只查询 14 这个数字，没有真的删除',
      sql: 'SELECT 14 AS remaining',
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '删除条件漏掉学期，误删其他学期的低分记录',
      sql: `DELETE FROM scores WHERE score < 60;
SELECT COUNT(*) AS remaining FROM scores WHERE term = '2024-2'`,
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '把 60 分也删掉了',
      sql: `DELETE FROM scores WHERE term = '2024-2' AND score <= 60;
SELECT COUNT(*) AS remaining FROM scores WHERE term = '2024-2'`,
      passed: false,
      category: 'VALUE_MISMATCH',
    },
  ],
  comprehensive_join_01: [
    {
      name: '阈值写成 80 分，多出低分记录',
      sql: "SELECT st.name, c.course_name, sc.score FROM scores AS sc JOIN students AS st ON st.id = sc.student_id JOIN courses AS c ON c.course_id = sc.course_id WHERE sc.term = '2024-1' AND sc.score >= 80 ORDER BY sc.score DESC, st.name ASC",
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '没有连接 courses，课程名称列变成了课程编号',
      sql: "SELECT st.name, sc.course_id AS course_name, sc.score FROM scores AS sc JOIN students AS st ON st.id = sc.student_id WHERE sc.term = '2024-1' AND sc.score >= 85 ORDER BY sc.score DESC, st.name ASC",
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '按成绩升序排列',
      sql: "SELECT st.name, c.course_name, sc.score FROM scores AS sc JOIN students AS st ON st.id = sc.student_id JOIN courses AS c ON c.course_id = sc.course_id WHERE sc.term = '2024-1' AND sc.score >= 85 ORDER BY sc.score ASC, st.name ASC",
      passed: false,
      category: 'VALUE_MISMATCH',
    },
  ],
  comprehensive_join_02: [
    {
      name: '用内连接丢掉没有上级的员工',
      sql: 'SELECT e.name, e.dept, m.name AS manager_name FROM employees AS e JOIN employees AS m ON e.manager_id = m.id ORDER BY e.id',
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '上级姓名列别名不是 manager_name',
      sql: 'SELECT e.name, e.dept, m.name AS manager FROM employees AS e LEFT JOIN employees AS m ON e.manager_id = m.id ORDER BY e.id',
      passed: false,
      category: 'COLUMN_NAME_MISMATCH',
    },
    {
      name: '员工编号降序',
      sql: 'SELECT e.name, e.dept, m.name AS manager_name FROM employees AS e LEFT JOIN employees AS m ON e.manager_id = m.id ORDER BY e.id DESC',
      passed: false,
      category: 'VALUE_MISMATCH',
    },
  ],
  comprehensive_subquery_01: [
    {
      name: '用全表平均分而不是每门课程自己的平均分',
      sql: 'SELECT s.student_id, s.course_id, s.score FROM scores AS s WHERE s.score > (SELECT AVG(score) FROM scores) ORDER BY s.course_id, s.student_id',
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '没有过滤，返回全部成绩',
      sql: 'SELECT s.student_id, s.course_id, s.score FROM scores AS s ORDER BY s.course_id, s.student_id',
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '学生编号降序',
      sql: 'SELECT s.student_id, s.course_id, s.score FROM scores AS s WHERE s.score > (SELECT AVG(s2.score) FROM scores AS s2 WHERE s2.course_id = s.course_id) ORDER BY s.course_id, s.student_id DESC',
      passed: false,
      category: 'VALUE_MISMATCH',
    },
  ],
  comprehensive_dml_01: [
    {
      name: '只查询正确结果，没有创建新表',
      sql: "SELECT sc.student_id, st.name, sc.course_id, sc.score FROM scores AS sc JOIN students AS st ON st.id = sc.student_id WHERE sc.term = '2024-1' ORDER BY sc.student_id, sc.course_id",
      passed: false,
      category: 'OBJECT_NOT_FOUND',
    },
    {
      name: '新表名写错',
      sql: `CREATE TABLE term_2024_2_ranking AS
SELECT sc.student_id, st.name, sc.course_id, sc.score
FROM scores AS sc JOIN students AS st ON st.id = sc.student_id
WHERE sc.term = '2024-1';
SELECT student_id, name, course_id, score FROM term_2024_2_ranking ORDER BY student_id, course_id`,
      passed: false,
      category: 'OBJECT_NOT_FOUND',
    },
    {
      name: '只建表没有返回查询结果',
      sql: `CREATE TABLE term_2024_1_ranking AS
SELECT sc.student_id, st.name, sc.course_id, sc.score
FROM scores AS sc JOIN students AS st ON st.id = sc.student_id
WHERE sc.term = '2024-1'`,
      passed: false,
      category: 'COLUMN_COUNT_MISMATCH',
    },
  ],
  comprehensive_dml_02: [
    {
      name: '只计算并返回调整后的值，没有真的更新',
      sql: `SELECT student_id, course_id,
  CASE WHEN course_id = 'C01' THEN score + 5 WHEN course_id = 'C02' THEN score - 3 ELSE score END AS score
FROM scores WHERE term = '2024-2' ORDER BY student_id, course_id`,
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '忘记更新 C02 课程',
      sql: `BEGIN;
UPDATE scores SET score = score + 5 WHERE term = '2024-2' AND course_id = 'C01';
COMMIT;
SELECT student_id, course_id, score FROM scores WHERE term = '2024-2' ORDER BY student_id, course_id`,
      passed: false,
      category: 'VALUE_MISMATCH',
    },
    {
      name: '误把 C03 课程也减了 3 分',
      sql: `BEGIN;
UPDATE scores SET score = score + 5 WHERE term = '2024-2' AND course_id = 'C01';
UPDATE scores SET score = score - 3 WHERE term = '2024-2';
COMMIT;
SELECT student_id, course_id, score FROM scores WHERE term = '2024-2' ORDER BY student_id, course_id`,
      passed: false,
      category: 'VALUE_MISMATCH',
    },
  ],
  comprehensive_dml_03: [
    {
      name: '只写聚合查询，没有创建视图',
      sql: 'SELECT c.course_id, c.course_name, ROUND(AVG(s.score), 1) AS avg_score FROM courses AS c JOIN scores AS s ON s.course_id = c.course_id GROUP BY c.course_id, c.course_name ORDER BY avg_score DESC',
      passed: false,
      category: 'OBJECT_NOT_FOUND',
    },
    {
      name: '视图里的平均分列没有命名为 avg_score',
      sql: `CREATE VIEW course_avg_scores AS
SELECT c.course_id, c.course_name, ROUND(AVG(s.score), 1) AS average
FROM courses AS c JOIN scores AS s ON s.course_id = c.course_id
GROUP BY c.course_id, c.course_name;
SELECT course_id, course_name, average AS avg_score FROM course_avg_scores ORDER BY average DESC`,
      passed: false,
      category: 'OBJECT_NOT_FOUND',
    },
    {
      name: '平均分只保留到整数',
      sql: `CREATE VIEW course_avg_scores AS
SELECT c.course_id, c.course_name, ROUND(AVG(s.score), 0) AS avg_score
FROM courses AS c JOIN scores AS s ON s.course_id = c.course_id
GROUP BY c.course_id, c.course_name;
SELECT course_id, course_name, avg_score FROM course_avg_scores ORDER BY avg_score DESC`,
      passed: false,
      category: 'VALUE_MISMATCH',
    },
  ],
}

const results = []
const failures = []
const checks = []

function addCheck(name, ok, detail = '') {
  checks.push({ name, ok: Boolean(ok), detail })
}

function formatCell(value) {
  if (value === null || value === undefined) return 'NULL'
  if (value instanceof Uint8Array) {
    return `0x${Array.from(value, (byte) => byte.toString(16).padStart(2, '0')).join('')}`
  }
  return String(value)
}

const referenceSnapshots = new Map()

for (const level of listConfiguredLevels()) {
  const executor = createExecutor(level)
  const entries = []
  for (const query of level.referenceQueries) {
    executor.reset()
    const result = await executor.execute(query)
    const verifyResult = level.verifyQuery ? await executor.execute(level.verifyQuery) : null
    entries.push({ query, result, verifyResult })
    addCheck(`${level.id} 参考查询可执行`, result.status !== 'error', result.message || '')
    if (level.verifyQuery) {
      addCheck(
        `${level.id} 修改校验查询可执行`,
        verifyResult.status !== 'error',
        verifyResult.message || '',
      )
    }
  }

  const rules = normalizeResultRules(level.resultRules)
  for (let index = 1; index < entries.length; index += 1) {
    const comparison = compareResultSets(entries[index].result, entries[0].result, rules)
    addCheck(`${level.id} 第 ${index + 1} 条参考答案结果等价`, comparison.passed, comparison.feedback)
    if (level.verifyQuery) {
      const verifyComparison = compareResultSets(
        entries[index].verifyResult,
        entries[0].verifyResult,
        rules,
      )
      addCheck(
        `${level.id} 第 ${index + 1} 条参考答案修改校验等价`,
        verifyComparison.passed,
        verifyComparison.feedback,
      )
    }
  }

  referenceSnapshots.set(level.id, entries)
  executor.close()
}

function runCase(levelConfig, testCase, executor) {
  return judgeSubmission({
    level: levelConfig,
    sql: testCase.sql,
    execute: executor.execute,
    reset: executor.reset,
  }).then((judgement) => {
    const details = judgement.details || {}
    const row = {
      levelId: levelConfig.id,
      name: testCase.name,
      kind: testCase.kind || 'case',
      columns: details.actualColumnCount ?? judgement.studentResult?.columns?.length ?? 0,
      rows: details.actualRowCount ?? judgement.studentResult?.rowCount ?? 0,
      expectedPassed: testCase.passed,
      actualPassed: judgement.passed,
      expectedCategory: testCase.category || '-',
      actualCategory: judgement.errorCategory || '-',
      feedback: judgement.feedback,
    }
    const categoryOk =
      judgement.passed === testCase.passed &&
      (testCase.passed || !testCase.category || row.actualCategory === testCase.category)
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
  executor.close()
}

for (const level of listConfiguredLevels()) {
  const executor = createExecutor(level)
  for (const [index, query] of level.referenceQueries.entries()) {
    await runCase(
      level,
      {
        name: `参考答案 ${index + 1} 判分自检`,
        sql: query,
        passed: true,
        kind: 'reference',
      },
      executor,
    )
  }
  executor.close()
}

for (const [levelId, cases] of Object.entries(WRONG_CASES)) {
  const levelConfig = getLevelConfig(levelId)
  if (!levelConfig) {
    failures.push({ levelId, name: '关卡配置缺失' })
    continue
  }
  const executor = createExecutor(levelConfig)
  for (const testCase of cases) {
    await runCase(levelConfig, { ...testCase, kind: 'wrong' }, executor)
  }
  executor.close()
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
emptyExecutor.close()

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
brokenExecutor.close()

const difficultyCounts = {}
for (const difficulty of Object.values(DIFFICULTY)) {
  difficultyCounts[difficulty] = LEVEL_META.filter((level) => level.difficulty === difficulty).length
}
addCheck('关卡元数据共 24 条', LEVEL_META.length === 24, `实际 ${LEVEL_META.length} 条`)
addCheck(
  '难度分布为基础 8 / 进阶 10 / 综合 6',
  difficultyCounts.basic === 8 &&
    difficultyCounts.intermediate === 10 &&
    difficultyCounts.comprehensive === 6,
  JSON.stringify(difficultyCounts),
)
addCheck(
  '24 关均已配置内容',
  LEVEL_META.every((level) => Boolean(LEVEL_CONTENT[level.id])) &&
    Object.keys(LEVEL_CONTENT).length === 24,
  `已配置 ${Object.keys(LEVEL_CONTENT).length} 关`,
)
addCheck('内置合成数据不少于 20 条', DATASET_INFO.totalRows >= 20, `共 ${DATASET_INFO.totalRows} 条`)
addCheck(
  '每关均标注合成数据来源',
  listConfiguredLevels().every((level) => level.source.includes('合成教学样例')),
)

const failLevelIds = new Set([
  ...CASES.filter((group) => group.cases.some((testCase) => !testCase.passed)).map(
    (group) => group.levelId,
  ),
  ...Object.entries(WRONG_CASES)
    .filter(([, cases]) => cases.some((testCase) => !testCase.passed))
    .map(([levelId]) => levelId),
])
for (const level of listConfiguredLevels()) {
  addCheck(`${level.id} 至少有一条预期不通过的回归用例`, failLevelIds.has(level.id))
}

const passedCount = results.filter((row) => row.ok).length
const actualPassCount = results.filter((row) => row.actualPassed).length
const projectFailures = checks.filter((check) => !check.ok)

const lines = []
lines.push('# 24 关判分回归记录')
lines.push('')
lines.push('- 生成命令：`npm run test:levels`')
lines.push(`- 生成时间：${new Date().toISOString()}`)
lines.push(
  `- 用例总数：${results.length}，断言通过：${passedCount}，断言未通过：${results.length - passedCount}`,
)
lines.push(`- 判为正确：${actualPassCount}，判为错误：${results.length - actualPassCount}`)
lines.push(
  `- 项目检查：${checks.length} 项，通过 ${checks.length - projectFailures.length} 项，未通过 ${projectFailures.length} 项`,
)
lines.push('')
lines.push('## 项目检查')
lines.push('')
lines.push('| 检查项 | 结果 | 说明 |')
lines.push('| --- | --- | --- |')
for (const check of checks) {
  lines.push(`| ${check.name} | ${check.ok ? '通过' : '未通过'} | ${check.detail || '-'} |`)
}
lines.push('')
lines.push('## 参考结果概览')
lines.push('')
lines.push('| 关卡 | 难度 | 知识点 | 参考答案数 | 参考列数 | 参考行数 | 修改校验 |')
lines.push('| --- | --- | --- | --- | --- | --- | --- |')
for (const level of listConfiguredLevels()) {
  const entries = referenceSnapshots.get(level.id)
  const first = entries[0]
  const verifyText = first.verifyResult
    ? `${first.verifyResult.columns.length} 列 / ${first.verifyResult.rows.length} 行`
    : '—'
  lines.push(
    `| ${level.id} | ${DIFFICULTY_LABELS[level.difficulty]} | ${level.knowledgePoint} | ${
      entries.length
    } | ${first.result.columns.length} | ${first.result.rows.length} | ${verifyText} |`,
  )
}
lines.push('')
lines.push('## 用例断言明细')
lines.push('')
lines.push('| 关卡 | 来源 | 用例 | 列数 | 行数 | 期望判定 | 实际判定 | 期望分类 | 实际分类 | 结论 |')
lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |')
for (const row of results) {
  lines.push(
    `| ${row.levelId} | ${row.kind} | ${row.name} | ${row.columns} | ${row.rows} | ${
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
lines.push('')
if (projectFailures.length) {
  lines.push('## 未通过的项目检查')
  lines.push('')
  for (const check of projectFailures) {
    lines.push(`- ${check.name}：${check.detail || '未通过'}`)
  }
}

writeFileSync(path.join(rootDir, 'docs/level-regression.md'), `${lines.join('\n')}\n`, 'utf8')

const reviewLines = []
reviewLines.push('# 24 关逐题核验记录')
reviewLines.push('')
reviewLines.push('- 生成命令：`npm run test:levels`')
reviewLines.push(
  `- 数据来源：${DATASET_INFO.label}，共 ${DATASET_INFO.totalRows} 条基础记录；${DATASET_INFO.note}`,
)
reviewLines.push(
  '- 校验方式：每题在全新 SQLite 数据库中执行参考答案，记录真实结果快照；多种参考答案的结果与修改校验结果必须彼此等价；每题至少配置一条预期失败的回归用例。',
)
reviewLines.push('')
for (const [index, level] of listConfiguredLevels().entries()) {
  const snapshot = referenceSnapshots.get(level.id)[0]
  reviewLines.push(`## ${index + 1}. ${level.id} · ${level.title}`)
  reviewLines.push('')
  reviewLines.push(`- 难度：${DIFFICULTY_LABELS[level.difficulty]}（${level.difficulty}）`)
  reviewLines.push(`- 知识点：${level.knowledgePoint}`)
  reviewLines.push(`- 任务：${level.task}`)
  reviewLines.push(`- 参考答案：${level.referenceQueries.length} 条`)
  reviewLines.push('')
  reviewLines.push('参考答案：')
  reviewLines.push('')
  for (const [queryIndex, query] of level.referenceQueries.entries()) {
    reviewLines.push(
      `${queryIndex + 1}. \`${query.replace(/\s+/g, ' ').replace(/`/g, "'")}\``,
    )
  }
  reviewLines.push('')
  reviewLines.push(
    `参考结果：${snapshot.result.columns.length} 列 / ${snapshot.result.rows.length} 行；列名：${snapshot.result.columns.join('、')}`,
  )
  if (snapshot.verifyResult) {
    reviewLines.push(
      `修改校验结果：${snapshot.verifyResult.columns.length} 列 / ${snapshot.verifyResult.rows.length} 行；列名：${snapshot.verifyResult.columns.join('、')}`,
    )
  }
  reviewLines.push('')
  reviewLines.push('```text')
  reviewLines.push(snapshot.result.columns.join(' | '))
  for (const row of snapshot.result.rows) {
    reviewLines.push(row.map(formatCell).join(' | '))
  }
  if (snapshot.verifyResult) {
    reviewLines.push('')
    reviewLines.push('修改校验：')
    reviewLines.push(snapshot.verifyResult.columns.join(' | '))
    for (const row of snapshot.verifyResult.rows) {
      reviewLines.push(row.map(formatCell).join(' | '))
    }
  }
  reviewLines.push('```')
  reviewLines.push('')
}
reviewLines.push('## 核验说明')
reviewLines.push('')
reviewLines.push('- 参考输出均由真实 SQLite 执行得到，不使用手写期望值。')
reviewLines.push('- 多参考答案关卡已校验各参考结果彼此等价；修改类关卡额外校验真实数据变更。')
reviewLines.push('- 预期失败用例用于反向确认判分不会误判，明细见 `docs/level-regression.md`。')
reviewLines.push('- 人工复核时，请对照任务文本逐题查看上方结果快照，重点检查筛选条件、排序、列名和写操作范围。')

writeFileSync(path.join(rootDir, 'docs/level-review.md'), `${reviewLines.join('\n')}\n`, 'utf8')

for (const row of results) {
  const status = row.ok ? 'PASS' : 'FAIL'
  console.log(
    `${status} ${row.levelId.padEnd(26)} ${row.kind.padEnd(9)} ${row.name.padEnd(28)} cols=${
      row.columns
    } rows=${row.rows} expected=${row.expectedPassed ? 'pass' : row.expectedCategory} actual=${
      row.actualPassed ? 'pass' : row.actualCategory
    }`,
  )
}

for (const check of checks) {
  if (!check.ok) console.error(`CHECK FAIL ${check.name}${check.detail ? `：${check.detail}` : ''}`)
}

console.log(
  `\n${passedCount}/${results.length} assertions passed；${checks.length - projectFailures.length}/${
    checks.length
  } checks passed`,
)
if (failures.length || projectFailures.length) {
  if (failures.length) console.error(`${failures.length} case(s) mismatched expectations`)
  if (projectFailures.length) console.error(`${projectFailures.length} project check(s) failed`)
  process.exitCode = 1
}
