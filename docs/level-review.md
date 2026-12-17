# 24 关逐题核验记录

- 生成命令：`npm run test:levels`
- 数据来源：合成教学样例，共 63 条基础记录；students、enrollments、courses、scores、employees 均为虚构数据，不含任何真实个人信息。
- 校验方式：每题在全新 SQLite 数据库中执行参考答案，记录真实结果快照；多种参考答案的结果与修改校验结果必须彼此等价；每题至少配置一条预期失败的回归用例。

## 1. basic_select_01 · 单表全列查询

- 难度：基础（basic）
- 知识点：基础查询
- 任务：【题目背景】
凌晨两点，小鲨鱼在火影忍者手游决斗场连跪七把，对面个个带霸体秘卷、反手通灵熊猫，打完还疯狂摸头嘲讽。小鲨鱼气得把手机拍在键盘上，发誓要把决斗场数据库里存着的嫌疑人名单全部扒出来逐帧复盘——虽然机房数据库里只剩一张叫 students 的表，但小鲨鱼坚信对面代练就在里面。

【题目描述】
这是一道绝世签到题（不保证出题人写题面时处于清醒状态）。请你帮红温的小鲨鱼查询 students 表中所有学生的全部列，返回全部记录，一个都不能少，否则小鲨鱼今晚又要掉回暗部。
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
- 任务：【题目背景】
小鲨鱼刚在电玩城打舞萌 DX，一首 14+ 尾杀直接 100.4999% 寸了鸟加，当场红温拆机把按键给拍坏了，结果当晚就被机厅群挂了长篇瓜条全网通缉。小鲨鱼越看瓜条越不服气，一怒之下连夜黑入 SBGA 服务器，翻出了里面存着的玩家名单（也就是 students 表），准备挨个黑掉他们的账号给他们改白潘 DX 理论。

【题目描述】
SBGA 服务器随时可能断连，多查一列都是浪费时间。请你帮小鲨鱼查询 students 表中每位学生的姓名（name）和所在城市（city），只返回这两列。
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
- 任务：【题目背景】
出题人昨晚做噩梦，梦到十年后的今天自己居然还在机房调一段数组越界的段错误，旁边还有人在循环播放《大悲咒》。惊醒后出题人满头大汗，非要算清楚十年后这批选手（students 表）到底都几岁了。

【题目描述】
请你查询每位学生的姓名（name），以及年龄加 10 年后的数值；第二列的列名必须严格为 next_age（多一个空格、少一个下划线，评测机直接把你送回十年前重写 Hello World）。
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
- 任务：【题目背景】
MJ 校园宇宙开学第一课，钢铁侠走上讲台一本正经宣布：“灭霸的爸爸叫灭建国！”话音刚落，全班哄堂大笑。受气包灭霸红温掀桌，决定以牙还牙——连夜翻出档案库，要把 C01 班所有人父亲的名字全查出来（什么钢卫国、浩志强、雷援朝、美爱民一个都别想跑），准备明天上台当着全班的面挨个念一遍！

【题目描述】
在当前练习数据中，结合 students 表和 enrollments 表，请你查询选修了课程编号为 C01 的课程的所有姓名（name），帮灭霸凑齐这份“全员父亲名单”。
- 参考答案：3 条

参考答案：

1. `SELECT s.name FROM students AS s JOIN enrollments AS e ON s.id = e.student_id WHERE e.course_id = 'C01'`
2. `SELECT name FROM students WHERE id IN (SELECT student_id FROM enrollments WHERE course_id = 'C01')`
3. `SELECT s.name FROM students AS s WHERE EXISTS (SELECT 1 FROM enrollments AS e WHERE e.student_id = s.id AND e.course_id = 'C01')`

参考结果：1 列 / 5 行；列名：name

```text
name
钢卫国
浩志强
雷援朝
美爱民
蛛守业
```

## 5. basic_where_02 · 多条件组合筛选

- 难度：基础（basic）
- 知识点：条件筛选
- 任务：【题目背景】
欢迎光临 67 餐厅！店里 67 小丑正和胖蜘蛛侠双手上下疯狂摆动、全场齐声大喊“Six Seven！67！”，搞得取餐叫号屏吓得从 66 号直接跳到 68 号。67 餐厅立下抽象店规：只有来自「北京」且战力（score）不低于 85 分的狠人，才配坐进包厢把 67 号神秘套餐吃完，不然当场触发抽象惩罚！

