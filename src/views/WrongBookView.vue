<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CircleCheck, FilterX, Play, RotateCcw, TriangleAlert } from 'lucide-vue-next'

import EmptyState from '../components/EmptyState.vue'
import { useLevelsStore } from '../stores/levels'
import { useMistakesStore } from '../stores/mistakes'
import { formatDateTime } from '../utils/format'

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
const route = useRoute()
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

function practice(item) {
  router.push({ name: 'Quest', query: { level: item.levelId, retry: item.id } })
}

function openLevel(item) {
  router.push({ name: 'Quest', query: { level: item.levelId } })
}

function resetFilters() {
  knowledgeFilter.value = 'all'
  masteryFilter.value = MASTERY_FILTER.ALL
  router.replace({ name: 'WrongBook' })
}

watch(
  () => route.query.point,
  (point) => {
    if (typeof point !== 'string') return
    if (knowledgeOptions.value.includes(point)) knowledgeFilter.value = point
  },
  { immediate: true },
)
</script>

<template>
  <section class="wrongbook-page">
    <EmptyState
      v-if="!hasMistakes"
      title="还没有错题"
      description="在闯关页提交错误答案后，题目会自动收录到这里；复练通过即可标记为已掌握。"
      :icon="TriangleAlert"
    >
      <RouterLink class="btn is-primary" :to="{ name: 'Quest' }">
        <Play />
        去闯关
      </RouterLink>
    </EmptyState>

    <div v-else class="bento-grid">
      <!-- 概览 -->
      <article class="bento-card is-butter wrongbook-summary span-4">
        <div class="card-head">
          <h2 class="card-title">错题概览</h2>
          <TriangleAlert class="wrongbook-summary-icon" />
        </div>
        <div class="wrongbook-summary-stats">
          <div>
            <p class="stat-label">未掌握</p>
            <p class="stat-value">{{ unmasteredCount }}</p>
            <p class="stat-detail">共 {{ mistakes.items.length }} 条错题</p>
          </div>
          <div>
            <p class="stat-label">掌握率</p>
            <p class="stat-value">{{ masteryRateText }}</p>
            <p class="stat-detail">复练通过后自动更新</p>
          </div>
        </div>
      </article>

      <!-- 筛选 -->
      <article class="bento-card wrongbook-filters span-8">
        <div class="wrongbook-filter">
          <label class="field-label" for="wrongbook-knowledge">知识点</label>
          <select id="wrongbook-knowledge" v-model="knowledgeFilter" class="field">
            <option value="all">全部知识点</option>
            <option v-for="point in knowledgeOptions" :key="point" :value="point">
              {{ point }}（{{ mistakes.byKnowledgePoint[point].total }}）
            </option>
          </select>
        </div>

        <div class="wrongbook-filter">
          <span class="field-label">掌握状态</span>
          <div class="segmented" role="group" aria-label="掌握状态">
            <button
              v-for="option in MASTERY_OPTIONS"
              :key="option.value"
              type="button"
              class="seg-btn"
              :class="{ 'is-active': masteryFilter === option.value }"
              @click="masteryFilter = option.value"
            >
              {{ option.label }}
            </button>
          </div>
        </div>

        <p class="wrongbook-filter-count">筛选结果 {{ filteredItems.length }} 条</p>
      </article>

      <div class="span-12">
        <EmptyState
          v-if="!filteredItems.length"
          title="没有符合条件的错题"
          description="当前知识点与掌握状态下没有错题，可以切换筛选条件查看其他记录。"
          :icon="FilterX"
        >
          <button type="button" class="btn" @click="resetFilters">清除筛选</button>
        </EmptyState>

        <ul v-else class="wrongbook-list">
          <li v-for="item in filteredItems" :key="item.id" class="bento-card wrongbook-card">
            <div class="wrongbook-card-head">
              <div>
                <h2 class="wrongbook-card-title">{{ levelTitle(item) }}</h2>
                <div class="wrongbook-card-tags">
                  <span class="tag is-lavender">{{ item.knowledgePoint }}</span>
                  <span class="tag" :class="item.mastered ? 'is-success' : 'is-danger'">
                    <CircleCheck v-if="item.mastered" />
                    {{ item.mastered ? '已掌握' : '未掌握' }}
                  </span>
                  <span class="tag">答错 {{ item.wrongCount }} 次</span>
                </div>
              </div>
              <div class="wrongbook-card-actions">
                <button type="button" class="btn is-primary" @click="practice(item)">
                  <RotateCcw />
                  复练本题
                </button>
                <button type="button" class="btn" @click="openLevel(item)">返回关卡</button>
              </div>
            </div>

            <div class="wrongbook-card-body">
              <div class="wrongbook-block">
                <p class="wrongbook-block-label">原题</p>
                <p class="wrongbook-question">{{ item.questionText || '（原题描述缺失）' }}</p>
              </div>

              <div class="wrongbook-block">
                <p class="wrongbook-block-label">最近一次错误 SQL</p>
                <pre class="code-block">{{ item.lastWrongSql || '（无记录）' }}</pre>
              </div>

              <div v-if="item.lastErrorMessage" class="wrongbook-block">
                <p class="wrongbook-block-label">最近一次错误反馈</p>
                <p class="wrongbook-feedback">{{ item.lastErrorMessage }}</p>
              </div>
            </div>

            <div class="wrongbook-meta">
              <span>首次收录 {{ formatDateTime(item.createdAt) }}</span>
              <span>最近答错 {{ formatDateTime(item.lastWrongAt) }}</span>
              <span>复练 {{ item.retryCount }} 次</span>
              <span v-if="item.lastRetryAt">最近复练 {{ formatDateTime(item.lastRetryAt) }}</span>
              <span v-if="item.retryPassedAt">复练通过 {{ formatDateTime(item.retryPassedAt) }}</span>
            </div>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<style scoped>
