# 24 关逐题核验记录

- 生成命令：`npm run test:levels`
- 数据来源：合成教学样例，共 63 条基础记录；students、enrollments、courses、scores、employees 均为虚构数据，不含任何真实个人信息。
- 校验方式：每题在全新 SQLite 数据库中执行参考答案，记录真实结果快照；多种参考答案的结果与修改校验结果必须彼此等价；每题至少配置一条预期失败的回归用例。

## 1. basic_select_01 · 单表全列查询

- 难度：基础（basic）
- 知识点：基础查询
- 任务：查询 students 表中所有学生的全部列，返回全部记录。
- 参考答案：2 条

参考答案：

1. `SELECT * FROM students`
2. `SELECT id, name, gender, age, city, score FROM students`

参考结果：6 列 / 10 行；列名：id、name、gender、age、city、score

```text
id | name | gender | age | city | score
1 | 张伟 | 男 | 21 | 北京 | 88
2 | 王芳 | 女 | 19 | 上海 | 92
3 | 李娜 | 女 | 22 | 北京 | 76
4 | 刘强 | 男 | 20 | 广州 | 85
5 | 陈静 | 女 | 21 | NULL | 90
6 | 杨帆 | 男 | 23 | 上海 | 79.5
7 | 张敏 | 女 | 18 | 北京 | 95
8 | 赵磊 | 男 | 22 | 深圳 | NULL
9 | 周洁 | 女 | 20 | NULL | 84
10 | 吴昊 | 男 | 19 | 上海 | 67
```

## 2. basic_select_02 · 选择指定列

- 难度：基础（basic）
- 知识点：基础查询
- 任务：查询每位学生的姓名（name）和所在城市（city），只返回这两列。
- 参考答案：3 条

参考答案：

1. `SELECT name, city FROM students`
2. `SELECT city, name FROM students`
3. `SELECT s.name AS 姓名, s.city AS 城市 FROM students AS s`

参考结果：2 列 / 10 行；列名：name、city

```text
name | city
张伟 | 北京
王芳 | 上海
李娜 | 北京
刘强 | 广州
陈静 | NULL
杨帆 | 上海
张敏 | 北京
赵磊 | 深圳
周洁 | NULL
吴昊 | 上海
```

## 3. basic_select_03 · 列别名与表达式

- 难度：基础（basic）
- 知识点：基础查询
- 任务：查询每位学生的姓名，以及年龄加 10 年后的数值；第二列的列名必须为 next_age。
- 参考答案：2 条

参考答案：

1. `SELECT name, age + 10 AS next_age FROM students`
2. `SELECT name, age + 10 next_age FROM students`

参考结果：2 列 / 10 行；列名：name、next_age

```text
name | next_age
张伟 | 31
王芳 | 29
李娜 | 32
刘强 | 30
陈静 | 31
杨帆 | 33
张敏 | 28
赵磊 | 32
周洁 | 30
吴昊 | 29
```

## 4. basic_where_01 · 单条件筛选

- 难度：基础（basic）
- 知识点：条件筛选
- 任务：查询选修了课程编号为 C01 的课程的学生姓名。
- 参考答案：3 条

参考答案：

1. `SELECT s.name FROM students AS s JOIN enrollments AS e ON s.id = e.student_id WHERE e.course_id = 'C01'`
2. `SELECT name FROM students WHERE id IN (SELECT student_id FROM enrollments WHERE course_id = 'C01')`
3. `SELECT s.name FROM students AS s WHERE EXISTS (SELECT 1 FROM enrollments AS e WHERE e.student_id = s.id AND e.course_id = 'C01')`

参考结果：1 列 / 5 行；列名：name

```text
name
张伟
李娜
陈静
张敏
周洁
```

## 5. basic_where_02 · 多条件组合筛选

- 难度：基础（basic）
- 知识点：条件筛选
- 任务：查询城市为「北京」且分数不低于 85 分的学生姓名和分数。
- 参考答案：3 条

参考答案：

