<script setup>
import { computed } from 'vue'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChartColumn,
  CircleCheck,
  Database,
  Flag,
  History,
  Lightbulb,
  Play,
  ShieldCheck,
  TriangleAlert,
  WifiOff,
} from 'lucide-vue-next'

import DataBackupPanel from '../components/DataBackupPanel.vue'
import ProgressRing from '../components/ProgressRing.vue'
import { DATASET_INFO } from '../data/datasets'
import { HANDBOOK_STATS } from '../data/handbook/index.js'
import { getLevelConfig } from '../data/levelConfigs'
import { DIFFICULTY_LABELS } from '../data/levels'
import { useLevelsStore } from '../stores/levels'
import { useMistakesStore } from '../stores/mistakes'
import { useProgressStore } from '../stores/progress'
import { useStatsStore } from '../stores/stats'
import { formatPercent, formatShortTime } from '../utils/format'

const RECENT_LIMIT = 5
const SUGGESTION_LIMIT = 4

const levels = useLevelsStore()
const progress = useProgressStore()
const mistakes = useMistakesStore()
const stats = useStatsStore()

const lastLevel = computed(() =>
  progress.lastLevelId ? levels.byId(progress.lastLevelId) : null,
)
const nextLevel = computed(
  () => levels.list.find((level) => !progress.isPassed(level.id)) || null,
)
const hasActivity = computed(
  () => Boolean(progress.lastLevelId) || progress.submissions.length > 0,
)
const allPassed = computed(() => progress.passedCount === levels.totalCount)

const continueTarget = computed(() => {
  if (lastLevel.value && !progress.isPassed(lastLevel.value.id)) {
    return { name: 'Quest', query: { level: lastLevel.value.id } }
  }
  if (nextLevel.value) {
    return { name: 'Quest', query: { level: nextLevel.value.id } }
  }
  if (lastLevel.value) {
    return { name: 'Quest', query: { level: lastLevel.value.id } }
  }
  return { name: 'Quest' }
})

const focusLevel = computed(() => {
  if (lastLevel.value && !progress.isPassed(lastLevel.value.id)) return lastLevel.value
  return nextLevel.value || lastLevel.value || levels.list[0] || null
})

const focusTask = computed(() => {
  const level = focusLevel.value
  if (!level) return ''
  return getLevelConfig(level.id)?.task || ''
})

const focusIndex = computed(() => {
  const level = focusLevel.value
  if (!level) return 0
  return levels.list.findIndex((item) => item.id === level.id) + 1
})

const difficultyRows = computed(() =>
  stats.difficultyMastery.map((entry) => ({
    ...entry,
    percent: Math.round(entry.rate * 100),
  })),
)

const knowledgeRows = computed(() =>
  stats.knowledgeMastery.map((entry) => ({
    ...entry,
    percent: Math.round(entry.rate * 100),
  })),
)

const suggestions = computed(() => stats.recommendedLevels.slice(0, SUGGESTION_LIMIT))

const recentSubmissions = computed(() =>
  progress.submissions
    .slice(-RECENT_LIMIT)
    .reverse()
    .map((entry, index) => ({
      key: `${entry.levelId}-${entry.submittedAt}-${index}`,
      levelId: entry.levelId,
      title: levels.byId(entry.levelId)?.title || entry.levelId,
      passed: entry.passed,
      time: formatShortTime(entry.submittedAt),
    })),
)

const shortcuts = computed(() => [
  {
    name: 'Manual',
    title: '知识手册',
    description: '教材分点、可执行示例与易错点',
    meta: `${HANDBOOK_STATS.knowledgePointCount} 个知识点 · ${HANDBOOK_STATS.pointCount} 个分点`,
    icon: BookOpen,
    tone: 'lavender',
  },
  {
    name: 'Quest',
    title: '实训闯关',
    description: '左侧读题，右侧边写边运行',
    meta: `已通过 ${progress.passedCount} / ${levels.totalCount} 关`,
    icon: Flag,
    tone: 'mint',
  },
  {
    name: 'WrongBook',
    title: '错题本',
    description: '答错自动收录，复练后标记掌握',
    meta: mistakes.items.length ? `${mistakes.unmastered.length} 条待复练` : '暂无错题',
    icon: TriangleAlert,
    tone: 'butter',
  },
  {
    name: 'Analysis',
    title: '学习分析',
    description: '完成率、正确率与薄弱点',
    meta: stats.isEmpty ? '暂无提交记录' : `累计提交 ${stats.totalSubmissions} 次`,
    icon: ChartColumn,
    tone: 'pink',
  },
])