.wrongbook-page {
  min-width: 0;
}

.wrongbook-summary-icon {
  width: 18px;
  height: 18px;
  flex: none;
  color: var(--text-1);
}

.wrongbook-summary-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-top: auto;
}

.wrongbook-filters {
  flex-direction: row;
  align-items: flex-end;
  gap: 16px;
  flex-wrap: wrap;
}

.wrongbook-filter {
  display: flex;
  flex-direction: column;
  min-width: 200px;
}

.wrongbook-filter .field {
  min-width: 200px;
}

.wrongbook-filter-count {
  margin-left: auto;
  padding-bottom: 8px;
  font-size: 12.5px;
  color: var(--text-2);
}

.wrongbook-list {
  display: flex;
  flex-direction: column;
  gap: var(--bento-gap);
}

.wrongbook-card {
  gap: 16px;
}

.wrongbook-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.wrongbook-card-title {
  font-size: 17px;
  font-weight: 600;
  color: var(--text-1);
}

.wrongbook-card-tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 8px;
}

.wrongbook-card-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.wrongbook-card-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px 24px;
}

.wrongbook-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.wrongbook-block:last-child:nth-child(odd) {
  grid-column: 1 / -1;
}

.wrongbook-block-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-2);
}

.wrongbook-question {
  font-size: 13.5px;
  line-height: 1.75;
  color: var(--text-1);
}

.wrongbook-feedback {
  padding: 12px;
  border-radius: var(--radius-inner);
  background: var(--danger-bg);
  color: var(--danger);
  font-size: 13px;
  line-height: 1.65;
}

.wrongbook-meta {
  display: flex;
  gap: 4px 20px;
  flex-wrap: wrap;
  padding-top: 12px;
  border-top: 1px solid var(--border);
  font-size: 12px;
  color: var(--text-2);
}

@media (max-width: 1180px) {
  .wrongbook-card-body {
    grid-template-columns: minmax(0, 1fr);
  }

  .wrongbook-block:last-child:nth-child(odd) {
    grid-column: auto;
  }
}

@media (max-width: 720px) {
  .wrongbook-filters {
    flex-direction: column;
    align-items: stretch;
  }

  .wrongbook-filter,
  .wrongbook-filter .field {
    min-width: 0;
  }

  .wrongbook-filter-count {
    margin-left: 0;
    padding-bottom: 0;
  }

  .wrongbook-card-actions {
    width: 100%;
  }

  .wrongbook-card-actions .btn {
    flex: 1;
  }
}
</style>
