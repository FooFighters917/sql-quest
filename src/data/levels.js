/**
 * @typedef {Object} LevelMeta
 * @property {string} id 唯一标识，格式 难度_知识点_序号
 * @property {string} title 关卡标题
 * @property {'basic'|'intermediate'|'comprehensive'} difficulty 难度级别
 * @property {string} knowledgePoint 知识点标签，须与知识手册条目一致
 */

export const DIFFICULTY = Object.freeze({
  BASIC: 'basic',
  INTERMEDIATE: 'intermediate',
  COMPREHENSIVE: 'comprehensive',
})

export const DIFFICULTY_LABELS = Object.freeze({
  [DIFFICULTY.BASIC]: '基础',
  [DIFFICULTY.INTERMEDIATE]: '进阶',
  [DIFFICULTY.COMPREHENSIVE]: '综合',
})

/** @type {LevelMeta[]} */
export const LEVEL_META = [
  {
    id: 'basic_select_01',
    title: '单表全列查询',
    difficulty: DIFFICULTY.BASIC,
    knowledgePoint: '基础查询',
  },
  {
    id: 'basic_select_02',
    title: '选择指定列',
    difficulty: DIFFICULTY.BASIC,
    knowledgePoint: '基础查询',
  },
  {
    id: 'basic_select_03',
    title: '列别名与表达式',
    difficulty: DIFFICULTY.BASIC,
    knowledgePoint: '基础查询',
  },
  {
    id: 'basic_where_01',
    title: '单条件筛选',
    difficulty: DIFFICULTY.BASIC,
    knowledgePoint: '条件筛选',
  },
  {
    id: 'basic_where_02',
    title: '多条件组合筛选',
    difficulty: DIFFICULTY.BASIC,
    knowledgePoint: '条件筛选',
  },
  {
    id: 'basic_where_03',
    title: '模糊匹配与空值判断',
    difficulty: DIFFICULTY.BASIC,
    knowledgePoint: '条件筛选',
  },
  {
    id: 'basic_order_01',
    title: '单列排序',
    difficulty: DIFFICULTY.BASIC,
    knowledgePoint: '排序与分页',
  },
  {
    id: 'basic_order_02',
    title: '排序与结果截断',
    difficulty: DIFFICULTY.BASIC,
    knowledgePoint: '排序与分页',
  },
  {
    id: 'advanced_group_01',
    title: '分组后过滤',
    difficulty: DIFFICULTY.INTERMEDIATE,
    knowledgePoint: '聚合与分组',
  },
  {
    id: 'advanced_group_02',
    title: '多指标聚合统计',
    difficulty: DIFFICULTY.INTERMEDIATE,
    knowledgePoint: '聚合与分组',
  },
  {
    id: 'advanced_group_03',
    title: '分组排序与截取',
    difficulty: DIFFICULTY.INTERMEDIATE,
    knowledgePoint: '聚合与分组',
  },
  {
    id: 'advanced_join_01',
    title: '两表内连接',
    difficulty: DIFFICULTY.INTERMEDIATE,
    knowledgePoint: '多表连接',
  },
  {
    id: 'advanced_join_02',
    title: '连接后聚合',
    difficulty: DIFFICULTY.INTERMEDIATE,
    knowledgePoint: '多表连接',
  },
  {
    id: 'advanced_join_03',
    title: '左连接保留未匹配行',
    difficulty: DIFFICULTY.INTERMEDIATE,
    knowledgePoint: '多表连接',
  },
  {
    id: 'advanced_subquery_01',
    title: '标量子查询',
    difficulty: DIFFICULTY.INTERMEDIATE,
    knowledgePoint: '子查询',
  },
  {
    id: 'advanced_subquery_02',
    title: 'IN 子查询筛选',
    difficulty: DIFFICULTY.INTERMEDIATE,
    knowledgePoint: '子查询',
  },
  {
    id: 'advanced_dml_01',
    title: '条件更新数据',
    difficulty: DIFFICULTY.INTERMEDIATE,
    knowledgePoint: '数据定义与修改',
  },
  {
    id: 'advanced_dml_02',
    title: '条件删除数据',
    difficulty: DIFFICULTY.INTERMEDIATE,
    knowledgePoint: '数据定义与修改',
  },
  {
    id: 'comprehensive_join_01',
    title: '三表关联查询',
    difficulty: DIFFICULTY.COMPREHENSIVE,
    knowledgePoint: '多表连接',
  },
  {
    id: 'comprehensive_join_02',
    title: '自连接对比',
    difficulty: DIFFICULTY.COMPREHENSIVE,
    knowledgePoint: '多表连接',
  },
  {
    id: 'comprehensive_subquery_01',
    title: '相关子查询',
    difficulty: DIFFICULTY.COMPREHENSIVE,
    knowledgePoint: '子查询',
  },
  {
    id: 'comprehensive_dml_01',
    title: '建表并导入数据',
    difficulty: DIFFICULTY.COMPREHENSIVE,
    knowledgePoint: '数据定义与修改',
  },
  {
    id: 'comprehensive_dml_02',
    title: '事务内批量更新',
    difficulty: DIFFICULTY.COMPREHENSIVE,
    knowledgePoint: '数据定义与修改',
  },
  {
    id: 'comprehensive_dml_03',
    title: '视图创建与查询',
    difficulty: DIFFICULTY.COMPREHENSIVE,
    knowledgePoint: '数据定义与修改',
  },
]
