/** @type {import('./index.js').HandbookEntry[]} */
export const SORTING_ENTRIES = [
  {
    knowledgePoint: '排序与分页',
    title: '排序与分页：ORDER BY、LIMIT 与 OFFSET',
    textbook: '数据库系统概论 · 第 3 章 查询结果排序；SQL 标准 FETCH 与 SQLite 分页扩展',
    summary:
      '关系表的行本来没有先后顺序，ORDER BY 把查询结果按一个或多个排序键排列，ASC 为升序、DESC 为降序；要取前若干行或实现分页，再在排序之后使用 LIMIT 与 OFFSET。本知识点整合菜鸟教程的 ORDER BY 与 SELECT TOP / LIMIT / ROWNUM 章节，并说明为什么分页必须配合稳定排序。',
    points: [
      {
        title: 'ORDER BY 的单列与多列排序',
        detail:
          'ORDER BY 写在 WHERE 之后、LIMIT 之前。每列可单独指定 ASC 或 DESC，省略方向时默认升序。多列排序按书写顺序逐级比较：第一列相等才看第二列。排序可使用结果列别名，但正式代码中建议直接引用基列或别名并在 SELECT 中清晰列出，避免同名歧义。',
        syntax: 'SELECT column_list\nFROM table_name\nORDER BY column1 [ASC | DESC], column2 [ASC | DESC];',
      },
      {
        title: 'NULL 在排序中的位置',
        detail:
          'SQLite 把 NULL 当作最小值：ASC 升序时 NULL 排在最前，DESC 降序时排到最后。不同 DBMS 对 NULL 的默认位置并不完全一致，做成绩榜单前应先决定空值展示位置。SQLite 中可先按 (column IS NULL) 升序把非空值（0）排在空值（1）之前，再按目标列排序。',
        syntax: 'ORDER BY score IS NULL ASC, score DESC;',
      },
      {
        title: '稳定排序与并列名次',
        detail:
          '若排序键有重复值，数据库没有义务保留并列行的相对顺序。分页查询应追加唯一键作为最后一级排序键，例如 ORDER BY score DESC, id ASC；这样每一行都有确定位置，翻页时不会重复或遗漏。并列名次本身是否相同属于业务规则，可用窗口函数 RANK / DENSE_RANK，基础分页先保证排序键完整。',
        syntax: 'ORDER BY score DESC, id ASC;',
      },
      {
        title: 'LIMIT 取前 N 行',
        detail:
          'LIMIT n 只返回排序后的前 n 行，常在成绩榜、最新记录等场景使用。没有 ORDER BY 的 LIMIT 返回哪几行由存储和查询计划决定，不具备业务语义；对大数据表先排序再截断也比扫描全部列后再取前几行更合适。',
        syntax: 'SELECT name, score\nFROM students\nORDER BY score DESC\nLIMIT 3;',
      },
      {
        title: 'OFFSET 与分页公式',
        detail:
          'LIMIT n OFFSET m 表示先跳过 m 行，再取 n 行。若每页 pageSize 条、页码 page 从 1 开始，则 m = (page - 1) × pageSize。SQLite 也接受 MySQL 风格的 LIMIT m, n（先偏移后条数），初学推荐 LIMIT n OFFSET m，因为语义更直观。OFFSET 很大时数据库仍需扫描前面的行，不应当作无限翻页的高性能方案。',
        syntax: 'SELECT name, score\nFROM students\nORDER BY score DESC, id ASC\nLIMIT 3 OFFSET 3;',
      },
      {
        title: '跨数据库的 TOP、ROWNUM 与 FETCH',
        detail:
          '菜鸟教程的 SELECT TOP 属于 SQL Server / Access，TOP n PERCENT 可按百分比取行；Oracle 12c 之前用 WHERE ROWNUM <= n，12c 起支持 FETCH FIRST n ROWS ONLY；SQLite、MySQL、PostgreSQL 常用 LIMIT。教材也介绍 SQL 标准的 OFFSET m ROWS FETCH NEXT n ROWS ONLY。这些是同一分页需求的方言写法，在项目引擎中统一使用 ORDER BY + LIMIT/OFFSET。',
        syntax: '-- SQL Server / Access\nSELECT TOP 3 name FROM students ORDER BY score DESC;\n-- SQLite / MySQL / PostgreSQL\nSELECT name FROM students ORDER BY score DESC LIMIT 3;\n-- SQL 标准：OFFSET m ROWS FETCH NEXT n ROWS ONLY',
      },
    ],
    keywords: [
      'ORDER BY',
      'ASC',
      'DESC',
      '排序',
      '多列排序',
      'NULL 排序',
      '稳定性',
      'LIMIT',
      'OFFSET',
      '分页',
      'TOP',
      'ROWNUM',
      'FETCH FIRST',
      'OFFSET ROWS FETCH NEXT',
    ],
    examples: [
      {
        title: '按分数降序取前三名',
        sql: 'SELECT name, score\nFROM students\nWHERE score IS NOT NULL\nORDER BY score DESC, id ASC\nLIMIT 3;',
        note: '排除空分数后，按分数从高到低取前三行；id 升序是处理分数并列的稳定次序。',
      },
      {
        title: '多列排序：城市升序、分数降序',
        sql: 'SELECT name, city, score\nFROM students\nWHERE city IS NOT NULL\nORDER BY city ASC, score DESC, id ASC;',
        note: '先按城市分组排列，同一城市内分数高者在前；城市相同时才比较 score。',
      },
      {
        title: '显式把 NULL 排到最后',
        sql: 'SELECT name, city\nFROM students\nORDER BY city IS NULL ASC, city ASC, id ASC;',
        note: 'city IS NULL 对非空城市得 0、对空值得 1，因此陈静与周洁排在有城市的同学之后。',
      },
      {
        title: '取第 2 页：每页 3 条',
        sql: 'SELECT name, score\nFROM students\nWHERE score IS NOT NULL\nORDER BY score DESC, id ASC\nLIMIT 3 OFFSET 3;',
        note: '先跳过前三名，再取接下来的 3 行，即第 4 到第 6 名；OFFSET 3 不是“取第 3 页”。',
      },
    ],
    commonMistakes: [
      {
        mistake: '想按分数从高到低排序，却写成 ORDER BY score ASC。',
        fix: '降序使用 DESC，升序使用 ASC；默认方向是 ASC。',
      },
      {
        mistake: '认为升序时 NULL 默认排在最后。',
        fix: 'SQLite 中 ASC 时 NULL 最前、DESC 时 NULL 最后；需要固定到末尾时显式写 ORDER BY col IS NULL, col。',
      },
      {
        mistake: '分页只按分数排序，分数相同的数据在翻页时次序漂移。',
        fix: '追加唯一且不变的列作为最后的排序键，例如 ... ORDER BY score DESC, id ASC LIMIT n OFFSET m。',
      },
      {
        mistake: '在 SQLite 中直接使用 SELECT TOP 10 或 WHERE ROWNUM <= 10。',
        fix: '项目引擎改写为 ORDER BY ... LIMIT 10；TOP 属于 SQL Server / Access，ROWNUM 属于 Oracle。',
      },
      {
        mistake: '把 LIMIT 3 OFFSET 3 理解成取第 3 页或跳过 3 页。',
        fix: 'OFFSET 的单位是行。第 p 页、每页 n 条时写 LIMIT n OFFSET (p - 1) * n。',
      },
    ],
    source:
      '教材依据：《数据库系统概论（第 5 版）》第 3 章 ORDER BY 子句与 SQL 标准分页语法。参考菜鸟教程 SQL ORDER BY 与 SELECT TOP / LIMIT / ROWNUM 章节：https://www.runoob.com/sql/sql-tutorial.html 。示例用 SQLite 的 LIMIT ... OFFSET ... 验证。',
  },
]
