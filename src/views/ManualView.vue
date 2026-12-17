<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  BookOpen,
  CircleCheck,
  CircleX,
  Flag,
  Play,
  Search,
  TriangleAlert,
  X,
} from 'lucide-vue-next'

import EmptyState from '../components/EmptyState.vue'
import { HANDBOOK_ENTRIES } from '../data/handbook'
import { useLevelsStore } from '../stores/levels'
import { useProgressStore } from '../stores/progress'

const levels = useLevelsStore()
const progress = useProgressStore()
const route = useRoute()
const router = useRouter()

const selectedPoint = ref(HANDBOOK_ENTRIES[0].knowledgePoint)
const searchQuery = ref('')

const normalizedQuery = computed(() => searchQuery.value.trim().toLowerCase())
const isSearching = computed(() => normalizedQuery.value.length > 0)

function matchesEntry(entry, query) {
  if (!query) return true
  const haystack = [
    entry.knowledgePoint,
    entry.title,
    entry.summary,
    entry.source,
    ...entry.keywords,
    ...entry.examples.flatMap((example) => [example.title, example.sql, example.note]),
    ...entry.commonMistakes.flatMap((item) => [item.mistake, item.fix]),
  ]
    .join(' ')
    .toLowerCase()
  return haystack.includes(query)
}

const matchedEntries = computed(() =>
  HANDBOOK_ENTRIES.filter((entry) => matchesEntry(entry, normalizedQuery.value)),
)

const activeEntry = computed(
  () => HANDBOOK_ENTRIES.find((entry) => entry.knowledgePoint === selectedPoint.value) || null,
)

const displayedEntries = computed(() =>
  isSearching.value ? matchedEntries.value : activeEntry.value ? [activeEntry.value] : [],
)

const activeLevels = computed(() =>
  activeEntry.value ? levels.byKnowledgePoint(activeEntry.value.knowledgePoint) : [],
)

function countLevels(knowledgePoint) {
  return levels.byKnowledgePoint(knowledgePoint).length
}

function countPassed(knowledgePoint) {
  return levels.byKnowledgePoint(knowledgePoint).filter((level) => progress.isPassed(level.id)).length
}

function selectCategory(knowledgePoint) {
  selectedPoint.value = knowledgePoint
  searchQuery.value = ''
  router.replace({ name: 'Manual', query: { point: knowledgePoint } })
}

function jumpToLevel(levelId) {
  router.push({ name: 'Quest', query: { level: levelId } })
}

function practiceKnowledgePoint(knowledgePoint) {
  const group = levels.byKnowledgePoint(knowledgePoint)
  const target = group.find((level) => !progress.isPassed(level.id)) || group[0]
  if (target) jumpToLevel(target.id)
}

watch(
  () => route.query.point,
  (point) => {
    if (typeof point !== 'string') return
    if (!HANDBOOK_ENTRIES.some((entry) => entry.knowledgePoint === point)) return
    selectedPoint.value = point
    searchQuery.value = ''
  },
  { immediate: true },
)
</script>