【题目描述】
从 students 表中查询城市为「北京」且分数不低于 85 分的学生姓名和分数。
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
- 任务：【题目背景】
最扎啤的一集来了！极度肥胖的 MJ 蜘蛛侠（艾慕杰）刚在耳背 MJ 影院把黄衣服小孩想看的电影放成了《小马板栗》和《冰雪骑猿》，转头又跑去工地兜售 78 元一份的“不烧心盒饭”。道馆老师父提着棍子准备正义制裁，但艾慕杰严重耳背，只听清要找的人满足两个条件之一：要么姓「张」，要么城市（city）干脆是 NULL（大概率溜去北极贝快递站了）。

【题目描述】
请从 students 表中查询姓「张」的学生，或者城市（city）为空（NULL）的学生的姓名和城市。

【说明/提示】
拿 = NULL 去判空的话，道馆老师父会连你和艾慕杰一起制裁。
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
- 任务：【题目背景】
牛客多校赛终于进入最后 1 小时封榜滚榜！全场队伍开场 5 分钟秒完签到题后整整坐牢 4 小时 55 分钟，隔壁队都吃上第三顿疯狂星期四了。主办方宣布按分数从高到低公开处刑；至于分数是 NULL 的选手——大概率是开赛前在食堂吃冒菜拉肚子当场润了，理应排在最末尾。

【题目描述】
查询 students 表中所有学生的姓名和分数，按分数从高到低排序；分数为空的记录排在最后。

【说明/提示】
本题行顺序敏感，滚榜顺序错了会直接吃一发 +20 分钟罚时。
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
- 任务：【题目背景】
ICPC 赛场爆发史诗级气球大劫案！志愿者手里的黄金限定气球只剩最后 3 个，队长宣布只有全场分数最高的 3 位神仙配领气球，第 4 名当场表演胸口碎机械键盘，随后含泪退役去校门口摊煎饼果子。

【题目描述】
从 students 表中查询分数最高的 3 名学生，返回姓名和分数，并按分数从高到低排列。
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
- 任务：【题目背景】
凌晨三点，出题人因为被评论区骂“这题面像是对着电风扇吟诗写出来的”而破防，决定用 2024-1 学期各科均分自证清白：凡是平均分严格高于 82 分的课程，统统认证为“人类能做的真·签到题”，其余一律归类为“出题人拿脚踩键盘随机生成的抽象怪胎”。

【题目描述】
统计 scores 表中 2024-1 学期各门课程的平均分（保留 2 位小数），只保留平均分高于 82 分的课程。

【输出要求】
返回 course_id 和 avg_score 两列（列名必须完全一致），按平均分从高到低排序。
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
- 任务：【题目背景】
小鲨鱼又去机厅排舞萌，结果前面三个排卡佬疯狂插队还嘴硬“我刚才上厕所去了”。小鲨鱼忍无可忍，把 2024-2 学期成绩表当成了机厅排卡流水，决定拉出一份五维体检报告当场对质——少算一个指标，小鲨鱼就要把插队佬的卡塞进投币口！

【题目描述】
按课程编号统计 scores 表中 2024-2 学期每门课程的成绩记录数、平均分（保留 2 位小数）、最高分和最低分。

【输出要求】
返回五列：course_id、score_count、avg_score、max_score、min_score（列名必须严格一致），按 course_id 升序排列。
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
- 任务：【题目背景】
小鲨鱼打火影决斗场又被恶心到了，这次他发明了一套“学业 Ban/Pick 机制”：把 2024-1 学期平均分最高的前 2 门课直接送上 Ban 位，理由是“大家分都这么高，肯定超模了，必须削弱”。

【题目描述】
统计 scores 表中 2024-1 学期每门课程的平均分（保留 2 位小数），按平均分从高到低排序，只返回前 2 门课程。返回 course_id 和 avg_score 两列。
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
- 任务：【题目背景】
悲报！机房学弟为了祈祷期末不挂科，昨晚把 2024-1 学期的花名册和成绩单撕下来叠了 30 只千纸鹤挂在吊扇上。现在吊扇一开满屋子乱飞，students 表只剩姓名，scores 表只剩冷冰冰的 student_id。如果不赶在教练查岗前拼回去，全队今晚都得罚写 100 遍猪国杀！

