<script setup>
import { computed } from 'vue'

import BarChart from '../components/BarChart.vue'
import EmptyState from '../components/EmptyState.vue'
import { DIFFICULTY_LABELS } from '../data/levels'
import { useLevelsStore } from '../stores/levels'
import { useMistakesStore } from '../stores/mistakes'
import { useProgressStore } from '../stores/progress'
import { useStatsStore } from '../stores/stats'

const levels = useLevelsStore()
const progress = useProgressStore()
const mistakes = useMistakesStore()
const stats = useStatsStore()

function percentText(rate) {
  if (rate === null || rate === undefined) return '—'
  return `${(rate * 100).toFixed(1).replace(/\.0$/, '')}%`
}

function percentNumber(rate) {
  return Number((rate * 100).toFixed(1))
}

function formatTimestamp(timestamp) {
  if (!timestamp) return '—'
  return new Date(timestamp).toLocaleString('zh-CN', { hour12: false })
}

const completionDetail = computed(
  () => `${progress.passedCount} / ${levels.totalCount} 关已通过`,
)
const accuracyText = computed(() =>
  stats.accuracyRate === null ? '—' : percentText(stats.accuracyRate),
)
const accuracyDetail = computed(
  () => `${stats.passedSubmissions} / ${stats.totalSubmissions} 次提交通过`,
)
const mistakeRateText = computed(() =>
  mistakes.masteryRate === null ? '暂无错题' : percentText(mistakes.masteryRate),
)
const mistakeRateDetail = computed(() => {
  const total = mistakes.items.length
  if (!total) return '还没有答错记录'
  return `${mistakes.unmastered.length} 条未掌握 / 共 ${total} 条`
})

const knowledgeLabels = computed(() =>
  stats.knowledgeMastery.map((entry) => entry.knowledgePoint),
)
const knowledgeValues = computed(() =>
  stats.knowledgeMastery.map((entry) => percentNumber(entry.rate)),
)
const difficultyLabels = computed(() => stats.difficultyMastery.map((entry) => entry.label))
const difficultyValues = computed(() =>
  stats.difficultyMastery.map((entry) => percentNumber(entry.rate)),
)

const weakPoints = computed(() => stats.weakKnowledgePoints())
const hasWeakGaps = computed(() => weakPoints.value.some((entry) => entry.passed < entry.total))
const recommended = computed(() => stats.recommendedLevels.slice(0, 6))

const knowledgeDetails = computed(() =>
  stats.knowledgeMastery.map((entry) => {
    const bucket = mistakes.byKnowledgePoint[entry.knowledgePoint]
    return {
      ...entry,
      mistakeTotal: bucket ? bucket.total : 0,
      mistakeUnmastered: bucket ? bucket.unmastered : 0,
    }
  }),
)

const recentSubmissions = computed(() =>
  progress.submissions
    .slice(-8)
    .reverse()
    .map((entry, index) => ({
      key: `${entry.levelId}-${entry.submittedAt}-${index}`,
      levelTitle: levels.byId(entry.levelId)?.title || entry.levelId,
      passed: entry.passed,
      submittedAt: entry.submittedAt,
    })),
)

function difficultyLabel(difficulty) {
  return DIFFICULTY_LABELS[difficulty] || difficulty
}
</script>