function difficultyLabel(difficulty) {
  return DIFFICULTY_LABELS[difficulty] || difficulty
}
</script>

<template>
  <section class="home-page">
    <h2 class="home-section-title">
      {{ hasActivity ? '继续练习' : '从第一关开始' }}
      <span>{{ allPassed ? '全部通过' : `第 ${focusIndex} / ${levels.totalCount} 关` }}</span>
    </h2>

    <div class="bento-grid">
      <!-- 核心学习入口：视觉优先级最高 -->
      <article class="bento-card is-mint home-hero span-8">
        <div class="home-hero-main">
          <template v-if="allPassed">
            <h3 class="home-hero-title">全部 {{ levels.totalCount }} 关都已通过</h3>
            <p class="home-hero-task">
              可以去错题本复练巩固，或者到学习分析回顾各知识点的掌握情况。
            </p>
          </template>
          <template v-else-if="focusLevel">
            <h3 class="home-hero-title">{{ focusLevel.title }}</h3>
            <p class="home-hero-task">{{ focusTask }}</p>
            <div class="home-hero-tags">
              <span class="tag">第 {{ focusIndex }} / {{ levels.totalCount }} 关</span>
              <span class="tag">{{ difficultyLabel(focusLevel.difficulty) }}</span>
              <span class="tag">{{ focusLevel.knowledgePoint }}</span>
            </div>
          </template>

          <div class="home-hero-actions">
            <RouterLink class="btn is-primary" :to="continueTarget">
              <Play />
              {{ allPassed ? '回顾关卡' : hasActivity ? '继续这一关' : '开始第一关' }}
            </RouterLink>
            <RouterLink class="btn" :to="{ name: 'Quest' }">选择其他关卡</RouterLink>
          </div>

          <div class="home-level-strip">
            <p class="home-level-strip-label">关卡进度</p>
            <ol class="home-level-dots">
              <li v-for="(level, index) in levels.list" :key="level.id">
                <RouterLink
                  class="home-level-dot"
                  :class="{
                    'is-passed': progress.isPassed(level.id),
                    'is-current': focusLevel && level.id === focusLevel.id,
                  }"
                  :to="{ name: 'Quest', query: { level: level.id } }"
                  :title="`第 ${index + 1} 关 · ${level.title}（${
                    progress.isPassed(level.id) ? '已通过' : '未通过'
                  }）`"
                  :aria-label="`第 ${index + 1} 关 ${level.title}，${
                    progress.isPassed(level.id) ? '已通过' : '未通过'
                  }`"
                ></RouterLink>
              </li>
            </ol>
          </div>
        </div>

        <dl class="home-hero-stats">
          <div class="home-hero-stat">
            <dt>完成率</dt>
            <dd>{{ formatPercent(stats.completionRate) }}</dd>
            <span>{{ progress.passedCount }} / {{ levels.totalCount }} 关</span>
          </div>
          <div class="home-hero-stat">
            <dt>正确率</dt>
            <dd>{{ formatPercent(stats.accuracyRate) }}</dd>
            <span>
              {{ stats.isEmpty ? '暂无提交' : `${stats.passedSubmissions} / ${stats.totalSubmissions} 次` }}
            </span>
          </div>
          <div class="home-hero-stat">
            <dt>待复练错题</dt>
            <dd>{{ mistakes.unmastered.length }}</dd>
            <span>共 {{ mistakes.items.length }} 条</span>
          </div>
        </dl>
      </article>

      <!-- 学习进度与目标 -->
      <article class="bento-card is-lavender home-progress span-4">
        <div class="card-head">
          <h3 class="card-title">学习进度</h3>
          <span class="tag">{{ levels.totalCount }} 关</span>
        </div>

        <div class="home-progress-body">
          <ProgressRing
            :value="stats.completionRate"
            :size="104"
            :stroke="9"
            label="完成率"
            class="home-progress-ring"
          >
            <span class="home-progress-percent">{{ formatPercent(stats.completionRate) }}</span>
          </ProgressRing>
          <p class="home-progress-text">
            <template v-if="stats.isEmpty">完成第一关后，这里会显示你的真实进度。</template>
            <template v-else>已通过 {{ progress.passedCount }} 关，还剩 {{ levels.totalCount - progress.passedCount }} 关。</template>
          </p>
        </div>

        <ul class="home-difficulty">
          <li v-for="row in difficultyRows" :key="row.difficulty">
            <div class="home-difficulty-head">
              <span>{{ row.label }}</span>
              <span class="is-num">{{ row.passed }} / {{ row.total }}</span>
            </div>
            <div class="meter">
              <div class="meter-fill" :style="{ width: `${row.percent}%` }"></div>
            </div>
          </li>
        </ul>
      </article>
    </div>

    <h2 class="home-section-title">
      学习概览
      <span>已通过 {{ progress.passedCount }} / {{ levels.totalCount }} 关</span>
    </h2>

    <div class="bento-grid">
      <!-- 知识点概览 -->
      <article class="bento-card span-4">
        <div class="card-head">
          <div>
            <h3 class="card-title">知识点概览</h3>
            <p class="card-note">已通过关卡数 ÷ 该知识点关卡总数</p>
          </div>
          <RouterLink class="btn is-ghost is-sm" :to="{ name: 'Manual' }">
            手册
            <ArrowRight />
          </RouterLink>
        </div>

        <ul class="home-knowledge">
          <li v-for="row in knowledgeRows" :key="row.knowledgePoint">
            <RouterLink
              class="home-knowledge-item"
              :to="{ name: 'Manual', query: { point: row.knowledgePoint } }"
            >
              <span class="home-knowledge-name">{{ row.knowledgePoint }}</span>
              <span class="meter">
                <span class="meter-fill" :style="{ width: `${row.percent}%` }"></span>
              </span>
              <span class="home-knowledge-count is-num">{{ row.passed }} / {{ row.total }}</span>
            </RouterLink>
          </li>
        </ul>
      </article>

      <!-- 学习建议 -->
      <article class="bento-card span-4">
        <div class="card-head">
          <div>
            <h3 class="card-title">学习建议</h3>
            <p class="card-note">
              {{ stats.isEmpty ? '先从基础查询入手' : '薄弱知识点下尚未通过的关卡' }}
            </p>
          </div>
          <span class="home-card-icon" aria-hidden="true">
            <Lightbulb />
          </span>
        </div>

        <ul v-if="suggestions.length" class="home-suggestions">
          <li v-for="level in suggestions" :key="level.id">
            <RouterLink
              class="home-suggestion"
              :to="{ name: 'Quest', query: { level: level.id } }"
            >
              <span class="home-suggestion-text">
                <span class="home-suggestion-title">{{ level.title }}</span>
                <span class="home-suggestion-meta">
                  {{ level.knowledgePoint }} · {{ difficultyLabel(level.difficulty) }}
                </span>
              </span>
              <span class="home-suggestion-arrow">
                <ArrowRight />
              </span>
            </RouterLink>
          </li>
        </ul>
        <p v-else-if="stats.isEmpty" class="home-hint">
          先看知识手册了解 SELECT 的基本用法，再动手写第一道题。遇到问题可以随时查看提示。
        </p>
        <p v-else class="home-hint">
          薄弱知识点下的关卡都已通过，可以到错题本复练巩固。
        </p>
      </article>

      <!-- 最近学习记录 -->
      <article class="bento-card home-recent-card span-4">
        <div class="card-head">
          <div>
            <h3 class="card-title">最近学习记录</h3>
            <p class="card-note">
              {{ recentSubmissions.length ? `最近 ${recentSubmissions.length} 次提交` : '还没有提交记录' }}
            </p>
          </div>
          <span class="home-card-icon is-lavender" aria-hidden="true">
            <History />
          </span>
        </div>

        <ul v-if="recentSubmissions.length" class="home-recent">
          <li v-for="entry in recentSubmissions" :key="entry.key">
            <RouterLink
              class="home-recent-item"
              :to="{ name: 'Quest', query: { level: entry.levelId } }"
            >
              <span
                class="home-recent-dot"
                :class="entry.passed ? 'is-passed' : 'is-failed'"
                aria-hidden="true"
              ></span>
              <span class="home-recent-title">{{ entry.title }}</span>
              <span class="home-recent-state" :class="entry.passed ? 'is-passed' : 'is-failed'">
                {{ entry.passed ? '通过' : '未通过' }}
              </span>
              <span class="home-recent-time is-num">{{ entry.time }}</span>
            </RouterLink>
          </li>
        </ul>
        <p v-else class="home-hint">提交答案后，这里会按时间倒序列出你的作答记录。</p>
      </article>

      <!-- 快捷功能入口 -->
      <RouterLink
        v-for="item in shortcuts"
        :key="item.name"
        class="bento-card home-shortcut span-3"
        :class="`is-${item.tone}`"
        :to="{ name: item.name }"
      >
        <span class="home-shortcut-icon">
          <component :is="item.icon" />
        </span>
        <h3 class="home-shortcut-title">{{ item.title }}</h3>
        <p class="home-shortcut-desc">{{ item.description }}</p>
        <p class="home-shortcut-meta">
          <span>{{ item.meta }}</span>
          <span class="home-shortcut-arrow">
            <ArrowUpRight />
          </span>
        </p>
      </RouterLink>

      <!-- 数据备份 -->
      <DataBackupPanel class="span-7" />

      <!-- 内置数据说明 -->
      <article class="bento-card home-dataset span-5">
        <div class="card-head">
          <div>
            <h3 class="card-title">内置数据说明</h3>
            <p class="card-note">{{ DATASET_INFO.label }} · 共 {{ DATASET_INFO.totalRows }} 条基础记录</p>
          </div>
          <span class="home-card-icon is-mint" aria-hidden="true">
            <Database />
          </span>
        </div>

        <p class="home-dataset-text">
          所有练习数据都是虚构的，不含任何真实个人信息。你的学习记录只保存在这台设备的浏览器里，不会上传到任何服务器。
        </p>

        <ul class="home-dataset-badges">
          <li class="tag is-mint"><ShieldCheck /> 本地存储</li>
          <li class="tag is-butter"><WifiOff /> 断网可用</li>
          <li class="tag is-lavender"><CircleCheck /> {{ DATASET_INFO.label }}</li>
        </ul>

        <details class="home-dataset-details">
          <summary>查看数据表与记录数</summary>
          <ul>
            <li v-for="table in DATASET_INFO.tables" :key="table.name">
              <code>{{ table.name }}</code>
              <span>{{ table.label }}</span>
              <span class="is-num">{{ table.rowCount }} 条</span>
            </li>
          </ul>
        </details>
      </article>
    </div>
  </section>
</template>

<style scoped>
.home-page {
  min-width: 0;
}

.home-section-title {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 16px;
  font-size: 24px;
  font-weight: 650;
  letter-spacing: -0.01em;
  color: var(--text-1);
}

.home-section-title:not(:first-child) {
  margin-top: 32px;
}

.home-section-title span {
  font-size: 18px;
  font-weight: 500;
  color: var(--text-2);
}

/* ---------- 不规则色块 ---------- */

/* 每块色块自带两套轮廓 --blob-a / --blob-b，在两者之间来回形变，同时轻微倾斜与缩放；
 * 倾斜与缩放用独立的 rotate / scale 属性，悬停时写在 transform 上的变化仍然可以叠加 */
@keyframes home-blob-morph {
  0%,
  100% {
    border-radius: var(--blob-a);
    rotate: calc(var(--blob-tilt, 4deg) * -1);
    scale: 1;
  }

  50% {
    border-radius: var(--blob-b);
    rotate: var(--blob-tilt, 4deg);
    scale: var(--blob-grow, 1.08);
  }
}

.home-progress-ring::before,
.home-shortcut::before,
.home-card-icon,
.home-shortcut-icon {
  border-radius: var(--blob-a);
  animation: home-blob-morph var(--blob-duration, 12s) ease-in-out infinite;
  animation-delay: var(--blob-delay, 0s);
}

/* 卡片右上角的小图标：垫一块不规则的小色块 */
.home-card-icon {
  --blob-a: 58% 42% 48% 52% / 52% 46% 54% 48%;
  --blob-b: 42% 58% 52% 48% / 46% 52% 48% 54%;
  --blob-duration: 9s;
  --blob-tilt: 6deg;
  --blob-grow: 1.1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex: none;
  background: var(--tint-butter);
  color: var(--text-1);
}

.home-card-icon svg {
  width: 18px;
  height: 18px;
}

.home-card-icon.is-mint {
  --blob-a: 64% 36% 44% 56% / 50% 62% 38% 50%;
  --blob-b: 36% 64% 56% 44% / 62% 50% 50% 38%;
  --blob-delay: -3s;
  background: var(--tint-mint);
}

.home-card-icon.is-lavender {
  --blob-a: 46% 54% 60% 40% / 44% 54% 42% 56%;
  --blob-b: 54% 46% 40% 60% / 54% 44% 56% 42%;
  --blob-delay: -6s;
  background: var(--tint-lavender);
}

.home-hint {
  font-size: 13px;
  line-height: 1.75;
  color: var(--text-2);
}

/* ---------- 核心入口 ---------- */

.home-hero {
  flex-direction: row;
  align-items: stretch;
  gap: var(--space-6);
  padding: 28px;
  isolation: isolate;
  overflow: hidden;
}

.home-hero-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.home-hero-title {
  --wave-tile: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='8' viewBox='0 0 20 8'%3E%3Cpath d='M-5 4 Q 0 0 5 4 T 15 4 T 25 4' fill='none' stroke='%23000' stroke-width='3'/%3E%3C/svg%3E");
  position: relative;
  align-self: flex-start;
  font-size: 28px;
  font-weight: 650;
  line-height: 1.25;
  letter-spacing: -0.02em;
  color: var(--text-1);
}

/* 标题下方一条手绘波浪线：用横向重复的波形遮罩当笔触，遮罩位移让波纹持续向右流动；
 * 线条贴在标题与任务文字之间，不越出卡片也不碰文字 */
.home-hero-title::before {
  content: '';
  position: absolute;
  z-index: -1;
  bottom: -4px;
  left: -2px;
  right: -18px;
  height: 8px;
  background: var(--tint-mint-deep);
  -webkit-mask-image: var(--wave-tile);
  mask-image: var(--wave-tile);
  -webkit-mask-repeat: repeat-x;
  mask-repeat: repeat-x;
  -webkit-mask-size: 20px 8px;
  mask-size: 20px 8px;
  animation: home-hero-title-wave 2s linear infinite;
}

@keyframes home-hero-title-wave {
  from {
    -webkit-mask-position: 0 0;
    mask-position: 0 0;
  }

  to {
    -webkit-mask-position: 20px 0;
    mask-position: 20px 0;
  }
}

.home-hero-task {
  max-width: 34rem;
  margin-top: 8px;
  font-size: 14px;
  line-height: 1.75;
  color: var(--ink-soft);
}

.home-hero-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}

.home-hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 24px;
}

/* 粉彩卡片上的次要按钮跟随浮层底色，深色下不再是一块挖空的深色 */
.home-hero-actions .btn:not(.is-primary) {
  background: var(--surface-on-tint);
}

.home-hero-actions .btn:not(.is-primary):hover:not(:disabled) {
  background: var(--surface-on-tint-hover);
}

.home-level-strip {
  margin-top: auto;
  padding-top: 24px;
}

.home-level-strip-label {
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--ink-soft);
}

.home-level-dots {
  display: grid;
  grid-template-columns: repeat(24, minmax(0, 1fr));
  gap: 4px;
}

.home-level-dot {
  display: block;
  height: 8px;
  border-radius: 4px;
  background: var(--track-tint);
  transition:
    background-color var(--dur-base) var(--ease),
    transform var(--dur-fast) var(--ease);
}

.home-level-dot:hover {
  transform: scaleY(1.5);
}

.home-level-dot.is-passed {
  background: var(--primary);
}

.home-level-dot.is-current {
  box-shadow: 0 0 0 2px var(--surface-mint), 0 0 0 3.5px var(--primary);
}

.home-hero-stats {
  display: grid;
  grid-template-rows: repeat(3, minmax(0, 1fr));
  gap: 8px;
  flex: none;
  width: 168px;
}

.home-hero-stat {
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 12px 16px;
  border-radius: var(--radius-inner);
  background: var(--surface-on-tint);
}

.home-hero-stat dt {
  font-size: 12px;
  color: var(--text-2);
}

.home-hero-stat dd {
  font-size: 22px;
  font-weight: 650;
  line-height: 1.3;
  letter-spacing: -0.02em;
  color: var(--text-1);
}

.home-hero-stat span {
  font-size: 11.5px;
  color: var(--text-2);
}

/* ---------- 学习进度 ---------- */

.home-progress-body {
  display: flex;
  align-items: center;
  gap: 20px;
}

/* 进度环垫着一块不规则色块：只比环略宽一圈，形变后的最远点仍留在卡片内边距以内，
 * 不越过卡片边缘，也不碰到右侧说明文字与下方分隔线 */
.home-progress-ring {
  --blob-a: 58% 42% 52% 48% / 46% 56% 44% 54%;
  --blob-b: 42% 58% 48% 52% / 56% 46% 54% 44%;
  --blob-duration: 8s;
  --blob-delay: -3s;
  --blob-tilt: 3.5deg;
  --blob-grow: 1.05;
  isolation: isolate;
}

.home-progress-ring::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: -6px -7px -7px -9px;
  background: var(--tint-lavender-deep);
}

.home-progress-percent {
  font-size: 20px;
  font-weight: 650;
  letter-spacing: -0.02em;
  color: var(--text-1);
}

.home-progress-text {
  font-size: 13px;
  line-height: 1.7;
  color: var(--ink-soft);
}

.home-difficulty {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: auto;
  padding-top: 16px;
  border-top: 1px solid var(--border-tint);
}

.home-difficulty-head {
  display: flex;
  justify-content: space-between;
  margin-bottom: 4px;
  font-size: 12px;
  color: var(--text-1);
}

.home-difficulty .meter {
  background: var(--track-tint);
}

/* ---------- 知识点概览 ---------- */

.home-knowledge {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.home-knowledge-item {
  display: grid;
  grid-template-columns: 7.5rem minmax(0, 1fr) 3rem;
  align-items: center;
  gap: 12px;
  padding: 8px;
  border-radius: 8px;
  transition: background-color var(--dur-fast) var(--ease);
}

.home-knowledge-item:hover {
  background: var(--bg-subtle);
}

.home-knowledge-name {
  overflow: hidden;
  font-size: 13px;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.home-knowledge-count {
  font-size: 12px;
  color: var(--text-2);
  text-align: right;
}

/* ---------- 学习建议 ---------- */

.home-suggestions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.home-suggestion {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px;
  border-radius: var(--radius-inner);
  background: var(--tint-mint);
  transition: filter var(--dur-fast) var(--ease);
}

.home-suggestion:hover {
  filter: var(--tint-hover-filter);
}

.home-suggestion-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.home-suggestion-title {
  overflow: hidden;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.home-suggestion-meta {
  font-size: 12px;
  color: var(--text-2);
}

.home-suggestion-arrow {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex: none;
  border-radius: 50%;
  background: var(--surface-on-tint);
  transition: transform var(--dur-fast) var(--ease);
}

.home-suggestion-arrow :deep(svg) {
  width: 15px;
  height: 15px;
}

.home-suggestion:hover .home-suggestion-arrow {
  transform: translateX(2px);
}

/* ---------- 最近学习记录 ---------- */

.home-recent {
  display: flex;
  flex-direction: column;
}

.home-recent-item {
  display: grid;
  grid-template-columns: 8px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 8px;
  padding: 8px;
  border-radius: 8px;
  transition: background-color var(--dur-fast) var(--ease);
}

.home-recent-item:hover {
  background: var(--bg-subtle);
}

.home-recent-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.home-recent-dot.is-passed {
  background: var(--success);
}

.home-recent-dot.is-failed {
  background: var(--danger);
}

.home-recent-title {
  overflow: hidden;
  font-size: 13px;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.home-recent-state {
  font-size: 12px;
  font-weight: 500;
}

.home-recent-state.is-passed {
  color: var(--success);
}

.home-recent-state.is-failed {
  color: var(--danger);
}

.home-recent-time {
  font-size: 12px;
  color: var(--text-2);
}

/* ---------- 快捷入口 ---------- */

.home-shortcut {
  --blob-a: 60% 40% 44% 56% / 52% 60% 40% 48%;
  --blob-b: 40% 60% 56% 44% / 60% 52% 48% 40%;
  --blob-duration: 7s;
  --blob-tilt: 4deg;
  --blob-grow: 1.1;
  gap: 8px;
  padding: 20px;
  isolation: isolate;
  overflow: hidden;
}

/* 右上角的不规则色块，四张卡片各用一种轮廓和相位 */
.home-shortcut::before {
  content: '';
  position: absolute;
  z-index: -1;
  top: -56px;
  right: -44px;
  width: 156px;
  height: 136px;
  background: var(--tint-lavender-deep);
  transition: transform var(--dur-slow) var(--ease);
}

.home-shortcut.is-mint {
  --blob-a: 44% 56% 62% 38% / 58% 42% 58% 42%;
  --blob-b: 56% 44% 38% 62% / 42% 58% 42% 58%;
  --blob-delay: -1.75s;
}

.home-shortcut.is-mint::before {
  background: var(--tint-mint-deep);
}

.home-shortcut.is-butter {
  --blob-a: 56% 44% 38% 62% / 46% 54% 46% 54%;
  --blob-b: 44% 56% 62% 38% / 54% 46% 54% 46%;
  --blob-delay: -3.5s;
}

.home-shortcut.is-butter::before {
  background: var(--tint-butter-deep);
}

.home-shortcut.is-pink {
  --blob-a: 48% 52% 58% 42% / 62% 38% 52% 48%;
  --blob-b: 52% 48% 42% 58% / 38% 62% 48% 52%;
  --blob-delay: -5.25s;
}

.home-shortcut.is-pink::before {
  background: var(--tint-pink-deep);
}

.home-shortcut:hover::before {
  transform: scale(1.08) rotate(8deg);
}

.home-shortcut-icon {
  --blob-a: 58% 42% 48% 52% / 52% 46% 54% 48%;
  --blob-b: 42% 58% 52% 48% / 46% 52% 48% 54%;
  --blob-duration: 9s;
  --blob-tilt: 6deg;
  --blob-grow: 1.1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  margin-bottom: 4px;
  background: var(--surface-on-tint);
}

.home-shortcut.is-mint .home-shortcut-icon {
  --blob-a: 46% 54% 60% 40% / 44% 54% 42% 56%;
  --blob-b: 54% 46% 40% 60% / 54% 44% 56% 42%;
}

.home-shortcut.is-butter .home-shortcut-icon {
  --blob-a: 64% 36% 44% 56% / 50% 62% 38% 50%;
  --blob-b: 36% 64% 56% 44% / 62% 50% 50% 38%;
}

.home-shortcut.is-pink .home-shortcut-icon {
  --blob-a: 42% 58% 52% 48% / 60% 44% 56% 40%;
  --blob-b: 58% 42% 48% 52% / 44% 60% 40% 56%;
}

.home-shortcut-icon :deep(svg) {
  width: 20px;
  height: 20px;
}

.home-shortcut-title {
  font-size: 16px;
  font-weight: 600;
}

.home-shortcut-desc {
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--ink-soft);
}

.home-shortcut-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: auto;
  padding-top: 12px;
  font-size: 12px;
  font-weight: 600;
}

.home-shortcut-arrow {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex: none;
  border-radius: 50%;
  background: var(--surface-on-tint);
  transition: transform var(--dur-fast) var(--ease);
}

.home-shortcut-arrow :deep(svg) {
  width: 16px;
  height: 16px;
}

.home-shortcut:hover .home-shortcut-arrow {
  transform: translate(2px, -2px);
}

/* ---------- 内置数据说明 ---------- */

.home-dataset-text {
  font-size: 13px;
  line-height: 1.75;
  color: var(--text-2);
}

.home-dataset-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.home-dataset-details {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--border);
}

.home-dataset-details summary {
  cursor: pointer;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-2);
  transition: color var(--dur-fast) var(--ease);
}

.home-dataset-details summary:hover {
  color: var(--text-1);
}

.home-dataset-details ul {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
}

.home-dataset-details li {
  display: grid;
  grid-template-columns: 6.5rem minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: var(--text-2);
}

.home-dataset-details code {
  padding: 0 8px;
  border-radius: 5px;
  background: var(--bg-subtle);
  font-size: 12px;
  color: var(--text-1);
}

/* ---------- 响应式 ---------- */

@media (max-width: 1180px) {
  .home-hero {
    flex-direction: column;
  }

  .home-hero-stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-template-rows: none;
    width: 100%;
  }

  /* 双列下这两张卡片单独占半行会留白，改为整行 */
  .bento-grid > .home-progress,
  .bento-grid > .home-recent-card {
    grid-column: 1 / -1;
  }
}

@media (max-width: 720px) {
  .home-hero {
    padding: 20px;
  }

  .home-hero-title {
    font-size: 22px;
  }

  .home-hero-title::before {
    bottom: -3px;
    left: -2px;
    right: -12px;
  }

  .home-hero-stats {
    grid-template-columns: minmax(0, 1fr);
  }

  .home-hero-stat {
    flex-direction: row;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }

  .home-knowledge-item {
    grid-template-columns: 6.5rem minmax(0, 1fr) 2.75rem;
    gap: 8px;
  }
}
</style>
