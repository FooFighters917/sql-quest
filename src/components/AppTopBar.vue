<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowRight,
  BookOpen,
  Compass,
  Flag,
  Menu,
  Search,
  TriangleAlert,
  X,
} from 'lucide-vue-next'

import { HANDBOOK_ENTRIES } from '../data/handbook'
import { DIFFICULTY_LABELS } from '../data/levels'
import { useLevelsStore } from '../stores/levels'
import { useMistakesStore } from '../stores/mistakes'
import { useProgressStore } from '../stores/progress'
import { useStatsStore } from '../stores/stats'

const MAX_RESULTS_PER_GROUP = 4
const MOBILE_QUERY = '(max-width: 720px)'

const route = useRoute()
const router = useRouter()
const levels = useLevelsStore()
const progress = useProgressStore()
const mistakes = useMistakesStore()
const stats = useStatsStore()

const searchInput = ref(null)
const query = ref('')
const open = ref(false)
const activeIndex = ref(0)
const isMobile = ref(false)
const mobileSearchOpen = ref(false)

let mobileMedia = null
let blurTimer = 0

const PAGE_TITLES = Object.freeze({
  Home: { title: '首页', subtitle: '今天的练习，从这里开始' },
  Manual: { title: '知识手册', subtitle: '7 个知识点：讲解、示例与常见错误' },
  Quest: { title: '实训闯关', subtitle: '在浏览器里真实运行 SQL，按结果判定对错' },
  WrongBook: { title: '错题本', subtitle: '答错的题目自动收录，复练通过后标记为已掌握' },
  Analysis: { title: '学习分析', subtitle: '所有数字都来自你的真实提交记录' },
})

const pageMeta = computed(() => PAGE_TITLES[route.name] || PAGE_TITLES.Home)

const greeting = computed(() => {
  const hour = new Date().getHours()
  if (hour < 6) return '夜深了'
  if (hour < 12) return '早上好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
})

const statusText = computed(() => {
  if (stats.isEmpty) return '还没有提交记录'
  return `已通过 ${progress.passedCount} / ${levels.totalCount} 关`
})

const statusDetail = computed(() => {
  if (stats.isEmpty) return '从第一关开始吧'
  const pending = mistakes.unmastered.length
  if (pending) return `${pending} 条错题待复练`
  return `累计提交 ${stats.totalSubmissions} 次`
})

const statusTone = computed(() => {
  if (stats.isEmpty) return 'muted'
  return mistakes.unmastered.length ? 'warning' : 'success'
})

const normalizedQuery = computed(() => query.value.trim().toLowerCase())
const hasQuery = computed(() => normalizedQuery.value.length > 0)

function matchesLevel(level, keyword) {
  const haystack = `${level.title} ${level.knowledgePoint} ${DIFFICULTY_LABELS[level.difficulty] || ''} ${level.id}`
  return haystack.toLowerCase().includes(keyword)
}

function matchesHandbook(entry, keyword) {
  const haystack = [
    entry.knowledgePoint,
    entry.title,
    entry.summary,
    ...entry.keywords,
    ...entry.examples.flatMap((example) => [example.title, example.sql]),
    ...entry.commonMistakes.flatMap((item) => [item.mistake, item.fix]),
  ]
    .join(' ')
    .toLowerCase()
  return haystack.includes(keyword)
}

function matchesMistake(item, keyword) {
  const title = levels.byId(item.levelId)?.title || ''
  const haystack = `${title} ${item.knowledgePoint} ${item.questionText} ${item.lastWrongSql}`
  return haystack.toLowerCase().includes(keyword)
}

const results = computed(() => {
  const keyword = normalizedQuery.value
  if (!keyword) return []
  const levelHits = levels.list
    .filter((level) => matchesLevel(level, keyword))
    .slice(0, MAX_RESULTS_PER_GROUP)
    .map((level) => ({
      key: `level-${level.id}`,
      type: 'level',
      icon: Flag,
      title: level.title,
      meta: `${level.knowledgePoint} · ${DIFFICULTY_LABELS[level.difficulty] || ''} · ${
        progress.isPassed(level.id) ? '已通过' : '未通过'
      }`,
      to: { name: 'Quest', query: { level: level.id } },
    }))
  const handbookHits = HANDBOOK_ENTRIES.filter((entry) => matchesHandbook(entry, keyword))
    .slice(0, MAX_RESULTS_PER_GROUP)
    .map((entry) => ({
      key: `handbook-${entry.knowledgePoint}`,
      type: 'handbook',
      icon: BookOpen,
      title: entry.title,
      meta: '知识手册',
      to: { name: 'Manual', query: { point: entry.knowledgePoint } },
    }))
  const mistakeHits = mistakes.items
    .filter((item) => matchesMistake(item, keyword))
    .slice(0, MAX_RESULTS_PER_GROUP)
    .map((item) => ({
      key: `mistake-${item.id}`,
      type: 'mistake',
      icon: TriangleAlert,
      title: levels.byId(item.levelId)?.title || item.levelId,
      meta: `错题本 · ${item.knowledgePoint} · ${item.mastered ? '已掌握' : '未掌握'}`,
      to: { name: 'WrongBook', query: { point: item.knowledgePoint } },
    }))
  return [...levelHits, ...handbookHits, ...mistakeHits]
})