1. `SELECT name, score FROM students WHERE city = '北京' AND score >= 85`
2. `SELECT name, score FROM students WHERE score >= 85 AND city = '北京'`
3. `SELECT name, score FROM students WHERE city = '北京' AND score BETWEEN 85 AND 100`

参考结果：2 列 / 2 行；列名：name、score

```text
name | score
张伟 | 88
张敏 | 95
```

## 6. basic_where_03 · 模糊匹配与空值判断

- 难度：基础（basic）
- 知识点：条件筛选
- 任务：查询姓「张」的学生，或城市为空的学生的姓名和城市。
- 参考答案：3 条

参考答案：

1. `SELECT name, city FROM students WHERE name LIKE '张%' OR city IS NULL`
2. `SELECT name, city FROM students WHERE city IS NULL OR name GLOB '张*'`
3. `SELECT name, city FROM students WHERE city ISNULL OR name LIKE '张%'`

参考结果：2 列 / 4 行；列名：name、city

```text
name | city
张伟 | 北京
陈静 | NULL
张敏 | 北京
周洁 | NULL
```

## 7. basic_order_01 · 单列排序

- 难度：基础（basic）
- 知识点：排序与分页
- 任务：查询所有学生的姓名和分数，按分数从高到低排序；分数为空的记录排在最后。
- 参考答案：3 条

参考答案：

1. `SELECT name, score FROM students ORDER BY score DESC`
2. `SELECT name, score FROM students ORDER BY 2 DESC`
3. `SELECT s.name, s.score FROM students AS s ORDER BY s.score DESC`

参考结果：2 列 / 10 行；列名：name、score

```text
name | score
张敏 | 95
王芳 | 92
陈静 | 90
张伟 | 88
刘强 | 85
周洁 | 84
杨帆 | 79.5
李娜 | 76
吴昊 | 67
赵磊 | NULL
```

## 8. basic_order_02 · 排序与结果截断

- 难度：基础（basic）
- 知识点：排序与分页
- 任务：查询分数最高的 3 名学生，返回姓名和分数，并从高到低排列。
- 参考答案：2 条

参考答案：

1. `SELECT name, score FROM students ORDER BY score DESC LIMIT 3`
2. `SELECT name, score FROM (SELECT name, score FROM students ORDER BY score DESC) LIMIT 3`

参考结果：2 列 / 3 行；列名：name、score

```text
name | score
张敏 | 95
王芳 | 92
陈静 | 90
```

## 9. advanced_group_01 · 分组后过滤

- 难度：进阶（intermediate）
- 知识点：聚合与分组
- 任务：统计 2024-1 学期各门课程的平均分（保留 2 位小数），只保留平均分高于 82 分的课程。返回 course_id 和 avg_score 两列（列名必须一致），按平均分从高到低排序。
- 参考答案：2 条

参考答案：

1. `SELECT course_id, ROUND(AVG(score), 2) AS avg_score FROM scores WHERE term = '2024-1' GROUP BY course_id HAVING AVG(score) > 82 ORDER BY avg_score DESC`
2. `SELECT course_id, avg_score FROM (SELECT course_id, ROUND(AVG(score), 2) AS avg_score FROM scores WHERE term = '2024-1' GROUP BY course_id) WHERE avg_score > 82 ORDER BY avg_score DESC`

参考结果：2 列 / 2 行；列名：course_id、avg_score

```text
course_id | avg_score
C03 | 85.2
C02 | 82.6
```

## 10. advanced_group_02 · 多指标聚合统计

- 难度：进阶（intermediate）
- 知识点：聚合与分组
- 任务：按课程编号统计 2024-2 学期每门课程的成绩记录数、平均分（保留 2 位小数）、最高分和最低分。返回五列：course_id、score_count、avg_score、max_score、min_score，列名必须与之一致，按 course_id 升序。
- 参考答案：2 条

参考答案：