<template>
  <section class="analysis-page">
    <header class="analysis-header">
      <div>
        <h1>学习分析</h1>
        <p class="analysis-subtitle">
          完成率、正确率与知识点掌握度全部由本机真实提交记录派生，数据不足时不做推测。
        </p>
      </div>
    </header>

    <EmptyState
      v-if="stats.isEmpty"
      title="数据不足"
      description="还没有任何提交记录。先去闯关页提交一次答案，完成率、正确率和知识点掌握度才会基于真实记录生成。"
      icon="M3.75 20.25h16.5M7.5 20.25V11.25m4.5 9V5.25m4.5 15v-6"
    >
      <RouterLink class="analysis-button is-primary" :to="{ name: 'Quest' }">去闯关</RouterLink>
      <RouterLink class="analysis-button" :to="{ name: 'Manual' }">先看知识手册</RouterLink>
    </EmptyState>

    <template v-else>
      <div class="analysis-metrics">
        <article class="analysis-metric">
          <p class="analysis-metric-label">完成率</p>
          <p class="analysis-metric-value">{{ percentText(stats.completionRate) }}</p>
          <p class="analysis-metric-detail">{{ completionDetail }}</p>
        </article>
        <article class="analysis-metric">
          <p class="analysis-metric-label">正确率</p>
          <p class="analysis-metric-value">{{ accuracyText }}</p>
          <p class="analysis-metric-detail">{{ accuracyDetail }}</p>
        </article>
        <article class="analysis-metric">
          <p class="analysis-metric-label">累计提交</p>
          <p class="analysis-metric-value">{{ stats.totalSubmissions }}</p>
          <p class="analysis-metric-detail">每次提交答案计一次，含未通过</p>
        </article>
        <article class="analysis-metric">
          <p class="analysis-metric-label">错题掌握率</p>
          <p class="analysis-metric-value">{{ mistakeRateText }}</p>
          <p class="analysis-metric-detail">{{ mistakeRateDetail }}</p>
        </article>
      </div>

      <section class="analysis-charts">
        <article class="analysis-card">
          <div class="analysis-card-head">
            <h2 class="analysis-card-title">知识点掌握度</h2>
            <p class="analysis-card-note">已通过关卡数 ÷ 该知识点关卡总数</p>
          </div>
          <BarChart
            :labels="knowledgeLabels"
            :values="knowledgeValues"
            dataset-label="掌握度"
            suffix="%"
            :max="100"
            aria-label="各知识点掌握度柱状图"
          />
        </article>
        <article class="analysis-card">
          <div class="analysis-card-head">
            <h2 class="analysis-card-title">各难度完成率</h2>
            <p class="analysis-card-note">已通过关卡数 ÷ 该难度关卡总数</p>
          </div>
          <BarChart
            :labels="difficultyLabels"
            :values="difficultyValues"
            dataset-label="完成率"
            suffix="%"
            :max="100"
            aria-label="各难度完成率柱状图"
          />
        </article>
      </section>

      <section class="analysis-columns">
        <article class="analysis-card">
          <div class="analysis-card-head">
            <h2 class="analysis-card-title">薄弱知识点</h2>
            <p class="analysis-card-note">按掌握度升序、错题数降序取前 3 个</p>
          </div>
          <p v-if="!hasWeakGaps" class="analysis-placeholder">
            所有知识点均已通过，暂无需要补强的薄弱点。
          </p>
          <ul v-else class="analysis-weak-list">
            <li
              v-for="item in weakPoints"
              :key="item.knowledgePoint"
              class="analysis-weak-item"
            >
              <div class="analysis-weak-head">
                <span class="analysis-weak-name">{{ item.knowledgePoint }}</span>
                <span class="analysis-weak-rate">{{ percentText(item.rate) }}</span>
              </div>
              <p class="analysis-weak-detail">
                已通过 {{ item.passed }} / {{ item.total }} 关 · 错题 {{ item.mistakeCount }} 条（未掌握
                {{ item.unmasteredCount }} 条）
              </p>
            </li>
          </ul>
        </article>

        <article class="analysis-card">
          <div class="analysis-card-head">
            <h2 class="analysis-card-title">建议练习</h2>
            <p class="analysis-card-note">薄弱知识点下尚未通过的关卡</p>
          </div>
          <ul v-if="recommended.length" class="analysis-recommend-list">
            <li v-for="level in recommended" :key="level.id" class="analysis-recommend-item">
              <div>
                <p class="analysis-recommend-title">{{ level.title }}</p>
                <p class="analysis-recommend-meta">
                  {{ level.knowledgePoint }} · {{ difficultyLabel(level.difficulty) }}
                </p>
              </div>
              <RouterLink
                class="analysis-link"
                :to="{ name: 'Quest', query: { level: level.id } }"
              >
                去练习
              </RouterLink>
            </li>
          </ul>
          <p v-else class="analysis-placeholder">暂无待练习的推荐关卡。</p>
        </article>
      </section>

      <section class="analysis-card">
        <div class="analysis-card-head">
          <h2 class="analysis-card-title">知识点明细</h2>
          <p class="analysis-card-note">掌握度与错题数均取自上表同一份记录</p>
        </div>
        <div class="analysis-table-wrap">
          <table class="analysis-table">
            <thead>
              <tr>
                <th scope="col">知识点</th>
                <th scope="col">已通过 / 总关卡</th>
                <th scope="col">掌握度</th>
                <th scope="col">错题（未掌握 / 总数）</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in knowledgeDetails" :key="item.knowledgePoint">
                <td>{{ item.knowledgePoint }}</td>
                <td>{{ item.passed }} / {{ item.total }}</td>
                <td>{{ percentText(item.rate) }}</td>
                <td>{{ item.mistakeUnmastered }} / {{ item.mistakeTotal }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="analysis-card">
        <div class="analysis-card-head">
          <h2 class="analysis-card-title">最近提交</h2>
          <p class="analysis-card-note">最近 {{ recentSubmissions.length }} 次提交，按时间倒序</p>
        </div>
        <div class="analysis-table-wrap">
          <table class="analysis-table">
            <thead>
              <tr>
                <th scope="col">提交时间</th>
                <th scope="col">关卡</th>
                <th scope="col">结果</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="entry in recentSubmissions" :key="entry.key">
                <td>{{ formatTimestamp(entry.submittedAt) }}</td>
                <td>{{ entry.levelTitle }}</td>
                <td>
                  <span class="analysis-result" :class="entry.passed ? 'is-passed' : 'is-failed'">
                    {{ entry.passed ? '通过' : '未通过' }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <p class="analysis-footnote">
        当前共 {{ Object.keys(progress.records).length }} 条关卡记录、{{ stats.totalSubmissions }}
        次提交。以上数字全部实时派生自本机记录，没有预设或演示数据；学习记录备份请在首页导出或导入。
      </p>
    </template>
  </section>
</template>

<style scoped>
.analysis-page {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.analysis-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.analysis-subtitle {
  margin-top: 0.25rem;
  font-size: 0.875rem;
  opacity: 0.7;
}

.analysis-button {
  display: inline-block;
  padding: 0.45rem 0.9rem;
  border: 1px solid var(--color-border-hover);
  border-radius: 8px;
  background: var(--color-background-soft);
  color: var(--color-text);
  font-size: 0.8125rem;
  text-decoration: none;
  transition: background-color 0.2s;
}

.analysis-button:hover {
  background: var(--color-background-mute);
}

.analysis-button.is-primary {
  border-color: hsla(160, 100%, 30%, 1);
  background: hsla(160, 100%, 30%, 1);
  color: #fff;
}

.analysis-button.is-primary:hover {
  background: hsla(160, 100%, 26%, 1);
}

.analysis-metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
  gap: 0.9rem;
}

.analysis-metric {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 1rem;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-background-soft);
}

.analysis-metric-label {
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  opacity: 0.7;
}

.analysis-metric-value {
  font-size: 1.6rem;
  font-weight: 700;
  line-height: 1.2;
  color: var(--color-heading);
}

.analysis-metric-detail {
  font-size: 0.75rem;
  opacity: 0.65;
}

.analysis-charts,
.analysis-columns {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.analysis-card {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  min-width: 0;
  padding: 1.1rem;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-background-soft);
}

.analysis-card-head {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.analysis-card-title {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-heading);
}

.analysis-card-note {
  font-size: 0.75rem;
  opacity: 0.6;
}

.analysis-placeholder {
  padding: 1rem;
  border: 1px dashed var(--color-border-hover);
  border-radius: 10px;
  font-size: 0.8125rem;
  opacity: 0.7;
}

.analysis-weak-list,
.analysis-recommend-list {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  list-style: none;
}

.analysis-weak-item {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.65rem 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background: var(--color-background);
}

.analysis-weak-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
}

