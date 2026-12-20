<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CircleCheck,
  CircleX,
  Flag,
  GraduationCap,
  ListChecks,
  Play,
  Search,
  TriangleAlert,
  X,
} from 'lucide-vue-next'

import EmptyState from '../components/EmptyState.vue'
import {
  HANDBOOK_ENTRIES,
  HANDBOOK_STATS,
  getHandbookEntry,
  searchHandbookEntries,
} from '../data/handbook/index.js'
import { useLevelsStore } from '../stores/levels'
import { useProgressStore } from '../stores/progress'

const levels = useLevelsStore()
const progress = useProgressStore()
const route = useRoute()
const router = useRouter()

const selectedPoint = ref(HANDBOOK_ENTRIES[0].knowledgePoint)
const searchQuery = ref('')

const isSearching = computed(() => searchQuery.value.trim().length > 0)
const matchedEntries = computed(() => searchHandbookEntries(searchQuery.value))
const activeEntry = computed(() => getHandbookEntry(selectedPoint.value))
const activeIndex = computed(() =>
  HANDBOOK_ENTRIES.findIndex((entry) => entry.knowledgePoint === selectedPoint.value),
)
const activeOrdinal = computed(() => String(activeIndex.value + 1).padStart(2, '0'))
const previousEntry = computed(() => HANDBOOK_ENTRIES[activeIndex.value - 1] || null)
const nextEntry = computed(() => HANDBOOK_ENTRIES[activeIndex.value + 1] || null)

const activeLevels = computed(() =>
  activeEntry.value ? levels.byKnowledgePoint(activeEntry.value.knowledgePoint) : [],
)

function entryNumber(entry) {
  return String(HANDBOOK_ENTRIES.indexOf(entry) + 1).padStart(2, '0')
}

function pointNumber(index) {
  return String(index + 1).padStart(2, '0')
}

function countLevels(knowledgePoint) {
  return levels.byKnowledgePoint(knowledgePoint).length
}

function countPassed(knowledgePoint) {
  return levels.byKnowledgePoint(knowledgePoint).filter((level) => progress.isPassed(level.id)).length
}

function selectEntry(entry) {
  if (!entry) return
  selectedPoint.value = entry.knowledgePoint
  searchQuery.value = ''
  if (route.query.point !== entry.knowledgePoint) {
    router.replace({ name: 'Manual', query: { point: entry.knowledgePoint } })
  }
}

function clearSearch() {
  searchQuery.value = ''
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
    const entry = getHandbookEntry(point)
    if (!entry) return
    selectedPoint.value = entry.knowledgePoint
    searchQuery.value = ''
  },
  { immediate: true },
)
</script>