1. `SELECT course_id, COUNT(*) AS score_count, ROUND(AVG(score), 2) AS avg_score, MAX(score) AS max_score, MIN(score) AS min_score FROM scores WHERE term = '2024-2' GROUP BY course_id ORDER BY course_id`
2. `SELECT course_id, COUNT(score) AS score_count, ROUND(AVG(score), 2) AS avg_score, MAX(score) AS max_score, MIN(score) AS min_score FROM scores WHERE term = '2024-2' GROUP BY course_id ORDER BY course_id`

参考结果：5 列 / 3 行；列名：course_id、score_count、avg_score、max_score、min_score

```text
course_id | score_count | avg_score | max_score | min_score
C01 | 5 | 76.6 | 94 | 60
C02 | 5 | 78.8 | 90 | 55
C03 | 5 | 79.6 | 97 | 62
```

## 11. advanced_group_03 · 分组排序与截取

- 难度：进阶（intermediate）
- 知识点：聚合与分组
- 任务：统计 2024-1 学期每门课程的平均分（保留 2 位小数），按平均分从高到低排序，只返回前 2 门课程。返回 course_id 和 avg_score 两列。
- 参考答案：2 条

参考答案：

1. `SELECT course_id, ROUND(AVG(score), 2) AS avg_score FROM scores WHERE term = '2024-1' GROUP BY course_id ORDER BY avg_score DESC LIMIT 2`
2. `SELECT course_id, ROUND(AVG(score), 2) AS avg_score FROM scores WHERE term = '2024-1' GROUP BY course_id ORDER BY avg_score DESC, course_id ASC LIMIT 2`

参考结果：2 列 / 2 行；列名：course_id、avg_score

```text
course_id | avg_score
C03 | 85.2
C02 | 82.6
```

## 12. advanced_join_01 · 两表内连接

- 难度：进阶（intermediate）
- 知识点：多表连接
- 任务：查询 2024-1 学期每条成绩记录对应的学生姓名、课程编号和成绩。返回 name、course_id、score 三列，按学生编号、课程编号升序排列。
- 参考答案：2 条

参考答案：

1. `SELECT st.name, sc.course_id, sc.score FROM scores AS sc JOIN students AS st ON st.id = sc.student_id WHERE sc.term = '2024-1' ORDER BY sc.student_id, sc.course_id`
2. `SELECT st.name, sc.course_id, sc.score FROM students AS st, scores AS sc WHERE st.id = sc.student_id AND sc.term = '2024-1' ORDER BY sc.student_id, sc.course_id`

参考结果：3 列 / 15 行；列名：name、course_id、score

```text
name | course_id | score
张伟 | C01 | 85
张伟 | C02 | 78
张伟 | C03 | 90
王芳 | C01 | 72
王芳 | C02 | 88
王芳 | C03 | 81
李娜 | C01 | 90
李娜 | C02 | 85
李娜 | C03 | 92
刘强 | C01 | 65
刘强 | C02 | 70
刘强 | C03 | 68
陈静 | C01 | 88
陈静 | C02 | 92
陈静 | C03 | 95
```

## 13. advanced_join_02 · 连接后聚合

- 难度：进阶（intermediate）
- 知识点：多表连接
- 任务：查询每门课程的课程名称和平均分（保留 2 位小数），返回 course_name 和 avg_score 两列（列名必须一致），按平均分从高到低排序；没有成绩记录的课程不显示。
- 参考答案：2 条

参考答案：

1. `SELECT c.course_name, ROUND(AVG(s.score), 2) AS avg_score FROM courses AS c JOIN scores AS s ON s.course_id = c.course_id GROUP BY c.course_id, c.course_name ORDER BY avg_score DESC`
2. `SELECT c.course_name, ROUND(AVG(s.score), 2) AS avg_score FROM scores AS s JOIN courses AS c ON c.course_id = s.course_id GROUP BY c.course_id, c.course_name ORDER BY avg_score DESC`

参考结果：2 列 / 3 行；列名：course_name、avg_score

```text
course_name | avg_score
数据结构 | 82.4
程序设计基础 | 80.7
数据库原理 | 78.3
```

## 14. advanced_join_03 · 左连接保留未匹配行

