<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

import EmptyState from '../components/EmptyState.vue'
import { useLevelsStore } from '../stores/levels'
import { useMistakesStore } from '../stores/mistakes'

const MASTERY_FILTER = Object.freeze({
  ALL: 'all',
  UNMASTERED: 'unmastered',
  MASTERED: 'mastered',
})

const MASTERY_OPTIONS = Object.freeze([
  { value: MASTERY_FILTER.ALL, label: '全部状态' },
  { value: MASTERY_FILTER.UNMASTERED, label: '未掌握' },
  { value: MASTERY_FILTER.MASTERED, label: '已掌握' },
])

const router = useRouter()
const mistakes = useMistakesStore()
const levels = useLevelsStore()

const knowledgeFilter = ref('all')
const masteryFilter = ref(MASTERY_FILTER.ALL)

const knowledgeOptions = computed(() => Object.keys(mistakes.byKnowledgePoint))
const hasMistakes = computed(() => mistakes.items.length > 0)

const filteredItems = computed(() =>
  mistakes.items
    .filter((item) => {
      const knowledgeMatched =
        knowledgeFilter.value === 'all' || item.knowledgePoint === knowledgeFilter.value
      const masteryMatched =
        masteryFilter.value === MASTERY_FILTER.ALL ||
        (masteryFilter.value === MASTERY_FILTER.MASTERED ? item.mastered : !item.mastered)
      return knowledgeMatched && masteryMatched
    })
    .sort((left, right) => right.lastWrongAt - left.lastWrongAt),
)

const unmasteredCount = computed(() => mistakes.unmastered.length)
const masteryRateText = computed(() =>
  mistakes.masteryRate === null ? '数据不足' : `${Math.round(mistakes.masteryRate * 100)}%`,
)

function levelTitle(item) {
  return levels.byId(item.levelId)?.title || item.levelId
}

function formatTimestamp(timestamp) {
  if (!timestamp) return '—'
  return new Date(timestamp).toLocaleString('zh-CN', { hour12: false })
}

function practice(item) {
  router.push({ name: 'Quest', query: { level: item.levelId, retry: item.id } })
}

function openLevel(item) {
  router.push({ name: 'Quest', query: { level: item.levelId } })
}

function resetFilters() {
  knowledgeFilter.value = 'all'
  masteryFilter.value = MASTERY_FILTER.ALL
}
</script>

<template>
  <section class="wrongbook-page">
    <header class="wrongbook-header">
      <div>
        <h1>错题本</h1>
        <p class="wrongbook-subtitle">答错的题目自动收录，复练通过后更新掌握状态。</p>
      </div>
      <p v-if="hasMistakes" class="wrongbook-summary">
        共 {{ mistakes.items.length }} 条 · 未掌握 {{ unmasteredCount }} 条 · 掌握率
        {{ masteryRateText }}
      </p>
    </header>

    <EmptyState
      v-if="!hasMistakes"
      title="还没有错题"
      description="在闯关页提交错误答案后，题目会自动收录到这里；复练通过即可标记为已掌握。"
      icon="M12 3.75 2.75 20.25h18.5L12 3.75Zm0 6v5.25m0 2.25v.75"
    >
      <RouterLink class="wrongbook-button is-primary" :to="{ name: 'Quest' }">去闯关</RouterLink>
    </EmptyState>

    <template v-else>
      <div class="wrongbook-filters">
        <label class="wrongbook-filter">
          <span>知识点</span>
          <select v-model="knowledgeFilter">
            <option value="all">全部知识点</option>
            <option v-for="point in knowledgeOptions" :key="point" :value="point">
              {{ point }}（{{ mistakes.byKnowledgePoint[point].total }}）
            </option>
          </select>
        </label>

        <div class="wrongbook-filter">
          <span>掌握状态</span>
          <div class="wrongbook-segment">
            <button
              v-for="option in MASTERY_OPTIONS"
              :key="option.value"
              type="button"
              :class="['wrongbook-segment-button', { 'is-active': masteryFilter === option.value }]"
              @click="masteryFilter = option.value"
            >
              {{ option.label }}
            </button>
          </div>
        </div>

        <p class="wrongbook-filter-count">筛选结果 {{ filteredItems.length }} 条</p>
      </div>

      <EmptyState
        v-if="!filteredItems.length"
        title="没有符合条件的错题"
        description="当前知识点与掌握状态下没有错题，可切换筛选条件查看其他记录。"
        icon="M4.5 6.75h15M6.75 12h10.5M9.75 17.25h4.5"
      >
        <button type="button" class="wrongbook-button" @click="resetFilters">清除筛选</button>
      </EmptyState>

      <ul v-else class="wrongbook-list">
        <li v-for="item in filteredItems" :key="item.id" class="wrongbook-card">
          <div class="wrongbook-card-head">
            <div>
              <h2 class="wrongbook-card-title">{{ levelTitle(item) }}</h2>
              <div class="wrongbook-card-tags">
                <span class="wrongbook-chip">{{ item.knowledgePoint }}</span>
                <span
                  class="wrongbook-chip"
                  :class="item.mastered ? 'is-mastered' : 'is-unmastered'"
                >
                  {{ item.mastered ? '已掌握' : '未掌握' }}
                </span>
                <span class="wrongbook-chip is-muted">答错 {{ item.wrongCount }} 次</span>
              </div>
            </div>
            <div class="wrongbook-card-actions">
              <button type="button" class="wrongbook-button is-primary" @click="practice(item)">
                复练本题
              </button>
              <button type="button" class="wrongbook-button" @click="openLevel(item)">
                返回关卡
              </button>
            </div>
          </div>

          <div class="wrongbook-block">
            <p class="wrongbook-block-label">原题</p>
            <p class="wrongbook-question">{{ item.questionText || '（原题描述缺失）' }}</p>
          </div>

          <div class="wrongbook-block">
            <p class="wrongbook-block-label">最近一次错误 SQL</p>
            <pre class="wrongbook-code">{{ item.lastWrongSql || '（无记录）' }}</pre>
          </div>

          <div v-if="item.lastErrorMessage" class="wrongbook-block">
            <p class="wrongbook-block-label">最近一次错误反馈</p>
            <p class="wrongbook-feedback">{{ item.lastErrorMessage }}</p>
          </div>

          <div class="wrongbook-meta">
            <span>首次收录 {{ formatTimestamp(item.createdAt) }}</span>
            <span>最近答错 {{ formatTimestamp(item.lastWrongAt) }}</span>
            <span>复练 {{ item.retryCount }} 次</span>
            <span v-if="item.lastRetryAt">最近复练 {{ formatTimestamp(item.lastRetryAt) }}</span>
            <span v-if="item.retryPassedAt">复练通过 {{ formatTimestamp(item.retryPassedAt) }}</span>
          </div>
        </li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.wrongbook-page {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.wrongbook-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.wrongbook-subtitle {
  margin-top: 0.25rem;
  font-size: 0.875rem;
  opacity: 0.7;
}

.wrongbook-summary {
  font-size: 0.8125rem;
  opacity: 0.75;
}

.wrongbook-filters {
  display: flex;
  align-items: flex-end;
  gap: 1rem;
  flex-wrap: wrap;
  padding: 0.9rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-background-soft);
}