<template>
  <section class="handbook-page">
    <header class="bento-card is-lavender handbook-hero">
      <div class="handbook-hero-copy">
        <p class="handbook-eyebrow">
          <BookOpen />
          SQL 知识手册
        </p>
        <h1 class="handbook-hero-title">按教材分点，把 SQL 学成体系</h1>
        <p class="handbook-hero-desc">
          以菜鸟教程 SQL 教程为学习线索，整合为 {{ HANDBOOK_STATS.knowledgePointCount }}
          个知识点、{{ HANDBOOK_STATS.pointCount }}
          个教材分点。每个知识点标注数据库教材定位，区分 SQL Server、MySQL
          等方言与项目使用的 SQLite，所有示例均在 5 张合成教学表上执行核对。
        </p>
      </div>
      <dl class="handbook-hero-stats" aria-label="手册内容概览">
        <div class="handbook-hero-stat">
          <dt>知识点</dt>
          <dd class="is-num">{{ HANDBOOK_STATS.knowledgePointCount }}</dd>
        </div>
        <div class="handbook-hero-stat">
          <dt>教材分点</dt>
          <dd class="is-num">{{ HANDBOOK_STATS.pointCount }}</dd>
        </div>
        <div class="handbook-hero-stat">
          <dt>可执行示例</dt>
          <dd class="is-num">{{ HANDBOOK_STATS.exampleCount }}</dd>
        </div>
      </dl>
    </header>

    <div class="bento-grid">
      <!-- 知识点目录 -->
      <nav class="bento-card handbook-nav span-3" aria-label="知识点目录">
        <div class="card-head">
          <h2 class="card-title">知识点</h2>
          <span class="tag">{{ HANDBOOK_ENTRIES.length }} 个</span>
        </div>

        <div class="handbook-nav-list">
          <button
            v-for="(entry, index) in HANDBOOK_ENTRIES"
            :key="entry.knowledgePoint"
            type="button"
            :class="[
              'handbook-nav-item',
              { 'is-active': !isSearching && entry.knowledgePoint === selectedPoint },
            ]"
            :aria-current="
              !isSearching && entry.knowledgePoint === selectedPoint ? 'page' : undefined
            "
            @click="selectEntry(entry)"
          >
            <span class="handbook-nav-index is-num">{{ pointNumber(index) }}</span>
            <span class="handbook-nav-label">{{ entry.knowledgePoint }}</span>
            <span class="handbook-nav-meta is-num">
              {{ countPassed(entry.knowledgePoint) }}/{{ countLevels(entry.knowledgePoint) }}
            </span>
          </button>
        </div>

        <p class="handbook-nav-hint">
          按学习顺序排列；右侧数字是「已通过 / 该知识点关卡数」。
        </p>
      </nav>

      <!-- 阅读与检索 -->
      <div class="handbook-content span-9">
        <div class="bento-card handbook-toolbar">
          <label class="field-shell handbook-search">
            <Search />
            <input
              v-model="searchQuery"
              type="search"
              placeholder="搜索知识点、SQL 关键字、语法或易错点，多个词用空格分隔"
              aria-label="搜索知识手册"
            />
            <button
              v-if="isSearching"
              type="button"
              class="icon-btn handbook-search-clear"
              aria-label="清空搜索"
              @click="clearSearch"
            >
              <X />
            </button>
          </label>
          <p v-if="isSearching" class="handbook-search-summary">
            「{{ searchQuery.trim() }}」命中 {{ matchedEntries.length }}
            个知识点，覆盖 {{ HANDBOOK_STATS.pointCount }} 个分点的讲解、语法、示例、易错点与出处
          </p>
          <p v-else class="handbook-search-summary">
            检索范围：教材定位、分点讲解、语法片段、可执行示例、常见错误与资料出处
          </p>
        </div>

        <template v-if="isSearching">
          <EmptyState
            v-if="!matchedEntries.length"
            title="没有找到匹配的知识点"
            description="换一个关键词试试，例如 SELECT、WHERE、JOIN、主键、事务；多个关键词用空格分隔时需同时命中。"
            :icon="Search"
          >
            <button type="button" class="btn" @click="clearSearch">清除搜索</button>
          </EmptyState>

          <article
            v-for="entry in matchedEntries"
            :key="entry.knowledgePoint"
            class="bento-card handbook-hit"
          >
            <div class="handbook-hit-body">
              <div class="handbook-hit-meta">
                <span class="tag is-lavender">{{ entry.knowledgePoint }}</span>
                <span class="handbook-hit-number is-num">知识点 {{ entryNumber(entry) }}</span>
              </div>
              <h2 class="handbook-hit-title">{{ entry.title }}</h2>
              <p class="handbook-hit-textbook">
                <GraduationCap />
                <span>{{ entry.textbook }}</span>
              </p>
              <p class="handbook-hit-summary">{{ entry.summary }}</p>
            </div>
            <div class="handbook-hit-foot">
              <span class="handbook-hit-count">
                {{ entry.points.length }} 个教材分点 · {{ entry.examples.length }} 个可执行示例
              </span>
              <button type="button" class="btn is-primary is-sm" @click="selectEntry(entry)">
                查看分点
                <ArrowRight />
              </button>
            </div>
          </article>
        </template>

        <article
          v-else-if="activeEntry"
          :key="activeEntry.knowledgePoint"
          class="bento-card handbook-entry"
        >
          <header class="handbook-entry-head">
            <div class="handbook-entry-title">
              <p class="handbook-entry-kicker">
                <span class="handbook-entry-ordinal is-num">知识点 {{ activeOrdinal }}</span>
                <span class="handbook-entry-point">{{ activeEntry.knowledgePoint }}</span>
              </p>
              <h2 class="handbook-entry-heading">{{ activeEntry.title }}</h2>
            </div>
            <button
              type="button"
              class="btn is-primary"
              :disabled="!activeLevels.length"
              @click="practiceKnowledgePoint(activeEntry.knowledgePoint)"
            >
              <Play />
              去练这个知识点
            </button>
          </header>

          <p class="handbook-entry-textbook">
            <GraduationCap />
            <span><strong>教材定位</strong>{{ activeEntry.textbook }}</span>
          </p>

          <p class="handbook-summary">{{ activeEntry.summary }}</p>

          <section class="handbook-section">
            <h3 class="handbook-section-title">
              <ListChecks />
              教材分点
              <span class="handbook-section-count">{{ activeEntry.points.length }} 个</span>
            </h3>
            <ol class="handbook-points">
              <li
                v-for="(point, index) in activeEntry.points"
                :key="point.title"
                class="handbook-point"
              >
                <span class="handbook-point-number is-num">{{ pointNumber(index) }}</span>
                <div class="handbook-point-body">
                  <h4 class="handbook-point-title">{{ point.title }}</h4>
                  <p class="handbook-point-detail">{{ point.detail }}</p>
                  <pre v-if="point.syntax" class="code-block handbook-point-syntax">{{ point.syntax }}</pre>
                </div>
              </li>
            </ol>
          </section>

          <div class="handbook-columns">
            <section class="handbook-section">
              <h3 class="handbook-section-title">
                <BookOpen />
                可执行示例
                <span class="handbook-section-count">{{ activeEntry.examples.length }} 个</span>
              </h3>
              <div class="handbook-examples">
                <div
                  v-for="example in activeEntry.examples"
                  :key="example.title"
                  class="handbook-example"
                >
                  <p class="handbook-example-title">{{ example.title }}</p>
                  <pre class="code-block handbook-example-code">{{ example.sql }}</pre>
                  <p class="handbook-example-note">{{ example.note }}</p>
                </div>
              </div>
            </section>

            <section class="handbook-section">
              <h3 class="handbook-section-title">
                <TriangleAlert />
                常见错误与纠正
                <span class="handbook-section-count">{{ activeEntry.commonMistakes.length }} 组</span>
              </h3>
              <ul class="handbook-mistakes">
                <li
                  v-for="item in activeEntry.commonMistakes"
                  :key="item.mistake"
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

          <section v-if="activeLevels.length" class="handbook-section">
            <h3 class="handbook-section-title">
              <Flag />
              对应实训关卡
              <span class="handbook-section-count">{{ activeLevels.length }} 关</span>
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

          <footer class="handbook-entry-footer">
            <div class="handbook-pager">
              <button
                v-if="previousEntry"
                type="button"
                class="btn is-ghost is-sm handbook-pager-btn"
                @click="selectEntry(previousEntry)"
              >
                <ArrowLeft />
                <span>
                  <small>上一个知识点</small>
                  {{ previousEntry.knowledgePoint }}
                </span>
              </button>
              <button
                v-if="nextEntry"
                type="button"
                class="btn is-ghost is-sm handbook-pager-btn is-next"
                @click="selectEntry(nextEntry)"
              >
                <span>
                  <small>下一个知识点</small>
                  {{ nextEntry.knowledgePoint }}
                </span>
                <ArrowRight />
              </button>
            </div>
            <p class="handbook-source">
              <span class="handbook-source-label">资料出处</span>
              {{ activeEntry.source }}
            </p>
          </footer>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.handbook-page {
  display: flex;
  flex-direction: column;
  gap: var(--bento-gap);
  min-width: 0;
}