<template>
  <section class="handbook-page">
    <div class="bento-grid">
      <!-- 分类目录 -->
      <nav class="bento-card handbook-nav span-3" aria-label="知识点分类">
        <div class="card-head">
          <h2 class="card-title">知识点</h2>
          <span class="tag">{{ HANDBOOK_ENTRIES.length }} 个</span>
        </div>

        <div class="handbook-nav-list">
          <button
            v-for="entry in HANDBOOK_ENTRIES"
            :key="entry.knowledgePoint"
            type="button"
            :class="[
              'handbook-nav-item',
              { 'is-active': !isSearching && entry.knowledgePoint === selectedPoint },
            ]"
            @click="selectCategory(entry.knowledgePoint)"
          >
            <span class="handbook-nav-label">{{ entry.knowledgePoint }}</span>
            <span class="handbook-nav-meta is-num">
              {{ countPassed(entry.knowledgePoint) }}/{{ countLevels(entry.knowledgePoint) }}
            </span>
          </button>
        </div>

        <p class="handbook-nav-hint">右侧数字是「已通过 / 该知识点关卡数」。</p>
      </nav>

      <!-- 讲解内容 -->
      <div class="handbook-content span-9">
        <div class="bento-card handbook-toolbar">
          <label class="field-shell handbook-search">
            <Search />
            <input
              v-model="searchQuery"
              type="search"
              placeholder="搜索知识点、SQL 关键字或常见错误"
              aria-label="搜索知识手册"
            />
            <button
              v-if="isSearching"
              type="button"
              class="icon-btn handbook-search-clear"
              aria-label="清空搜索"
              @click="searchQuery = ''"
            >
              <X />
            </button>
          </label>
          <p v-if="isSearching" class="handbook-search-summary">
            「{{ searchQuery.trim() }}」命中 {{ matchedEntries.length }} 个知识点
          </p>
        </div>

        <EmptyState
          v-if="!displayedEntries.length"
          title="没有找到匹配的知识点"
          description="换一个关键词试试，例如 SELECT、WHERE、JOIN、分组、子查询、事务。"
          :icon="Search"
        >
          <button type="button" class="btn" @click="searchQuery = ''">清除搜索</button>
        </EmptyState>

        <article
          v-for="entry in displayedEntries"
          :key="entry.knowledgePoint"
          class="bento-card handbook-entry"
        >
          <header class="handbook-entry-head">
            <div class="handbook-entry-title">
              <p class="handbook-entry-point">{{ entry.knowledgePoint }}</p>
              <h2 class="handbook-entry-heading">{{ entry.title }}</h2>
            </div>
            <button
              type="button"
              class="btn is-primary"
              :disabled="!countLevels(entry.knowledgePoint)"
              @click="practiceKnowledgePoint(entry.knowledgePoint)"
            >
              <Play />
              去练习这个知识点
            </button>
          </header>

          <p class="handbook-summary">{{ entry.summary }}</p>

          <div class="handbook-columns">
            <section class="handbook-section">
              <h3 class="handbook-section-title">
                <BookOpen />
                示例
              </h3>
              <div class="handbook-examples">
                <div
                  v-for="(example, index) in entry.examples"
                  :key="index"
                  class="handbook-example"
                >
                  <p class="handbook-example-title">{{ example.title }}</p>
                  <pre class="code-block">{{ example.sql }}</pre>
                  <p class="handbook-example-note">{{ example.note }}</p>
                </div>
              </div>
            </section>

            <section class="handbook-section">
              <h3 class="handbook-section-title">
                <TriangleAlert />
                常见错误
              </h3>
              <ul class="handbook-mistakes">
                <li
                  v-for="(item, index) in entry.commonMistakes"
                  :key="index"
                  class="handbook-mistake"
                >
                  <p class="handbook-mistake-text">
                    <CircleX />
                    <span>{{ item.mistake }}</span>
                  </p>
                  <p class="handbook-mistake-fix">
                    <CircleCheck />
                    <span>{{ item.fix }}</span>
                  </p>
                </li>
              </ul>
            </section>
          </div>

          <section v-if="!isSearching" class="handbook-section">
            <h3 class="handbook-section-title">
              <Flag />
              对应关卡
            </h3>
            <div class="handbook-levels">
              <button
                v-for="level in activeLevels"
                :key="level.id"
                type="button"
                class="handbook-level"
                :class="{ 'is-passed': progress.isPassed(level.id) }"
                @click="jumpToLevel(level.id)"
              >
                <CircleCheck v-if="progress.isPassed(level.id)" />
                <span class="handbook-level-title">{{ level.title }}</span>
                <span class="handbook-level-meta">
                  {{ progress.isPassed(level.id) ? '已通过' : '未通过' }}
                </span>
              </button>
            </div>
          </section>

          <p class="handbook-source">出处：{{ entry.source }}</p>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.handbook-page {
  min-width: 0;
}

.handbook-nav {
  position: sticky;
  top: 24px;
  gap: 12px;
}

