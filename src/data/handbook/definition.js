/** @type {import('./index.js').HandbookEntry[]} */
export const DEFINITION_ENTRIES = [
  {
    knowledgePoint: '数据定义与修改',
    title: '数据定义与修改：模式对象、完整性与数据维护',
    textbook: '数据库系统概论 · 数据定义、完整性约束、数据更新、事务、视图与数据库安全性',
    summary:
      '数据库应用不仅查询数据，还要用数据定义语言（DDL）创建和演进表、索引、视图等模式对象，用完整性约束守护数据的正确性，再用数据操纵语言（DML）插入、修改和删除数据。本知识点把菜鸟教程中数据类型、CREATE / ALTER / DROP、六类约束、索引、INSERT / UPDATE / DELETE、SELECT INTO 与 INSERT INTO SELECT、视图、自增和 SQL 注入各章整合为一条数据库实施主线，并补充教材要求的事务与数据控制基础。',
    points: [
      {
        title: '数据库、表与数据类型',
        detail:
          '关系数据库把数据存放在表中，建表时必须为每列声明数据类型。通用类型包括字符型 CHAR(n)（定长）、VARCHAR(n)（变长），整数型 SMALLINT / INT / BIGINT，精确数值型 DECIMAL(p, s) / NUMERIC(p, s)，近似数值型 FLOAT / REAL / DOUBLE，日期时间型 DATE / TIME / TIMESTAMP，二进制型 BINARY / VARBINARY / BLOB，以及布尔型 BOOLEAN。菜鸟教程分别给出通用类型与 Access、MySQL、SQL Server 的类型表；SQLite 使用 INTEGER、REAL、TEXT、BLOB、NULL 五种存储类并带类型亲和性，VARCHAR(255) 等声明会被接受，但长度通常不会强制检查，日期也多以 TEXT 保存。本项目用 INTEGER PRIMARY KEY、TEXT、REAL 表达学号、姓名和成绩。创建数据库在 MySQL 等服务器型 DBMS 中用 CREATE DATABASE dbname，SQLite 以单个文件为一个数据库，sql.js 在内存中创建数据库，使用 ATTACH DATABASE 可挂接额外数据库。',
        syntax: "CREATE DATABASE dbname;               -- MySQL、SQL Server 等\nATTACH DATABASE ':memory:' AS demo;   -- SQLite 挂接另一个内存数据库\n\nCREATE TABLE table_name (\n  column_name data_type [column_constraint],\n  ...\n);",
      },
      {
        title: 'ALTER TABLE 与 DROP：演进和撤销模式对象',
        detail:
          'ALTER TABLE 修改已有表结构。SQLite 支持 RENAME TO 重命名表、RENAME COLUMN old TO new 重命名列、ADD COLUMN 增加列、DROP COLUMN 删除列；增删列受主键、唯一约束、索引依赖等限制。MySQL 的 MODIFY / CHANGE、SQL Server 的 ALTER COLUMN 用于修改列定义，SQLite 未提供等价的直接改类型语法，也未提供 ADD CONSTRAINT，复杂变更需重建表并迁移数据。删除对象用 DROP：DROP TABLE 同时移除表结构与数据，DROP VIEW 删除视图定义，DROP INDEX 删除索引；SQLite 的 DROP INDEX 只写索引名，不跟 ON table。菜鸟教程的 TRUNCATE TABLE 用于快速清空行并保留表结构，SQLite 未提供该语句，应使用 DELETE FROM。',
        syntax: 'ALTER TABLE table_name ADD COLUMN new_column data_type;\nALTER TABLE table_name RENAME COLUMN old_name TO new_name;\nALTER TABLE table_name RENAME TO new_table_name;\nDROP TABLE [IF EXISTS] table_name;\nDROP VIEW [IF EXISTS] view_name;\nDROP INDEX [IF EXISTS] index_name;',
      },
      {
        title: 'NOT NULL：非空约束',
        detail:
          'NOT NULL 是列级约束，要求该列在每一行都有确定值。插入时省略该列且没有默认值、或更新时显式赋 NULL，都会被数据库约束检查拦下。NULL 表示未知或缺失，不等于 0、空字符串或空格；业务上必填的姓名、课程名应声明 NOT NULL，而允许暂时缺失的城市、成绩则保持可空。',
        syntax: 'name TEXT NOT NULL;\nscore REAL NULL;',
      },
      {
        title: 'UNIQUE：唯一约束与候选键',
        detail:
          'UNIQUE 规定一列或若干列的组合值在表中不可重复，用于邮箱、课程名、选课（学生, 课程）等候选键。列级写法 UNIQUE 跟在列定义后，多列组合必须用表级 UNIQUE (col1, col2)。同一张表可定义多个 UNIQUE 约束；标准允许唯一列出现 NULL，SQLite 把多个 NULL 视为互不重复，因此“唯一且必填”通常还要加 NOT NULL。数据库会自动为 UNIQUE 建立索引以加速检查与查找。',
        syntax: 'title TEXT NOT NULL UNIQUE;\nUNIQUE (student_id, course_id);',
      },
      {
        title: 'PRIMARY KEY 与 AUTOINCREMENT 自增',
        detail:
          'PRIMARY KEY 实现实体完整性：唯一标识每一行，隐含唯一与非空；一张表只可有一个主键，可由单列或多个列组合，组合主键须写在表级。SQLite 中 INTEGER PRIMARY KEY 是 ROWID 的别名，插入时省略可自动分配整数；再附加 AUTOINCREMENT 可保证新值不复用已删除的最大行号，但必须严格写成 INTEGER PRIMARY KEY AUTOINCREMENT，且只适用于单列整数主键。自增值出现空洞是正常现象。菜鸟教程的自增关键字因方言而异：MySQL 为 AUTO_INCREMENT，SQL Server 为 IDENTITY，Access 为 AUTOINCREMENT。',
        syntax: 'id INTEGER PRIMARY KEY AUTOINCREMENT,  -- SQLite\n-- MySQL: id INT NOT NULL AUTO_INCREMENT PRIMARY KEY\n-- SQL Server: id INT IDENTITY(1,1) PRIMARY KEY',
      },
      {
        title: 'FOREIGN KEY：参照完整性',
        detail:
          '外键是子表中的列或列组合，其取值必须在父表的主键或 UNIQUE 列中存在，或为 NULL。定义方式有列级 REFERENCES parent(col) 和表级 FOREIGN KEY (...) REFERENCES ...。ON DELETE / ON UPDATE 指定父行变更时的动作：CASCADE 级联修改或删除子行，SET NULL 置空，RESTRICT / NO ACTION 阻止破坏引用，SET DEFAULT 取默认值。SQLite 为兼容旧用法默认关闭外键检查，必须在每个连接上执行 PRAGMA foreign_keys = ON; 后才会生效。',
        syntax: 'FOREIGN KEY (student_id) REFERENCES students(id)\n  ON DELETE CASCADE\n  ON UPDATE NO ACTION',
      },
      {
        title: 'CHECK：域完整性检查',
        detail:
          'CHECK 约束为列或整行规定布尔条件，例如成绩在 0 到 100 之间、学分大于 0、结束日期不早于开始日期。条件结果为 FALSE 时插入或更新被阻止；结果为 UNKNOWN（例如参与比较的列为 NULL）时会通过检查，所以允许空值的列若要求条件始终成立，应同时声明 NOT NULL。同一 CHECK 可引用同一行的多个列；标准与 SQLite 的 CHECK 表达式不可包含子查询，引用其他行需用触发器。',
        syntax: 'score REAL CHECK (score BETWEEN 0 AND 100),\nCHECK (end_date >= start_date)',
      },
      {
        title: 'DEFAULT：默认值约束',
        detail:
          'DEFAULT 为列规定缺省值。INSERT 未写出该列，或显式使用 DEFAULT 关键字时采用默认值；显式插入 NULL 不会触发默认值，因为 NULL 是明确提供的值。默认值可以是常量、CURRENT_DATE / CURRENT_TIME / CURRENT_TIMESTAMP 等日期时间表达式，SQLite 还可使用括号表达式。修改已有列的默认值在各数据库方言不同，SQLite 通常需要重建表；给已有表 ADD COLUMN 时可同时声明默认值。',
        syntax: "status TEXT NOT NULL DEFAULT '草稿',\ncreated_at TEXT DEFAULT CURRENT_TIMESTAMP",
      },
      {
        title: 'CREATE INDEX：索引与查询性能',
        detail:
          '索引是数据库为加速查找维护的辅助数据结构，常见实现为 B+ 树。CREATE [UNIQUE] INDEX 索引名 ON 表名 (列1, 列2, ...) 创建单列或复合索引；UNIQUE INDEX 同时具有唯一性约束作用。主键与 UNIQUE 约束会自动建立索引。索引能加快 WHERE 等值查找、连接与排序，但会占用空间并增加每次 INSERT / UPDATE / DELETE 的维护成本，因此只为高频查询条件建索引。复合索引要注意列顺序与最左前缀匹配；可用 EXPLAIN QUERY PLAN 查询计划验证索引是否命中。',
        syntax: 'CREATE INDEX idx_students_city ON students (city);\nCREATE UNIQUE INDEX idx_course_title ON courses (course_name);\nCREATE INDEX idx_scores_term_course ON scores (term, course_id);',
      },
      {
        title: 'INSERT INTO：插入数据',
        detail:
          'INSERT INTO 表名 (列清单) VALUES (值清单) 向表中追加一行；省略列清单时必须按建表顺序提供全部列值。可把多组 VALUES 用逗号连接一次插入多行，效率更高。未列出的列取默认值或 NULL，整数主键可交由自增分配。值的数量、类型与列清单必须对应，字符串用单引号；主键重复、NOT NULL、CHECK、UNIQUE 或外键冲突都会使该语句报错。',
        syntax: "INSERT INTO courses (course_id, course_name, credit, teacher, department)\nVALUES ('C06', '数据库设计', 2, '示例教师', '计算机学院');\n\nINSERT INTO students (id, name) VALUES (11, '示例同学'), (12, '另一个示例');",
      },
      {
        title: 'INSERT INTO SELECT 与 CREATE TABLE AS SELECT',
        detail:
          'INSERT INTO 目标表 (列清单) SELECT ... 把查询结果追加到已存在的目标表，常用于备份、归档、批量生成派生数据。目标列与查询列的数量、顺序和类型应匹配，目标表原有行不受影响，查询可直接从源表或其子集取值。菜鸟教程另列的 SELECT ... INTO 新表 FROM ... 会在 SQL Server、Access 等数据库里直接创建新表，MySQL 与 SQLite 未提供这种写法；SQLite 用 CREATE TABLE 新表 AS SELECT ... 同时复制结构与数据，也可先手动 CREATE TABLE 再用 INSERT INTO SELECT。',
        syntax: 'INSERT INTO archive_scores (id, student_id, course_id, score)\nSELECT id, student_id, course_id, score\nFROM scores WHERE term = \'2024-1\';\n\nCREATE TABLE archive_students AS\nSELECT id, name, city FROM students WHERE city = \'北京\';',
      },
      {
        title: 'UPDATE：更新数据',
        detail:
          'UPDATE 表名 SET 列1 = 表达式1, 列2 = 表达式2 WHERE 条件 修改满足条件的行；多个赋值之间用逗号分隔。省略 WHERE 会更新全表每一行。赋值表达式通常基于该行更新前的旧值计算，可写 score = score + 5，也可在 WHERE 中嵌入子查询指定目标。修改主键或外键列前要评估参照完整性影响。动手前先用相同 WHERE 写 SELECT 核对范围，必要时放进事务，确认无误再 COMMIT。',
        syntax: "UPDATE students\nSET score = score + 5, city = '北京'\nWHERE id = 4;",
      },
      {
        title: 'DELETE：删除数据',
        detail:
          'DELETE FROM 表名 WHERE 条件 删除满足条件的行，保留表结构；省略 WHERE 会清空表内全部数据。删除是行级操作，受外键 ON DELETE 动作影响，也会触发相应触发器和检查事务日志。菜鸟教程提醒 DELETE 与 DROP 不同：前者删数据，后者删整个表对象。其他数据库的 TRUNCATE TABLE 快速清表，SQLite 用 DELETE FROM 表名 完成。误删后的恢复依赖事务回滚或备份，因此执行前同样先预览影响行。',
        syntax: 'DELETE FROM scores\nWHERE course_id = \'C04\' AND score < 60;',
      },
      {
        title: '事务：一组操作的原子提交',
        detail:
          '事务是一组不可分割的数据库操作，教材强调 ACID：原子性（全部成功或全部撤销）、一致性（约束在前后都成立）、隔离性（并发事务互不干扰）、持久性（提交后结果可靠保存）。SQL 用 BEGIN / START TRANSACTION 开始事务，COMMIT 提交全部更改，ROLLBACK 撤销事务内所有未提交更改，SAVEPOINT 可设置部分回滚点。SQLite 默认每条语句自动提交，显式事务可把多表转账、批量修订捆绑起来；任何一步出错都可回滚到一致状态。',
        syntax: 'BEGIN TRANSACTION;\nUPDATE demo_accounts SET balance = balance - 50 WHERE id = 1;\nUPDATE demo_accounts SET balance = balance + 50 WHERE id = 2;\nCOMMIT;\n-- 若中间需要撤销全部修改：ROLLBACK;',
      },
      {
        title: '视图：保存的查询与外模式',
        detail:
          '视图是由 CREATE VIEW 视图名 AS SELECT ... 定义的虚表，只保存查询定义，不单独存储一份数据；每次查询视图时数据库按定义访问基表并返回最新结果。视图用于简化复杂查询、隐藏无关或敏感列、提供逻辑数据独立性。SQLite 不支持 CREATE OR REPLACE VIEW，修改定义时先 DROP VIEW IF EXISTS 再重建。视图并非都可更新：单表、无聚合去重等简单视图通常可更新映射到基表，而含 GROUP BY、DISTINCT、聚合、集合运算符的视图常只读，SQLite 可用 INSTEAD OF 触发器自定义可更新行为。',
        syntax: 'CREATE VIEW view_name AS\nSELECT column_list FROM table_name WHERE condition;\n\nDROP VIEW IF EXISTS view_name;\nCREATE VIEW view_name AS SELECT ...;',
      },
      {
        title: 'SQL 注入防范与数据控制概览',
        detail:
          '菜鸟教程的 SQL 注入章节揭示：当应用把用户输入直接拼接进 SQL 文本，输入里的引号、注释符、OR 恒真条件或 UNION 会改变原语句结构，造成绕过验证或数据泄露。首要防线是参数化查询：SQL 语句用占位符，输入作为绑定参数传入，使数据库始终把输入当数据而非代码；同时采用输入校验、最小权限、尽量少返回错误细节。教材的数据控制通过 GRANT 授予权限、REVOKE 收回权限来限制用户对表、视图的操作；SQLite 未提供 GRANT / REVOKE，依靠数据库文件权限与连接范围控制。本项目是本地合成数据的单用户练习环境，编辑器里的 SQL 只在本机 Worker 中执行；编写真实后端时仍应坚持参数绑定。',
        syntax: '-- 数据控制（标准 SQL / MySQL / PostgreSQL，SQLite 未提供）\nGRANT SELECT ON students TO analyst;\nREVOKE UPDATE ON students FROM analyst;\n\n-- 参数化查询：由宿主语言绑定参数，SQL 文本与输入分离\nSELECT id, name FROM students WHERE id = ?;',
      },
    ],
    keywords: [
      'CREATE TABLE',
      'ALTER TABLE',
      'DROP TABLE',
      'DROP VIEW',
      'DROP INDEX',
      'TRUNCATE',
      '数据类型',
      'INTEGER',
      'TEXT',
      'REAL',
      'VARCHAR',
      'DECIMAL',
      'DATE',
      '约束',
      'CONSTRAINT',
      'NOT NULL',
      'UNIQUE',
      'PRIMARY KEY',
      'FOREIGN KEY',
      'REFERENCES',
      'CHECK',
      'DEFAULT',
      'AUTOINCREMENT',
      'AUTO_INCREMENT',
      'IDENTITY',
      '索引',
      'INDEX',
      'EXPLAIN QUERY PLAN',
      'INSERT INTO',
      'INSERT INTO SELECT',
      'SELECT INTO',
      'CREATE TABLE AS',
      'UPDATE',
      'DELETE',
      '事务',
      'TRANSACTION',
      'BEGIN',
      'COMMIT',
      'ROLLBACK',
      'ACID',
      '视图',
      'VIEW',
      'SQL 注入',
      '参数化查询',
      'GRANT',
      'REVOKE',
      'DDL',
      'DML',
      'DCL',
    ],
    examples: [
      {
        title: '建表：主键、非空、唯一、检查、默认值与自增',
        sql: "CREATE TABLE demo_courses (\n  course_pk INTEGER PRIMARY KEY AUTOINCREMENT,\n  title TEXT NOT NULL UNIQUE,\n  credit REAL NOT NULL CHECK (credit BETWEEN 1 AND 6),\n  status TEXT NOT NULL DEFAULT '草稿'\n);\n\nINSERT INTO demo_courses (title, credit) VALUES ('数据库设计', 3);\nINSERT INTO demo_courses (title, credit, status) VALUES ('SQL 实践', 2, '已发布');\nSELECT course_pk, title, credit, status\nFROM demo_courses\nORDER BY course_pk;",
        note: '第一条 INSERT 省略了自增主键和 status，数据库分别填入 1 与默认值“草稿”；第二条显式给出“已发布”。CHECK、UNIQUE、NOT NULL 在建表时同时声明，credit 超出 1 到 6 或 title 重复的插入会被拦下。',
      },
      {
        title: '外键与级联删除',
        sql: "PRAGMA foreign_keys = ON;\n\nINSERT INTO courses (course_id, course_name, credit, teacher, department)\nVALUES ('C06', '数据库设计', 2, '测试教师', '计算机学院');\n\nCREATE TABLE demo_lessons (\n  lesson_id INTEGER PRIMARY KEY,\n  course_id TEXT NOT NULL,\n  FOREIGN KEY (course_id) REFERENCES courses(course_id) ON DELETE CASCADE\n);\n\nINSERT INTO demo_lessons (course_id) VALUES ('C06'), ('C02');\nDELETE FROM courses WHERE course_id = 'C06';\nSELECT lesson_id, course_id FROM demo_lessons ORDER BY lesson_id;",
        note: 'PRAGMA 打开当前连接的外键检查。C06 的课节随父课程删除被级联清理，C02 的课节保留，最终只剩 (2, C02)。删除不存在的父键或插入引用不存在课程的行会被外键约束阻止。',
      },
      {
        title: '索引与表结构维护',
        sql: "CREATE INDEX idx_students_city ON students (city);\nALTER TABLE students ADD COLUMN temp_note TEXT;\nALTER TABLE students RENAME COLUMN temp_note TO memo;\nALTER TABLE students DROP COLUMN memo;\nCREATE TABLE demo_scratch (id INTEGER PRIMARY KEY, note TEXT);\nALTER TABLE demo_scratch RENAME TO demo_archive;\nDROP TABLE demo_archive;\nDROP INDEX idx_students_city;\nSELECT COUNT(*) AS student_rows FROM students;",
        note: '在 students.city 上建立索引后，演示列的添加、改名和删除；临时表 demo_scratch 改名为 demo_archive 后整表删除，最后移除索引。students 的结构与 10 条记录保持完好。',
      },
      {
        title: '批量插入、条件更新与条件删除',
        sql: "CREATE TABLE demo_backup (\n  id INTEGER PRIMARY KEY,\n  name TEXT NOT NULL,\n  score REAL\n);\n\nINSERT INTO demo_backup (id, name, score)\nSELECT id, name, score FROM students WHERE city = '北京';\nUPDATE demo_backup SET score = score + 5 WHERE score < 90;\nDELETE FROM demo_backup WHERE score < 85;\nSELECT id, name, score FROM demo_backup ORDER BY id;",
        note: '先从 students 复制北京学生的编号、姓名、成绩到已建好的备份表，再给 90 分以下者加 5 分：张伟 88→93，李娜 76→81，张敏 95 不变；随后删除低于 85 分的记录，最终留下张伟与张敏。',
      },
      {
        title: '事务内原子转账',
        sql: "CREATE TABLE demo_accounts (\n  id INTEGER PRIMARY KEY,\n  balance INTEGER NOT NULL CHECK (balance >= 0)\n);\nINSERT INTO demo_accounts (id, balance) VALUES (1, 100), (2, 0);\n\nBEGIN TRANSACTION;\nUPDATE demo_accounts SET balance = balance - 50 WHERE id = 1;\nUPDATE demo_accounts SET balance = balance + 50 WHERE id = 2;\nCOMMIT;\nSELECT id, balance FROM demo_accounts ORDER BY id;",
        note: '事务内两条 UPDATE 同时生效，提交后余额为 50 与 50；若执行 ROLLBACK，则回到 100 与 0。余额 CHECK 约束保证任何一步都不会产生负数。',
      },
      {
        title: '创建视图并查询最新汇总',
        sql: "CREATE VIEW v_term_scores AS\nSELECT s.id AS student_id,\n       s.name AS student_name,\n       c.course_name,\n       sc.term,\n       sc.score\nFROM scores AS sc\nJOIN students AS s ON s.id = sc.student_id\nJOIN courses AS c ON c.course_id = sc.course_id\nWHERE sc.term = '2024-1';\n\nSELECT student_name, course_name, score\nFROM v_term_scores\nWHERE score >= 90\nORDER BY score DESC, student_id, course_name;",
        note: '视图封装了三表连接与学期筛选，外层像查询单表一样筛选 90 分及以上记录。视图只保存定义，基表成绩更新后再次查询即可看到新值。',
      },
      {
        title: '在本地数据上理解恒真条件注入',
        sql: "SELECT id, name FROM students WHERE name = '' OR '1' = '1' ORDER BY id;",
        note: '本意是按姓名精确查找，但 OR 1=1 恒为真，结果返回全部学生。这是合成数据上的原理演示；真实应用应使用参数绑定，例如 WHERE name = ?，把用户输入作为值传入而不要拼进 SQL 文本。',
      },
    ],
    commonMistakes: [
      {
        mistake: 'UPDATE 写多个赋值时用 AND 连接，或把筛选条件写进 SET。',
        fix: '多个赋值用逗号：SET score = score + 5, city = 城市值 WHERE 条件；WHERE 决定改哪些行。',
      },
      {
        mistake: 'UPDATE / DELETE 漏写 WHERE，作用到全表所有行。',
        fix: '先用相同 WHERE 写 SELECT 核对目标行，再执行修改；重要批量操作放入事务并保留备份。',
      },
      {
        mistake: '声明了外键却未开启 SQLite 的外键检查，插入无效引用也成功了。',
        fix: '在连接上执行 PRAGMA foreign_keys = ON;，并确认父列为主键或 UNIQUE 列，再验证非法引用确实报错。',
      },
      {
        mistake: '把 CHECK (score BETWEEN 0 AND 100) 当成“成绩必填”，允许 NULL 后插入空成绩仍成功。',
        fix: 'CHECK 只拦截 FALSE，NULL 使条件为 UNKNOWN 而通过；需要必填时同时声明 NOT NULL。',
      },
      {
        mistake: '在 SQLite 中直接照搬 CREATE OR REPLACE VIEW、SELECT ... INTO、TRUNCATE TABLE、ALTER COLUMN 或 DROP INDEX ... ON 表名。',
        fix: 'SQLite 分别使用 DROP VIEW + CREATE VIEW、CREATE TABLE ... AS SELECT、DELETE FROM、重建表，以及不带 ON 的 DROP INDEX。',
      },
      {
        mistake: '认为查询视图得到的是创建时的数据副本，或把聚合视图当作可直接更新的基表。',
        fix: '视图保存定义、查询时实时访问基表；只有简单行列映射视图可直接更新，复杂视图需改为更新基表或定义 INSTEAD OF 触发器。',
      },
      {
        mistake: '把用户输入直接拼进 SQL 字符串来过滤条件，给注入留下入口。',
        fix: '使用参数占位符与绑定参数；同时限制数据库账号权限，输入校验作为补充而不是唯一防线。',
      },
    ],
    source:
      '教材依据：《数据库系统概论（第 5 版）》第 3 章 数据定义、完整性约束、数据更新、视图与数据控制，以及事务相关章节。参考菜鸟教程 SQL 数据类型、CREATE DATABASE、CREATE TABLE、约束各章、CREATE INDEX、DROP、ALTER、Auto Increment、INSERT、UPDATE、DELETE、SELECT INTO、INSERT INTO SELECT、CREATE VIEW、SQL 注入与总结章节：https://www.runoob.com/sql/sql-tutorial.html 。示例按 SQLite 3.54.1 核对。',
  },
]