.handbook-hero {
  flex-direction: row;
  align-items: flex-end;
  justify-content: space-between;
  gap: 28px;
  flex-wrap: wrap;
  padding: 28px 30px;
}

.handbook-hero-copy {
  display: flex;
  flex: 1 1 520px;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.handbook-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  font-weight: 650;
  letter-spacing: 0.04em;
  color: var(--text-1);
}

.handbook-eyebrow :deep(svg) {
  width: 15px;
  height: 15px;
}

.handbook-hero-title {
  font-size: clamp(24px, 2.6vw, 32px);
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: -0.02em;
  color: var(--text-1);
}

.handbook-hero-desc {
  max-width: 760px;
  font-size: 13.5px;
  line-height: 1.8;
  color: var(--text-1);
  opacity: 0.86;
}

.handbook-hero-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(84px, auto));
  gap: 10px;
  margin: 0;
}

.handbook-hero-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px 16px;
  border-radius: var(--radius-inner);
  background: var(--surface-on-tint);
}

.handbook-hero-stat dt {
  font-size: 11.5px;
  color: var(--text-2);
}

.handbook-hero-stat dd {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  line-height: 1.3;
  color: var(--text-1);
}

.handbook-nav {
  position: sticky;
  top: 24px;
  align-self: start;
  gap: 12px;
  max-height: calc(100vh - 48px);
  overflow-y: auto;
}

