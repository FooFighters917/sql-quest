/**
 * 内置练习数据集：全部为合成教学样例，不含任何真实个人信息。
 * 表结构与种子数据集中在文件内声明，各关卡按需组合引用。
 */

export const STUDENTS_SCHEMA = `CREATE TABLE students (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  gender TEXT,
  age INTEGER,
  city TEXT,
  score REAL
);`

export const STUDENTS_SEED = `INSERT INTO students (id, name, gender, age, city, score) VALUES
  (1, '张伟', '男', 21, '北京', 88),
  (2, '王芳', '女', 19, '上海', 92),
  (3, '李娜', '女', 22, '北京', 76),
  (4, '刘强', '男', 20, '广州', 85),
  (5, '陈静', '女', 21, NULL, 90),
  (6, '杨帆', '男', 23, '上海', 79.5),
  (7, '张敏', '女', 18, '北京', 95),
  (8, '赵磊', '男', 22, '深圳', NULL),
  (9, '周洁', '女', 20, NULL, 84),
  (10, '吴昊', '男', 19, '上海', 67);`

export const HERO_FATHERS_STUDENTS_SEED = `INSERT INTO students (id, name, gender, age, city, score) VALUES
  (1, '钢卫国', '男', 48, '北京', 92),
  (2, '灭建国', '男', 54, '泰坦星', 99),
  (3, '浩志强', '男', 46, '北京', 88),
  (4, '鹰振华', '男', 47, '深圳', 84),
  (5, '雷援朝', '男', 52, '上海', 95),
  (6, '蚁富贵', '男', 44, '上海', 81),
  (7, '美爱民', '男', 55, '北京', 90),
  (8, '奇跃进', '男', 50, '成都', 89),
  (9, '蛛守业', '男', 45, '广州', 86),
  (10, '豹复兴', '男', 49, '瓦坎达', 93);`

export const ENROLLMENTS_SCHEMA = `CREATE TABLE enrollments (
  student_id INTEGER NOT NULL,
  course_id TEXT NOT NULL,
  PRIMARY KEY (student_id, course_id)
);`

export const ENROLLMENTS_SEED = `INSERT INTO enrollments (student_id, course_id) VALUES
  (1, 'C01'),
  (3, 'C01'),
  (5, 'C01'),
  (7, 'C01'),
  (9, 'C01'),
  (2, 'C02'),
  (4, 'C02'),
  (6, 'C02'),
  (8, 'C02'),
  (10, 'C02');`

export const COURSES_SCHEMA = `CREATE TABLE courses (
  course_id TEXT PRIMARY KEY,
  course_name TEXT NOT NULL,
  credit REAL NOT NULL,
  teacher TEXT,
  department TEXT
);`

export const COURSES_SEED = `INSERT INTO courses (course_id, course_name, credit, teacher, department) VALUES
  ('C01', '数据库原理', 3, '李建国', '计算机学院'),
  ('C02', '程序设计基础', 4, '王秀兰', '计算机学院'),
  ('C03', '数据结构', 4, '陈志远', '计算机学院'),
  ('C04', '计算机网络', 3, '赵敏', '信息工程学院'),
  ('C05', '人工智能导论', 2, '周文博', '计算机学院');`

export const SCORES_SCHEMA = `CREATE TABLE scores (
  id INTEGER PRIMARY KEY,
  student_id INTEGER NOT NULL,
  course_id TEXT NOT NULL,
  term TEXT NOT NULL,
  score REAL
);`

export const SCORES_SEED = `INSERT INTO scores (id, student_id, course_id, term, score) VALUES
  (1, 1, 'C01', '2024-1', 85),
  (2, 1, 'C02', '2024-1', 78),
  (3, 1, 'C03', '2024-1', 90),
  (4, 2, 'C01', '2024-1', 72),
  (5, 2, 'C02', '2024-1', 88),
  (6, 2, 'C03', '2024-1', 81),
  (7, 3, 'C01', '2024-1', 90),
  (8, 3, 'C02', '2024-1', 85),
  (9, 3, 'C03', '2024-1', 92),
  (10, 4, 'C01', '2024-1', 65),
  (11, 4, 'C02', '2024-1', 70),
  (12, 4, 'C03', '2024-1', 68),
  (13, 5, 'C01', '2024-1', 88),
  (14, 5, 'C02', '2024-1', 92),
  (15, 5, 'C03', '2024-1', 95),
  (16, 6, 'C01', '2024-2', 76),
  (17, 6, 'C02', '2024-2', 84),
  (18, 6, 'C03', '2024-2', 80),
  (19, 7, 'C01', '2024-2', 94),
  (20, 7, 'C02', '2024-2', 90),
  (21, 7, 'C03', '2024-2', 97),
  (22, 8, 'C01', '2024-2', 60),
  (23, 8, 'C02', '2024-2', 55),
  (24, 8, 'C03', '2024-2', 62),
  (25, 9, 'C01', '2024-2', 82),
  (26, 9, 'C02', '2024-2', 86),
  (27, 9, 'C03', '2024-2', 84),
  (28, 10, 'C01', '2024-2', 71),
  (29, 10, 'C02', '2024-2', 79),
  (30, 10, 'C03', '2024-2', 75);`

export const EMPLOYEES_SCHEMA = `CREATE TABLE employees (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  dept TEXT NOT NULL,
  manager_id INTEGER,
  salary REAL
);`

export const EMPLOYEES_SEED = `INSERT INTO employees (id, name, dept, manager_id, salary) VALUES
  (1, '陈明', '技术部', NULL, 18000),
  (2, '刘洋', '技术部', 1, 15000),
  (3, '孙丽', '技术部', 1, 14000),
  (4, '周涛', '市场部', NULL, 16000),
  (5, '吴静', '市场部', 4, 12000),
  (6, '郑凯', '市场部', 4, 11000),
  (7, '王雪', '财务部', 1, 13000),
  (8, '冯磊', '技术部', 2, 10000);`

const DATASET_TABLES = Object.freeze([
  Object.freeze({ name: 'students', label: '学生基本信息', rowCount: 10 }),
  Object.freeze({ name: 'enrollments', label: '选课关系', rowCount: 10 }),
  Object.freeze({ name: 'courses', label: '课程信息', rowCount: 5 }),
  Object.freeze({ name: 'scores', label: '学期成绩', rowCount: 30 }),
  Object.freeze({ name: 'employees', label: '员工与上级关系', rowCount: 8 }),
])

export const DATASET_INFO = Object.freeze({
  label: '合成教学样例',
  synthetic: true,
  totalRows: DATASET_TABLES.reduce((sum, table) => sum + table.rowCount, 0),
  tables: DATASET_TABLES,
  note: 'students、enrollments、courses、scores、employees 均为虚构数据，不含任何真实个人信息。',
})

/**
 * @param {string[]} tables 该关卡实际使用的表名
 * @returns {string}
 */
export function syntheticSource(tables) {
  return `合成教学样例：${tables.join('、')} 均为虚构数据，不含真实个人信息；仅用于 SQL 练习。`
}