const groupedResults = computed(() => {
  const groups = [
    { type: 'level', label: '关卡' },
    { type: 'handbook', label: '知识手册' },
    { type: 'mistake', label: '错题' },
  ]
  return groups
    .map((group) => ({ ...group, items: results.value.filter((item) => item.type === group.type) }))
    .filter((group) => group.items.length)
})

function flattenIndex(type, indexInGroup) {
  let offset = 0
  for (const group of groupedResults.value) {
    if (group.type === type) return offset + indexInGroup
    offset += group.items.length
  }
  return 0
}

function closePanel() {
  open.value = false
}

function selectResult(item) {
  if (!item) return
  closePanel()
  mobileSearchOpen.value = false
  query.value = ''
  router.push(item.to)
}

function moveActive(step) {
  const total = results.value.length
  if (!total) return
  activeIndex.value = (activeIndex.value + step + total) % total
}

function onKeydown(event) {
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    moveActive(1)
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    moveActive(-1)
  } else if (event.key === 'Enter') {
    if (!open.value || !results.value.length) return
    event.preventDefault()
    selectResult(results.value[activeIndex.value])
  } else if (event.key === 'Escape') {
    closePanel()
    searchInput.value?.blur()
  }
}

function onFocus() {
  window.clearTimeout(blurTimer)
  open.value = true
}

function onBlur() {
  blurTimer = window.setTimeout(closePanel, 160)
}

function openMobileSearch() {
  mobileSearchOpen.value = true
  nextTick(() => searchInput.value?.focus())
}

function closeMobileSearch() {
  mobileSearchOpen.value = false
  query.value = ''
  closePanel()
}

watch(query, () => {
  activeIndex.value = 0
  open.value = true
})

watch(
  () => route.fullPath,
  () => {
    closePanel()
    mobileSearchOpen.value = false
  },
)

onMounted(() => {
  const media = window.matchMedia(MOBILE_QUERY)
  isMobile.value = media.matches
  const onChange = (event) => {
    isMobile.value = event.matches
    if (!event.matches) mobileSearchOpen.value = false
  }
  media.addEventListener('change', onChange)
  mobileMedia = () => media.removeEventListener('change', onChange)
})

onBeforeUnmount(() => {
  mobileMedia?.()
  window.clearTimeout(blurTimer)
})
</script>

<template>
  <header class="top-bar">
    <div class="top-bar-title">
      <button
        type="button"
        class="icon-btn top-bar-menu"
        aria-label="打开导航"
        @click="$emit('open-nav')"
      >
        <Menu />
      </button>
      <div class="top-bar-text">
        <p class="top-bar-greeting">{{ greeting }}</p>
        <h1 class="top-bar-page">{{ pageMeta.title }}</h1>
        <p class="top-bar-subtitle">{{ pageMeta.subtitle }}</p>
      </div>
    </div>

    <div class="top-bar-tools">
      <div class="search" :class="{ 'is-mobile-open': mobileSearchOpen }">
        <div class="field-shell search-shell">
          <Search />
          <input
            ref="searchInput"
            v-model="query"
            type="search"
            placeholder="搜索关卡、知识点或错题"
            aria-label="搜索关卡、知识点或错题"
            autocomplete="off"
            @focus="onFocus"
            @blur="onBlur"
            @keydown="onKeydown"
          />
          <button
            v-if="hasQuery"
            type="button"
            class="icon-btn search-clear"
            aria-label="清空搜索"
            @mousedown.prevent
            @click="query = ''"
          >
            <X />
          </button>
        </div>

        <div v-if="open && hasQuery" class="search-panel">
          <template v-if="groupedResults.length">
            <div v-for="group in groupedResults" :key="group.type" class="search-group">
              <p class="search-group-label">{{ group.label }}</p>
              <button
                v-for="(item, index) in group.items"
                :key="item.key"
                type="button"
                class="search-item"
                :class="{ 'is-active': flattenIndex(group.type, index) === activeIndex }"
                @mousedown.prevent
                @mouseenter="activeIndex = flattenIndex(group.type, index)"
                @click="selectResult(item)"
              >
                <component :is="item.icon" class="search-item-icon" />
                <span class="search-item-text">
                  <span class="search-item-title">{{ item.title }}</span>
                  <span class="search-item-meta">{{ item.meta }}</span>
                </span>
                <ArrowRight class="search-item-arrow" />
              </button>
            </div>
          </template>
          <p v-else class="search-empty">
            没有找到与「{{ query.trim() }}」相关的内容，试试 SELECT、JOIN、分组或关卡名称。
          </p>
        </div>
      </div>

      <button
        v-if="isMobile && !mobileSearchOpen"
        type="button"
        class="icon-btn search-trigger"
        aria-label="打开搜索"
        @click="openMobileSearch"
      >
        <Search />
      </button>
      <button
        v-if="isMobile && mobileSearchOpen"
        type="button"
        class="icon-btn search-trigger"
        aria-label="关闭搜索"
        @click="closeMobileSearch"
      >
        <X />
      </button>

      <div class="status" :class="`is-${statusTone}`">
        <span class="status-icon">
          <Compass />
        </span>
        <div class="status-text">
          <span class="status-main">{{ statusText }}</span>
          <span class="status-detail">{{ statusDetail }}</span>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.top-bar {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 20px 32px 12px;
  background: var(--bg-page);
}

