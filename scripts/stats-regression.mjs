import { createPinia, setActivePinia } from 'pinia'

import { useLevelsStore } from '../src/stores/levels.js'
import { useMistakesStore } from '../src/stores/mistakes.js'
import { useProgressStore } from '../src/stores/progress.js'
import { useStatsStore } from '../src/stores/stats.js'

let passedCount = 0
const failures = []

function check(name, condition, detail = '') {
  if (condition) {
    passedCount += 1
    console.log(`PASS ${name}`)
  } else {
    failures.push({ name, detail })
    console.error(`FAIL ${name}${detail ? `：${detail}` : ''}`)
  }
}

function createStores() {
  setActivePinia(createPinia())
  return {
    levels: useLevelsStore(),
    progress: useProgressStore(),
    mistakes: useMistakesStore(),
    stats: useStatsStore(),
  }
}

{
  const { levels, progress, mistakes, stats } = createStores()

  check('空态：totalSubmissions 为 0', stats.totalSubmissions === 0)
  check('空态：isEmpty 为 true', stats.isEmpty === true)
  check('空态：accuracyRate 为 null，不虚构正确率', stats.accuracyRate === null)
  check('空态：completionRate 为 0（0 / 24）', stats.completionRate === 0)
  check('空态：passedSubmissions 为 0', stats.passedSubmissions === 0)
  check('空态：薄弱知识点为空数组', stats.weakKnowledgePoints().length === 0)
  check('空态：推荐关卡为空数组', stats.recommendedLevels.length === 0)
  check('空态：错题掌握率为 null', mistakes.masteryRate === null)
  check('空态：关卡进度记录数为 0', Object.keys(progress.records).length === 0)
  check('空态：错题数为 0', mistakes.items.length === 0)
  check('空态：知识点掌握度覆盖 7 类', stats.knowledgeMastery.length === 7)
  check(
    '空态：知识点掌握度均为 0 且已通过 0 关',
    stats.knowledgeMastery.every((entry) => entry.rate === 0 && entry.passed === 0),
  )
  check(
    '空态：知识点掌握度总关卡数合计 24',
    stats.knowledgeMastery.reduce((sum, entry) => sum + entry.total, 0) === 24,
  )
  check(
    '空态：难度完成率覆盖基础 / 进阶 / 综合',
    stats.difficultyMastery.map((entry) => entry.difficulty).join(',') ===
      'basic,intermediate,comprehensive',
  )
  check(
    '空态：难度完成率均为 0',
    stats.difficultyMastery.every((entry) => entry.passed === 0 && entry.rate === 0),
  )
  check('空态：关卡总数为 24', levels.totalCount === 24)
}

