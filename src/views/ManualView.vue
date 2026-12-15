<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

import EmptyState from '../components/EmptyState.vue'
import { HANDBOOK_ENTRIES } from '../data/handbook'
import { useLevelsStore } from '../stores/levels'
import { useProgressStore } from '../stores/progress'

const levels = useLevelsStore()
const progress = useProgressStore()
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

function countLevels(knowledgePoint) {
  return levels.byKnowledgePoint(knowledgePoint).length
}

function countPassed(knowledgePoint) {
  return levels.byKnowledgePoint(knowledgePoint).filter((level) => progress.isPassed(level.id)).length
}

function levelsFor(knowledgePoint) {
  return levels.byKnowledgePoint(knowledgePoint)
}

function selectCategory(knowledgePoint) {
  selectedPoint.value = knowledgePoint
  searchQuery.value = ''
}

function jumpToLevel(levelId) {
  router.push({ name: 'Quest', query: { level: levelId } })
}

function practiceKnowledgePoint(knowledgePoint) {
  const group = levelsFor(knowledgePoint)
  const target = group.find((level) => !progress.isPassed(level.id)) || group[0]
  if (target) jumpToLevel(target.id)
}
</script>

<template>
  <section class="handbook-page">
    <header class="handbook-header">
      <div>
        <h1>知识手册</h1>
        <p class="handbook-subtitle">7 个课程知识点：讲解、示例、常见错误与资料出处，可直接跳转对应关卡。</p>
      </div>
      <label class="handbook-search">
        <span class="handbook-search-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <circle cx="11" cy="11" r="6.25" />
            <path d="m15.75 15.75 4.5 4.5" stroke-linecap="round" />
          </svg>
        </span>
        <input
          v-model="searchQuery"
          type="search"
          placeholder="搜索知识点、SQL 关键字或常见错误"
          aria-label="搜索知识手册"
        />
        <button
          v-if="isSearching"
          type="button"
          class="handbook-search-clear"
          @click="searchQuery = ''"
        >
          清除
        </button>
      </label>
    </header>

    <div class="handbook-layout">
      <nav class="handbook-nav" aria-label="知识点分类">
        <p class="handbook-nav-title">分类浏览</p>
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
          <span class="handbook-nav-meta">
            {{ countPassed(entry.knowledgePoint) }}/{{ countLevels(entry.knowledgePoint) }} 关
          </span>
        </button>
      </nav>

      <div class="handbook-content">
        <p v-if="isSearching" class="handbook-search-summary">
          关键词「{{ searchQuery.trim() }}」命中 {{ matchedEntries.length }} 个知识点
        </p>

        <EmptyState
          v-if="!displayedEntries.length"
          title="没有找到匹配的知识点"
          description="换一个关键词试试，例如 SELECT、WHERE、JOIN、分组、子查询、事务。"
          icon="M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm4.75 11.25 4 4"
        >
          <button type="button" class="handbook-button" @click="searchQuery = ''">清除搜索</button>
        </EmptyState>

        <article
          v-for="entry in displayedEntries"
          :key="entry.knowledgePoint"
          class="handbook-entry"
        >
          <header class="handbook-entry-head">
            <div>
              <p class="handbook-entry-point">{{ entry.knowledgePoint }}</p>
              <h2 class="handbook-entry-title">{{ entry.title }}</h2>
            </div>
            <button
              type="button"
              class="handbook-button is-primary"
              :disabled="!countLevels(entry.knowledgePoint)"
              @click="practiceKnowledgePoint(entry.knowledgePoint)"
            >
              去练习该知识点
            </button>
          </header>

          <p class="handbook-summary">{{ entry.summary }}</p>

          <section class="handbook-section">
            <h3 class="handbook-section-title">示例</h3>
            <div class="handbook-examples">
              <div
                v-for="(example, index) in entry.examples"
                :key="index"
                class="handbook-example"
              >
                <p class="handbook-example-title">{{ example.title }}</p>
                <pre class="handbook-code">{{ example.sql }}</pre>
                <p class="handbook-example-note">{{ example.note }}</p>
              </div>
            </div>
          </section>

          <section class="handbook-section">
            <h3 class="handbook-section-title">常见错误</h3>
            <ul class="handbook-mistakes">
              <li
                v-for="(item, index) in entry.commonMistakes"
                :key="index"
                class="handbook-mistake"
              >
                <p class="handbook-mistake-text">{{ item.mistake }}</p>
                <p class="handbook-mistake-fix">正确做法：{{ item.fix }}</p>
              </li>
            </ul>
          </section>

          <section class="handbook-section">
            <h3 class="handbook-section-title">对应关卡</h3>
            <div class="handbook-levels">
              <button
                v-for="level in levelsFor(entry.knowledgePoint)"
                :key="level.id"
                type="button"
                class="handbook-level"
                @click="jumpToLevel(level.id)"
              >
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
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.handbook-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.handbook-subtitle {
  margin-top: 0.25rem;
  font-size: 0.875rem;
  opacity: 0.7;
}