- 难度：进阶（intermediate）
- 知识点：多表连接
- 任务：查询全部课程的课程编号、课程名称以及该课程的成绩记录数；没有成绩记录的课程计数显示为 0。返回 course_id、course_name、score_count 三列（列名必须一致），按课程编号升序。
- 参考答案：3 条

参考答案：

1. `SELECT c.course_id, c.course_name, COUNT(s.id) AS score_count FROM courses AS c LEFT JOIN scores AS s ON s.course_id = c.course_id GROUP BY c.course_id, c.course_name ORDER BY c.course_id`
2. `SELECT c.course_id, c.course_name, COUNT(s.score) AS score_count FROM courses AS c LEFT JOIN scores AS s ON s.course_id = c.course_id GROUP BY c.course_id, c.course_name ORDER BY c.course_id`
3. `SELECT c.course_id, c.course_name, (SELECT COUNT(*) FROM scores AS s WHERE s.course_id = c.course_id) AS score_count FROM courses AS c ORDER BY c.course_id`

参考结果：3 列 / 5 行；列名：course_id、course_name、score_count

```text
course_id | course_name | score_count
C01 | 数据库原理 | 10
C02 | 程序设计基础 | 10
C03 | 数据结构 | 10
C04 | 计算机网络 | 0
C05 | 人工智能导论 | 0
```

## 15. advanced_subquery_01 · 标量子查询

- 难度：进阶（intermediate）
- 知识点：子查询
- 任务：查询 2024-1 学期中成绩高于该学期全部成绩平均分的记录。返回学生姓名 name、课程编号 course_id、成绩 score 三列，按成绩从高到低排序；成绩相同按学生编号、课程编号升序。
- 参考答案：2 条

参考答案：

1. `SELECT st.name, sc.course_id, sc.score FROM scores AS sc JOIN students AS st ON st.id = sc.student_id WHERE sc.term = '2024-1' AND sc.score > (SELECT AVG(score) FROM scores WHERE term = '2024-1') ORDER BY sc.score DESC, sc.student_id ASC, sc.course_id ASC`
2. `WITH term_avg AS (SELECT AVG(score) AS avg_score FROM scores WHERE term = '2024-1') SELECT st.name, sc.course_id, sc.score FROM scores AS sc JOIN students AS st ON st.id = sc.student_id CROSS JOIN term_avg WHERE sc.term = '2024-1' AND sc.score > term_avg.avg_score ORDER BY sc.score DESC, sc.student_id ASC, sc.course_id ASC`

参考结果：3 列 / 9 行；列名：name、course_id、score

```text
name | course_id | score
陈静 | C03 | 95
李娜 | C03 | 92
陈静 | C02 | 92
张伟 | C03 | 90
李娜 | C01 | 90
王芳 | C02 | 88
陈静 | C01 | 88
张伟 | C01 | 85
李娜 | C02 | 85
```

## 16. advanced_subquery_02 · IN 子查询筛选

- 难度：进阶（intermediate）
- 知识点：子查询
- 任务：查询在 2024-1 学期至少有一门成绩不低于 90 分的学生姓名和城市。返回 name、city 两列，按学生编号升序。
- 参考答案：3 条

参考答案：

1. `SELECT name, city FROM students WHERE id IN (SELECT student_id FROM scores WHERE term = '2024-1' AND score >= 90) ORDER BY id`
2. `SELECT s.name, s.city FROM students AS s WHERE EXISTS (SELECT 1 FROM scores AS sc WHERE sc.student_id = s.id AND sc.term = '2024-1' AND sc.score >= 90) ORDER BY s.id`
3. `SELECT st.name, st.city FROM students AS st JOIN scores AS sc ON sc.student_id = st.id WHERE sc.term = '2024-1' AND sc.score >= 90 GROUP BY st.id, st.name, st.city ORDER BY st.id`

参考结果：2 列 / 3 行；列名：name、city

```text
name | city
张伟 | 北京
李娜 | 北京
陈静 | NULL
```

## 17. advanced_dml_01 · 条件更新数据

