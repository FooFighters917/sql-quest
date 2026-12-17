/** @type {import('./index.js').HandbookEntry[]} */
export const FILTER_ENTRIES = [
  {
    knowledgePoint: '条件筛选',
    title: '条件筛选：WHERE、运算符与空值',
    textbook: '数据库系统概论 · 第 3 章 查询条件、谓词与三值逻辑',
    summary:
      'WHERE 决定哪些行进入结果集。教材把它概括为比较运算、逻辑运算、范围谓词、集合谓词、模式匹配和空值谓词六类。掌握 AND / OR 的优先级、BETWEEN 的闭区间、LIKE 的通配符以及 NULL 的三值逻辑，是写出准确查询条件的基础；这些内容对应菜鸟教程的 WHERE、AND & OR、LIKE、通配符、IN、BETWEEN 与 NULL 值章节。',
    points: [
      {
        title: '比较运算与逻辑组合',
        detail:
          'WHERE 对每一行计算条件，只保留结果为真的行。比较运算符包括 =、<>（也可写 !=）、>、>=、<、<=；SQLite 还支持 = 与 == 两种相等写法。NOT 取反，AND 要求两侧都为真，OR 只要一侧为真。优先级为 NOT > AND > OR，混用 AND 与 OR 时用括号明确分组，例如 (A OR B) AND C。',
        syntax: 'SELECT column_list\nFROM table_name\nWHERE condition1 AND condition2;',
      },
      {
        title: '范围谓词 BETWEEN',
        detail:
          'x BETWEEN a AND b 检查 x 是否落在闭区间 [a, b]，包含两个端点，等价于 x >= a AND x <= b。a 必须不大于 b，否则没有数值能满足条件。BETWEEN 可用于数值、文本和 ISO 格式日期字符串，NOT BETWEEN 表示区间之外；若 x 为 NULL，结果为 UNKNOWN。',
        syntax: 'WHERE score BETWEEN 80 AND 90;\nWHERE score NOT BETWEEN 80 AND 90;',
      },
      {
        title: '集合谓词 IN',
        detail:
          'IN (v1, v2, ...) 检查值是否属于给定集合，等价于若干 OR 等值条件，适合列举多个城市或状态。IN 的括号内也可以是一条只返回一列的查询，这属于子查询的用法。NOT IN 在集合含有 NULL 时会产生三值逻辑陷阱，遇到可能为空的值时优先使用 NOT EXISTS。',
        syntax: "WHERE city IN ('北京', '上海', '广州');\nWHERE city NOT IN ('深圳');",
      },
      {
        title: '模式匹配 LIKE 与通配符',
        detail:
          'LIKE 用于文本模式匹配：% 代表任意长度（含零个字符）的字符串，_ 代表恰好一个字符；NOT LIKE 取反。需要匹配字面上的 % 或 _ 时使用 ESCAPE 指定转义字符，如 LIKE \'100!%\' ESCAPE \'!\'。菜鸟教程列出的 [charlist] 方括号通配符属于 SQL Server / Access 方言，SQLite 的 LIKE 只识别 % 和 _，把它当作普通字符；SQLite 的 GLOB 则使用 *、? 和方括号。',
        syntax: "WHERE name LIKE '张%';\nWHERE name LIKE '_磊';\nWHERE course_id GLOB 'C0[12]';",
      },
      {
        title: 'NULL 与 IS NULL',
        detail:
          'NULL 表示缺失或未知的数据，与数字 0、空字符串都不等价。NULL 参与 =、<>、< 等比较以及它们与 NULL 的比较，结果都是 UNKNOWN，而不是 FALSE；WHERE 只接受 TRUE。因此判断空值必须写 IS NULL / IS NOT NULL（SQLite 也支持 ISNULL / NOTNULL 后缀形式）。',
        syntax: 'WHERE city IS NULL;\nWHERE score IS NOT NULL;',
      },
      {
        title: '空值函数：把 NULL 转成可用值',
        detail:
          'IFNULL(x, y) 在 x 为 NULL 时返回 y，否则返回 x，常用于数值计算前补 0。COALESCE(x, y, z, ...) 返回参数列表中第一个非 NULL 值，可处理多级缺省。NULLIF(a, b) 在 a 与 b 相等时返回 NULL，否则返回 a。菜鸟教程中的 ISNULL 与 NVL 分别是 SQL Server 和 Oracle 的写法，在 SQLite 中统一用 IFNULL、COALESCE 或 NULLIF。',
        syntax: "SELECT name, IFNULL(city, '未填写') AS city FROM students;\nSELECT name, COALESCE(score, 0) AS score FROM students;",
      },
    ],
    keywords: [
      'WHERE',
      'AND',
      'OR',
      'NOT',
      '运算符',
      '优先级',
      'BETWEEN',
      'NOT BETWEEN',
      'IN',
      'NOT IN',
      'LIKE',
      'NOT LIKE',
      '%',
      '_',
      'ESCAPE',
      '通配符',
      'GLOB',
      'IS NULL',
      'IS NOT NULL',
      'NULL',
      '空值',
      'IFNULL',
      'COALESCE',
      'NULLIF',
      'ISNULL',
      'NVL',
      '三值逻辑',
    ],
    examples: [
      {
        title: '多条件与括号分组',
        sql: "SELECT name, city, score\nFROM students\nWHERE (city = '北京' OR city = '上海') AND score >= 85\nORDER BY score DESC;",
        note: '先锁定北京或上海，再要求分数不低于 85；括号改变默认的 AND 优先结合。',
      },
      {
        title: 'IN 与 BETWEEN 组合',
        sql: "SELECT name, city, score\nFROM students\nWHERE city IN ('北京', '上海')\n  AND score BETWEEN 80 AND 90\nORDER BY score, id;",
        note: '80 与 90 两个端点都包含在内。若分数线为 NULL，两个比较都得到 UNKNOWN，该行被过滤。',
      },
      {
        title: 'LIKE 的前缀与单字符匹配',
        sql: "SELECT name, city\nFROM students\nWHERE name LIKE '张%' OR name LIKE '_磊'\nORDER BY id;",
        note: '% 匹配零个或多个字符，所以张% 命中张伟、张敏；_ 恰好匹配一个字符，_磊 命中赵磊。',
      },
      {
        title: '空值判断与 IFNULL / COALESCE',
        sql: "SELECT name,\n       IFNULL(city, '未填写') AS city_display,\n       COALESCE(score, 0) AS score_display\nFROM students\nWHERE city IS NULL OR score IS NULL\nORDER BY id;",
        note: '只保留有缺失字段的学生。陈静与周洁的城市显示为“未填写”，赵磊的分数显示为 0，原始 NULL 没有被改写到基表。',
      },
      {
        title: 'SQLite 的 GLOB 通配符',
        sql: "SELECT course_id, course_name\nFROM courses\nWHERE course_id GLOB 'C0[12]'\nORDER BY course_id;",
        note: 'GLOB 区分大小写，* 匹配任意字符、? 匹配单个字符、[C0] 形式匹配集合中的字符；本例返回 C01 与 C02。',
      },
    ],
    commonMistakes: [
      {
        mistake: '写 city = NULL 或 city <> NULL 判断空值，结果始终查不到行。',
        fix: '空值判断使用 IS NULL 或 IS NOT NULL；需要把空值替换成显示值时使用 IFNULL 或 COALESCE。',
      },
      {
        mistake: '把 NOT IN 用在一列可能含 NULL 的子查询结果上，导致整条查询返回空集。',
        fix: '在子查询中加 WHERE column IS NOT NULL，或改写为 NOT EXISTS 相关子查询。',
      },
      {
        mistake: '在 SQLite 的 LIKE 中照搬 SQL Server 的 [abc] 或 [!abc] 方括号通配符。',
        fix: 'LIKE 只使用 % 与 _；方括号字符集匹配改用 GLOB，例如 course_id GLOB \'C0[12]\'。',
      },
      {
        mistake: '认为 BETWEEN 只包含左端点，或把范围边界写反。',
        fix: 'BETWEEN 两端都包含，等价于 >= 下界 AND <= 上界；下界应写在 AND 前面且不大于上界。',
      },
      {
        mistake: 'AND 与 OR 混用却不加括号，误以为两个城市条件总是同时生效。',
        fix: '根据语义写成 (A OR B) AND C；可通过真值表或小样本结果验证括号位置。',
      },
    ],
    source:
      '教材依据：《数据库系统概论（第 5 版）》第 3 章 数据查询中 WHERE 条件与谓词。参考菜鸟教程 SQL WHERE、AND & OR、LIKE、通配符、IN、BETWEEN、NULL 值与 NULL 函数章节：https://www.runoob.com/sql/sql-tutorial.html 。示例与方言说明按 SQLite 核对。',
  },
]