{
  const { progress, mistakes, stats } = createStores()

  progress.recordSubmission('basic_select_01', false, 'SELECT 1')
  check('一次失败提交：累计提交 1 次', stats.totalSubmissions === 1)
  check('一次失败提交：通过提交 0 次', stats.passedSubmissions === 0)
  check('一次失败提交：正确率为 0', stats.accuracyRate === 0)
  check('一次失败提交：完成率为 0', stats.completionRate === 0)
  check('一次失败提交：isEmpty 变为 false', stats.isEmpty === false)
  check('一次失败提交：关卡记录已建立', progress.records.basic_select_01?.submissionCount === 1)
  check('一次失败提交：关卡未通过', progress.isPassed('basic_select_01') === false)

  mistakes.addOrMergeMistake({
    levelId: 'basic_select_01',
    knowledgePoint: '基础查询',
    questionText: '查询全部学生',
    wrongSql: 'SELECT 1',
    errorMessage: '列数不匹配',
  })
  check('错题收录后：错题数 1', mistakes.items.length === 1)
  check('错题收录后：掌握率为 0', mistakes.masteryRate === 0)
  check('错题收录后：未掌握 1 条', mistakes.unmastered.length === 1)
  check(
    '错题收录后：空态已解除但仍无推荐以外的虚构数据',
    stats.totalSubmissions === 1 && stats.completionRate === 0,
  )
  const weak = stats.weakKnowledgePoints()
  check('一次失败提交：薄弱知识点取 3 个', weak.length === 3)
  check(
    '一次失败提交：错题所属知识点排在最前',
    weak[0]?.knowledgePoint === '基础查询' && weak[0]?.mistakeCount === 1,
  )
  check(
    '一次失败提交：薄弱知识点附带 total / passed / rate / mistakeCount 依据',
    weak.every(
      (entry) =>
        typeof entry.total === 'number' &&
        typeof entry.passed === 'number' &&
        typeof entry.rate === 'number' &&
        typeof entry.mistakeCount === 'number',
    ),
  )
  check(
    '一次失败提交：推荐关卡来自薄弱知识点且未通过',
    stats.recommendedLevels.length > 0 &&
      stats.recommendedLevels.every((level) => !progress.isPassed(level.id)),
  )

  progress.recordSubmission('basic_select_01', true, 'SELECT * FROM students')
  check('首次通过：累计提交 2 次', stats.totalSubmissions === 2)
  check('首次通过：正确率为 1/2', stats.accuracyRate === 0.5)
  check('首次通过：完成率为 1/24', Math.abs(stats.completionRate - 1 / 24) < 1e-9)
  check('首次通过：关卡标记为已通过', progress.isPassed('basic_select_01') === true)
  check(
    '首次通过：基础查询掌握度为 1/3',
    Math.abs(
      stats.knowledgeMastery.find((entry) => entry.knowledgePoint === '基础查询').rate - 1 / 3,
    ) < 1e-9,
  )
  check(
    '首次通过：基础难度完成率为 1/8',
    Math.abs(
      stats.difficultyMastery.find((entry) => entry.difficulty === 'basic').rate - 1 / 8,
    ) < 1e-9,
  )

  progress.recordSubmission('basic_select_01', true, 'SELECT * FROM students')
  check('重复通过：累计提交 3 次', stats.totalSubmissions === 3)
  check('重复通过：正确率为 2/3', Math.abs(stats.accuracyRate - 2 / 3) < 1e-9)
  check('重复通过：已通过关卡数仍为 1', progress.passedCount === 1)
  check(
    '重复通过：完成率仍为 1/24',
    Math.abs(stats.completionRate - 1 / 24) < 1e-9,
  )

  progress.records.ghost_level = {
    levelId: 'ghost_level',
    passed: true,
    submissionCount: 1,
    firstPassedAt: Date.now(),
    bestSql: 'SELECT 1',
    durationMs: 0,
  }
  check('未知关卡记录不抬高已通过关卡数', progress.passedCount === 1)
  check(
    '未知关卡记录不抬高完成率',
    Math.abs(stats.completionRate - 1 / 24) < 1e-9,
  )

  mistakes.markMastered(mistakes.items[0].id)
  check('错题标记掌握后：掌握率为 1', mistakes.masteryRate === 1)
  check('错题标记掌握后：未掌握为 0', mistakes.unmastered.length === 0)

  mistakes.addOrMergeMistake({
    levelId: 'basic_select_01',
    knowledgePoint: '基础查询',
    wrongSql: 'SELECT 2',
    errorMessage: '再次答错',
  })
  check('再次答错后：错题数仍为 1（合并）', mistakes.items.length === 1)
  check('再次答错后：掌握状态被撤销', mistakes.items[0].mastered === false)
  check('再次答错后：答错次数累加为 2', mistakes.items[0].wrongCount === 2)
}

{
  const { levels, progress, stats } = createStores()

  for (const level of levels.list) {
    progress.recordSubmission(level.id, true, 'SELECT 1')
  }
  check('全部通过：已通过关卡 24', progress.passedCount === 24)
  check('全部通过：完成率为 1', stats.completionRate === 1)
  check('全部通过：正确率为 1', stats.accuracyRate === 1)
  check('全部通过：累计提交 24 次', stats.totalSubmissions === 24)
  check(
    '全部通过：知识点掌握度全部为 1',
    stats.knowledgeMastery.every((entry) => entry.passed === entry.total && entry.rate === 1),
  )
  check(
    '全部通过：难度完成率全部为 1',
    stats.difficultyMastery.every((entry) => entry.passed === entry.total && entry.rate === 1),
  )
  check('全部通过：推荐关卡为空', stats.recommendedLevels.length === 0)
  check('全部通过：isEmpty 为 false', stats.isEmpty === false)
}

{
  const { progress, mistakes, stats } = createStores()
  progress.recordSubmission('basic_select_01', false, 'SELECT 1')
  progress.$reset()
  mistakes.items.splice(0, mistakes.items.length)
  check('进度 $reset 后：累计提交归零', stats.totalSubmissions === 0)
  check('进度 $reset 后：正确率回到 null', stats.accuracyRate === null)
  check('进度 $reset 后：isEmpty 回到 true', stats.isEmpty === true)
}

console.log(`\n${passedCount}/${passedCount + failures.length} stats checks passed`)
if (failures.length) {
  console.error(`${failures.length} stats check(s) failed`)
  process.exitCode = 1
}
