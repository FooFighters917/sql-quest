import { LEVEL_META } from './levels.js'

/**
 * @typedef {import('./levels.js').LevelMeta} LevelMeta
 */

/**
 * @typedef {Object} ResultRules
 * @property {boolean} [tupleOrderSensitive]
 * @property {boolean} [columnOrderSensitive]
 * @property {boolean} [columnAliasTolerant]
 * @property {boolean} [columnNameSensitive]
 * @property {boolean} [partialCredit]
 * @property {'strict'|'valueOnly'} [compareMode]
 */

/**
 * @typedef {Object} LevelContent
 * @property {string} task 任务目标与操作要求
 * @property {string} schemaSQL 建表语句
 * @property {string} seedSQL 种子数据 INSERT 语句
 * @property {string[]} referenceQueries 参考答案（多条等价写法）
 * @property {ResultRules} resultRules 判分规则
 * @property {string[]} hints 逐条递进的提示
 * @property {string} explanation 知识点解析
 * @property {string} source 数据来源说明
 */

/**
 * @typedef {LevelMeta & LevelContent} LevelConfig
 */

const STUDENTS_SCHEMA = `CREATE TABLE students (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  gender TEXT,
  age INTEGER,
  city TEXT,
  score REAL
);`

const STUDENTS_SEED = `INSERT INTO students (id, name, gender, age, city, score) VALUES
  (1, '张伟', '男', 21, '北京', 88),
  (2, '王芳', '女', 19, '上海', 92),
  (3, '李娜', '女', 22, '北京', 76),
  (4, '刘强', '男', 20, '广州', 85),
  (5, '陈静', '女', 21, NULL, 90),
  (6, '杨帆', '男', 23, '上海', 79.5),
  (7, '张敏', '女', 18, '北京', 95),
  (8, '赵磊', '男', 22, '深圳', NULL),
  (9, '周洁', '女', 20, NULL, 84),
  (10, '吴昊', '男', 19, '上海', 67);`

const ENROLLMENTS_SCHEMA = `CREATE TABLE enrollments (
  student_id INTEGER NOT NULL,
  course_id TEXT NOT NULL,
  PRIMARY KEY (student_id, course_id)
);`

const ENROLLMENTS_SEED = `INSERT INTO enrollments (student_id, course_id) VALUES
  (1, 'C01'),
  (3, 'C01'),
  (5, 'C01'),
  (7, 'C01'),
  (9, 'C01'),
  (2, 'C02'),
  (4, 'C02'),
  (6, 'C02'),
  (8, 'C02'),
  (10, 'C02');`

const SOURCE_TEXT = '合成教学样例：students、enrollments 均为虚构数据，不含真实个人信息。'

/**
 * 关卡内容只声明“任务与数据”，title / difficulty / knowledgePoint 统一继承 LEVEL_META，
 * 避免同一份元数据出现两处定义。
 * @type {Object<string, LevelContent>}
 */