【题目描述】
查询 2024-1 学期每条成绩记录对应的学生姓名、课程编号和成绩。

【输出要求】
返回 name、course_id、score 三列，按学生编号（student_id）、课程编号（course_id）升序排列。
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
- 任务：【题目背景】
洛谷难度评级委员会正在激烈对线：每门课究竟是“红题送温暖”还是“黑题送火化”？为了用数据说话，管理员决定把 courses 表和 scores 表拼起来算各科平均分；至于连一条成绩记录都没有的“空气课程”，直接视为咕咕咕了，不配登榜。

【题目描述】
查询每门课程的课程名称和平均分（保留 2 位小数），没有成绩记录的课程不显示。

【输出要求】
返回 course_name 和 avg_score 两列（列名必须一致），按平均分从高到低排序。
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
- 任务：【题目背景】
小鲨鱼在舞萌机厅发起了《冷门曲目拯救计划》：机厅里有些曲子天天排长队，有些曲子一年到头 0 人出勤。小鲨鱼把课程表当成了曲库，要求你统计全部课程的“出勤成绩记录数”，哪怕是 0 个人考过的冷门课也必须给它留一个体面的 0，绝不允许用 COUNT(*) 把空气虚报成 1！

【题目描述】
查询 courses 表中全部课程的课程编号、课程名称以及该课程在 scores 表中的成绩记录数；没有成绩记录的课程计数显示为 0。

【输出要求】
返回 course_id、course_name、score_count 三列（列名必须一致），按课程编号（course_id）升序排列。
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
- 任务：【题目背景】
有人在牛客装萌新发帖《2024-1 均分都没过是不是该原地重开了》，结果评论区一堆高于全体均分的大佬纷纷回复“我也是菜鸡”“只会写暴力”。全机房怒火中烧，反手掏出标量子查询，要把这群嘴硬卷王全部精准揪出来挂上机房耻辱柱！

【题目描述】
查询 2024-1 学期中成绩严格高于该学期全部成绩平均分的记录。

【输出要求】
返回学生姓名（name）、课程编号（course_id）、成绩（score）三列，按成绩从高到低排序；成绩相同按学生编号（student_id）、课程编号（course_id）升序排列。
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
- 任务：【题目背景】
牛客讨论区昨天差点被刷崩：有个卷王 2024-1 考了三门 90+，连发三条《鼠鼠这成绩是不是寄了，求捞》，气得版主差点拔掉机房总闸。现在版主颁布铁律：只要 2024-1 至少有一门 >= 90 分就能领一张凡尔赛许可证，但每人只许上榜一次，敢用普通 JOIN 刷出重复行直接封号十年！

【题目描述】
查询在 2024-1 学期至少有一门成绩不低于 90 分的学生姓名和城市（每人只返回一行）。

【输出要求】
返回 name、city 两列，按学生编号（id）升序排列。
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
- 任务：【题目背景】
突发奇案！机房养的胖仓鼠半夜越狱，精准啃断了「北京」赛区的半根网线，导致所有北京选手的提交都被评测机少算了 2 分。主办方含泪发布 Rejudge 公告：立刻给北京选手补上 2 分并公示，否则那只仓鼠明天就得进机箱当人工散热风扇！

【题目描述】
将 students 表中城市为「北京」的学生分数提高 2 分，然后查询城市为「北京」的学生姓名和分数。

【输出要求】
返回 name、score 两列，按学生编号（id）升序。可在一段 SQL 中用分号分隔多条语句（必须真实执行修改，只查不改过不了数据校验）。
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
- 任务：【题目背景】
期末成绩刚出，机房群里哀嚎遍野：“快帮我把 2024-2 学期不及格（低于 60 分）的黑历史删了，别让我妈看见！”但教务处暗中留了一手：表里还混着 2024-1 学期的低分补考记录，谁要是手抖不加学期条件一锅端了，直接喜提棕名 + 陶片放逐！

【题目描述】
删除 scores 表中 2024-2 学期成绩低于 60 分的记录（注意只删除 2024-2 学期的低分记录），然后查询 2024-2 学期剩余的成绩记录数。

