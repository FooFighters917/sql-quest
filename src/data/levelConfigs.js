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
  syntheticSource,
} from './datasets.js'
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
 * @property {string} [verifyQuery] 数据修改类关卡的校验查询，执行在学生 SQL 之后
 * @property {ResultRules} resultRules 判分规则
 * @property {string[]} hints 逐条递进的提示
 * @property {string} explanation 知识点解析
 * @property {string} source 数据来源说明
 */

/**
 * @typedef {LevelMeta & LevelContent} LevelConfig
 */

const STUDENTS_AND_SCORES_SCHEMA = `${STUDENTS_SCHEMA}\n\n${SCORES_SCHEMA}`
const STUDENTS_AND_SCORES_SEED = `${STUDENTS_SEED}\n\n${SCORES_SEED}`
const COURSES_AND_SCORES_SCHEMA = `${COURSES_SCHEMA}\n\n${SCORES_SCHEMA}`
const COURSES_AND_SCORES_SEED = `${COURSES_SEED}\n\n${SCORES_SEED}`
const SCORES_WITH_RETAKE_SEED = `${SCORES_SEED}\nINSERT INTO scores (id, student_id, course_id, term, score) VALUES (31, 6, 'C04', '2024-1', 58);`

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
    source: syntheticSource(['students']),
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
    source: syntheticSource(['students']),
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
    source: syntheticSource(['students']),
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
    source: syntheticSource(['students', 'enrollments']),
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
    source: syntheticSource(['students']),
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
    source: syntheticSource(['students']),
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
    source: syntheticSource(['students']),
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
    source: syntheticSource(['students']),
  },

  advanced_group_01: {
    task: '统计 2024-1 学期各门课程的平均分（保留 2 位小数），只保留平均分高于 82 分的课程。返回 course_id 和 avg_score 两列（列名必须一致），按平均分从高到低排序。',
    schemaSQL: SCORES_SCHEMA,
    seedSQL: SCORES_SEED,
    referenceQueries: [
      "SELECT course_id, ROUND(AVG(score), 2) AS avg_score FROM scores WHERE term = '2024-1' GROUP BY course_id HAVING AVG(score) > 82 ORDER BY avg_score DESC",
      "SELECT course_id, avg_score FROM (SELECT course_id, ROUND(AVG(score), 2) AS avg_score FROM scores WHERE term = '2024-1' GROUP BY course_id) WHERE avg_score > 82 ORDER BY avg_score DESC",
    ],
    resultRules: {
      tupleOrderSensitive: true,
      columnNameSensitive: true,
      columnAliasTolerant: false,
    },
    hints: [
      '先用 WHERE 限定学期，再按课程编号 GROUP BY。',
      '对分组结果过滤要用 HAVING，例如 HAVING AVG(score) > 82；平均分用 ROUND(AVG(score), 2) 保留两位小数。',
    ],
    explanation:
      'WHERE 在分组前过滤行，HAVING 在分组后过滤组。对聚合结果（如 AVG）加条件时必须写在 HAVING 中。',
    source: syntheticSource(['scores']),
  },

  advanced_group_02: {
    task: '按课程编号统计 2024-2 学期每门课程的成绩记录数、平均分（保留 2 位小数）、最高分和最低分。返回五列：course_id、score_count、avg_score、max_score、min_score，列名必须与之一致，按 course_id 升序。',
    schemaSQL: SCORES_SCHEMA,
    seedSQL: SCORES_SEED,
    referenceQueries: [
      "SELECT course_id, COUNT(*) AS score_count, ROUND(AVG(score), 2) AS avg_score, MAX(score) AS max_score, MIN(score) AS min_score FROM scores WHERE term = '2024-2' GROUP BY course_id ORDER BY course_id",
      "SELECT course_id, COUNT(score) AS score_count, ROUND(AVG(score), 2) AS avg_score, MAX(score) AS max_score, MIN(score) AS min_score FROM scores WHERE term = '2024-2' GROUP BY course_id ORDER BY course_id",
    ],
    resultRules: {
      tupleOrderSensitive: true,
      columnNameSensitive: true,
      columnAliasTolerant: false,
    },
    hints: [
      'COUNT(*)、AVG、MAX、MIN 可以同时放在 SELECT 中，配合 GROUP BY course_id。',
      '五列依次取别名 score_count、avg_score、max_score、min_score，最后 ORDER BY course_id。',
    ],
    explanation:
      '聚合函数把多行压缩成一个值。SELECT 中的非聚合列必须出现在 GROUP BY 中；多个聚合可以一次算出，分别用别名区分。',
    source: syntheticSource(['scores']),
  },

  advanced_group_03: {
    task: '统计 2024-1 学期每门课程的平均分（保留 2 位小数），按平均分从高到低排序，只返回前 2 门课程。返回 course_id 和 avg_score 两列。',
    schemaSQL: SCORES_SCHEMA,
    seedSQL: SCORES_SEED,
    referenceQueries: [
      "SELECT course_id, ROUND(AVG(score), 2) AS avg_score FROM scores WHERE term = '2024-1' GROUP BY course_id ORDER BY avg_score DESC LIMIT 2",
      "SELECT course_id, ROUND(AVG(score), 2) AS avg_score FROM scores WHERE term = '2024-1' GROUP BY course_id ORDER BY avg_score DESC, course_id ASC LIMIT 2",
    ],
    resultRules: {
      tupleOrderSensitive: true,
    },
    hints: [
      'ORDER BY 可以直接引用 SELECT 中定义的别名 avg_score。',
      'GROUP BY 分组、ORDER BY 排序、LIMIT 截取，三者执行顺序不能混淆。',
    ],
    explanation:
      'GROUP BY 之后每组只剩一行，ORDER BY 对分组结果排序，LIMIT 再取前若干行，常用于“排行榜”类统计。',
    source: syntheticSource(['scores']),
  },

  advanced_join_01: {
    task: '查询 2024-1 学期每条成绩记录对应的学生姓名、课程编号和成绩。返回 name、course_id、score 三列，按学生编号、课程编号升序排列。',
    schemaSQL: STUDENTS_AND_SCORES_SCHEMA,
    seedSQL: STUDENTS_AND_SCORES_SEED,
    referenceQueries: [
      "SELECT st.name, sc.course_id, sc.score FROM scores AS sc JOIN students AS st ON st.id = sc.student_id WHERE sc.term = '2024-1' ORDER BY sc.student_id, sc.course_id",
      "SELECT st.name, sc.course_id, sc.score FROM students AS st, scores AS sc WHERE st.id = sc.student_id AND sc.term = '2024-1' ORDER BY sc.student_id, sc.course_id",
    ],
    resultRules: {
      tupleOrderSensitive: true,
    },
    hints: [
      'JOIN ... ON st.id = sc.student_id 把成绩记录与学生信息关联起来。',
      '排序用 ORDER BY sc.student_id, sc.course_id；student_id 不在 SELECT 中也可以用于排序。',
    ],
    explanation:
      '内连接只保留两表中能按连接条件匹配上的行。通过学生编号关联后，scores 表中的数字编号就能换成可读的姓名。',
    source: syntheticSource(['students', 'scores']),
  },

  advanced_join_02: {
    task: '查询每门课程的课程名称和平均分（保留 2 位小数），返回 course_name 和 avg_score 两列（列名必须一致），按平均分从高到低排序；没有成绩记录的课程不显示。',
    schemaSQL: COURSES_AND_SCORES_SCHEMA,
    seedSQL: COURSES_AND_SCORES_SEED,
    referenceQueries: [
      'SELECT c.course_name, ROUND(AVG(s.score), 2) AS avg_score FROM courses AS c JOIN scores AS s ON s.course_id = c.course_id GROUP BY c.course_id, c.course_name ORDER BY avg_score DESC',
      'SELECT c.course_name, ROUND(AVG(s.score), 2) AS avg_score FROM scores AS s JOIN courses AS c ON c.course_id = s.course_id GROUP BY c.course_id, c.course_name ORDER BY avg_score DESC',
    ],
    resultRules: {
      tupleOrderSensitive: true,
      columnNameSensitive: true,
      columnAliasTolerant: false,
    },
    hints: [
      '先用 JOIN 关联课程与成绩，再按课程 GROUP BY。',
      '内连接会自动排除没有成绩记录的课程；GROUP BY 里同时写上课程编号和课程名称。',
    ],
    explanation:
      '连接后聚合是报表中最常见的模式：JOIN 负责拼接字段，GROUP BY 负责按维度汇总。GROUP BY 的列通常要与 SELECT 中未聚合的列一致。',
    source: syntheticSource(['courses', 'scores']),
  },

  advanced_join_03: {
    task: '查询全部课程的课程编号、课程名称以及该课程的成绩记录数；没有成绩记录的课程计数显示为 0。返回 course_id、course_name、score_count 三列（列名必须一致），按课程编号升序。',
    schemaSQL: COURSES_AND_SCORES_SCHEMA,
    seedSQL: COURSES_AND_SCORES_SEED,
    referenceQueries: [
      'SELECT c.course_id, c.course_name, COUNT(s.id) AS score_count FROM courses AS c LEFT JOIN scores AS s ON s.course_id = c.course_id GROUP BY c.course_id, c.course_name ORDER BY c.course_id',
      'SELECT c.course_id, c.course_name, COUNT(s.score) AS score_count FROM courses AS c LEFT JOIN scores AS s ON s.course_id = c.course_id GROUP BY c.course_id, c.course_name ORDER BY c.course_id',
      'SELECT c.course_id, c.course_name, (SELECT COUNT(*) FROM scores AS s WHERE s.course_id = c.course_id) AS score_count FROM courses AS c ORDER BY c.course_id',
    ],
    resultRules: {
      tupleOrderSensitive: true,
      columnNameSensitive: true,
      columnAliasTolerant: false,
    },
    hints: [
      '用 LEFT JOIN 保留没有成绩的课程；COUNT(*) 会把未匹配的一行也计为 1，应使用 COUNT(s.id) 或 COUNT(s.score) 统计实际成绩记录。',
      'COUNT(列名) 会忽略 NULL，没有成绩的课程自然得到 0。',
    ],
    explanation:
      'LEFT JOIN 保留左表全部行，右表匹配不到时补 NULL。统计匹配行数要用 COUNT(右表列)，因为 COUNT(*) 会把这行补出的 NULL 记录也计算在内。',
    source: syntheticSource(['courses', 'scores']),
  },

  advanced_subquery_01: {
    task: '查询 2024-1 学期中成绩高于该学期全部成绩平均分的记录。返回学生姓名 name、课程编号 course_id、成绩 score 三列，按成绩从高到低排序；成绩相同按学生编号、课程编号升序。',
    schemaSQL: STUDENTS_AND_SCORES_SCHEMA,
    seedSQL: STUDENTS_AND_SCORES_SEED,
    referenceQueries: [
      "SELECT st.name, sc.course_id, sc.score FROM scores AS sc JOIN students AS st ON st.id = sc.student_id WHERE sc.term = '2024-1' AND sc.score > (SELECT AVG(score) FROM scores WHERE term = '2024-1') ORDER BY sc.score DESC, sc.student_id ASC, sc.course_id ASC",
      "WITH term_avg AS (SELECT AVG(score) AS avg_score FROM scores WHERE term = '2024-1') SELECT st.name, sc.course_id, sc.score FROM scores AS sc JOIN students AS st ON st.id = sc.student_id CROSS JOIN term_avg WHERE sc.term = '2024-1' AND sc.score > term_avg.avg_score ORDER BY sc.score DESC, sc.student_id ASC, sc.course_id ASC",
    ],
    resultRules: {
      tupleOrderSensitive: true,
    },
    hints: [
      "标量子查询 (SELECT AVG(score) FROM scores WHERE term = '2024-1') 只返回一个值，可以直接与 score 比较。",
      '子查询与外层查询都要限定学期，否则平均分会把另一个学期也算进去。',
    ],
    explanation:
      '标量子查询返回单个值，可以出现在 WHERE、SELECT 等位置参与比较。它适合“与整体平均值比较”这类场景；也可以先用 CTE 把平均值算出来。',
    source: syntheticSource(['students', 'scores']),
  },

  advanced_subquery_02: {
    task: '查询在 2024-1 学期至少有一门成绩不低于 90 分的学生姓名和城市。返回 name、city 两列，按学生编号升序。',
    schemaSQL: STUDENTS_AND_SCORES_SCHEMA,
    seedSQL: STUDENTS_AND_SCORES_SEED,
    referenceQueries: [
      "SELECT name, city FROM students WHERE id IN (SELECT student_id FROM scores WHERE term = '2024-1' AND score >= 90) ORDER BY id",
      "SELECT s.name, s.city FROM students AS s WHERE EXISTS (SELECT 1 FROM scores AS sc WHERE sc.student_id = s.id AND sc.term = '2024-1' AND sc.score >= 90) ORDER BY s.id",
      "SELECT st.name, st.city FROM students AS st JOIN scores AS sc ON sc.student_id = st.id WHERE sc.term = '2024-1' AND sc.score >= 90 GROUP BY st.id, st.name, st.city ORDER BY st.id",
    ],
    resultRules: {
      tupleOrderSensitive: true,
    },
    hints: [
      '先用子查询找出满足条件的学生编号，再用 IN 或 EXISTS 过滤 students 表。',
      '一个学生可能有多门课达到 90 分，直接 JOIN 会出现重复行，需要去重或改用 IN / EXISTS。',
    ],
    explanation:
      'IN 子查询把子查询结果当作集合使用；EXISTS 只关心是否存在匹配行。它们都能避免连接产生的重复学生记录。',
    source: syntheticSource(['students', 'scores']),
  },

  advanced_dml_01: {
    task: '将 students 表中城市为「北京」的学生分数提高 2 分，然后查询城市为「北京」的学生姓名和分数。返回 name、score 两列，按学生编号升序。可在一段 SQL 中用分号分隔多条语句。',
    schemaSQL: STUDENTS_SCHEMA,
    seedSQL: STUDENTS_SEED,
    referenceQueries: [
      `UPDATE students SET score = score + 2 WHERE city = '北京';
SELECT name, score FROM students WHERE city = '北京' ORDER BY id`,
      `UPDATE students SET score = score + 2 WHERE city = '北京';
SELECT s.name, s.score FROM students AS s WHERE s.city = '北京' ORDER BY s.id`,
    ],
    verifyQuery: 'SELECT id, name, score FROM students ORDER BY id',
    resultRules: {
      tupleOrderSensitive: true,
    },
    hints: [
      'UPDATE 表名 SET 列 = 新值 WHERE 条件; 可以基于原值计算，例如 score = score + 2。',
      '提交的 SQL 需要先修改数据再查询；只写查询不会改变数据，判分时数据修改校验不会通过。',
    ],
    explanation:
      'UPDATE 会真实修改表中的行，WHERE 决定修改范围。本关判分不仅看最终查询结果，还会在重新初始化的环境里校验数据是否确实被修改。',
    source: syntheticSource(['students']),
  },

  advanced_dml_02: {
    task: '删除 scores 表中 2024-2 学期成绩低于 60 分的记录，然后查询 2024-2 学期剩余的成绩记录数（列名必须为 remaining）。注意只删除 2024-2 学期的低分记录。可在一段 SQL 中用分号分隔多条语句。',
    schemaSQL: SCORES_SCHEMA,
    seedSQL: SCORES_WITH_RETAKE_SEED,
    referenceQueries: [
      `DELETE FROM scores WHERE term = '2024-2' AND score < 60;
SELECT COUNT(*) AS remaining FROM scores WHERE term = '2024-2'`,
      `DELETE FROM scores WHERE score < 60 AND term = '2024-2';
SELECT COUNT(score) AS remaining FROM scores WHERE term = '2024-2'`,
    ],
    verifyQuery:
      'SELECT id, student_id, course_id, term, score FROM scores ORDER BY id',
    resultRules: {
      columnNameSensitive: true,
      columnAliasTolerant: false,
    },
    hints: [
      'DELETE FROM 表名 WHERE 条件; 会删除满足条件的行，两个条件用 AND 连接。',
      '注意 WHERE 要同时限定学期和分数，不要误删其他学期的低分记录；删除后用 SELECT COUNT(*) 统计剩余记录。',
    ],
    explanation:
      'DELETE 与 UPDATE 一样是写操作，必须用 WHERE 精确限定范围。统计剩余行数常用 COUNT(*)，配合 AS 给结果列起名。内置数据里另有一条 2024-1 学期的低分记录，用于检验删除范围是否准确。',
    source: syntheticSource(['scores']),
  },

  comprehensive_join_01: {
    task: '查询 2024-1 学期成绩不低于 85 分的学生姓名、课程名称和成绩。返回 name、course_name、score 三列，按成绩从高到低排序；成绩相同按姓名升序。',
    schemaSQL: `${STUDENTS_AND_SCORES_SCHEMA}\n\n${COURSES_SCHEMA}`,
    seedSQL: `${STUDENTS_AND_SCORES_SEED}\n\n${COURSES_SEED}`,
    referenceQueries: [
      "SELECT st.name, c.course_name, sc.score FROM scores AS sc JOIN students AS st ON st.id = sc.student_id JOIN courses AS c ON c.course_id = sc.course_id WHERE sc.term = '2024-1' AND sc.score >= 85 ORDER BY sc.score DESC, st.name ASC",
      "SELECT st.name, c.course_name, sc.score FROM students AS st JOIN scores AS sc ON sc.student_id = st.id JOIN courses AS c ON c.course_id = sc.course_id WHERE sc.term = '2024-1' AND sc.score >= 85 ORDER BY 3 DESC, 1 ASC",
    ],
    resultRules: {
      tupleOrderSensitive: true,
    },
    hints: [
      '三张表通过 scores.student_id = students.id 和 scores.course_id = courses.course_id 逐级连接。',
      'ORDER BY 可以同时写多个排序键，用逗号分隔；成绩相同时再按姓名排序，结果才稳定。',
    ],
    explanation:
      '多表连接时，每张表都要有明确的连接条件，否则会产生笛卡尔积。排序也应给出足够的排序键，避免相同值出现不确定顺序。',
    source: syntheticSource(['students', 'scores', 'courses']),
  },

  comprehensive_join_02: {
    task: '查询每位员工的姓名、所属部门以及直接上级的姓名（列名必须为 manager_name），没有上级的员工也要列出且上级姓名显示为空。返回 name、dept、manager_name 三列，按员工编号升序。',
    schemaSQL: EMPLOYEES_SCHEMA,
    seedSQL: EMPLOYEES_SEED,
    referenceQueries: [
      'SELECT e.name, e.dept, m.name AS manager_name FROM employees AS e LEFT JOIN employees AS m ON e.manager_id = m.id ORDER BY e.id',
      'SELECT e.name, e.dept, (SELECT m.name FROM employees AS m WHERE m.id = e.manager_id) AS manager_name FROM employees AS e ORDER BY e.id',
    ],
    resultRules: {
      tupleOrderSensitive: true,
      columnNameSensitive: true,
      columnAliasTolerant: false,
    },
    hints: [
      '把 employees 表当成两张表使用：一张代表员工，一张代表上级，通过 manager_id = 上级.id 连接。',
      '没有上级的员工也要保留，所以用 LEFT JOIN；上级姓名来自右表的 name，并起别名 manager_name。',
    ],
    explanation:
      '自连接是把同一张表取两个别名后连接，常用于上下级、推荐人等层级关系。LEFT JOIN 能保留没有匹配的根节点。',
    source: syntheticSource(['employees']),
  },

  comprehensive_subquery_01: {
    task: '查询每门课程中成绩高于该课程平均分的成绩记录。返回 student_id、course_id、score 三列，按课程编号、学生编号升序。',
    schemaSQL: SCORES_SCHEMA,
    seedSQL: SCORES_SEED,
    referenceQueries: [
      'SELECT s.student_id, s.course_id, s.score FROM scores AS s WHERE s.score > (SELECT AVG(s2.score) FROM scores AS s2 WHERE s2.course_id = s.course_id) ORDER BY s.course_id, s.student_id',
      'SELECT s.student_id, s.course_id, s.score FROM scores AS s JOIN (SELECT course_id, AVG(score) AS avg_score FROM scores GROUP BY course_id) AS a ON a.course_id = s.course_id WHERE s.score > a.avg_score ORDER BY s.course_id, s.student_id',
    ],
    resultRules: {
      tupleOrderSensitive: true,
    },
    hints: [
      '相关子查询的特点：子查询里引用了外层查询的 s.course_id，每行都会按所属课程重新计算一次平均分。',
      '也可以先用 GROUP BY course_id 算出每门课的平均分，再与 scores 表连接后过滤。',
    ],
    explanation:
      '相关子查询依赖外层当前行，适合“与本组均值比较”的问题。若担心性能，可以改成派生表加 JOIN，结果相同。',
    source: syntheticSource(['scores']),
  },

  comprehensive_dml_01: {
    task: '基于 students 与 scores 表，创建名为 term_2024_1_ranking 的新表，包含 student_id、name、course_id、score 四列，数据为 2024-1 学期的全部成绩记录；然后查询该表全部记录，按 student_id、course_id 升序返回。可在一段 SQL 中用分号分隔多条语句。',
    schemaSQL: STUDENTS_AND_SCORES_SCHEMA,
    seedSQL: STUDENTS_AND_SCORES_SEED,
    referenceQueries: [
      `CREATE TABLE term_2024_1_ranking AS
SELECT sc.student_id, st.name, sc.course_id, sc.score
FROM scores AS sc JOIN students AS st ON st.id = sc.student_id
WHERE sc.term = '2024-1';
SELECT student_id, name, course_id, score FROM term_2024_1_ranking ORDER BY student_id, course_id`,
      `CREATE TABLE term_2024_1_ranking (
  student_id INTEGER,
  name TEXT,
  course_id TEXT,
  score REAL
);
INSERT INTO term_2024_1_ranking (student_id, name, course_id, score)
SELECT sc.student_id, st.name, sc.course_id, sc.score
FROM scores AS sc JOIN students AS st ON st.id = sc.student_id
WHERE sc.term = '2024-1';
SELECT student_id, name, course_id, score FROM term_2024_1_ranking ORDER BY student_id, course_id`,
    ],
    verifyQuery:
      'SELECT student_id, name, course_id, score FROM term_2024_1_ranking ORDER BY student_id, course_id',
    resultRules: {
      tupleOrderSensitive: true,
    },
    hints: [
      'CREATE TABLE 新表名 AS SELECT ... 可以直接根据查询结果建表并导入数据。',
      '也可以用 CREATE TABLE 定义列后再 INSERT INTO ... SELECT ...；提交的 SQL 要同时包含建表/导入和最终查询。',
    ],
    explanation:
      'CREATE TABLE AS SELECT 用查询结果同时完成建表和数据导入；也可以分两步建表再 INSERT ... SELECT。判分时会查询新表，确认它真实存在且数据正确。',
    source: syntheticSource(['students', 'scores']),
  },

  comprehensive_dml_02: {
    task: '在一个事务中完成两步修改：把 2024-2 学期 C01 课程的成绩提高 5 分，把 2024-2 学期 C02 课程的成绩降低 3 分，然后提交事务；最后查询 2024-2 学期所有成绩记录（student_id、course_id、score），按学生编号、课程编号升序返回。可在一段 SQL 中用分号分隔多条语句。',
    schemaSQL: SCORES_SCHEMA,
    seedSQL: SCORES_SEED,
    referenceQueries: [
      `BEGIN;
UPDATE scores SET score = score + 5 WHERE term = '2024-2' AND course_id = 'C01';
UPDATE scores SET score = score - 3 WHERE term = '2024-2' AND course_id = 'C02';
COMMIT;
SELECT student_id, course_id, score FROM scores WHERE term = '2024-2' ORDER BY student_id, course_id`,
      `BEGIN;
UPDATE scores SET score = CASE WHEN course_id = 'C01' THEN score + 5 WHEN course_id = 'C02' THEN score - 3 ELSE score END WHERE term = '2024-2' AND course_id IN ('C01', 'C02');
COMMIT;
SELECT student_id, course_id, score FROM scores WHERE term = '2024-2' ORDER BY student_id, course_id`,
    ],
    verifyQuery: 'SELECT id, student_id, course_id, term, score FROM scores ORDER BY id',
    resultRules: {
      tupleOrderSensitive: true,
    },
    hints: [
      'BEGIN 开启事务，COMMIT 提交；事务内可以包含多条 UPDATE。',
      'CASE WHEN 可以在一条 UPDATE 中按课程分别调整分数，注意只有 C01、C02 需要修改。',
    ],
    explanation:
      '事务把多条写操作打包成一个原子单元：全部成功才提交，中途失败则整体回滚。批量调整不同分组时，可以写多条 UPDATE，也可以用 CASE WHEN。',
    source: syntheticSource(['scores']),
  },

  comprehensive_dml_03: {
    task: '创建视图 course_avg_scores，包含每门课程的课程编号、课程名称和平均分（保留 1 位小数，列名必须为 avg_score）；然后查询该视图，返回 course_id、course_name、avg_score 三列，按平均分从高到低排序。可在一段 SQL 中用分号分隔多条语句。',
    schemaSQL: COURSES_AND_SCORES_SCHEMA,
    seedSQL: COURSES_AND_SCORES_SEED,
    referenceQueries: [
      `CREATE VIEW course_avg_scores AS
SELECT c.course_id, c.course_name, ROUND(AVG(s.score), 1) AS avg_score
FROM courses AS c JOIN scores AS s ON s.course_id = c.course_id
GROUP BY c.course_id, c.course_name;
SELECT course_id, course_name, avg_score FROM course_avg_scores ORDER BY avg_score DESC`,
      `CREATE VIEW course_avg_scores AS
SELECT c.course_id, c.course_name, ROUND(AVG(s.score), 1) AS avg_score
FROM scores AS s JOIN courses AS c ON c.course_id = s.course_id
GROUP BY c.course_id, c.course_name;
SELECT course_id, course_name, avg_score FROM course_avg_scores ORDER BY avg_score DESC`,
    ],
    verifyQuery:
      'SELECT course_id, course_name, avg_score FROM course_avg_scores ORDER BY avg_score DESC',
    resultRules: {
      tupleOrderSensitive: true,
      columnNameSensitive: true,
      columnAliasTolerant: false,
    },
    hints: [
      'CREATE VIEW 视图名 AS SELECT ...; 会把查询保存为视图，之后可以像表一样 SELECT。',
      '视图列名由内层 SELECT 的别名决定，平均分列要写成 ROUND(AVG(s.score), 1) AS avg_score。',
    ],
    explanation:
      '视图是基于查询定义的虚拟表，不存储数据本身。把常用的聚合查询封装成视图，可以简化后续查询并统一口径；判分时会真正查询该视图。',
    source: syntheticSource(['courses', 'scores']),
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
