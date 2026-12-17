/** @type {import('./index.js').HandbookEntry[]} */
export const AGGREGATION_ENTRIES = [
  {
    knowledgePoint: '聚合与分组',
    title: '聚合与分组：统计函数、GROUP BY 与 HAVING',
    textbook: '数据库系统概论 · 第 3 章 聚集函数、分组查询与 HAVING 子句',
    summary:
      '聚合函数把一组行压缩成一个统计值，适合做人数、总分、平均分、最高分和最低分。加上 GROUP BY 后，统计对象从整表变成每个分组；HAVING 再对分组结果做筛选。本知识点整合菜鸟教程 SQL 函数、AVG、COUNT、FIRST / LAST、MAX、MIN、SUM、GROUP BY 与 HAVING 章节，并区分 WHERE 与 HAVING 的执行阶段。',
    points: [
      {
        title: '聚合函数与查询阶段',
        detail:
          '常用聚合函数有 AVG、COUNT、MAX、MIN、SUM：输入一列或多行，输出一个汇总值。逻辑处理顺序为 FROM → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT；因此 WHERE 在分组前过滤原始行，聚合函数不可直接出现在 WHERE 中，分组后的筛选写在 HAVING。',
        syntax: 'SELECT aggregate_function(column_name) AS stat\nFROM table_name\nWHERE condition;',
      },
      {
        title: 'COUNT 的三种形式',
        detail:
          'COUNT(*) 统计结果行数，包含 NULL 与重复值；COUNT(column) 只统计该列非 NULL 的个数；COUNT(DISTINCT column) 先消除该列重复值，再统计非 NULL 取值个数。AVG、SUM、MAX、MIN 也会忽略 NULL，所以统计有效成绩平均分时，分母是 COUNT(score)，不是总行数。',
        syntax: 'SELECT COUNT(*) AS rows_all,\n       COUNT(score) AS rows_with_score,\n       COUNT(DISTINCT city) AS city_kinds\nFROM students;',
      },
      {
        title: 'AVG、SUM、MAX 与 MIN',
        detail:
          'AVG(column) 返回数值列非空值的平均值，SUM(column) 返回非空值总和；没有非空输入时这两者返回 NULL，而 COUNT 返回 0。MAX 与 MIN 返回非空值中的最大、最小值，可用于数值，也可用于按排序规则比较的文本。它们各自独立计算，一条 SELECT 中可并列多个聚合表达式并用别名区分。',
        syntax: 'SELECT AVG(score) AS avg_score,\n       SUM(score) AS total_score,\n       MAX(score) AS max_score,\n       MIN(score) AS min_score\nFROM students;',
      },
      {
        title: 'FIRST 与 LAST 的 SQLite 替代写法',
        detail:
          '菜鸟教程的 FIRST()、LAST() 是 Access 等方言的聚合写法，SQLite 与 SQL 标准都没有这两个聚合函数。需要“按某个排序键的第一行 / 最后一行”时，用 ORDER BY 指定次序再搭配 LIMIT 1；若要返回整行多个列，更适合直接查询整行。顺序必须由业务排序键决定，不应依赖数据写入或存储的物理次序。',
        syntax: 'SELECT id, name, score\nFROM students\nWHERE score IS NOT NULL\nORDER BY score DESC, id ASC\nLIMIT 1;',
      },
      {
        title: 'GROUP BY 把行划分为组',
        detail:
          'GROUP BY 按一个或多个列的值分组，每个不同取值或取值组合产生一行结果。标准 SQL 要求 SELECT 列表只出现分组列和聚合表达式；SQLite 虽允许直接选取未分组列，但该列取哪一行的值并无业务保证，编写教材式查询时不要依赖这一宽松行为。分组后 NULL 会归为同一个组。',
        syntax: 'SELECT city, COUNT(*) AS student_count\nFROM students\nGROUP BY city;',
      },
      {
        title: 'HAVING 对分组结果过滤',
        detail:
          'HAVING 在分组和聚合之后执行，条件中通常包含 COUNT、SUM、AVG 等聚合函数，也可以引用分组列。WHERE 先剔除不需要参与分组的原始行，HAVING 再剔除不满足条件的整组，两者顺序不同、作用对象也不同。分组列上的普通条件优先放 WHERE，聚合条件放 HAVING，这样语义更清楚也更便于优化。',
        syntax: 'SELECT city, COUNT(*) AS total\nFROM students\nWHERE city IS NOT NULL\nGROUP BY city\nHAVING COUNT(*) >= 2;',
      },
    ],
    keywords: [
      '聚合函数',
      'AVG',
      'COUNT',
      'COUNT(*)',
      'COUNT(DISTINCT)',
      'SUM',
      'MAX',
      'MIN',
      'FIRST',
      'LAST',
      'GROUP BY',
      'HAVING',
      '分组',
      '统计',
      'NULL 聚合',
      '执行顺序',
    ],
    examples: [
      {
        title: 'COUNT 三种计数口径',
        sql: 'SELECT COUNT(*) AS all_rows,\n       COUNT(score) AS scored_rows,\n       COUNT(DISTINCT city) AS city_kinds\nFROM students;',
        note: 'students 共 10 行，其中赵磊的 score 为 NULL，所以有效成绩为 9 条；不同非空城市为北京、上海、广州、深圳共 4 个。',
      },
      {
        title: '多指标聚合与空值忽略',
        sql: 'SELECT COUNT(*) AS total_rows,\n       COUNT(score) AS scored_rows,\n       ROUND(AVG(score), 2) AS avg_score,\n       MAX(score) AS max_score,\n       MIN(score) AS min_score,\n       SUM(score) AS total_score\nFROM students;',
        note: '总行数为 10，但平均分与总分都按 9 个非空成绩计算；ROUND 只影响显示的小数位数，不会改动存储数据。',
      },
      {
        title: 'GROUP BY 分组统计',
        sql: 'SELECT city,\n       COUNT(*) AS student_count,\n       ROUND(AVG(score), 1) AS avg_score\nFROM students\nGROUP BY city\nORDER BY city IS NULL, city;',
        note: '每个城市一行，NULL 城市单独形成一组；该组包含陈静与周洁两人，空城市并不等于空组。',
      },
      {
        title: 'WHERE 先筛行，HAVING 再筛组',
        sql: 'SELECT city, COUNT(*) AS total\nFROM students\nWHERE city IS NOT NULL\nGROUP BY city\nHAVING COUNT(*) >= 2\nORDER BY total DESC, city;',
        note: 'WHERE 先排除城市为 NULL 的原始行，再按城市分组；HAVING 只留下人数不少于 2 的组，北京与上海各 3 人入选。',
      },
      {
        title: '用 ORDER BY + LIMIT 取首尾记录',
        sql: 'SELECT name, score, city\nFROM students\nWHERE score IS NOT NULL\nORDER BY score DESC, id ASC\nLIMIT 1;\n\nSELECT name, score, city\nFROM students\nWHERE score IS NOT NULL\nORDER BY score ASC, id ASC\nLIMIT 1;',
        note: '第一条返回最高分学生张敏（95），第二条返回最低分学生吴昊（67）；两个结果都来自显式排序后的第一行。',
      },
    ],
    commonMistakes: [
      {
        mistake: '把聚合条件写进 WHERE，例如 WHERE COUNT(*) > 1。',
        fix: '原始行过滤写在 WHERE，分组后的聚合条件写在 GROUP BY 后面的 HAVING 中。',
      },
      {
        mistake: '用 AVG(score) 时默认分母是全班人数，把空成绩也算了进去。',
        fix: 'AVG 自动忽略 NULL，分母是非空值个数；需要同时展示时另写 COUNT(score) 或 COUNT(*)。',
      },
      {
        mistake: '把 COUNT(*) 与 COUNT(列) 混用，统计非空值或关联匹配数时结果偏大。',
        fix: '统计行数用 COUNT(*)，统计某列有效值用 COUNT(列)，去重计数用 COUNT(DISTINCT 列)。',
      },
      {
        mistake: '在 SQLite 中直接调用 FIRST()、LAST() 或 NOW() 等方言函数。',
        fix: 'SQLite 中改用 ORDER BY ... LIMIT 1 取首尾记录，聚合需求用 MIN、MAX、SUM、AVG、COUNT 表达。',
      },
      {
        mistake: 'GROUP BY 后在 SELECT 中加入既未分组又未聚合的列，例如同时选 name。',
        fix: '只输出分组列与聚合表达式；需要按人统计时把主键 name 等相应列加入 GROUP BY，或先用子查询为分组键。',
      },
    ],
    source:
      '教材依据：《数据库系统概论（第 5 版）》第 3 章 聚集函数、GROUP BY 与 HAVING。参考菜鸟教程 SQL 函数、AVG、COUNT、FIRST、LAST、MAX、MIN、SUM、GROUP BY、HAVING 章节：https://www.runoob.com/sql/sql-tutorial.html 。示例与方言说明按 SQLite 核对。',
  },
]
