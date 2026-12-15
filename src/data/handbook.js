/**
 * @typedef {Object} HandbookExample
 * @property {string} title 示例标题
 * @property {string} sql 示例 SQL
 * @property {string} note 示例说明
 */

/**
 * @typedef {Object} HandbookMistake
 * @property {string} mistake 常见错误写法或误解
 * @property {string} fix 正确做法
 */

/**
 * @typedef {Object} HandbookEntry
 * @property {string} knowledgePoint 知识点标签，须与 LEVEL_META.knowledgePoint 完全一致
 * @property {string} title 分类标题
 * @property {string} summary 知识讲解
 * @property {string[]} keywords 检索关键词
 * @property {HandbookExample[]} examples 示例
 * @property {HandbookMistake[]} commonMistakes 常见错误
 * @property {string} source 资料出处
 */

const STUDENTS_SOURCE = '《数据库系统概论（第 5 版）》第 3 章；SQLite 官方文档 https://www.sqlite.org/lang_select.html'

/** @type {HandbookEntry[]} */
export const HANDBOOK_ENTRIES = [
  {
    knowledgePoint: '基础查询',
    title: '基础查询：SELECT 与列选择',
    summary:
      'SELECT 用于从表中取回数据。SELECT * 返回全部列，实际项目更推荐显式列出列名；可以用 AS 给列起别名，也可以在 SELECT 中写表达式生成新列。',
    keywords: ['SELECT', 'FROM', '星号', '全部列', '指定列', '别名', 'AS', '表达式', '查询'],
    examples: [
      {
        title: '查询全部列',
        sql: 'SELECT * FROM students;',
        note: '返回 students 表全部列与全部行，列顺序与建表顺序一致。',
      },
      {
        title: '选择指定列并起别名',
        sql: 'SELECT name AS 姓名, city AS 城市 FROM students;',
        note: '只返回姓名与城市两列，列别名会出现在结果表头中。',
      },
      {
        title: '表达式列',
        sql: 'SELECT name, age + 10 AS next_age FROM students;',
        note: '表达式不会修改原数据，只是计算结果并作为新列返回。',
      },
    ],
    commonMistakes: [
      {
        mistake: '把 SELECT 拼写成 SELEC，或多写/漏写列之间的逗号。',
        fix: '逐行检查关键字拼写，确认 SELECT 列表的每一列之间恰好一个英文逗号。',
      },
      {
        mistake: '用 SELECT * 后按列位置写死取值，表结构变化时结果错位。',
        fix: '需要稳定列顺序时显式列出列名，按列名取值。',
      },
      {
        mistake: '给表达式列起别名时漏写 AS 或别名拼写与题目要求不一致。',
        fix: '题目要求固定列名时严格按要求的别名书写，例如 age + 10 AS next_age。',
      },
    ],
    source: STUDENTS_SOURCE,
  },
  {
    knowledgePoint: '条件筛选',
    title: '条件筛选：WHERE 与空值',
    summary:
      'WHERE 用于按条件过滤行。多个条件用 AND / OR 组合，混合使用时应加括号明确优先级。模糊匹配使用 LIKE 配合 % 通配符，判断空值必须使用 IS NULL。',
    keywords: ['WHERE', 'AND', 'OR', 'LIKE', '通配符', 'IS NULL', '空值', 'BETWEEN', '筛选', '条件'],
    examples: [
      {
        title: '单条件筛选',
        sql: "SELECT name, score FROM students WHERE score >= 85;",
        note: '只保留分数不低于 85 的行。',
      },
      {
        title: '多条件与括号',
        sql: "SELECT name, city, score FROM students WHERE (city = '北京' OR city = '上海') AND score >= 80;",
        note: '括号保证先判断城市，再与分数条件组合。',
      },
      {
        title: '模糊匹配与空值判断',
        sql: "SELECT name, city FROM students WHERE name LIKE '张%' OR city IS NULL;",
        note: '% 匹配任意长度字符；空值只能用 IS NULL 判断。',
      },
    ],
    commonMistakes: [
      {
        mistake: '写 city = NULL 判断空值，结果永远不成立。',
        fix: '改用 city IS NULL 或 city ISNULL。',
      },
      {
        mistake: '在 LIKE 中使用 * 作为通配符，例如 LIKE \'张*\'.',
        fix: 'LIKE 的通配符是 %（任意长度）与 _（单个字符）；GLOB 才使用 * 与 ?。',
      },
      {
        mistake: 'AND 与 OR 混用却不加括号，条件语义与预期不同。',
        fix: '用括号显式分组，例如 (A OR B) AND C。',
      },
    ],
    source: '《数据库系统概论（第 5 版）》第 3 章；SQLite 官方文档 https://www.sqlite.org/lang_expr.html',
  },
  {
    knowledgePoint: '排序与分页',
    title: '排序与分页：ORDER BY 与 LIMIT',
    summary:
      'ORDER BY 决定结果行顺序，ASC 升序、DESC 降序，可写多列依次比较。LIMIT 在排序之后截断结果行，OFFSET 指定跳过多少行，二者组合可实现分页。',
    keywords: ['ORDER BY', 'ASC', 'DESC', '排序', 'LIMIT', 'OFFSET', '分页', '截断', 'NULL'],
    examples: [
      {
        title: '按分数降序',
        sql: 'SELECT name, score FROM students ORDER BY score DESC;',
        note: 'SQLite 降序排序时 NULL 默认排在最后。',
      },
      {
        title: '多列排序',
        sql: 'SELECT name, city, score FROM students ORDER BY city ASC, score DESC;',
        note: '先按城市升序，城市相同时再按分数降序。',
      },
      {
        title: '排序后截断',
        sql: 'SELECT name, score FROM students ORDER BY score DESC LIMIT 3 OFFSET 0;',
        note: '先排序再取前 3 行；OFFSET 0 表示不跳过任何行。',
      },
    ],
    commonMistakes: [
      {
        mistake: '需要最高分却写成 ORDER BY score ASC。',
        fix: '从高到低使用 DESC，从低到高使用 ASC。',
      },
      {
        mistake: '先 LIMIT 再排序，结果不是目标名次。',
        fix: '同一条查询中 ORDER BY 先于 LIMIT 生效，按“先排序、后截断”书写。',
      },
      {
        mistake: '认为升序排序时 NULL 会排在最后。',
        fix: 'SQLite 升序时 NULL 排在最前，降序时排在最后；需要固定位置时显式处理 IS NULL。',
      },
    ],
    source: 'SQLite 官方文档 SELECT 语法 https://www.sqlite.org/lang_select.html',
  },
  {
    knowledgePoint: '聚合与分组',
    title: '聚合与分组：GROUP BY 与 HAVING',
    summary:
      '聚合函数 COUNT / SUM / AVG / MAX / MIN 把多行压缩为一个值。GROUP BY 按列分组后逐组聚合；分组后的过滤条件写在 HAVING 中，WHERE 在分组前过滤原始行。',
    keywords: ['COUNT', 'SUM', 'AVG', 'MAX', 'MIN', 'GROUP BY', 'HAVING', '聚合', '分组', '统计'],
    examples: [
      {
        title: '分组计数',
        sql: 'SELECT city, COUNT(*) AS student_count FROM students GROUP BY city;',
        note: 'COUNT(*) 统计每组行数，包括空值行。',
      },
      {
        title: '多指标聚合',
        sql: 'SELECT city, COUNT(*) AS total, AVG(score) AS avg_score, MAX(score) AS max_score FROM students GROUP BY city;',
        note: '同一分组可以同时计算多个聚合指标。',
      },
      {
        title: '分组后过滤',
        sql: 'SELECT city, COUNT(*) AS total FROM students GROUP BY city HAVING COUNT(*) >= 2;',
        note: 'HAVING 作用在分组结果上，可以使用聚合函数。',
      },
    ],
    commonMistakes: [
      {
        mistake: '把聚合函数写进 WHERE，例如 WHERE COUNT(*) > 1。',
        fix: '聚合条件写在 HAVING 中，WHERE 只过滤原始行。',
      },
      {
        mistake: 'SELECT 中出现既未聚合也不在 GROUP BY 中的列。',
        fix: '非聚合列必须出现在 GROUP BY 中，SQLite 虽能执行但结果语义不可靠。',
      },
      {
        mistake: '混淆 COUNT(*) 与 COUNT(列)：后者不统计 NULL。',
        fix: '统计行数用 COUNT(*)，统计某列非空值数量用 COUNT(列)。',
      },
    ],
    source: 'SQLite 官方文档 Aggregate Functions https://www.sqlite.org/lang_aggfunc.html',
  },
  {
    knowledgePoint: '多表连接',
    title: '多表连接：JOIN 与 LEFT JOIN',
    summary:
      'JOIN 按连接条件把多张表的行组合起来。INNER JOIN 只保留双方都匹配的行；LEFT JOIN 保留左表全部行，右表缺失时以 NULL 补齐。连接后可以继续分组聚合。',
    keywords: ['JOIN', 'INNER JOIN', 'LEFT JOIN', 'ON', '连接', '多表', '表别名', '笛卡尔积'],
    examples: [
      {
        title: '两表内连接',
        sql: `SELECT s.name, e.course_id
FROM students AS s
JOIN enrollments AS e ON s.id = e.student_id;`,
        note: '只返回在 enrollments 中有选课记录的学生。',
      },
      {
        title: '左连接保留未匹配行',
        sql: `SELECT s.name, e.course_id
FROM students AS s
LEFT JOIN enrollments AS e ON s.id = e.student_id;`,
        note: '没有选课记录的学生也会出现，course_id 为 NULL。',
      },
      {
        title: '连接后聚合',
        sql: `SELECT s.city, COUNT(e.course_id) AS course_count
FROM students AS s
LEFT JOIN enrollments AS e ON s.id = e.student_id
GROUP BY s.city;`,
        note: '按城市统计选课数量，COUNT(列) 不会把 NULL 计入。',
      },
    ],
    commonMistakes: [
      {
        mistake: 'JOIN 后漏写 ON 条件，产生笛卡尔积。',
        fix: '每个 JOIN 都应写明 ON 连接条件，检查两表关联键是否对应。',
      },
      {
        mistake: '在 WHERE 中过滤右表列，把 LEFT JOIN 退化成 INNER JOIN。',
        fix: '需要保留左表未匹配行时，把右表条件写进 ON 子句。',
      },
      {
        mistake: '多表出现同名列时未加表别名，列名歧义报错。',
        fix: '给表起别名并用 别名.列名 的方式引用，例如 s.name。',
      },
    ],
    source: '《数据库系统概论（第 5 版）》第 3 章；SQLite 官方文档 SELECT 的 join 子句',
  },
  {
    knowledgePoint: '子查询',
    title: '子查询：IN、EXISTS 与标量子查询',
    summary:
      '子查询是嵌套在另一条语句中的 SELECT。返回单值的标量子查询可以参与比较；返回一列的可以用 IN / NOT IN；EXISTS 判断是否存在匹配行，相关子查询会引用外层查询的列。',
    keywords: ['子查询', 'SUBQUERY', 'IN', 'NOT IN', 'EXISTS', '标量子查询', '相关子查询', '嵌套'],
    examples: [
      {
        title: 'IN 子查询筛选',
        sql: `SELECT name FROM students
WHERE id IN (SELECT student_id FROM enrollments WHERE course_id = 'C01');`,
        note: '先由子查询得到选课学生编号，再在外层筛选姓名。',
      },
      {
        title: '标量子查询',
        sql: 'SELECT name, score FROM students WHERE score > (SELECT AVG(score) FROM students);',
        note: '子查询必须只返回一行一列，否则无法参与比较。',
      },
      {
        title: '相关子查询',
        sql: `SELECT s.name FROM students AS s
WHERE EXISTS (SELECT 1 FROM enrollments AS e WHERE e.student_id = s.id AND e.course_id = 'C01');`,
        note: 'EXISTS 只关心是否存在匹配行，子查询写了外层别名 s.id。',
      },
    ],
    commonMistakes: [
      {
        mistake: '把返回多行的子查询当作标量使用，例如 score = (SELECT score FROM students)。',
        fix: '标量子查询必须保证唯一结果，否则改用 IN 或加聚合函数。',
      },
      {
        mistake: 'NOT IN 的子查询结果含 NULL，导致整体结果为空。',
        fix: '在子查询中排除 NULL，或改用 NOT EXISTS。',
      },
      {
        mistake: '相关子查询漏写外层别名，误把内层列当成外层列。',
        fix: '给内外层表起不同别名，并在子查询中显式引用外层列。',
      },
    ],
    source: 'SQLite 官方文档 Subqueries https://www.sqlite.org/lang_expr.html#subquery',
  },
  {
    knowledgePoint: '数据定义与修改',
    title: '数据定义与修改：CREATE、INSERT、UPDATE、DELETE',
    summary:
      'DDL 负责建表与建视图，DML 负责插入、更新与删除数据。UPDATE 与 DELETE 通常要配合 WHERE，否则会作用到全表；多条语句需要整体生效时可以放在事务中。',
    keywords: ['CREATE TABLE', 'INSERT', 'UPDATE', 'DELETE', 'DDL', 'DML', '事务', 'TRANSACTION', '视图', 'VIEW'],
    examples: [
      {
        title: '建表与插入',
        sql: `CREATE TABLE courses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL
);

INSERT INTO courses (id, title) VALUES ('C01', '数据库原理');`,
        note: '插入值的数量与顺序要与列清单一致。',
      },
      {
        title: '条件更新',
        sql: "UPDATE students SET score = score + 5 WHERE city = '北京';",
        note: 'WHERE 限定受影响的行，省略会更新全表。',
      },
      {
        title: '事务内批量修改',
        sql: `BEGIN TRANSACTION;
UPDATE students SET score = score + 2 WHERE score < 60;
UPDATE students SET score = 60 WHERE score < 60;
COMMIT;`,
        note: '事务中的多条语句整体提交，出现错误时可以 ROLLBACK。',
      },
    ],
    commonMistakes: [
      {
        mistake: 'UPDATE / DELETE 漏写 WHERE，误改或误删全表数据。',
        fix: '先用同条件 SELECT 确认影响范围，再执行修改语句。',
      },
      {
        mistake: 'INSERT 的列清单与 VALUES 的数量、类型不匹配。',
        fix: '逐列核对数量与类型，文本值使用单引号包裹。',
      },
      {
        mistake: '把视图当作物理表直接修改结构，或忘记视图依赖的基表。',
        fix: '视图只是保存的查询，修改结构应作用于基表；查询视图前确认基表数据。',
      },
    ],
    source: '《数据库系统概论（第 5 版）》第 4 章；SQLite 官方文档 https://www.sqlite.org/lang.html',
  },
]

export function getHandbookEntry(knowledgePoint) {
  return HANDBOOK_ENTRIES.find((entry) => entry.knowledgePoint === knowledgePoint) || null
}