.analysis-weak-name {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-heading);
}

.analysis-weak-rate {
  font-size: 0.8125rem;
  font-weight: 600;
  color: hsla(160, 100%, 30%, 1);
}

.analysis-weak-detail {
  font-size: 0.75rem;
  opacity: 0.7;
}

.analysis-recommend-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.6rem 0.7rem;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background: var(--color-background);
}

.analysis-recommend-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-heading);
}

.analysis-recommend-meta {
  margin-top: 0.1rem;
  font-size: 0.75rem;
  opacity: 0.65;
}

.analysis-link {
  flex: none;
  padding: 0.3rem 0.65rem;
  border: 1px solid hsla(160, 100%, 30%, 0.5);
  border-radius: 7px;
  color: hsla(160, 100%, 28%, 1);
  font-size: 0.75rem;
  text-decoration: none;
  transition: background-color 0.2s;
}

.analysis-link:hover {
  background: hsla(160, 100%, 37%, 0.12);
}

.analysis-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--color-border);
  border-radius: 10px;
}

.analysis-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.8125rem;
}

.analysis-table th,
.analysis-table td {
  padding: 0.5rem 0.7rem;
  border-bottom: 1px solid var(--color-border);
  text-align: left;
  white-space: nowrap;
}

.analysis-table th {
  background: var(--color-background-mute);
  font-weight: 600;
  color: var(--color-heading);
}

.analysis-table tbody tr:last-child td {
  border-bottom: none;
}

.analysis-result {
  display: inline-block;
  padding: 0.05rem 0.45rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
}

.analysis-result.is-passed {
  background: rgba(22, 163, 74, 0.14);
  color: rgb(21, 128, 61);
}

.analysis-result.is-failed {
  background: rgba(220, 38, 38, 0.12);
  color: rgb(153, 27, 27);
}

.analysis-footnote {
  font-size: 0.75rem;
  line-height: 1.7;
  opacity: 0.6;
}

@media (max-width: 860px) {
  .analysis-charts,
  .analysis-columns {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