.top-bar-title {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.top-bar-menu {
  display: none;
}

.top-bar-text {
  min-width: 0;
}

.top-bar-greeting {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-2);
  line-height: 1.4;
}

.top-bar-page {
  font-size: 28px;
  font-weight: 650;
  line-height: 1.25;
  letter-spacing: -0.02em;
  color: var(--text-1);
}

.top-bar-subtitle {
  overflow: hidden;
  font-size: 13px;
  color: var(--text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.top-bar-tools {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: none;
}

/* ---------- 搜索 ---------- */

.search {
  position: relative;
  width: 320px;
}

.search-shell {
  min-height: 44px;
  padding: 0 16px;
  border: none;
  border-radius: 999px;
}

.search-clear {
  width: 22px;
  height: 22px;
}

.search-clear :deep(svg) {
  width: 13px;
  height: 13px;
}

.search-trigger {
  display: none;
}

.search-panel {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 35;
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 360px;
  max-height: 420px;
  padding: 12px;
  overflow-y: auto;
  border-radius: var(--radius-card);
  background: var(--bg-card);
  box-shadow: var(--shadow-pop);
}

.search-group-label {
  padding: 8px 8px 4px;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-3);
}

.search-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 8px 12px;
  border: none;
  border-radius: 8px;
  background: transparent;
  text-align: left;
  transition: background-color var(--dur-fast) var(--ease);
}

.search-item.is-active {
  background: var(--bg-subtle);
}

.search-item-icon {
  width: 16px;
  height: 16px;
  flex: none;
  color: var(--text-3);
}

.search-item-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.search-item-title {
  overflow: hidden;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.search-item-meta {
  overflow: hidden;
  font-size: 11.5px;
  color: var(--text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.search-item-arrow {
  width: 14px;
  height: 14px;
  flex: none;
  color: var(--text-3);
  opacity: 0;
  transition: opacity var(--dur-fast) var(--ease);
}

.search-item.is-active .search-item-arrow {
  opacity: 1;
}

.search-empty {
  padding: 16px 12px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--text-2);
}

/* ---------- 学习状态 ---------- */

.status {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding: 4px 16px 4px 4px;
  border-radius: 999px;
  background: var(--bg-card);
}

.status-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex: none;
  border-radius: 50%;
  background: var(--primary-solid);
  color: var(--on-primary);
}

.status-icon :deep(svg) {
  width: 18px;
  height: 18px;
}

.status.is-success .status-detail {
  color: var(--success);
}

.status.is-warning .status-detail {
  color: var(--warning);
}

.status-text {
  display: flex;
  flex-direction: column;
  line-height: 1.3;
  white-space: nowrap;
}

.status-main {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}

.status-detail {
  font-size: 11.5px;
  color: var(--text-2);
}

/* ---------- 平板 ---------- */

@media (max-width: 1180px) {
  .top-bar {
    padding: 16px 20px 12px;
  }

  .search {
    width: 240px;
  }

  .status-detail {
    display: none;
  }
}

/* ---------- 移动 ---------- */

@media (max-width: 720px) {
  .top-bar {
    gap: 12px;
    padding: 12px 16px;
  }

  .top-bar-page {
    font-size: 22px;
  }

  .top-bar-menu {
    display: inline-flex;
  }

  .top-bar-subtitle,
  .status {
    display: none;
  }

  .top-bar-tools {
    gap: 4px;
  }

  .search-trigger {
    display: inline-flex;
  }

  .search {
    display: none;
  }

  .search.is-mobile-open {
    position: absolute;
    inset: 0;
    z-index: 36;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 12px;
    background: var(--bg-page);
  }

  .search.is-mobile-open .search-shell {
    flex: 1;
  }

  .search.is-mobile-open .search-panel {
    top: 100%;
    right: 12px;
    left: 12px;
    width: auto;
  }
}
</style>