- 难度：进阶（intermediate）
- 知识点：数据定义与修改
- 任务：将 students 表中城市为「北京」的学生分数提高 2 分，然后查询城市为「北京」的学生姓名和分数。返回 name、score 两列，按学生编号升序。可在一段 SQL 中用分号分隔多条语句。
- 参考答案：2 条

参考答案：

1. `UPDATE students SET score = score + 2 WHERE city = '北京'; SELECT name, score FROM students WHERE city = '北京' ORDER BY id`
2. `UPDATE students SET score = score + 2 WHERE city = '北京'; SELECT s.name, s.score FROM students AS s WHERE s.city = '北京' ORDER BY s.id`

参考结果：2 列 / 3 行；列名：name、score
修改校验结果：3 列 / 10 行；列名：id、name、score

```text
name | score
张伟 | 90
李娜 | 78
张敏 | 97

修改校验：
id | name | score
1 | 张伟 | 90
2 | 王芳 | 92
3 | 李娜 | 78
4 | 刘强 | 85
5 | 陈静 | 90
6 | 杨帆 | 79.5
7 | 张敏 | 97
8 | 赵磊 | NULL
9 | 周洁 | 84
10 | 吴昊 | 67
```

## 18. advanced_dml_02 · 条件删除数据

- 难度：进阶（intermediate）
- 知识点：数据定义与修改
- 任务：删除 scores 表中 2024-2 学期成绩低于 60 分的记录，然后查询 2024-2 学期剩余的成绩记录数（列名必须为 remaining）。注意只删除 2024-2 学期的低分记录。可在一段 SQL 中用分号分隔多条语句。
- 参考答案：2 条

参考答案：

1. `DELETE FROM scores WHERE term = '2024-2' AND score < 60; SELECT COUNT(*) AS remaining FROM scores WHERE term = '2024-2'`
2. `DELETE FROM scores WHERE score < 60 AND term = '2024-2'; SELECT COUNT(score) AS remaining FROM scores WHERE term = '2024-2'`

参考结果：1 列 / 1 行；列名：remaining
修改校验结果：5 列 / 30 行；列名：id、student_id、course_id、term、score

```text
remaining
14

修改校验：
id | student_id | course_id | term | score
1 | 1 | C01 | 2024-1 | 85
2 | 1 | C02 | 2024-1 | 78
3 | 1 | C03 | 2024-1 | 90
4 | 2 | C01 | 2024-1 | 72
5 | 2 | C02 | 2024-1 | 88
6 | 2 | C03 | 2024-1 | 81
7 | 3 | C01 | 2024-1 | 90
8 | 3 | C02 | 2024-1 | 85
9 | 3 | C03 | 2024-1 | 92
10 | 4 | C01 | 2024-1 | 65
11 | 4 | C02 | 2024-1 | 70
12 | 4 | C03 | 2024-1 | 68
13 | 5 | C01 | 2024-1 | 88
14 | 5 | C02 | 2024-1 | 92
15 | 5 | C03 | 2024-1 | 95
16 | 6 | C01 | 2024-2 | 76
17 | 6 | C02 | 2024-2 | 84
18 | 6 | C03 | 2024-2 | 80
19 | 7 | C01 | 2024-2 | 94
20 | 7 | C02 | 2024-2 | 90
21 | 7 | C03 | 2024-2 | 97
22 | 8 | C01 | 2024-2 | 60
24 | 8 | C03 | 2024-2 | 62
25 | 9 | C01 | 2024-2 | 82
26 | 9 | C02 | 2024-2 | 86
27 | 9 | C03 | 2024-2 | 84
28 | 10 | C01 | 2024-2 | 71
29 | 10 | C02 | 2024-2 | 79
30 | 10 | C03 | 2024-2 | 75
31 | 6 | C04 | 2024-1 | 58
```

## 19. comprehensive_join_01 · 三表关联查询

- 难度：综合（comprehensive）
- 知识点：多表连接
- 任务：查询 2024-1 学期成绩不低于 85 分的学生姓名、课程名称和成绩。返回 name、course_name、score 三列，按成绩从高到低排序；成绩相同按姓名升序。
- 参考答案：2 条