.handbook-nav-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.handbook-nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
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

.handbook-nav-index {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 8px;
  background: var(--bg-subtle);
  color: var(--text-2);
  font-size: 11px;
  font-weight: 650;
}

.handbook-nav-item.is-active .handbook-nav-index {
  background: var(--on-primary);
  color: var(--primary-solid);
}

.handbook-nav-label {
  flex: 1;
  min-width: 0;
}

.handbook-nav-meta {
  flex: none;
  font-size: 11.5px;
  opacity: 0.75;
}

.handbook-nav-hint {
  font-size: 11.5px;
  line-height: 1.65;
  color: var(--text-2);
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
  line-height: 1.6;
  color: var(--text-2);
}

.handbook-hit {
  gap: 16px;
  padding: 22px 24px;
}

.handbook-hit-body {
  display: flex;
  flex-direction: column;
  gap: 9px;
  min-width: 0;
}

.handbook-hit-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.handbook-hit-number {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-2);
}

.handbook-hit-title {
  font-size: 19px;
  font-weight: 650;
  line-height: 1.45;
  color: var(--text-1);
}

.handbook-hit-textbook {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--text-2);
}

.handbook-hit-textbook :deep(svg) {
  flex: none;
  width: 15px;
  height: 15px;
  margin-top: 2px;
  color: var(--text-3);
}

.handbook-hit-summary {
  display: -webkit-box;
  overflow: hidden;
  font-size: 13.5px;
  line-height: 1.8;
  color: var(--text-2);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  line-clamp: 3;
}

.handbook-hit-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding-top: 14px;
  border-top: 1px solid var(--border);
}

.handbook-hit-count {
  font-size: 12px;
  color: var(--text-2);
}

.handbook-entry {
  gap: 22px;
}

.handbook-entry-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.handbook-entry-title {
  flex: 1 1 420px;
  min-width: 0;
}

.handbook-entry-kicker {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.handbook-entry-ordinal {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--primary-solid);
  color: var(--on-primary);
  font-size: 11.5px;
  font-weight: 650;
}

.handbook-entry-point {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-2);
}

.handbook-entry-heading {
  margin-top: 8px;
  font-size: clamp(21px, 2vw, 25px);
  font-weight: 680;
  line-height: 1.35;
  color: var(--text-1);
}

.handbook-entry-textbook {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 12px 14px;
  border-radius: var(--radius-inner);
  background: var(--bg-subtle);
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-2);
}

.handbook-entry-textbook :deep(svg) {
  flex: none;
  width: 16px;
  height: 16px;
  margin-top: 3px;
  color: var(--text-3);
}

.handbook-entry-textbook strong {
  margin-right: 10px;
  font-weight: 650;
  color: var(--text-1);
}

.handbook-summary {
  font-size: 14px;
  line-height: 1.85;
  color: var(--text-1);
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
  flex-wrap: wrap;
  font-size: 13px;
  font-weight: 650;
  color: var(--text-2);
}

.handbook-section-title :deep(svg) {
  width: 15px;
  height: 15px;
  color: var(--text-3);
}

.handbook-section-count {
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--bg-subtle);
  font-size: 11px;
  font-weight: 600;
  color: var(--text-2);
}

.handbook-points {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.handbook-point {
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr);
  gap: 14px;
  padding: 16px 18px;
  border: 1px solid var(--border);
  border-radius: var(--radius-inner);
  background: var(--bg-subtle);
}

.handbook-point-number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background: var(--primary-solid);
  color: var(--on-primary);
  font-size: 11px;
  font-weight: 700;
}