.handbook-nav-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.handbook-nav-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border: none;
  border-radius: var(--radius-btn);
  background: transparent;
  color: var(--text-2);
  font-size: 13.5px;
  text-align: left;
  transition:
    background-color var(--dur-fast) var(--ease),
    color var(--dur-fast) var(--ease);
}

.handbook-nav-item:hover {
  background: var(--bg-hover);
  color: var(--text-1);
}

.handbook-nav-item.is-active {
  background: var(--primary-solid);
  color: var(--on-primary);
  font-weight: 600;
}

.handbook-nav-meta {
  font-size: 11.5px;
  opacity: 0.75;
}

.handbook-nav-hint {
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--text-3);
}

.handbook-content {
  display: flex;
  flex-direction: column;
  gap: var(--bento-gap);
  min-width: 0;
}

.handbook-toolbar {
  gap: 8px;
  padding: 16px;
}

.handbook-search {
  width: 100%;
}

.handbook-search-clear {
  width: 22px;
  height: 22px;
}

.handbook-search-clear :deep(svg) {
  width: 13px;
  height: 13px;
}

.handbook-search-summary {
  font-size: 12px;
  color: var(--text-2);
}

.handbook-entry {
  gap: 20px;
}

.handbook-entry-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.handbook-entry-point {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-2);
}

.handbook-entry-heading {
  margin-top: 4px;
  font-size: 20px;
  font-weight: 650;
  color: var(--text-1);
}

.handbook-summary {
  font-size: 14px;
  line-height: 1.8;
  color: var(--text-1);
}

.handbook-columns {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 24px;
}

.handbook-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.handbook-section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-2);
}

.handbook-section-title :deep(svg) {
  width: 15px;
  height: 15px;
  color: var(--text-3);
}

.handbook-examples {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.handbook-example {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
  border-radius: var(--radius-inner);
  background: var(--bg-subtle);
}

.handbook-example-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.handbook-example-note {
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--text-2);
}

.handbook-mistakes {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.handbook-mistake {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
  border-radius: var(--radius-inner);
  background: var(--bg-subtle);
  font-size: 13px;
  line-height: 1.65;
}

.handbook-mistake-text,
.handbook-mistake-fix {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.handbook-mistake-text {
  color: var(--text-1);
}

.handbook-mistake-text :deep(svg) {
  width: 15px;
  height: 15px;
  flex: none;
  margin-top: 3px;
  color: var(--danger);
}

.handbook-mistake-fix {
  color: var(--text-2);
}

.handbook-mistake-fix :deep(svg) {
  width: 15px;
  height: 15px;
  flex: none;
  margin-top: 3px;
  color: var(--success);
}

.handbook-levels {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.handbook-level {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border: none;
  border-radius: var(--radius-btn);
  background: var(--bg-subtle);
  color: var(--text-1);
  font-size: 13px;
  transition:
    background-color var(--dur-fast) var(--ease),
    border-color var(--dur-fast) var(--ease),
    transform var(--dur-fast) var(--ease);
}

.handbook-level:hover {
  background: var(--bg-hover);
}

.handbook-level:active {
  transform: scale(0.98);
}

.handbook-level.is-passed {
  background: var(--success-bg);
}

.handbook-level :deep(svg) {
  width: 14px;
  height: 14px;
  color: var(--success);
}

.handbook-level-meta {
  font-size: 11.5px;
  color: var(--text-2);
}

.handbook-level.is-passed .handbook-level-meta {
  color: var(--success);
}

.handbook-source {
  padding-top: 12px;
  border-top: 1px solid var(--border);
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-2);
  word-break: break-word;
}

@media (max-width: 1180px) {
  .handbook-nav {
    position: static;
  }

  .handbook-nav-list {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 8px;
  }

  .handbook-nav-item {
    flex: 0 0 auto;
    gap: 8px;
    background: var(--bg-subtle);
  }

  .handbook-nav-hint {
    display: none;
  }

  .handbook-columns {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