参考答案：

1. `SELECT st.name, c.course_name, sc.score FROM scores AS sc JOIN students AS st ON st.id = sc.student_id JOIN courses AS c ON c.course_id = sc.course_id WHERE sc.term = '2024-1' AND sc.score >= 85 ORDER BY sc.score DESC, st.name ASC`
2. `SELECT st.name, c.course_name, sc.score FROM students AS st JOIN scores AS sc ON sc.student_id = st.id JOIN courses AS c ON c.course_id = sc.course_id WHERE sc.term = '2024-1' AND sc.score >= 85 ORDER BY 3 DESC, 1 ASC`

参考结果：3 列 / 9 行；列名：name、course_name、score

```text
name | course_name | score
陈静 | 数据结构 | 95
李娜 | 数据结构 | 92
陈静 | 程序设计基础 | 92
张伟 | 数据结构 | 90
李娜 | 数据库原理 | 90
王芳 | 程序设计基础 | 88
陈静 | 数据库原理 | 88
张伟 | 数据库原理 | 85
李娜 | 程序设计基础 | 85
```

## 20. comprehensive_join_02 · 自连接对比

- 难度：综合（comprehensive）
- 知识点：多表连接
- 任务：查询每位员工的姓名、所属部门以及直接上级的姓名（列名必须为 manager_name），没有上级的员工也要列出且上级姓名显示为空。返回 name、dept、manager_name 三列，按员工编号升序。
- 参考答案：2 条

参考答案：

1. `SELECT e.name, e.dept, m.name AS manager_name FROM employees AS e LEFT JOIN employees AS m ON e.manager_id = m.id ORDER BY e.id`
2. `SELECT e.name, e.dept, (SELECT m.name FROM employees AS m WHERE m.id = e.manager_id) AS manager_name FROM employees AS e ORDER BY e.id`

参考结果：3 列 / 8 行；列名：name、dept、manager_name

```text
name | dept | manager_name
陈明 | 技术部 | NULL
刘洋 | 技术部 | 陈明
孙丽 | 技术部 | 陈明
周涛 | 市场部 | NULL
吴静 | 市场部 | 周涛
郑凯 | 市场部 | 周涛
王雪 | 财务部 | 陈明
冯磊 | 技术部 | 刘洋
```

## 21. comprehensive_subquery_01 · 相关子查询

- 难度：综合（comprehensive）
- 知识点：子查询
- 任务：查询每门课程中成绩高于该课程平均分的成绩记录。返回 student_id、course_id、score 三列，按课程编号、学生编号升序。
- 参考答案：2 条

参考答案：

1. `SELECT s.student_id, s.course_id, s.score FROM scores AS s WHERE s.score > (SELECT AVG(s2.score) FROM scores AS s2 WHERE s2.course_id = s.course_id) ORDER BY s.course_id, s.student_id`
2. `SELECT s.student_id, s.course_id, s.score FROM scores AS s JOIN (SELECT course_id, AVG(score) AS avg_score FROM scores GROUP BY course_id) AS a ON a.course_id = s.course_id WHERE s.score > a.avg_score ORDER BY s.course_id, s.student_id`

参考结果：3 列 / 16 行；列名：student_id、course_id、score

```text
student_id | course_id | score
1 | C01 | 85
3 | C01 | 90
5 | C01 | 88
7 | C01 | 94
9 | C01 | 82
2 | C02 | 88
3 | C02 | 85
5 | C02 | 92
6 | C02 | 84
7 | C02 | 90
9 | C02 | 86
1 | C03 | 90
3 | C03 | 92
5 | C03 | 95
7 | C03 | 97
9 | C03 | 84
```

## 22. comprehensive_dml_01 · 建表并导入数据

- 难度：综合（comprehensive）
- 知识点：数据定义与修改
- 任务：基于 students 与 scores 表，创建名为 term_2024_1_ranking 的新表，包含 student_id、name、course_id、score 四列，数据为 2024-1 学期的全部成绩记录；然后查询该表全部记录，按 student_id、course_id 升序返回。可在一段 SQL 中用分号分隔多条语句。
- 参考答案：2 条