.handbook-search {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  min-width: 18rem;
  padding: 0.35rem 0.6rem;
  border: 1px solid var(--color-border-hover);
  border-radius: 10px;
  background: var(--color-background-soft);
}

.handbook-search:focus-within {
  outline: 2px solid hsla(160, 100%, 37%, 0.35);
  outline-offset: 1px;
}

.handbook-search-icon {
  display: inline-flex;
  width: 16px;
  height: 16px;
  flex: none;
  color: var(--color-text);
  opacity: 0.6;
}

.handbook-search-icon svg {
  width: 100%;
  height: 100%;
}

.handbook-search input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  color: var(--color-text);
  font-size: 0.875rem;
  outline: none;
}

.handbook-search-clear {
  flex: none;
  padding: 0;
  border: none;
  background: none;
  color: hsla(160, 100%, 30%, 1);
  font-size: 0.75rem;
  cursor: pointer;
}

.handbook-layout {
  display: grid;
  grid-template-columns: 14rem minmax(0, 1fr);
  gap: 1.25rem;
  align-items: start;
}

.handbook-nav {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding: 0.6rem;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-background-soft);
  position: sticky;
  top: 4.5rem;
}

.handbook-nav-title {
  padding: 0.25rem 0.5rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-heading);
  opacity: 0.7;
}

.handbook-nav-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.45rem 0.55rem;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--color-text);
  font-size: 0.8125rem;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.2s;
}

.handbook-nav-item:hover {
  background: var(--color-background-mute);
}

.handbook-nav-item.is-active {
  background: hsla(160, 100%, 37%, 0.14);
  color: hsla(160, 100%, 26%, 1);
  font-weight: 600;
}

.handbook-nav-meta {
  font-size: 0.6875rem;
  opacity: 0.65;
  font-weight: 400;
}

.handbook-content {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 0;
}

.handbook-search-summary {
  font-size: 0.8125rem;
  opacity: 0.7;
}

.handbook-entry {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  padding: 1.25rem;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-background-soft);
}

.handbook-entry-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.handbook-entry-point {
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: hsla(160, 100%, 28%, 1);
}

.handbook-entry-title {
  margin-top: 0.2rem;
  font-size: 1.125rem;
  font-weight: 600;
  color: var(--color-heading);
}

.handbook-summary {
  font-size: 0.9rem;
  line-height: 1.7;
}

.handbook-section {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.handbook-section-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-heading);
  padding-bottom: 0.3rem;
  border-bottom: 1px solid var(--color-border);
}

.handbook-examples {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
  gap: 0.75rem;
}

.handbook-example {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background: var(--color-background);
}

.handbook-example-title {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-heading);
}

.handbook-code {
  padding: 0.55rem 0.65rem;
  border-radius: 8px;
  background: var(--color-background-mute);
  font-family: 'Cascadia Code', 'Fira Code', Consolas, monospace;
  font-size: 0.75rem;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-word;
}

.handbook-example-note {
  font-size: 0.75rem;
  opacity: 0.7;
}

.handbook-mistakes {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  list-style: none;
}

.handbook-mistake {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.6rem 0.7rem;
  border-left: 3px solid rgba(220, 38, 38, 0.45);
  border-radius: 6px;
  background: rgba(220, 38, 38, 0.05);
}

.handbook-mistake-text {
  font-size: 0.8125rem;
}

.handbook-mistake-fix {
  font-size: 0.8125rem;
  color: hsla(160, 100%, 24%, 1);
}

.handbook-levels {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.handbook-level {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.35rem 0.65rem;
  border: 1px solid var(--color-border-hover);
  border-radius: 8px;
  background: var(--color-background);
  color: var(--color-text);
  font-size: 0.8125rem;
  cursor: pointer;
  transition: background-color 0.2s;
}

.handbook-level:hover {
  background: var(--color-background-mute);
}

.handbook-level-meta {
  font-size: 0.6875rem;
  opacity: 0.6;
}

.handbook-button {
  padding: 0.4rem 0.85rem;
  border: 1px solid var(--color-border-hover);
  border-radius: 8px;
  background: var(--color-background-soft);
  color: var(--color-text);
  font-size: 0.8125rem;
  cursor: pointer;
  transition: background-color 0.2s;
}

.handbook-button:hover:not(:disabled) {
  background: var(--color-background-mute);
}

.handbook-button.is-primary {
  border-color: hsla(160, 100%, 30%, 1);
  background: hsla(160, 100%, 30%, 1);
  color: #fff;
}

.handbook-button.is-primary:hover:not(:disabled) {
  background: hsla(160, 100%, 26%, 1);
}

.handbook-button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.handbook-source {
  padding-top: 0.5rem;
  border-top: 1px dashed var(--color-border);
  font-size: 0.75rem;
  opacity: 0.65;
  word-break: break-word;
}

@media (max-width: 900px) {
  .handbook-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .handbook-nav {
    position: static;
    flex-direction: row;
    flex-wrap: wrap;
  }

  .handbook-nav-title {
    width: 100%;
  }

  .handbook-nav-item {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.1rem;
  }

  .handbook-search {
    min-width: 0;
    width: 100%;
  }
}
</style>