.handbook-point-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.handbook-point-title {
  font-size: 14px;
  font-weight: 650;
  line-height: 1.6;
  color: var(--text-1);
}

.handbook-point-detail {
  font-size: 13.5px;
  line-height: 1.85;
  color: var(--text-1);
  opacity: 0.9;
}

.handbook-point-syntax {
  margin: 0;
  border: 1px solid var(--border);
  background: var(--bg-card);
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 1.75;
}

.handbook-columns {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 24px;
  padding-top: 4px;
}

.handbook-examples {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.handbook-example {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 16px;
  border-radius: var(--radius-inner);
  background: var(--bg-subtle);
}

.handbook-example-title {
  font-size: 13px;
  font-weight: 650;
  line-height: 1.55;
  color: var(--text-1);
}

.handbook-example-code {
  border: 1px solid var(--border);
  background: var(--bg-card);
  font-family: var(--font-mono);
  font-size: 12.5px;
  line-height: 1.75;
}

.handbook-example-note {
  font-size: 12.5px;
  line-height: 1.75;
  color: var(--text-2);
}

.handbook-mistakes {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.handbook-mistake {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 16px;
  border-radius: var(--radius-inner);
  background: var(--bg-subtle);
  font-size: 13px;
  line-height: 1.72;
}

.handbook-mistake-text,
.handbook-mistake-fix {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.handbook-mistake-text {
  color: var(--text-1);
  font-weight: 550;
}

.handbook-mistake-text :deep(svg) {
  width: 15px;
  height: 15px;
  flex: none;
  margin-top: 3px;
  color: var(--danger);
}

.handbook-mistake-fix {
  padding-top: 9px;
  border-top: 1px dashed var(--border-strong);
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
  border: 1px solid var(--border);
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
  border-color: var(--border-strong);
}

.handbook-level:active {
  transform: scale(0.98);
}

.handbook-level:focus-visible,
.handbook-nav-item:focus-visible,
.handbook-hit .btn:focus-visible,
.handbook-pager-btn:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.handbook-level.is-passed {
  border-color: var(--success-border);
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

.handbook-entry-footer {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 18px;
  border-top: 1px solid var(--border);
}

.handbook-pager {
  display: flex;
  align-items: stretch;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.handbook-pager-btn {
  height: auto;
  min-height: 52px;
  padding: 8px 14px;
  justify-content: flex-start;
  gap: 10px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.45;
  text-align: left;
  white-space: normal;
}

.handbook-pager-btn :deep(svg) {
  flex: none;
  width: 15px;
  height: 15px;
}

.handbook-pager-btn small {
  display: block;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.5;
  color: var(--text-3);
}

.handbook-pager-btn.is-next {
  margin-left: auto;
  justify-content: flex-end;
  text-align: right;
}

.handbook-source {
  font-size: 12px;
  line-height: 1.8;
  color: var(--text-2);
  word-break: break-word;
}

.handbook-source-label {
  display: inline-block;
  margin-right: 8px;
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--bg-subtle);
  font-size: 11px;
  font-weight: 650;
  color: var(--text-2);
}

@media (max-width: 1180px) {
  .handbook-hero {
    align-items: flex-start;
  }

  .handbook-hero-stats {
    flex: 0 0 auto;
  }

  .handbook-nav {
    position: static;
    max-height: none;
    overflow: visible;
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

  .handbook-nav-item.is-active {
    background: var(--primary-solid);
  }

  .handbook-nav-index {
    background: var(--bg-card);
  }

  .handbook-nav-hint {
    display: none;
  }

  .handbook-columns {
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
  }
}

@media (max-width: 720px) {
  .handbook-hero {
    padding: 22px;
  }

  .handbook-hero-stats {
    width: 100%;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .handbook-hero-stat {
    padding: 10px 12px;
  }

  .handbook-hero-stat dd {
    font-size: 21px;
  }

  .handbook-hit {
    padding: 18px;
  }

  .handbook-entry-head .btn {
    width: 100%;
  }

  .handbook-point {
    grid-template-columns: 28px minmax(0, 1fr);
    gap: 10px;
    padding: 14px;
  }

  .handbook-point-number {
    width: 26px;
    height: 26px;
    border-radius: 8px;
  }
}
</style>