【输出要求】
结果列的列名必须为 remaining。可在一段 SQL 中用分号分隔多条语句。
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
- 任务：【题目背景】
67 餐厅和 MJ 校园宇宙联动搞大事！67 小丑和 MJ 蜘蛛侠把 students、scores、courses 三张表同时糊到你脸上，宣称“但凡 2024-1 学期单科不低于 85 分的狠人才配进 VIP 包厢炫饭，少写一个 ON 条件炸出笛卡尔积的话，今晚直接去工地自费吃 78 元不烧心盒饭”。

【题目描述】
查询 2024-1 学期成绩不低于 85 分的学生姓名、课程名称和成绩。

【输出要求】
返回 name、course_name、score 三列，按成绩从高到低排序；成绩相同按姓名（name）升序排列。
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
- 任务：【题目背景】
欢迎来到赛博大厂“甩锅汇报链”！入职第一天看着天书一样的需求文档，你决定先把锅精准甩给直属上级。至于 employees 表里 manager_id 为 NULL 的顶级大老板——他们头上只有蓝天白云，但拉汇报链时你千万别把老板 INNER JOIN 没了，不然明天工牌就刷不开门了！

【题目描述】
查询每位员工的姓名、所属部门以及直接上级的姓名，没有上级的员工也要列出且上级姓名显示为空（NULL）。

【输出要求】
返回 name、dept、manager_name 三列（第三列列名必须为 manager_name），按员工编号（id）升序排列。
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
- 任务：【题目背景】
卷王界流传着一句至理名言：“我不需要跑过熊，我只需要在每一门课里都卷赢本课平均分。”现在全校每门课的平均分各不相同，请你写一条相关子查询，精准揪出每一门课里的“局部卷王”。

【题目描述】
查询 scores 表中每门课程里成绩严格高于该课程平均分的成绩记录。

【输出要求】
返回 student_id、course_id、score 三列，按课程编号（course_id）、学生编号（student_id）升序排列。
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
- 任务：【题目背景】
晚上十一点，宿管大爷提着绝缘大钳子准时来到机房准备拉总闸，而 2024-1 封榜数据还没落盘！队长一边死死抱住大爷大腿一边朝你嘶吼：“快 CREATE TABLE term_2024_1_ranking 把快照刻进硬盘里！大爷已经举起钳子了，再不提交全队直接原地转生异世界！！”

【题目描述】
基于 students 与 scores 表，创建名为 term_2024_1_ranking 的新表，包含 student_id、name、course_id、score 四列，数据为 2024-1 学期的全部成绩记录；然后查询该表全部记录。

【输出要求】
按 student_id、course_id 升序返回全部记录。可在一段 SQL 中用分号分隔多条语句。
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
- 任务：【题目背景】
小鲨鱼打完火影决斗场突然被数值策划附体，连夜冲进教务处系统搞平衡性补丁：2024-2 学期的 C01 太下水道必须集体加强 +5 分，C02 太超模必须集体削弱 -3 分。为了防止改到一半被愤怒的玩家顺着网线拔电源导致“只加强不削弱”的重大事故，两步修改必须锁死在同一个事务里原子提交！

【题目描述】
在一个事务（BEGIN ... COMMIT）中完成两步修改：把 scores 表中 2024-2 学期 C01 课程的成绩提高 5 分，把 2024-2 学期 C02 课程的成绩降低 3 分，然后提交事务；最后查询 2024-2 学期所有成绩记录。

【输出要求】
返回 student_id、course_id、score 三列，按学生编号（student_id）、课程编号（course_id）升序返回。可在一段 SQL 中用分号分隔多条语句。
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
- 任务：【题目背景】
终极 Boss 战降临！小鲨鱼打完火影和舞萌、MJ 蜘蛛侠和 67 小丑在 67 餐厅炫完饭回来，发现教务处每天都要问一遍“每门课平均分是多少”。为了彻底解放双手、一键摸鱼，你决定把这段联表聚合查询封装成一个名为 course_avg_scores 的视图——从此以后谁来查岗，直接 SELECT * 糊他脸上！

【题目描述】
创建视图 course_avg_scores，包含每门课程的课程编号、课程名称和平均分（保留 1 位小数，列名必须为 avg_score）；然后查询该视图。

【输出要求】
返回 course_id、course_name、avg_score 三列，按平均分（avg_score）从高到低排序。可在一段 SQL 中用分号分隔多条语句。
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
