/** @type {import('./index.js').HandbookEntry[]} */
export const SUBQUERY_ENTRIES = [
  {
    knowledgePoint: '子查询',
    title: '子查询：嵌套查询、EXISTS 与派生表',
    textbook: '数据库系统概论 · 第 3 章 嵌套查询：不相关子查询、相关子查询、EXISTS 与派生表',
    summary:
      '子查询是写在 SELECT、WHERE、HAVING 或 FROM 中的另一条 SELECT。按返回形态可分为返回单值的标量子查询、返回单列的集合子查询和返回临时表的表子查询；按是否引用外层列分为不相关子查询与相关子查询。它把“先算一个中间结果，再拿它筛选或比较”的思维直接写成 SQL。本知识点整合菜鸟教程的 IN、EXISTS 与子查询示例，并补齐教材中的派生表和 NULL 陷阱。',
    points: [
      {
        title: '子查询的位置与分类',
        detail:
          '子查询必须写在括号内。用于比较运算的标量子查询返回一行一列；用于 IN、EXISTS 的子查询只返回一列或仅关心行是否存在；写在 FROM 中的表子查询被视为派生表，必须提供别名。不相关子查询只依赖自身表，逻辑上可先独立求值一次；相关子查询引用外层查询的列，外层每取一行都要带入内层计算。',
        syntax: 'SELECT column_list\nFROM table_name\nWHERE expression operator (SELECT expression FROM other_table WHERE ...);',
      },
      {
        title: 'IN / NOT IN 与集合成员判断',
        detail:
          'x IN (子查询) 判断 x 是否出现在子查询返回的单列集合中，等价于与集合中任一值相等；NOT IN 判断不属于集合。难点在于 NULL：若 x 为 NULL，或子查询结果含 NULL，x NOT IN (...) 可能对每一行都得到 UNKNOWN，被 WHERE 过滤后结果为空。对可空列做反连接时，先在子查询中 WHERE col IS NOT NULL，或直接改用 NOT EXISTS。',
        syntax: "SELECT name FROM students\nWHERE id IN (SELECT student_id FROM enrollments WHERE course_id = 'C01');",
      },
      {
        title: '标量子查询与比较运算',
        detail:
          '标量子查询出现在 =、>、< 等比较运算符一侧，也可以作为 SELECT 列表中的计算列。常见写法是 WHERE score > (SELECT AVG(score) FROM students)，把每行与全局平均值比较。SQL 标准要求标量子查询最多返回一行；SQLite 遇到多行时采用第一行而不报错，其他数据库常直接报错，因此应使用聚合、唯一条件或 LIMIT 1 保证结果确实是单值。',
        syntax: 'SELECT name, score\nFROM students\nWHERE score > (SELECT AVG(score) FROM students);',
      },
      {
        title: 'EXISTS 与 NOT EXISTS',
        detail:
          'EXISTS (子查询) 只判断子查询是否至少产生一行：有则 TRUE，无则 FALSE；子查询的 SELECT 列表写 1 或 * 都不影响结果。它通常与相关子查询配合，把内外层用别名关联。NOT EXISTS 表示不存在匹配行，是 NULL 安全的反连接写法：即使关联列可空，它仍能正确返回左表中没有匹配的记录，适合替代受 NULL 影响的 NOT IN。',
        syntax: 'SELECT s.name\nFROM students AS s\nWHERE EXISTS (\n  SELECT 1 FROM enrollments AS e\n  WHERE e.student_id = s.id\n);',
      },
      {
        title: '相关子查询的逐行求值',
        detail:
          '相关子查询的内层 FROM 没有外层表，却通过外层别名引用当前候选行，例如 e.student_id = s.id 或 t.city = s.city。逻辑上每处理一行外层数据，就把它代入内层条件求一次值；可用 EXISTS、NOT EXISTS、IN 或标量比较表达。应为内外层起不同别名，避免把内外层同名列混为一谈。',
        syntax: 'SELECT s.name, s.score,\n       (SELECT AVG(t.score) FROM students AS t WHERE t.city = s.city) AS city_avg\nFROM students AS s;',
      },
      {
        title: '派生表：把子查询当作临时表',
        detail:
          'FROM (SELECT ...) AS 别名 把子查询结果当成一张派生表，再在外层投影、过滤、连接或二次聚合。它适合先分组汇总再筛选汇总值的场景。派生表必须有别名；若内层含计算列，应在内层用 AS 命名以便外层引用。除派生表外，教材还介绍 WITH 公用表表达式，可把复杂嵌套改写为有名字的逐步查询，便于阅读与复用。',
        syntax: 'SELECT city, avg_score\nFROM (\n  SELECT city, AVG(score) AS avg_score\n  FROM students\n  GROUP BY city\n) AS city_stats\nWHERE avg_score >= 85;',
      },
    ],
    keywords: [
      '子查询',
      '嵌套查询',
      'SUBQUERY',
      'IN',
      'NOT IN',
      'EXISTS',
      'NOT EXISTS',
      '标量子查询',
      '相关子查询',
      '不相关子查询',
      '派生表',
      'FROM 子查询',
      '反连接',
      'NULL',
      'WITH',
      '公用表表达式',
    ],
    examples: [
      {
        title: 'IN 子查询按选课结果筛选学生',
        sql: "SELECT name\nFROM students\nWHERE id IN (\n  SELECT student_id FROM enrollments WHERE course_id = 'C01'\n)\nORDER BY id;",
        note: '内层先得到选了 C01 的学生编号集合，外层保留编号属于该集合的学生。即使内层结果有重复，IN 也只关心是否属于集合。',
      },
      {
        title: '标量子查询与整体平均分比较',
        sql: 'SELECT name, score\nFROM students\nWHERE score > (SELECT AVG(score) FROM students)\nORDER BY score DESC;',
        note: '内层 AVG 忽略空成绩并返回单个值，外层逐行比较；赵磊的 score 为 NULL，比较结果为 UNKNOWN，因此不会出现在结果中。',
      },
      {
        title: 'NOT EXISTS 找出未选 C01 的学生',
        sql: "SELECT s.id, s.name\nFROM students AS s\nWHERE NOT EXISTS (\n  SELECT 1\n  FROM enrollments AS e\n  WHERE e.student_id = s.id AND e.course_id = 'C01'\n)\nORDER BY s.id;",
        note: '对内层而言，s.id 来自当前外层学生；找不到该生选 C01 的记录时 NOT EXISTS 为真，返回 5 名只选了 C02 的学生。',
      },
      {
        title: '相关标量子查询：每人分数与所在城市均分',
        sql: 'SELECT s.name,\n       s.city,\n       s.score,\n       (SELECT ROUND(AVG(t.score), 1)\n        FROM students AS t\n        WHERE t.city = s.city) AS city_avg\nFROM students AS s\nWHERE s.city IS NOT NULL\nORDER BY s.id;',
        note: '内层 t.city = s.city 引用外层当前行的城市，所以每个城市得到自己的平均值；同一城市的多名学生显示相同的 city_avg。',
      },
      {
        title: '派生表：先分组求均分，再筛高均分城市',
        sql: 'SELECT city, avg_score\nFROM (\n  SELECT city, ROUND(AVG(score), 2) AS avg_score\n  FROM students\n  WHERE city IS NOT NULL\n  GROUP BY city\n) AS city_stats\nWHERE avg_score >= 85\nORDER BY avg_score DESC;',
        note: '内层派生表 city_stats 每个城市一行；外层像查询普通表一样筛选均分不低于 85 的城市，北京与广州入选。必须为派生表起别名 city_stats。',
      },
    ],
    commonMistakes: [
      {
        mistake: '把返回多行的子查询当作标量使用，例如 score = (SELECT score FROM students)。',
        fix: '标量子查询必须保证只有一行一列；需要多值比较时改用 IN，需要聚合时使用 AVG、MAX 等，或增加明确条件 / LIMIT 1。',
      },
      {
        mistake: '对含 NULL 的列使用 NOT IN 子查询，例如 WHERE city NOT IN (SELECT city FROM students)。',
        fix: '子查询的 city 含 NULL 时结果通常为空。可加 WHERE city IS NOT NULL 排除空值，或改写为 NOT EXISTS 相关子查询。',
      },
      {
        mistake: '在 FROM 中直接写 (SELECT ...) 而不起别名。',
        fix: '派生表语法要求 AS 别名，例如 FROM (SELECT ...) AS city_stats；同时给内层计算列起别名供外层引用。',
      },
      {
        mistake: '相关子查询内外层使用同名别名或漏写关联条件，变成无条件 EXISTS 或笛卡尔积。',
        fix: '外层用 s、内层用 t 等不同别名，并逐项检查内层 WHERE 是否真正引用了外层当前行。',
      },
      {
        mistake: '混淆 EXISTS 与 IN 的语义，认为 EXISTS 会返回子查询的列值。',
        fix: 'EXISTS 只返回真或假，关心是否存在匹配行；需要列值集合时使用 IN 或标量查询。',
      },
    ],
    source:
      '教材依据：《数据库系统概论（第 5 版）》第 3 章 嵌套查询（IN、带比较运算符的子查询、EXISTS、相关子查询与派生表）。参考菜鸟教程 SQL IN、EXISTS、SELECT 与 WHERE 子句示例：https://www.runoob.com/sql/sql-tutorial.html 。示例与多行标量行为说明按 SQLite 核对。',
  },
]