参考答案：

1. `CREATE TABLE term_2024_1_ranking AS SELECT sc.student_id, st.name, sc.course_id, sc.score FROM scores AS sc JOIN students AS st ON st.id = sc.student_id WHERE sc.term = '2024-1'; SELECT student_id, name, course_id, score FROM term_2024_1_ranking ORDER BY student_id, course_id`
2. `CREATE TABLE term_2024_1_ranking ( student_id INTEGER, name TEXT, course_id TEXT, score REAL ); INSERT INTO term_2024_1_ranking (student_id, name, course_id, score) SELECT sc.student_id, st.name, sc.course_id, sc.score FROM scores AS sc JOIN students AS st ON st.id = sc.student_id WHERE sc.term = '2024-1'; SELECT student_id, name, course_id, score FROM term_2024_1_ranking ORDER BY student_id, course_id`

参考结果：4 列 / 15 行；列名：student_id、name、course_id、score
修改校验结果：4 列 / 15 行；列名：student_id、name、course_id、score

```text
student_id | name | course_id | score
1 | 张伟 | C01 | 85
1 | 张伟 | C02 | 78
1 | 张伟 | C03 | 90
2 | 王芳 | C01 | 72
2 | 王芳 | C02 | 88
2 | 王芳 | C03 | 81
3 | 李娜 | C01 | 90
3 | 李娜 | C02 | 85
3 | 李娜 | C03 | 92
4 | 刘强 | C01 | 65
4 | 刘强 | C02 | 70
4 | 刘强 | C03 | 68
5 | 陈静 | C01 | 88
5 | 陈静 | C02 | 92
5 | 陈静 | C03 | 95

修改校验：
student_id | name | course_id | score
1 | 张伟 | C01 | 85
1 | 张伟 | C02 | 78
1 | 张伟 | C03 | 90
2 | 王芳 | C01 | 72
2 | 王芳 | C02 | 88
2 | 王芳 | C03 | 81
3 | 李娜 | C01 | 90
3 | 李娜 | C02 | 85
3 | 李娜 | C03 | 92
4 | 刘强 | C01 | 65
4 | 刘强 | C02 | 70
4 | 刘强 | C03 | 68
5 | 陈静 | C01 | 88
5 | 陈静 | C02 | 92
5 | 陈静 | C03 | 95
```

## 23. comprehensive_dml_02 · 事务内批量更新

- 难度：综合（comprehensive）
- 知识点：数据定义与修改
- 任务：在一个事务中完成两步修改：把 2024-2 学期 C01 课程的成绩提高 5 分，把 2024-2 学期 C02 课程的成绩降低 3 分，然后提交事务；最后查询 2024-2 学期所有成绩记录（student_id、course_id、score），按学生编号、课程编号升序返回。可在一段 SQL 中用分号分隔多条语句。
- 参考答案：2 条

参考答案：

1. `BEGIN; UPDATE scores SET score = score + 5 WHERE term = '2024-2' AND course_id = 'C01'; UPDATE scores SET score = score - 3 WHERE term = '2024-2' AND course_id = 'C02'; COMMIT; SELECT student_id, course_id, score FROM scores WHERE term = '2024-2' ORDER BY student_id, course_id`
2. `BEGIN; UPDATE scores SET score = CASE WHEN course_id = 'C01' THEN score + 5 WHEN course_id = 'C02' THEN score - 3 ELSE score END WHERE term = '2024-2' AND course_id IN ('C01', 'C02'); COMMIT; SELECT student_id, course_id, score FROM scores WHERE term = '2024-2' ORDER BY student_id, course_id`

参考结果：3 列 / 15 行；列名：student_id、course_id、score
修改校验结果：5 列 / 30 行；列名：id、student_id、course_id、term、score