export const LEVEL_CONTENT = {
  basic_select_01: {
    task: '查询 students 表中所有学生的全部列，返回全部记录。',
    schemaSQL: STUDENTS_SCHEMA,
    seedSQL: STUDENTS_SEED,
    referenceQueries: [
      'SELECT * FROM students',
      'SELECT id, name, gender, age, city, score FROM students',
    ],
    resultRules: {},
    hints: [
      '使用 SELECT * 可以一次选中所有列。',
      '本题不需要 WHERE 条件，应当返回全部 10 行。',
    ],
    explanation:
      'SELECT * 会按建表顺序返回全部列。实际项目中更推荐显式列出列名，避免表结构变化影响结果。',
    source: SOURCE_TEXT,
  },

  basic_select_02: {
    task: '查询每位学生的姓名（name）和所在城市（city），只返回这两列。',
    schemaSQL: STUDENTS_SCHEMA,
    seedSQL: STUDENTS_SEED,
    referenceQueries: [
      'SELECT name, city FROM students',
      'SELECT city, name FROM students',
      'SELECT s.name AS 姓名, s.city AS 城市 FROM students AS s',
    ],
    resultRules: {},
    hints: [
      'SELECT 后面直接写列名，用英文逗号分隔。',
      '列顺序可以互换，但列数必须正好是 2 列。',
    ],
    explanation: '选择指定列可以减少返回数据量；当列顺序不敏感时，交换两列的顺序仍然算正确。',
    source: SOURCE_TEXT,
  },

  basic_select_03: {
    task: '查询每位学生的姓名，以及年龄加 10 年后的数值；第二列的列名必须为 next_age。',
    schemaSQL: STUDENTS_SCHEMA,
    seedSQL: STUDENTS_SEED,
    referenceQueries: [
      'SELECT name, age + 10 AS next_age FROM students',
      'SELECT name, age + 10 next_age FROM students',
    ],
    resultRules: {
      columnNameSensitive: true,
      columnAliasTolerant: false,
    },
    hints: [
      '表达式可以用 AS 起别名，例如 age + 10 AS next_age。',
      '本关会检查列名，别名必须完全写成 next_age。',
    ],
    explanation:
      'SELECT 中可以使用表达式计算新列，并用 AS 指定结果列名。列别名是结果集契约的一部分，调用方会按列名取值。',
    source: SOURCE_TEXT,
  },

  basic_where_01: {
    task: '查询选修了课程编号为 C01 的课程的学生姓名。',
    schemaSQL: `${STUDENTS_SCHEMA}\n\n${ENROLLMENTS_SCHEMA}`,
    seedSQL: `${STUDENTS_SEED}\n\n${ENROLLMENTS_SEED}`,
    referenceQueries: [
      "SELECT s.name FROM students AS s JOIN enrollments AS e ON s.id = e.student_id WHERE e.course_id = 'C01'",
      "SELECT name FROM students WHERE id IN (SELECT student_id FROM enrollments WHERE course_id = 'C01')",
      "SELECT s.name FROM students AS s WHERE EXISTS (SELECT 1 FROM enrollments AS e WHERE e.student_id = s.id AND e.course_id = 'C01')",
    ],
    resultRules: {},
    hints: [
      '可以用 IN 子查询先找出选修 C01 的学生编号，再筛选姓名。',
      '用 JOIN 或 EXISTS 也能得到同样的结果。',
    ],
    explanation:
      'IN 子查询、EXISTS 与 JOIN 都能表达“存在关联记录”的语义。判分只看结果集，三种写法都应当通过。',
    source: SOURCE_TEXT,
  },

  basic_where_02: {
    task: '查询城市为「北京」且分数不低于 85 分的学生姓名和分数。',
    schemaSQL: STUDENTS_SCHEMA,
    seedSQL: STUDENTS_SEED,
    referenceQueries: [
      "SELECT name, score FROM students WHERE city = '北京' AND score >= 85",
      "SELECT name, score FROM students WHERE score >= 85 AND city = '北京'",
      "SELECT name, score FROM students WHERE city = '北京' AND score BETWEEN 85 AND 100",
    ],
    resultRules: {},
    hints: [
      '多个筛选条件用 AND 连接。',
      'BETWEEN 85 AND 100 与 score >= 85 在本数据范围内等价。',
    ],
    explanation:
      'AND 表示两个条件必须同时满足；条件的书写顺序不影响结果。BETWEEN 是闭区间，包含边界值。',
    source: SOURCE_TEXT,
  },

  basic_where_03: {
    task: '查询姓「张」的学生，或城市为空的学生的姓名和城市。',
    schemaSQL: STUDENTS_SCHEMA,
    seedSQL: STUDENTS_SEED,
    referenceQueries: [
      "SELECT name, city FROM students WHERE name LIKE '张%' OR city IS NULL",
      "SELECT name, city FROM students WHERE city IS NULL OR name GLOB '张*'",
      "SELECT name, city FROM students WHERE city ISNULL OR name LIKE '张%'",
    ],
    resultRules: {},
    hints: [
      "LIKE '张%' 匹配以「张」开头的姓名。",
      '判断空值要用 IS NULL，不能写 = NULL。',
    ],
    explanation:
      "模糊匹配常用 LIKE 配通配符 %；空值判断必须用 IS NULL / ISNULL，因为 NULL 与任何值比较都不会返回真。",
    source: SOURCE_TEXT,
  },

  basic_order_01: {
    task: '查询所有学生的姓名和分数，按分数从高到低排序；分数为空的记录排在最后。',
    schemaSQL: STUDENTS_SCHEMA,
    seedSQL: STUDENTS_SEED,
    referenceQueries: [
      'SELECT name, score FROM students ORDER BY score DESC',
      'SELECT name, score FROM students ORDER BY 2 DESC',
      'SELECT s.name, s.score FROM students AS s ORDER BY s.score DESC',
    ],
    resultRules: {
      tupleOrderSensitive: true,
    },
    hints: [
      'ORDER BY 列名 DESC 表示降序排序。',
      'SQLite 降序排序时 NULL 默认排在最后，无需额外处理。',
    ],
    explanation:
      'ORDER BY 决定结果行顺序；DESC 为降序。本关行顺序敏感，顺序不同会被判为不一致。',
    source: SOURCE_TEXT,
  },

  basic_order_02: {
    task: '查询分数最高的 3 名学生，返回姓名和分数，并从高到低排列。',
    schemaSQL: STUDENTS_SCHEMA,
    seedSQL: STUDENTS_SEED,
    referenceQueries: [
      'SELECT name, score FROM students ORDER BY score DESC LIMIT 3',
      'SELECT name, score FROM (SELECT name, score FROM students ORDER BY score DESC) LIMIT 3',
    ],
    resultRules: {
      tupleOrderSensitive: true,
    },
    hints: [
      '先用 ORDER BY score DESC 排序，再用 LIMIT 3 截断。',
      'LIMIT 只保留排序后的前 N 行。',
    ],
    explanation:
      'LIMIT 作用在排序之后；先排序再截断才能得到“最高分的前三名”。子查询包裹排序再 LIMIT 也能得到相同结果。',
    source: SOURCE_TEXT,
  },
}

/**
 * @param {string} id
 * @returns {LevelConfig|null}
 */
export function getLevelConfig(id) {
  const meta = LEVEL_META.find((level) => level.id === id)
  const content = LEVEL_CONTENT[id]
  if (!meta || !content) return null
  return { ...meta, ...content }
}

/** @returns {LevelConfig[]} */
export function listConfiguredLevels() {
  return LEVEL_META.filter((level) => LEVEL_CONTENT[level.id]).map((level) =>
    getLevelConfig(level.id),
  )
}
