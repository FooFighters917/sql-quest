<script setup>
import { computed } from 'vue'
import {
  ArrowRight,
  ChartColumn,
  Clock,
  Lightbulb,
  Play,
  Target,
  TriangleAlert,
} from 'lucide-vue-next'
import {
  ArrowRight,
  ChartColumn,
  Clock,
  Lightbulb,
  Play,
  Target,
  TriangleAlert,
} from 'lucide-vue-next'

import BarChart from '../components/BarChart.vue'
import EmptyState from '../components/EmptyState.vue'
import LearningAssistant from '../components/LearningAssistant.vue'
import { DIFFICULTY_LABELS } from '../data/levels'
import { useLevelsStore } from '../stores/levels'
import { useMistakesStore } from '../stores/mistakes'
import { useProgressStore } from '../stores/progress'
import { useStatsStore } from '../stores/stats'
import { formatDateTime, formatPercent } from '../utils/format'

const RECENT_LIMIT = 8
const RECOMMEND_LIMIT = 6

const levels = useLevelsStore()
const progress = useProgressStore()
const mistakes = useMistakesStore()
const stats = useStatsStore()

const completionDetail = computed(
  () => `${progress.passedCount} / ${levels.totalCount} 关已通过`,
)
const accuracyText = computed(() => formatPercent(stats.accuracyRate))
const accuracyDetail = computed(
  () => `${stats.passedSubmissions} / ${stats.totalSubmissions} 次提交通过`,
)
const mistakeRateText = computed(() =>
  mistakes.masteryRate === null ? '暂无错题' : formatPercent(mistakes.masteryRate),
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
  stats.knowledgeMastery.map((entry) => Number((entry.rate * 100).toFixed(1))),
)
const difficultyLabels = computed(() => stats.difficultyMastery.map((entry) => entry.label))
const difficultyValues = computed(() =>
  stats.difficultyMastery.map((entry) => Number((entry.rate * 100).toFixed(1))),
)

const weakPoints = computed(() => stats.weakKnowledgePoints())
const hasWeakGaps = computed(() => weakPoints.value.some((entry) => entry.passed < entry.total))
const recommended = computed(() => stats.recommendedLevels.slice(0, RECOMMEND_LIMIT))

const knowledgeDetails = computed(() =>
  stats.knowledgeMastery.map((entry) => {
    const bucket = mistakes.byKnowledgePoint[entry.knowledgePoint]
    return {
      ...entry,
      percent: Math.round(entry.rate * 100),
      mistakeTotal: bucket ? bucket.total : 0,
      mistakeUnmastered: bucket ? bucket.unmastered : 0,
    }
  }),
)

