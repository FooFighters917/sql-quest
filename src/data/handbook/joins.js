/** @type {import('./index.js').HandbookEntry[]} */
export const JOIN_ENTRIES = [
  {
    knowledgePoint: '多表连接',
    title: '多表连接：JOIN、外连接与集合运算',
    textbook: '数据库系统概论 · 第 3 章 连接查询（等值连接、外连接、自身连接）与集合查询',
    summary:
      '关系数据库通过公共属性把多张表关联起来。连接查询在水平方向扩展列：INNER JOIN 取匹配行，LEFT / RIGHT / FULL JOIN 保留一侧或两侧全部行；自身连接用同一张表的两个别名表达实体之间的关系。集合运算在垂直方向合并结果：UNION、INTERSECT、EXCEPT。本知识点整合菜鸟教程的 JOIN、内连接、左连接、右连接、全连接与 UNION 章节。',
    points: [
      {
        title: '连接条件、笛卡尔积与表别名',
        detail:
          'FROM A JOIN B ON 条件 把 A、B 两表的行按条件配对。省略连接条件或使用 CROSS JOIN 会得到 m × n 行的笛卡尔积，一般不是业务需要的关联结果。等值连接最常见形式是 A.key = B.key；NATURAL JOIN 自动按同名列配对，USING(col) 指定公共列，二者会隐藏重复列，需要明确控制输出列时仍推荐显式 ON。为表起短别名后，用 别名.列名 消除同名列歧义。',
        syntax: 'SELECT a.col, b.col\nFROM table_a AS a\nJOIN table_b AS b ON a.key = b.key;',
      },
      {
        title: 'INNER JOIN：只保留匹配行',
        detail:
          'INNER JOIN 只输出两侧都满足 ON 条件的行，可以连续书写多次 JOIN 关联三张及以上表。若 A 到 B 的关联键不唯一，一条 A 行会匹配多条 B 行，结果行数增加，聚合前要确认实体关系的基数（一对一、一对多或多对多）。SQLite 中的 JOIN 默认就是 INNER JOIN。',
        syntax: 'SELECT s.name, c.course_name\nFROM students AS s\nJOIN enrollments AS e ON s.id = e.student_id\nJOIN courses AS c ON c.course_id = e.course_id;',
      },
      {
        title: 'LEFT JOIN 与 RIGHT JOIN：保留一侧',
        detail:
          'LEFT [OUTER] JOIN 保留左表全部行，右表无匹配时右表列补 NULL；RIGHT [OUTER] JOIN 对称地保留右表全部行。ON 决定两表怎样配对，WHERE 在连接结果产生之后过滤行。若对 LEFT JOIN 的右表列写 WHERE b.id IS NULL 可求“左表有、右表无”的差集；若写 b.status = 某值，会同时剔除右表缺失行，效果上退化为内连接。SQLite 从 3.39 起支持 RIGHT JOIN，本项目的 3.54.1 可直接运行。',
        syntax: 'SELECT a.*, b.*\nFROM table_a AS a\nLEFT JOIN table_b AS b ON a.key = b.key;',
      },
      {
        title: 'FULL OUTER JOIN：保留两侧',
        detail:
          'FULL OUTER JOIN 合并 LEFT JOIN 与 RIGHT JOIN 的结果，两侧未匹配的行都保留，另一侧缺失列填 NULL。SQLite 3.39 及以上支持该写法；MySQL 不直接支持，可用 LEFT JOIN 与 RIGHT JOIN 结果再做 UNION 模拟。菜鸟教程同时列出 CROSS JOIN 与 SELF JOIN 等七类连接，其中自身连接并非新的关键字，而是同一张表取两个别名的普通连接。',
        syntax: 'SELECT a.col, b.col\nFROM table_a AS a\nFULL OUTER JOIN table_b AS b ON a.key = b.key;',
      },
      {
        title: '自身连接与连接后聚合',
        detail:
          '自身连接用于同一实体集内部的关系，例如 employees 表中员工与上级都存放在同一张表，需要写 FROM employees AS e LEFT JOIN employees AS m ON e.manager_id = m.id，两个别名代表两种角色。连接后可以 GROUP BY 聚合，但 LEFT JOIN 后统计右表匹配数要用 COUNT(右表主键列)，因为 COUNT(*) 会把补 NULL 的占位行也算作一行。',
        syntax: 'SELECT e.name AS employee, m.name AS manager\nFROM employees AS e\nLEFT JOIN employees AS m ON e.manager_id = m.id;',
      },
      {
        title: 'UNION、UNION ALL、INTERSECT 与 EXCEPT',
        detail:
          'UNION 把两个 SELECT 的结果纵向合并并消除重复行，UNION ALL 保留所有行且开销更小。参与合并的查询必须有相同列数，对应列类型兼容；结果列名取自第一个 SELECT。UNION 默认按整行去重，NULL 与 NULL 视为重复。SQL 标准的 INTERSECT 返回交集、EXCEPT 返回差集，SQLite 同样支持，去重规则与 UNION 一致。排序与 LIMIT 写在最后一个 SELECT 之后，作用于整个合并结果。',
        syntax: 'SELECT city FROM students WHERE city IS NOT NULL\nUNION\nSELECT city FROM students WHERE score >= 90\nORDER BY city;',
      },
    ],
    keywords: [
      'JOIN',
      'INNER JOIN',
      'LEFT JOIN',
      'RIGHT JOIN',
      'FULL OUTER JOIN',
      'OUTER JOIN',
      'CROSS JOIN',
      'SELF JOIN',
      'NATURAL JOIN',
      'ON',
      'USING',
      '连接',
      '多表',
      '表别名',
      '笛卡尔积',
      '自身连接',
      'UNION',
      'UNION ALL',
      'INTERSECT',
      'EXCEPT',
      '集合运算',
    ],
    examples: [
      {
        title: '三表内连接：学生选了什么课',
        sql: "SELECT s.name AS student_name, c.course_name\nFROM students AS s\nJOIN enrollments AS e ON s.id = e.student_id\nJOIN courses AS c ON c.course_id = e.course_id\nWHERE e.course_id = 'C01'\nORDER BY s.id;",
        note: 'students 提供姓名，enrollments 提供选课关系，courses 提供课程名称；只返回在 C01 有选课记录的学生。',
      },
      {
        title: 'LEFT JOIN 后聚合并统计 0 条',
        sql: 'SELECT c.course_id,\n       c.course_name,\n       COUNT(e.student_id) AS enrolled\nFROM courses AS c\nLEFT JOIN enrollments AS e ON c.course_id = e.course_id\nGROUP BY c.course_id, c.course_name\nORDER BY c.course_id;',
        note: 'C01、C02 各有 5 人选课；C03、C04、C05 没有选课记录仍保留，count(e.student_id) 为 0。若写 COUNT(*) 会把这些课程误计为 1。',
      },
      {
        title: 'RIGHT JOIN 保留右表全部课程',
        sql: "SELECT c.course_id, c.course_name, e.student_id\nFROM enrollments AS e\nRIGHT JOIN courses AS c ON c.course_id = e.course_id\nWHERE c.course_id IN ('C02', 'C03')\nORDER BY c.course_id, e.student_id;",
        note: '右表 courses 的 C02 有 5 条匹配；C03 没有选课记录，student_id 以 NULL 补齐，这一行正是右外连接保留的未匹配记录。',
      },
      {
        title: 'FULL OUTER JOIN：两侧都保留',
        sql: 'SELECT c.course_id, c.course_name, e.student_id\nFROM courses AS c\nFULL OUTER JOIN enrollments AS e ON c.course_id = e.course_id\nWHERE c.course_id IN (\'C02\', \'C03\')\nORDER BY c.course_id, e.student_id;',
        note: 'C02 的 5 条选课行正常匹配，C03 作为未匹配的左表行保留且 student_id 为 NULL。本例没有“只在右表存在”的选课记录，同样结果用 LEFT JOIN 也可得到。',
      },
      {
        title: '自身连接：员工与直属上级',
        sql: "SELECT e.name AS employee,\n       COALESCE(m.name, '无直属上级') AS manager\nFROM employees AS e\nLEFT JOIN employees AS m ON e.manager_id = m.id\nORDER BY e.id;",
        note: 'e 表示员工、m 表示上级，两次引用 employees 必须使用不同别名。陈明与周涛的 manager_id 为空，左连接保留两人并由 COALESCE 显示缺省文字。',
      },
      {
        title: 'UNION 去重与 UNION ALL 保留重复',
        sql: "SELECT city AS city_name\nFROM students\nWHERE city IN ('北京', '上海')\nUNION\nSELECT city\nFROM students\nWHERE city = '北京'\nORDER BY city_name;",
        note: '第一个查询返回 6 行（北京 3、上海 3），第二个查询再贡献 1 行北京；UNION 去掉重复后只剩北京、上海两行。将 UNION 换成 UNION ALL 会返回 7 行，且列名仍取自第一个 SELECT 的 city_name。',
      },
    ],
    commonMistakes: [
      {
        mistake: '写 FROM students JOIN enrollments 却漏写 ON，结果行数远大于预期。',
        fix: '每个 JOIN 都检查连接条件，如 ON s.id = e.student_id；只有需要笛卡尔积时才使用 CROSS JOIN。',
      },
      {
        mistake: '把 LEFT JOIN 右表的过滤条件写在 WHERE，例如 WHERE e.course_id IS NULL 之外再加 e.course_id = 某值。',
        fix: '需要保留左表未匹配行时，把右表的匹配条件放进 ON；若确实要过滤掉 NULL 行，说明业务上需要的是内连接或后续过滤，应明确选择。',
      },
      {
        mistake: '多表都有同名列时直接写 SELECT name 或 WHERE course_id = ...，导致歧义或取错列。',
        fix: '为每张表起有意义别名，并在所有列前加限定名，如 s.name、c.course_id。',
      },
      {
        mistake: 'LEFT JOIN 后用 COUNT(*) 统计右表记录数，把没有匹配的课程计成 1。',
        fix: '使用 COUNT(e.student_id) 或 COUNT(e.course_id)，只统计右表实际存在的非空值。',
      },
      {
        mistake: '用 UNION 合并列数不同的查询，或以为 UNION 会保留重复行。',
        fix: '对齐两个查询的列数和兼容类型；默认 UNION 去重，需要保留下重复行时显式使用 UNION ALL。',
      },
    ],
    source:
      '教材依据：《数据库系统概论（第 5 版）》第 3 章 连接查询、自身连接与集合查询。参考菜鸟教程 SQL 连接(JOIN)、INNER JOIN、LEFT JOIN、RIGHT JOIN、FULL JOIN、UNION 章节：https://www.runoob.com/sql/sql-tutorial.html 。示例与 SQLite 版本说明按内置 SQLite 3.54.1 核对。',
  },
]