.wrongbook-filter {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  font-size: 0.75rem;
  opacity: 0.9;
}

.wrongbook-filter select {
  min-width: 12rem;
  padding: 0.35rem 0.55rem;
  border: 1px solid var(--color-border-hover);
  border-radius: 8px;
  background: var(--color-background-soft);
  color: var(--color-text);
  font-size: 0.8125rem;
}

.wrongbook-segment {
  display: inline-flex;
  padding: 0.15rem;
  border: 1px solid var(--color-border-hover);
  border-radius: 8px;
  background: var(--color-background-mute);
}

.wrongbook-segment-button {
  padding: 0.25rem 0.7rem;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--color-text);
  font-size: 0.8125rem;
  cursor: pointer;
}

.wrongbook-segment-button.is-active {
  background: var(--color-background);
  color: hsla(160, 100%, 28%, 1);
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
}

.wrongbook-filter-count {
  margin-left: auto;
  font-size: 0.8125rem;
  opacity: 0.7;
}

.wrongbook-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  list-style: none;
}

.wrongbook-card {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  padding: 1.1rem;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-background-soft);
}

.wrongbook-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.wrongbook-card-title {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-heading);
}

.wrongbook-card-tags {
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
  margin-top: 0.35rem;
}

.wrongbook-chip {
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  background: hsla(160, 100%, 37%, 0.14);
  font-size: 0.75rem;
  font-weight: 600;
  color: hsla(160, 100%, 26%, 1);
}

.wrongbook-chip.is-muted {
  background: var(--color-background-mute);
  color: var(--color-text);
  font-weight: 500;
  opacity: 0.8;
}

.wrongbook-chip.is-unmastered {
  background: rgba(220, 38, 38, 0.12);
  color: rgb(153, 27, 27);
}

.wrongbook-chip.is-mastered {
  background: rgba(22, 163, 74, 0.14);
  color: rgb(21, 128, 61);
}

.wrongbook-card-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.wrongbook-button {
  padding: 0.4rem 0.85rem;
  border: 1px solid var(--color-border-hover);
  border-radius: 8px;
  background: var(--color-background-soft);
  color: var(--color-text);
  font-size: 0.8125rem;
  cursor: pointer;
  text-decoration: none;
  transition: background-color 0.2s;
}

.wrongbook-button:hover {
  background: var(--color-background-mute);
}

.wrongbook-button.is-primary {
  border-color: hsla(160, 100%, 30%, 1);
  background: hsla(160, 100%, 30%, 1);
  color: #fff;
}

.wrongbook-button.is-primary:hover {
  background: hsla(160, 100%, 26%, 1);
}

.wrongbook-block {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.wrongbook-block-label {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-heading);
  opacity: 0.8;
}

.wrongbook-question {
  font-size: 0.875rem;
}

.wrongbook-code {
  padding: 0.6rem 0.7rem;
  border-radius: 8px;
  background: var(--color-background-mute);
  font-family: 'Cascadia Code', 'Fira Code', Consolas, monospace;
  font-size: 0.75rem;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-word;
}

.wrongbook-feedback {
  font-size: 0.8125rem;
  color: rgb(153, 27, 27);
}

.wrongbook-meta {
  display: flex;
  gap: 0.4rem 1rem;
  flex-wrap: wrap;
  padding-top: 0.5rem;
  border-top: 1px dashed var(--color-border);
  font-size: 0.75rem;
  opacity: 0.65;
}

@media (max-width: 640px) {
  .wrongbook-filter select {
    min-width: 0;
    width: 100%;
  }

  .wrongbook-filter-count {
    margin-left: 0;
  }
}
</style>