const recentSubmissions = computed(() =>
  progress.submissions
    .slice(-RECENT_LIMIT)
    .reverse()
    .map((entry, index) => ({
      key: `${entry.levelId}-${entry.submittedAt}-${index}`,
      levelId: entry.levelId,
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
    <EmptyState
      v-if="stats.isEmpty"
      title="数据不足"
      description="还没有任何提交记录。先去闯关页提交一次答案，完成率、正确率和知识点掌握度才会根据你的真实记录生成。"
      :icon="ChartColumn"
    >
      <RouterLink class="btn is-primary" :to="{ name: 'Quest' }">
        <Play />
        去闯关
      </RouterLink>
      <RouterLink class="btn" :to="{ name: 'Manual' }">先看知识手册</RouterLink>
    </EmptyState>

    <div v-else class="bento-grid">
      <!-- 完成率：唯一的核心数字 -->
      <article class="bento-card is-mint analysis-hero analysis-metric span-5">
        <div class="card-head">
          <h2 class="card-title analysis-metric-label">完成率</h2>
          <Target class="analysis-hero-icon" />
        </div>
        <p class="analysis-hero-value analysis-metric-value">
          {{ formatPercent(stats.completionRate) }}
        </p>
        <p class="analysis-hero-detail analysis-metric-detail">{{ completionDetail }}</p>
        <div class="meter analysis-hero-meter">
          <div class="meter-fill" :style="{ width: `${Math.round(stats.completionRate * 100)}%` }"></div>
        </div>
        <p class="analysis-hero-note">
          {{
            progress.passedCount >= levels.totalCount
              ? '全部关卡都已通过，可以到错题本复练巩固。'
              : `还剩 ${levels.totalCount - progress.passedCount} 关未通过，优先从薄弱知识点入手。`
          }}
        </p>
      </article>

      <!-- 其余指标 -->
      <article class="bento-card is-butter analysis-metric stat-tile span-3">
        <p class="stat-label analysis-metric-label">正确率</p>
        <p class="stat-value analysis-metric-value">{{ accuracyText }}</p>
        <p class="stat-detail analysis-metric-detail">{{ accuracyDetail }}</p>
      </article>

      <article class="bento-card is-lavender analysis-metric stat-tile span-4">
        <p class="stat-label analysis-metric-label">累计提交</p>
        <p class="stat-value analysis-metric-value">{{ stats.totalSubmissions }}</p>
        <p class="stat-detail analysis-metric-detail">每次提交答案计一次，含未通过</p>
      </article>

      <article class="bento-card is-pink analysis-metric stat-tile span-3">
        <p class="stat-label analysis-metric-label">错题掌握率</p>
        <p class="stat-value analysis-metric-value">{{ mistakeRateText }}</p>
        <p class="stat-detail analysis-metric-detail">{{ mistakeRateDetail }}</p>
        <RouterLink class="btn is-ghost is-sm analysis-metric-link" :to="{ name: 'WrongBook' }">
          打开错题本
          <ArrowRight />
        </RouterLink>
      </article>

      <!-- 各难度完成率 -->
      <article class="bento-card span-9">
        <div class="card-head">
          <div>
            <h2 class="card-title">各难度完成率</h2>
            <p class="card-note">已通过关卡数 ÷ 该难度关卡总数</p>
          </div>
        </div>
        <BarChart
          :labels="difficultyLabels"
          :values="difficultyValues"
          dataset-label="完成率"
          suffix="%"
          :max="100"
          aria-label="各难度完成率柱状图"
          class="analysis-difficulty-chart"
        />
      </article>

      <!-- 知识点掌握度 -->
      <article class="bento-card span-7">
        <div class="card-head">
          <div>
            <h2 class="card-title">知识点掌握度</h2>
            <p class="card-note">已通过关卡数 ÷ 该知识点关卡总数</p>
          </div>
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

      <!-- 薄弱知识点 -->
      <article class="bento-card span-5">
        <div class="card-head">
          <div>
            <h2 class="card-title">薄弱知识点</h2>
            <p class="card-note">按掌握度从低到高取前 3 个</p>
          </div>
          <TriangleAlert class="analysis-card-icon" />
        </div>

        <p v-if="!hasWeakGaps" class="analysis-placeholder">
          所有知识点均已通过，暂无需要补强的薄弱点。
        </p>
        <ul v-else class="analysis-weak-list">
          <li v-for="item in weakPoints" :key="item.knowledgePoint" class="analysis-weak-item">
            <div class="analysis-weak-head">
              <span class="analysis-weak-name">{{ item.knowledgePoint }}</span>
              <span class="analysis-weak-rate is-num">{{ formatPercent(item.rate) }}</span>
            </div>
            <div class="meter">
              <div class="meter-fill" :style="{ width: `${Math.round(item.rate * 100)}%` }"></div>
            </div>
            <p class="analysis-weak-detail">
              已通过 {{ item.passed }} / {{ item.total }} 关 · 错题 {{ item.mistakeCount }} 条（未掌握
              {{ item.unmasteredCount }} 条）
            </p>
          </li>
        </ul>
      </article>

      <!-- 建议练习 -->
      <article class="bento-card span-5">
        <div class="card-head">
          <div>
            <h2 class="card-title">建议练习</h2>
            <p class="card-note">薄弱知识点下尚未通过的关卡</p>
          </div>
          <Lightbulb class="analysis-card-icon" />
        </div>

        <ul v-if="recommended.length" class="analysis-recommend-list">
          <li v-for="level in recommended" :key="level.id">
            <RouterLink
              class="analysis-recommend-item"
              :to="{ name: 'Quest', query: { level: level.id } }"
            >
              <span class="analysis-recommend-text">
                <span class="analysis-recommend-title">{{ level.title }}</span>
                <span class="analysis-recommend-meta">
                  {{ level.knowledgePoint }} · {{ difficultyLabel(level.difficulty) }}
                </span>
              </span>
              <span class="analysis-recommend-arrow">
                <ArrowRight />
              </span>
            </RouterLink>
          </li>
        </ul>
        <p v-else class="analysis-placeholder">暂无待练习的推荐关卡。</p>
      </article>

      <!-- 知识点明细 -->
      <article class="bento-card span-7">
        <div class="card-head">
          <div>
            <h2 class="card-title">知识点明细</h2>
            <p class="card-note">掌握度与错题数取自同一份学习记录</p>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table analysis-table">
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
                <td class="is-num">{{ item.passed }} / {{ item.total }}</td>
                <td>
                  <span class="analysis-table-meter">
                    <span class="meter">
                      <span class="meter-fill" :style="{ width: `${item.percent}%` }"></span>
                    </span>
                    <span class="is-num">{{ formatPercent(item.rate) }}</span>
                  </span>
                </td>
                <td class="is-num">{{ item.mistakeUnmastered }} / {{ item.mistakeTotal }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>

      <!-- 最近提交 -->
      <article class="bento-card span-12">
        <div class="card-head">
          <div>
            <h2 class="card-title">最近提交</h2>
            <p class="card-note">最近 {{ recentSubmissions.length }} 次提交，按时间倒序</p>
          </div>
          <Clock class="analysis-card-icon" />
        </div>
        <div class="table-wrap">
          <table class="data-table analysis-table">
            <thead>
              <tr>
                <th scope="col">提交时间</th>
                <th scope="col">关卡</th>
                <th scope="col">结果</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="entry in recentSubmissions" :key="entry.key">
                <td class="is-num">{{ formatDateTime(entry.submittedAt) }}</td>
                <td>
                  <RouterLink
                    class="analysis-level-link"
                    :to="{ name: 'Quest', query: { level: entry.levelId } }"
                  >
                    {{ entry.levelTitle }}
                  </RouterLink>
                </td>
                <td>
                  <span class="tag" :class="entry.passed ? 'is-success' : 'is-danger'">
                    {{ entry.passed ? '通过' : '未通过' }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>

      <p class="analysis-footnote span-12">
        当前共 {{ Object.keys(progress.records).length }} 条关卡记录、{{ stats.totalSubmissions }}
        次提交。以上数字全部来自这台设备上的真实记录；学习记录备份请在首页导出或导入。
      </p>
    </template>
  </section>
</template>

<style scoped>
.analysis-page {
  min-width: 0;
}

.analysis-card-icon {
  width: 18px;
  height: 18px;
  flex: none;
  color: var(--text-3);
}

.analysis-placeholder {
  padding: 20px;
  border-radius: var(--radius-inner);
  background: var(--bg-subtle);
  font-size: 13px;
  color: var(--text-2);
  text-align: center;
}

/* ---------- 完成率 ---------- */

.analysis-hero {
  gap: 8px;
}

.analysis-hero-icon {
  width: 18px;
  height: 18px;
  color: var(--text-1);
}

.analysis-hero .card-title {
  color: var(--text-1);
}

.analysis-hero-value {
  font-size: 52px;
  font-weight: 650;
  line-height: 1.1;
  letter-spacing: -0.03em;
  color: var(--text-1);
}

.analysis-hero-detail {
  font-size: 13px;
  color: var(--text-1);
}

.analysis-hero-meter {
  margin-top: 8px;
  background: var(--track-tint);
}

.analysis-hero-note {
  margin-top: auto;
  padding-top: 8px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--ink-soft);
}

/* ---------- 指标卡 ---------- */

.stat-tile {
  gap: 8px;
  justify-content: center;
}

.analysis-metric-link {
  align-self: flex-start;
  margin-top: 4px;
  padding: 0 4px;
  margin-left: -4px;
}

.analysis-difficulty-chart :deep(.bar-chart-canvas) {
  height: 148px;
}

/* ---------- 薄弱知识点 ---------- */

.analysis-weak-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.analysis-weak-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px;
  border-radius: var(--radius-inner);
  background: var(--bg-subtle);
}

.analysis-weak-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.analysis-weak-name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-1);
}

.analysis-weak-rate {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.analysis-weak-detail {
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-2);
}

/* ---------- 建议练习 ---------- */

.analysis-recommend-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.analysis-recommend-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px;
  border-radius: var(--radius-inner);
  background: var(--tint-mint);
  transition: filter var(--dur-fast) var(--ease);
}

.analysis-recommend-item:hover {
  filter: brightness(0.96);
}

.analysis-recommend-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.analysis-recommend-title {
  overflow: hidden;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.analysis-recommend-meta {
  font-size: 12px;
  color: var(--text-2);
}

.analysis-recommend-arrow {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex: none;
  border-radius: 50%;
  background: var(--bg-card);
  transition: transform var(--dur-fast) var(--ease);
}

.analysis-recommend-arrow :deep(svg) {
  width: 15px;
  height: 15px;
}

.analysis-recommend-item:hover .analysis-recommend-arrow {
  transform: translateX(2px);
}

/* ---------- 表格 ---------- */

.analysis-table-meter {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.analysis-table-meter .meter {
  width: 72px;
}

.analysis-level-link {
  color: var(--text-1);
  text-decoration: underline;
  text-decoration-color: var(--border-strong);
  text-underline-offset: 3px;
  transition: text-decoration-color var(--dur-fast) var(--ease);
}

.analysis-level-link:hover {
  text-decoration-color: var(--text-1);
}

.analysis-footnote {
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-2);
}

@media (max-width: 720px) {
  .analysis-hero-value {
    font-size: 40px;
  }

  .analysis-table-meter .meter {
    display: none;
  }
}
</style>
