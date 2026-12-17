/** @type {import('./index.js').HandbookEntry[]} */
export const BASIC_QUERY_ENTRIES = [
  {
    knowledgePoint: '基础查询',
    title: '基础查询：SQL 入门与单表检索',
    textbook: '数据库系统概论 · 第 3 章 SQL 概述、数据查询与 SELECT 基本结构',
    summary:
      'SQL 是面向关系数据库的标准化查询语言，核心操作对象是二维表。基础查询从 SELECT 入手：确定数据来源表、选择需要的列，再用 DISTINCT 去重、用别名改善结果表头，并在列表达式中完成计算和函数变换。本知识点对应菜鸟教程的 SQL 简介、语法、SELECT、DISTINCT、别名与常用内置函数。',
    points: [
      {
        title: 'SQL、数据库与表',
        detail:
          '关系数据库管理系统（RDBMS）用表组织数据，表由列（属性）和行（元组）组成。SQL 是声明式语言：写清楚“要什么”，由数据库决定“怎么取”。按用途可分为数据定义、数据查询、数据操纵和数据控制；本项目用 SQLite 运行教材中的查询与修改语句，其他数据库常带各自方言。',
      },
      {
        title: 'SQL 语句的书写规则',
        detail:
          '关键字和未加引号的标识符通常不区分大小写，字符串常量用单引号包裹；一条语句以分号结束，便于连续执行多条语句。SQLite 还支持双引号标识符、方括号标识符以及 -- 和 /* */ 注释。初学阶段统一使用英文标点、关键字大写，可以避免中文分号、引号导致的语法错误。',
        syntax: 'SELECT column_name\nFROM table_name;',
      },
      {
        title: 'SELECT 与投影',
        detail:
          'SELECT 后面是结果列清单（投影），FROM 后面是数据来源表。星号 * 表示按建表顺序取全部列，适合课堂探查；工程代码应显式列出列名，这样结果结构稳定，也能减少多余的数据传输。SELECT 后只保留列名或常量表达式并省略 FROM 时，数据库会按一行常量表达式计算结果。',
        syntax: 'SELECT [DISTINCT] column_list\nFROM table_name;',
      },
      {
        title: 'DISTINCT 消除重复行',
        detail:
          'DISTINCT 作用于 SELECT 的整个列清单，而不是只作用于紧邻的第一列。单列去重时，NULL 会被视为一个独立取值；多列去重按整行组合判断。去重通常发生在 WHERE 过滤之后、ORDER BY 排序之前。',
        syntax: 'SELECT DISTINCT column_name\nFROM table_name;',
      },
      {
        title: '列别名与计算表达式',
        detail:
          'AS 可以为列或表达式命名，结果表头会使用别名；AS 在 SQLite 中可省略，但显式书写更清晰。算术运算 +、-、*、/ 可用于数值列，字符串连接在 SQLite 中使用 ||；任何表达式只要含 NULL 参与运算，结果通常也是 NULL。SELECT 中的表达式只生成新列，不会改动基表。',
        syntax: 'SELECT name AS student_name, age + 10 AS next_age\nFROM students;',
      },
      {
        title: '标量函数：字符串、数值与日期',
        detail:
          '标量函数对一行输入返回一个值，可写在 SELECT、WHERE 中。菜鸟教程以 UCASE、LCASE、MID、LEN、ROUND、NOW、FORMAT 为例，这些名称多来自 MySQL 或 SQL Server；SQLite 对应 UPPER、LOWER、SUBSTR、LENGTH、ROUND、datetime、printf/strftime。函数作用在结果集上，不会改写存储的数据；日期文本推荐统一为 YYYY-MM-DD 格式。',
        syntax: "SELECT UPPER('sql') AS upper_text, LENGTH('数据库') AS len;\nSELECT ROUND(88.555, 2) AS rounded;\nSELECT date('now') AS today, datetime('now') AS utc_now;\nSELECT printf('%.2f', 88.5) AS score_text;",
      },
    ],
    keywords: [
      'SELECT',
      'FROM',
      'DISTINCT',
      'AS',
      '别名',
      '表达式',
      '星号',
      '投影',
      'RDBMS',
      'SQL语法',
      'UPPER',
      'LOWER',
      'UCASE',
      'LCASE',
      'SUBSTR',
      'MID',
      'LENGTH',
      'LEN',
      'ROUND',
      'NOW',
      'datetime',
      'FORMAT',
      'printf',
      'strftime',
      '标量函数',
    ],
    examples: [
      {
        title: '查询全部列',
        sql: 'SELECT * FROM students;',
        note: '返回 students 表的 10 行 6 列，列顺序与 CREATE TABLE 一致。',
      },
      {
        title: 'DISTINCT 去重',
        sql: 'SELECT DISTINCT city AS 城市\nFROM students\nORDER BY city IS NULL, city;',
        note: '城市取值共 5 种：北京、上海、广州、深圳和 NULL。单列 DISTINCT 会把 NULL 保留为一个取值；ORDER BY 让 NULL 排到最后。',
      },
      {
        title: '别名、算术表达式与 NULL 传播',
        sql: 'SELECT name AS 姓名, city AS 城市, age + 10 AS next_age, score + 5 AS next_score\nFROM students\nORDER BY id;',
        note: 'id 为 5 的陈静 city 为空，id 为 8 的赵磊 score 为空，别名列随之显示 NULL；age 与 score 的原值没有改变。',
      },
      {
        title: '字符串、数值、日期与格式化函数',
        sql: "SELECT LOWER(course_id) AS lower_code,\n       UPPER('sql quest') AS upper_text,\n       SUBSTR(course_name, 1, 2) AS name_prefix,\n       LENGTH(course_name) AS name_length,\n       ROUND(credit / 3.0, 2) AS credit_ratio,\n       printf('%.2f', credit) AS credit_text\nFROM courses\nWHERE course_id = 'C01';",
        note: 'SUBSTR 的位置从 1 开始。credit / 3.0 保留小数运算，ROUND 与 printf 分别得到数值和文本形式。',
      },
      {
        title: 'SQLite 的当前日期时间',
        sql: "SELECT date('now') AS today,\n       time('now') AS utc_time,\n       datetime('now') AS utc_datetime,\n       strftime('%Y', 'now') AS year_part;",
        note: "SQLite 没有 NOW() 函数，now 参数表示当前的 UTC 时间；需要本地时间时使用 datetime('now', 'localtime')。",
      },
    ],
    commonMistakes: [
      {
        mistake: '在 SELECT 列表中漏写逗号，例如 SELECT name age FROM students。',
        fix: '结果只会出现 name 一列，age 被当成 name 的别名。逐列检查逗号；需要别名时显式写 AS。',
      },
      {
        mistake: '把 SELECT DISTINCT city, name 当作“只对 city 去重”。',
        fix: 'DISTINCT 作用于整组列，只有 city 与 name 的组合相同时才合并。需要单列去重时只选那一列，或使用 GROUP BY。',
      },
      {
        mistake: '照搬 MySQL 或 SQL Server 的函数名，如 UCASE、MID、LEN、NOW()、FORMAT()。',
        fix: "在项目使用的 SQLite 中改写为 UPPER、SUBSTR、LENGTH、datetime('now') 与 printf。",
      },
      {
        mistake: '对空值列做算术后，把 NULL 当作 0 参与统计或显示。',
        fix: '表达式会传播 NULL；需要缺省值时先用 IFNULL 或 COALESCE 显式替换。',
      },
    ],
    source:
      '教材依据：《数据库系统概论（第 5 版）》第 3 章 SQL 概述与 SELECT 语句。参考菜鸟教程 SQL 教程、SQL 语法、SELECT、DISTINCT、别名、SQL 函数及字符串/数值/日期函数章节：https://www.runoob.com/sql/sql-tutorial.html 。示例按 SQLite 语法调整。',
  },
]