```text
student_id | course_id | score
6 | C01 | 81
6 | C02 | 81
6 | C03 | 80
7 | C01 | 99
7 | C02 | 87
7 | C03 | 97
8 | C01 | 65
8 | C02 | 52
8 | C03 | 62
9 | C01 | 87
9 | C02 | 83
9 | C03 | 84
10 | C01 | 76
10 | C02 | 76
10 | C03 | 75

修改校验：
id | student_id | course_id | term | score
1 | 1 | C01 | 2024-1 | 85
2 | 1 | C02 | 2024-1 | 78
3 | 1 | C03 | 2024-1 | 90
4 | 2 | C01 | 2024-1 | 72
5 | 2 | C02 | 2024-1 | 88
6 | 2 | C03 | 2024-1 | 81
7 | 3 | C01 | 2024-1 | 90
8 | 3 | C02 | 2024-1 | 85
9 | 3 | C03 | 2024-1 | 92
10 | 4 | C01 | 2024-1 | 65
11 | 4 | C02 | 2024-1 | 70
12 | 4 | C03 | 2024-1 | 68
13 | 5 | C01 | 2024-1 | 88
14 | 5 | C02 | 2024-1 | 92
15 | 5 | C03 | 2024-1 | 95
16 | 6 | C01 | 2024-2 | 81
17 | 6 | C02 | 2024-2 | 81
18 | 6 | C03 | 2024-2 | 80
19 | 7 | C01 | 2024-2 | 99
20 | 7 | C02 | 2024-2 | 87
21 | 7 | C03 | 2024-2 | 97
22 | 8 | C01 | 2024-2 | 65
23 | 8 | C02 | 2024-2 | 52
24 | 8 | C03 | 2024-2 | 62
25 | 9 | C01 | 2024-2 | 87
26 | 9 | C02 | 2024-2 | 83
27 | 9 | C03 | 2024-2 | 84
28 | 10 | C01 | 2024-2 | 76
29 | 10 | C02 | 2024-2 | 76
30 | 10 | C03 | 2024-2 | 75
```

## 24. comprehensive_dml_03 · 视图创建与查询

- 难度：综合（comprehensive）
- 知识点：数据定义与修改
- 任务：创建视图 course_avg_scores，包含每门课程的课程编号、课程名称和平均分（保留 1 位小数，列名必须为 avg_score）；然后查询该视图，返回 course_id、course_name、avg_score 三列，按平均分从高到低排序。可在一段 SQL 中用分号分隔多条语句。
- 参考答案：2 条

参考答案：

1. `CREATE VIEW course_avg_scores AS SELECT c.course_id, c.course_name, ROUND(AVG(s.score), 1) AS avg_score FROM courses AS c JOIN scores AS s ON s.course_id = c.course_id GROUP BY c.course_id, c.course_name; SELECT course_id, course_name, avg_score FROM course_avg_scores ORDER BY avg_score DESC`
2. `CREATE VIEW course_avg_scores AS SELECT c.course_id, c.course_name, ROUND(AVG(s.score), 1) AS avg_score FROM scores AS s JOIN courses AS c ON c.course_id = s.course_id GROUP BY c.course_id, c.course_name; SELECT course_id, course_name, avg_score FROM course_avg_scores ORDER BY avg_score DESC`

参考结果：3 列 / 3 行；列名：course_id、course_name、avg_score
修改校验结果：3 列 / 3 行；列名：course_id、course_name、avg_score

```text
course_id | course_name | avg_score
C03 | 数据结构 | 82.4
C02 | 程序设计基础 | 80.7
C01 | 数据库原理 | 78.3

修改校验：
course_id | course_name | avg_score
C03 | 数据结构 | 82.4
C02 | 程序设计基础 | 80.7
C01 | 数据库原理 | 78.3
```

## 核验说明

- 参考输出均由真实 SQLite 执行得到，不使用手写期望值。
- 多参考答案关卡已校验各参考结果彼此等价；修改类关卡额外校验真实数据变更。
- 预期失败用例用于反向确认判分不会误判，明细见 `docs/level-regression.md`。
- 人工复核时，请对照任务文本逐题查看上方结果快照，重点检查筛选条件、排序、列名和写操作范围。
