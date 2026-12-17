<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ChevronDown,
  ChevronUp,
  CircleCheck,
  CircleX,
  Database,
  Eye,
  EyeOff,
  FileText,
  Lightbulb,
  ListTree,
  LoaderCircle,
  Play,
  RotateCcw,
  Send,
  Table2,
  TriangleAlert,
  Undo2,
} from 'lucide-vue-next'

import ResultTable from '../components/ResultTable.vue'
import SqlEditor from '../components/SqlEditor.vue'
import { useEscapeKey } from '../composables/useEscapeKey'
import { useToast } from '../composables/useToast'
import { getLevelConfig, listConfiguredLevels } from '../data/levelConfigs'
import { DIFFICULTY, DIFFICULTY_LABELS } from '../data/levels'
import { judgeSubmission } from '../engine/judge'
import { createSqlEngine } from '../engine/sqlEngine'
import { ENGINE_EVENT, ERROR_CATEGORY } from '../engine/workerProtocol'
import { useLevelsStore } from '../stores/levels'
import { useMistakesStore } from '../stores/mistakes'
import { useProgressStore } from '../stores/progress'
import { formatDateTime } from '../utils/format'

const configuredIds = new Set(listConfiguredLevels().map((level) => level.id))

const route = useRoute()
const router = useRouter()
const levelsStore = useLevelsStore()
const progress = useProgressStore()
const mistakes = useMistakesStore()
const { showCorrect, showWrong } = useToast()

const levelOptions = computed(() => levelsStore.list)
const configuredLevels = computed(() =>
  levelOptions.value.filter((level) => configuredIds.has(level.id)),
)
const knownIds = new Set(levelOptions.value.map((level) => level.id))

const levelGroups = computed(() => {
  const groups = new Map()
  for (const level of levelOptions.value) {
    if (!groups.has(level.knowledgePoint)) {
      groups.set(level.knowledgePoint, [])
    }
    groups.get(level.knowledgePoint).push(level)
  }
  return [...groups].map(([knowledgePoint, levels]) => ({
    knowledgePoint,
    levels,
    passedCount: levels.filter((level) => progress.isPassed(level.id)).length,
  }))
})

function resolveLevelId(value) {
  if (typeof value === 'string' && knownIds.has(value)) return value
  return configuredLevels.value[0]?.id || ''
}

const selectedLevelId = ref(resolveLevelId(route.query.level))
const bankOpen = ref(false)
const bankVisible = ref(false)
const bankClosing = ref(false)
const levelConfig = ref(null)
const sqlText = ref('')
const result = ref(null)
const judgement = ref(null)
const hintCount = ref(0)
const showAnswerConfirm = ref(false)
const answerRevealed = ref(false)
const outputCollapsed = ref(false)
const busy = ref(false)
const initializing = ref(false)
const engineReady = ref(false)
const environmentNotice = ref('')
const actionNotice = ref('')

const editorRef = ref(null)
const bankRef = ref(null)
const bankTriggerRef = ref(null)
const bankScrollRef = ref(null)
const prefersReducedMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
const BANK_CLOSE_MS = prefersReducedMotion ? 0 : 230

let bankCloseTimer = 0

useEscapeKey(showAnswerConfirm, () => {
  showAnswerConfirm.value = false
})

useEscapeKey(bankOpen, () => {
  closeBank()
})

let engine = null
let unsubscribe = null

const canRun = computed(
  () => Boolean(levelConfig.value) && !busy.value && !initializing.value && engineReady.value,
)

function levelNumber(levelId) {
  const index = levelOptions.value.findIndex((level) => level.id === levelId)
  return String(index + 1).padStart(2, '0')
}

const difficultyLabel = computed(
  () => DIFFICULTY_LABELS[levelConfig.value?.difficulty] || levelConfig.value?.difficulty || '',
)

const difficultyTone = computed(() => {
  const difficulty = levelConfig.value?.difficulty
  if (difficulty === DIFFICULTY.BASIC) return 'is-mint'
  if (difficulty === DIFFICULTY.INTERMEDIATE) return 'is-butter'
  if (difficulty === DIFFICULTY.COMPREHENSIVE) return 'is-pink'
  return ''
})

const hintTotal = computed(() => levelConfig.value?.hints?.length || 0)
const revealedHints = computed(() => (levelConfig.value?.hints || []).slice(0, hintCount.value))
const hintLabel = computed(() => {
  if (!hintTotal.value) return '暂无提示'
  return `提示 ${hintCount.value}/${hintTotal.value}`
})

const levelRecord = computed(() => progress.records[selectedLevelId.value] || null)
const isPassed = computed(() => Boolean(levelConfig.value && progress.isPassed(levelConfig.value.id)))

const retryMistakeId = computed(() =>
  typeof route.query.retry === 'string' ? route.query.retry : '',
)
const retryTarget = computed(
  () => mistakes.items.find((item) => item.id === retryMistakeId.value) || null,
)
const isRetryMode = computed(
  () => Boolean(retryTarget.value) && retryTarget.value.levelId === selectedLevelId.value,
)

const matchPercent = computed(() =>
  judgement.value ? Math.round(judgement.value.matchRate * 100) : 0,
)

const diffSamples = computed(() => judgement.value?.details?.samples || [])

const hasRunError = computed(
  () => Boolean(result.value && result.value.status === 'error' && !judgement.value),
)

async function activateLevel(levelId) {
  const config = getLevelConfig(levelId)
  closeBank()
  levelConfig.value = config
  result.value = null
  judgement.value = null
  sqlText.value = ''
  hintCount.value = 0
  showAnswerConfirm.value = false
  answerRevealed.value = false
  outputCollapsed.value = false
  actionNotice.value = ''
  environmentNotice.value = ''
  if (!config || !engine) return

  initializing.value = true
  try {
    await engine.init({ schemaSQL: config.schemaSQL, seedSQL: config.seedSQL })
  } catch {
    showWrong('练习环境初始化失败，请重试')
  } finally {
    initializing.value = false
  }
}

function scrollToCurrentProblem() {
  const scroller = bankScrollRef.value
  if (!scroller) return
  const active = scroller.querySelector('.quest-bank-item.is-current')
  if (!active) return
  const scrollerRect = scroller.getBoundingClientRect()
  const activeRect = active.getBoundingClientRect()
  const centered =
    scroller.scrollTop +
    activeRect.top -
    scrollerRect.top -
    Math.max(8, (scrollerRect.height - activeRect.height) / 2)
  scroller.scrollTop = Math.max(0, centered)
}

function toggleBank() {
  if (bankOpen.value) {
    closeBank()
    return
  }
  if (bankCloseTimer) {
    window.clearTimeout(bankCloseTimer)
    bankCloseTimer = 0
  }
  bankClosing.value = false
  bankVisible.value = true
  bankOpen.value = true
  nextTick(scrollToCurrentProblem)
}

function closeBank() {
  if (!bankOpen.value && !bankVisible.value) return
  bankOpen.value = false
  if (!bankVisible.value) return
  if (bankCloseTimer) window.clearTimeout(bankCloseTimer)
  if (!BANK_CLOSE_MS) {
    bankVisible.value = false
    bankClosing.value = false
    bankCloseTimer = 0
    return
  }
  bankClosing.value = true
  bankCloseTimer = window.setTimeout(() => {
    bankVisible.value = false
    bankClosing.value = false
    bankCloseTimer = 0
  }, BANK_CLOSE_MS)
}

function selectLevel(levelId) {
  if (levelId !== selectedLevelId.value) {
    selectedLevelId.value = levelId
    activateLevel(levelId)
    router.replace({ name: 'Quest', query: { ...route.query, level: levelId } })
  }
  closeBank()
}

function onDocumentClick(event) {
  if (!bankOpen.value) return
  const insideDrawer = Boolean(bankRef.value?.contains(event.target))
  const onTrigger = Boolean(bankTriggerRef.value?.contains(event.target))
  if (!insideDrawer && !onTrigger) {
    closeBank()
  }
}

watch(
  () => route.query.level,
  (value) => {
    const nextId = resolveLevelId(value)
    if (!nextId || nextId === selectedLevelId.value) return
    selectedLevelId.value = nextId
    activateLevel(nextId)
  },
)

async function runQuery() {
  if (!canRun.value || !sqlText.value.trim()) return

  busy.value = true
  outputCollapsed.value = false
  try {
    environmentNotice.value = ''
    actionNotice.value = ''
    judgement.value = null
    result.value = await engine.execute(sqlText.value)
  } finally {
    busy.value = false
  }
}

function applyMasteryState() {
  const levelId = levelConfig.value.id
  const target = retryTarget.value
  if (target && target.levelId === levelId) {
    mistakes.recordRetry(target.id, true)
    return
  }
  mistakes.items
    .filter((item) => item.levelId === levelId && !item.mastered)
    .forEach((item) => mistakes.markMastered(item.id))
}

function recordMistake(outcome) {
  const level = levelConfig.value
  mistakes.addOrMergeMistake({
    levelId: level.id,
    knowledgePoint: level.knowledgePoint,
    questionText: level.task,
    wrongSql: sqlText.value,
    errorMessage: outcome.feedback,
  })
  const target = retryTarget.value
  if (target && target.levelId === level.id) {
    mistakes.recordRetry(target.id, false)
  }
  showWrong('这次还没通过，看看「运行结果」里的说明')
}

async function submitAnswer() {
  if (!canRun.value || !levelConfig.value) return
  if (!sqlText.value.trim()) {
    showWrong('请先写下你的 SQL 语句')
    return
  }

  busy.value = true
  outputCollapsed.value = false
  try {
    environmentNotice.value = ''
    actionNotice.value = ''
    const outcome = await judgeSubmission({
      level: levelConfig.value,
      sql: sqlText.value,
      execute: (query) => engine.execute(query),
      reset: () => engine.reset(),
      timeoutMs: engine.timeoutMs,
    })
    judgement.value = outcome
    if (outcome.studentResult) result.value = outcome.studentResult

    if (outcome.errorCategory === ERROR_CATEGORY.CONFIG_ERROR) {
      showWrong(outcome.feedback)
      return
    }

    progress.recordSubmission(levelConfig.value.id, outcome.passed, sqlText.value)
    if (outcome.passed) {
      applyMasteryState()
      showCorrect(outcome.feedback)
      return
    }

    recordMistake(outcome)
  } finally {
    busy.value = false
  }
}

function retryAttempt() {
  if (!levelConfig.value) return
  judgement.value = null
  result.value = null
  showAnswerConfirm.value = false
  outputCollapsed.value = false
  environmentNotice.value = ''
  actionNotice.value = isRetryMode.value
    ? '已清空本次判定，修改 SQL 后可再次提交复练'
    : '已清空本次判定，修改 SQL 后重新提交'
  editorRef.value?.focus()
}

async function resetEnvironment() {
  if (!engine || busy.value || !levelConfig.value) return

  busy.value = true
  try {
    await engine.reset()
    result.value = null
    judgement.value = null
    outputCollapsed.value = false
    environmentNotice.value = ''
    actionNotice.value = '练习环境已重置，数据恢复到初始状态'
  } finally {
    busy.value = false
  }
}

function toggleOutput() {
  outputCollapsed.value = !outputCollapsed.value
}

function revealHint() {
  if (!hintTotal.value || hintCount.value >= hintTotal.value) return
  hintCount.value += 1
}

function requestAnswer() {
  if (answerRevealed.value) {
    answerRevealed.value = false
    return
  }
  showAnswerConfirm.value = true
}

function confirmAnswer() {
  answerRevealed.value = true
  showAnswerConfirm.value = false
}

function applyAnswer(query) {
  sqlText.value = query
  showAnswerConfirm.value = false
  actionNotice.value = '参考答案已填入编辑器，建议理解后自己重写一遍'
  editorRef.value?.focus()
}

onMounted(() => {
  engine = createSqlEngine()
  engineReady.value = true
  unsubscribe = engine.subscribe((event) => {
    if (event.type === ENGINE_EVENT.RECOVERED) {
      environmentNotice.value = '查询已超时，练习环境已恢复'
      showWrong(environmentNotice.value)
    }
  })
  document.addEventListener('click', onDocumentClick)
  activateLevel(selectedLevelId.value)
})

onBeforeUnmount(() => {
  engineReady.value = false
  if (bankCloseTimer) window.clearTimeout(bankCloseTimer)
  document.removeEventListener('click', onDocumentClick)
  if (unsubscribe) unsubscribe()
  if (engine) engine.dispose()
})
</script>

<template>
  <section class="quest-page">
    <div v-if="levelConfig" class="quest-workbench">
      <div
        v-if="bankVisible"
        class="quest-bank-scrim"
        :class="{ 'is-leaving': bankClosing }"
        aria-hidden="true"
        @click="closeBank"
      ></div>
      <div class="quest-left-column">
      <!-- 左上：按知识点分组的题目列表 -->
      <section
        v-if="!bankOpen"
        ref="bankTriggerRef"
        class="bento-card quest-pane quest-bank-pane quest-bank-trigger-pane"
        aria-label="题目列表"
      >
        <header class="quest-bank-head">
          <button
            id="quest-bank-toggle"
            type="button"
            class="quest-bank-toggle"
            aria-controls="quest-bank-panel"
            aria-expanded="false"
            @click="toggleBank"
          >
            <span class="quest-bank-heading">
              <span class="quest-bank-icon" aria-hidden="true">
                <ListTree />
              </span>
              <span class="quest-bank-heading-text">
                <span class="quest-bank-title">题目列表</span>
                <span class="quest-bank-subtitle">按知识点分组 · 点击展开</span>
              </span>
            </span>
            <span class="quest-bank-toggle-meta">
              <span class="quest-bank-progress">
                已通过
                <strong class="is-num">{{ progress.passedCount }}</strong>/{{ levelOptions.length }}
              </span>
              <ChevronDown class="quest-bank-chevron" aria-hidden="true" />
            </span>
          </button>
        </header>
      </section>

      <section
        v-if="bankVisible"
        ref="bankRef"
        class="bento-card quest-pane quest-bank-pane is-open"
        :class="{ 'is-leaving': bankClosing }"
        aria-label="题目列表"
      >
        <header class="quest-bank-head">
          <button
            id="quest-bank-close-toggle"
            type="button"
            class="quest-bank-toggle"
            aria-controls="quest-bank-panel"
            aria-expanded="true"
            @click="toggleBank"
          >
            <span class="quest-bank-heading">
              <span class="quest-bank-icon" aria-hidden="true">
                <ListTree />
              </span>
              <span class="quest-bank-heading-text">
                <span class="quest-bank-title">题目列表</span>
                <span class="quest-bank-subtitle">按知识点分组 · 点击收起</span>
              </span>
            </span>
            <span class="quest-bank-toggle-meta">
              <span class="quest-bank-progress">
                已通过
                <strong class="is-num">{{ progress.passedCount }}</strong>/{{ levelOptions.length }}
              </span>
              <ChevronUp class="quest-bank-chevron" aria-hidden="true" />
            </span>
          </button>
        </header>

        <div
          ref="bankScrollRef"
          id="quest-bank-panel"
          class="quest-bank-body"
          role="region"
          aria-labelledby="quest-bank-close-toggle"
        >
          <section
            v-for="(group, groupIndex) in levelGroups"
            :key="group.knowledgePoint"
            class="quest-bank-section"
            :class="{ 'is-current-group': group.knowledgePoint === levelConfig.knowledgePoint }"
          >
            <header class="quest-bank-section-head">
              <span class="quest-bank-section-index is-num">
                {{ String(groupIndex + 1).padStart(2, '0') }}
              </span>
              <div class="quest-bank-section-text">
                <h3 class="quest-bank-section-title">{{ group.knowledgePoint }}</h3>
                <p class="quest-bank-section-meta">
                  {{ group.levels.length }} 道题 · 已通过
                  <span class="is-num">{{ group.passedCount }}/{{ group.levels.length }}</span>
                </p>
              </div>
            </header>

            <ol class="quest-bank-list" :aria-label="`${group.knowledgePoint}的题目`">
              <li v-for="level in group.levels" :key="level.id">
                <button
                  type="button"
                  class="quest-bank-item"
                  :class="{
                    'is-current': level.id === selectedLevelId,
                    'is-passed': progress.isPassed(level.id),
                  }"
                  :aria-current="level.id === selectedLevelId ? 'true' : undefined"
                  :title="`${level.knowledgePoint} · ${level.title}`"
                  @click="selectLevel(level.id)"
                >
                  <span class="quest-bank-order is-num">{{ levelNumber(level.id) }}</span>
                  <span class="quest-bank-item-title">{{ level.title }}</span>
                  <span class="quest-bank-item-difficulty">
                    {{ DIFFICULTY_LABELS[level.difficulty] || level.difficulty }}
                  </span>
                  <span
                    class="quest-bank-item-state"
                    :class="{ 'is-passed': progress.isPassed(level.id) }"
                  >
                    <CircleCheck
                      v-if="progress.isPassed(level.id)"
                      class="quest-bank-item-check"
                      aria-hidden="true"
                    />
                    {{ progress.isPassed(level.id) ? '已通过' : '未通过' }}
                  </span>
                </button>
              </li>
            </ol>
          </section>
        </div>
      </section>

      <!-- 左下：题目描述与解题辅助 -->
      <aside class="bento-card quest-pane quest-problem-pane" aria-label="题目描述">
        <header class="quest-problem-head">
          <div class="quest-pane-heading">
            <span class="quest-pane-icon" aria-hidden="true">
              <FileText />
            </span>
            <h2 class="quest-pane-title">题目描述</h2>
          </div>
          <div class="quest-task-meta">
            <span class="tag" :class="difficultyTone">{{ difficultyLabel }}</span>
            <span class="tag">{{ levelConfig.knowledgePoint }}</span>
            <span v-if="isPassed" class="tag is-success"><CircleCheck /> 已通过</span>
          </div>
        </header>

        <div class="quest-problem-scroll">
          <div class="quest-title-block">
            <h2 class="quest-task-title">{{ levelConfig.title }}</h2>
            <p v-if="levelRecord" class="quest-record">
              累计提交 {{ levelRecord.submissionCount }} 次
              <template v-if="levelRecord.firstPassedAt">
                · 首次通过 {{ formatDateTime(levelRecord.firstPassedAt) }}
              </template>
            </p>
          </div>

          <p class="quest-task-text">{{ levelConfig.task }}</p>

          <section class="quest-assist" aria-label="解题辅助">
            <h3 class="quest-subheading">
              <Lightbulb />
              解题辅助
            </h3>

            <div class="quest-task-tools">
              <button
                type="button"
                class="btn is-sm"
                :disabled="!canRun || hintCount >= hintTotal"
                @click="revealHint"
              >
                <Lightbulb />
                {{ hintLabel }}
              </button>
              <button type="button" class="btn is-sm" :disabled="!canRun" @click="requestAnswer">
                <EyeOff v-if="answerRevealed" />
                <Eye v-else />
                {{ answerRevealed ? '收起答案' : '查看答案' }}
              </button>
            </div>

            <ol v-if="revealedHints.length" class="quest-hint-list">
              <li v-for="(hint, index) in revealedHints" :key="index">
                <span class="quest-hint-index">{{ index + 1 }}</span>
                <span>{{ hint }}</span>
              </li>
            </ol>
            <p v-else class="quest-hint-placeholder">
              卡住的时候点一下「提示」，提示会一条一条展开。
            </p>

            <div v-if="answerRevealed" class="quest-answer">
              <p class="card-eyebrow">参考答案</p>
              <div
                v-for="(query, index) in levelConfig.referenceQueries"
                :key="index"
                class="quest-answer-item"
              >
                <pre class="code-block">{{ query }}</pre>
                <button type="button" class="btn is-ghost is-sm" @click="applyAnswer(query)">
                  填入编辑器
                </button>
              </div>
              <p class="card-eyebrow">知识点解析</p>
              <p class="quest-answer-text">{{ levelConfig.explanation }}</p>
              <p class="quest-answer-source">出处：{{ levelConfig.source }}</p>
            </div>
          </section>

          <details class="quest-schema">
            <summary>
              <Database />
              查看本关用到的表结构
            </summary>
            <pre class="code-block">{{ levelConfig.schemaSQL }}</pre>
          </details>
        </div>
      </aside>
      </div>

      <!-- 右栏：编辑器、执行与运行结果 -->
      <section class="bento-card quest-pane quest-code-pane" aria-label="SQL 工作台">
        <header class="quest-workbench-bar">
          <div class="quest-workbench-id">
            <span class="quest-engine-icon" aria-hidden="true">
              <Database />
            </span>
            <div>
              <h2 class="quest-workbench-title">SQL 工作台</h2>
              <p class="quest-engine-meta">
                <span class="quest-engine-dot" aria-hidden="true"></span>
                SQLite · Web Worker 本地实时执行
              </p>
            </div>
          </div>

        </header>

        <div class="quest-editor-area">
          <div class="quest-editor-head">
            <div class="quest-editor-caption">
              <h3 class="quest-editor-title">SQL 编辑器</h3>
              <p class="quest-editor-note">Ctrl / Cmd + Enter 快速执行查询</p>
            </div>
          </div>

          <SqlEditor
            ref="editorRef"
            v-model="sqlText"
            fill
            :disabled="!levelConfig || busy || initializing"
            placeholder="在这里输入 SQL，例如：SELECT * FROM students;"
            @run="runQuery"
          />

          <div class="quest-actions">
            <button type="button" class="btn is-primary" :disabled="!canRun" @click="runQuery">
              <Play />
              执行查询
            </button>
            <button type="button" class="btn is-soft" :disabled="!canRun" @click="submitAnswer">
              <Send />
              提交答案
            </button>
            <button
              type="button"
              class="btn"
              :disabled="!canRun || (!result && !judgement)"
              @click="retryAttempt"
            >
              <Undo2 />
              重试
            </button>
            <button
              type="button"
              class="btn"
              :disabled="!engineReady || busy || !levelConfig"
              @click="resetEnvironment"
            >
              <RotateCcw />
              重置环境
            </button>
            <span v-if="initializing" class="quest-status">
              <LoaderCircle class="is-spinning" />
              正在准备练习环境…
            </span>
          </div>

          <p v-if="environmentNotice" class="notice is-danger" role="status">
            <TriangleAlert />
            <span>{{ environmentNotice }}</span>
          </p>
          <p v-if="actionNotice" class="notice is-info" role="status">
            <CircleCheck />
            <span>{{ actionNotice }}</span>
          </p>
        </div>

        <section
          class="quest-output-pane"
          :class="{ 'is-collapsed': outputCollapsed }"
          aria-label="运行结果与反馈"
        >
          <header class="quest-output-head">
            <div class="quest-output-heading">
              <h3 class="quest-output-title">
                <Table2 />
                运行结果
              </h3>
              <span
                v-if="judgement"
                class="tag"
                :class="judgement.passed ? 'is-success' : 'is-danger'"
              >
                <component :is="judgement.passed ? CircleCheck : CircleX" />
                {{ judgement.passed ? '判定通过' : '判定未通过' }}
              </span>
              <span v-else-if="hasRunError" class="tag is-danger">
                <CircleX />
                执行出错
              </span>
              <span v-else-if="result" class="tag is-mint">
                <CircleCheck />
                查询完成
              </span>
              <span v-else class="quest-output-hint">执行或提交后，在这里查看结果与判定</span>
            </div>
            <button
              type="button"
              class="icon-btn quest-output-toggle"
              :aria-label="outputCollapsed ? '展开运行结果' : '收起运行结果'"
              :aria-expanded="!outputCollapsed"
              :title="outputCollapsed ? '展开运行结果' : '收起运行结果'"
              @click="toggleOutput"
            >
              <ChevronDown v-if="outputCollapsed" />
              <ChevronUp v-else />
            </button>
          </header>

          <div v-show="!outputCollapsed" class="quest-output-body">
            <div v-if="isRetryMode" class="notice is-warning quest-retry-banner">
              <RotateCcw />
              <div>
                <p class="quest-retry-title">错题复练中</p>
                <p class="quest-retry-text">
                  {{ retryTarget.knowledgePoint }} ·
                  {{ levelsStore.byId(retryTarget.levelId)?.title }}（已答错
                  {{ retryTarget.wrongCount }} 次）
                </p>
                <p class="quest-retry-text">
                  {{
                    retryTarget.mastered
                      ? '这道错题已标记为掌握，仍可继续练习巩固。'
                      : '提交通过后，这道错题会自动标记为已掌握。'
                  }}
                </p>
              </div>
            </div>

            <div
              v-if="judgement"
              class="quest-feedback"
              :class="judgement.passed ? 'is-correct' : 'is-wrong'"
            >
              <div class="quest-feedback-head">
                <component
                  :is="judgement.passed ? CircleCheck : CircleX"
                  class="quest-feedback-icon"
                />
                <h3 class="quest-feedback-title">
                  {{ judgement.passed ? '判定通过' : '判定未通过' }}
                </h3>
                <span class="quest-feedback-meta">匹配度 {{ matchPercent }}%</span>
                <span v-if="judgement.errorCategory" class="tag is-danger">
                  {{ judgement.errorCategory }}
                </span>
              </div>
              <p class="quest-feedback-text">{{ judgement.feedback }}</p>
              <ul v-if="!judgement.passed && diffSamples.length" class="quest-feedback-samples">
                <li v-for="(sample, index) in diffSamples" :key="index">{{ sample }}</li>
              </ul>
            </div>

            <ResultTable :result="result" />
          </div>
        </section>
      </section>
    </div>

    <p v-else class="quest-unavailable">
      这道关卡的内容还没有准备好。目前开放 {{ configuredLevels.length }} 道关卡，可以在关卡下拉框中切换。
    </p>

    <Teleport to="body">
      <Transition name="modal-fade">
        <div v-if="showAnswerConfirm" class="modal-backdrop" @click.self="showAnswerConfirm = false">
          <div
            class="modal-panel"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="quest-answer-confirm-title"
          >
            <h2 id="quest-answer-confirm-title" class="modal-title">现在查看参考答案？</h2>
            <p class="modal-body">
              查看答案会直接显示参考答案和知识点解析。自己先试着写一写，哪怕没通过，印象也会更深。
            </p>
            <div class="modal-actions">
              <button type="button" class="btn" @click="showAnswerConfirm = false">再想想</button>
              <button type="button" class="btn is-danger" @click="confirmAnswer">确认查看</button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </section>
</template>

<style scoped>
.quest-page {
  min-width: 0;
}

.quest-workbench {
  position: relative;
  display: grid;
  grid-template-columns: minmax(320px, 0.82fr) minmax(0, 1.5fr);
  align-items: stretch;
  gap: var(--bento-gap);
  height: clamp(580px, calc(100vh - 138px), 1000px);
  height: clamp(580px, calc(100dvh - 138px), 1000px);
  min-width: 0;
}

.bento-card.quest-pane {
  gap: 0;
  min-width: 0;
  min-height: 0;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--border);
  transition: none;
}

.bento-card.quest-pane:hover {
  box-shadow: none;
  transform: none;
}

.quest-left-column {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  min-height: 0;
}

/* ---------- 左上：按知识点分组的题目列表 ---------- */

.quest-bank-scrim {
  position: absolute;
  inset: 0;
  z-index: 20;
  border-radius: var(--radius-card);
  background: var(--backdrop);
  animation: bank-fade-in 240ms var(--ease) both;
}

.quest-bank-scrim.is-leaving {
  pointer-events: none;
  animation: bank-fade-out 230ms cubic-bezier(0.4, 0, 0.2, 1) both;
}

.quest-bank-pane {
  display: flex;
  flex: none;
  flex-direction: column;
}

.quest-bank-pane.is-open {
  position: absolute;
  inset: 0;
  z-index: 30;
  width: 100%;
  height: 100%;
  border-color: var(--border-strong);
  box-shadow: var(--shadow-pop);
  animation: bank-unfold 340ms var(--ease) both;
}

.quest-bank-pane.is-open .quest-bank-body {
  animation: bank-content-in 380ms var(--ease) both;
}

.quest-bank-pane.is-open.is-leaving {
  pointer-events: none;
  animation: bank-fold 230ms cubic-bezier(0.4, 0, 0.2, 1) both;
}

.quest-bank-pane.is-open.is-leaving .quest-bank-body {
  animation: none;
}

@keyframes bank-fade-in {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}

@keyframes bank-fade-out {
  from {
    opacity: 1;
  }

  to {
    opacity: 0;
  }
}

@keyframes bank-unfold {
  from {
    clip-path: inset(0 0 calc(100% - 58px) 0 round var(--radius-card));
    opacity: 0;
  }

  35% {
    opacity: 1;
  }

  to {
    clip-path: inset(0 0 0 0 round var(--radius-card));
    opacity: 1;
  }
}

@keyframes bank-fold {
  from {
    clip-path: inset(0 0 0 0 round var(--radius-card));
    opacity: 1;
  }

  to {
    clip-path: inset(0 0 calc(100% - 58px) 0 round var(--radius-card));
    opacity: 0;
  }
}

@keyframes bank-content-in {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.quest-bank-head {
  flex: none;
  border-bottom: 1px solid transparent;
  transition: border-color var(--dur-base) var(--ease);
}

.quest-bank-pane.is-open .quest-bank-head {
  border-bottom-color: var(--border);
}

.quest-bank-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px 10px;
  flex-wrap: wrap;
  width: 100%;
  padding: 9px 14px;
  border: none;
  background: transparent;
  color: inherit;
  text-align: left;
  transition: background-color var(--dur-fast) var(--ease);
}

.quest-bank-toggle:hover {
  background: var(--bg-subtle);
}

.quest-bank-pane.is-open .quest-bank-toggle {
  background: var(--bg-subtle);
}

.quest-bank-toggle:focus-visible {
  outline: 2px solid var(--primary-solid);
  outline-offset: -2px;
}

.quest-bank-heading {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.quest-bank-heading-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.quest-bank-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: 10px;
  background: var(--tint-butter);
  color: var(--text-1);
}

.quest-bank-icon :deep(svg) {
  width: 15px;
  height: 15px;
}

.quest-bank-title {
  font-size: 14.5px;
  font-weight: 680;
  line-height: 1.35;
  color: var(--text-1);
}

.quest-bank-subtitle {
  margin-top: 1px;
  font-size: 11px;
  line-height: 1.45;
  color: var(--text-2);
}

.quest-bank-progress {
  flex: none;
  padding: 3px 9px;
  border-radius: var(--radius-tag);
  background: var(--bg-subtle);
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--text-2);
  white-space: nowrap;
}

.quest-bank-progress strong {
  font-weight: 700;
  color: var(--text-1);
}

.quest-bank-toggle-meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: none;
}

.quest-bank-chevron {
  width: 16px;
  height: 16px;
  flex: none;
  color: var(--text-2);
}

.quest-bank-body {
  flex: 1 1 auto;
  min-height: 0;
  padding: 4px 8px 14px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}

.quest-bank-section {
  min-width: 0;
}

.quest-bank-section + .quest-bank-section {
  margin-top: 2px;
  border-top: 1px solid var(--border);
}

.quest-bank-section-head {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 10px 8px;
  background: var(--bg-card);
}

.quest-bank-section-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 10px;
  background: var(--tint-mint);
  color: var(--text-1);
  font-size: 14px;
  font-weight: 700;
}

.quest-bank-section.is-current-group .quest-bank-section-index {
  background: var(--primary-solid);
  color: var(--on-primary);
}

.quest-bank-section-text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.quest-bank-section-title {
  font-size: 16px;
  font-weight: 680;
  line-height: 1.4;
  color: var(--text-1);
}

.quest-bank-section-meta {
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--text-2);
}

.quest-bank-section-meta .is-num {
  font-weight: 600;
  color: var(--text-1);
}

.quest-bank-list {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  margin: 0;
  padding: 0 4px 4px;
  list-style: none;
}

.quest-bank-list li {
  min-width: 0;
}

.quest-bank-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  min-height: 36px;
  padding: 6px 10px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: var(--text-2);
  font-size: 13px;
  font-weight: 500;
  line-height: 1.45;
  text-align: left;
  transition:
    background-color var(--dur-fast) var(--ease),
    color var(--dur-fast) var(--ease);
}

.quest-bank-item:hover {
  background: var(--bg-subtle);
  color: var(--text-1);
}

.quest-bank-item.is-current {
  background: var(--tint-mint);
  color: var(--text-1);
  font-weight: 650;
}

.quest-bank-order {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 24px;
  flex: none;
  border-radius: 7px;
  background: var(--bg-subtle);
  color: var(--text-2);
  font-size: 11px;
  font-weight: 650;
}

.quest-bank-item:hover .quest-bank-order {
  background: var(--bg-card);
}

.quest-bank-item.is-current .quest-bank-order {
  background: var(--primary-solid);
  color: var(--on-primary);
}

.quest-bank-item-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.quest-bank-item-difficulty {
  flex: none;
  min-width: 34px;
  font-size: 11.5px;
  text-align: center;
  color: var(--text-2);
}

.quest-bank-item-state {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  flex: none;
  min-width: 58px;
  font-size: 11.5px;
  color: var(--text-3);
  white-space: nowrap;
}

.quest-bank-item-state.is-passed {
  font-weight: 550;
  color: var(--success);
}

.quest-bank-item.is-current .quest-bank-item-state:not(.is-passed) {
  color: var(--text-2);
}

.quest-bank-item-check {
  width: 13px;
  height: 13px;
  flex: none;
  color: var(--success);
}

.quest-bank-item:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

/* ---------- 左栏：题目描述 ---------- */

.quest-problem-pane {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}

.quest-problem-head {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 10px 12px;
  flex-wrap: wrap;
  padding: 15px 22px;
  border-bottom: 1px solid var(--border);
}

.quest-pane-heading {
  display: flex;
  align-items: center;
  gap: 10px;
}

.quest-pane-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex: none;
  border-radius: 10px;
  background: var(--tint-lavender);
  color: var(--text-1);
}

.quest-pane-icon :deep(svg) {
  width: 16px;
  height: 16px;
}

.quest-pane-title {
  font-size: 16px;
  font-weight: 680;
  line-height: 1.4;
  color: var(--text-1);
}

.quest-task-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.quest-problem-scroll {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 18px;
  min-height: 0;
  padding: 22px 24px 26px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}

.quest-title-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.quest-task-title {
  font-size: 22px;
  font-weight: 680;
  line-height: 1.45;
  letter-spacing: -0.01em;
  color: var(--text-1);
}

.quest-record {
  align-self: flex-start;
  padding: 4px 10px;
  border-radius: var(--radius-tag);
  background: var(--bg-subtle);
  font-size: 12px;
  line-height: 1.65;
  color: var(--text-2);
}

.quest-task-text {
  font-size: 15px;
  line-height: 1.95;
  color: var(--text-1);
  white-space: pre-line;
}

.quest-assist {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 18px;
  border-top: 1px solid var(--border);
}

.quest-subheading {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
  font-weight: 650;
  color: var(--text-2);
}

.quest-subheading :deep(svg) {
  width: 15px;
  height: 15px;
  color: var(--text-3);
}

.quest-task-tools {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.quest-hint-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.quest-hint-list li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 12px;
  border-radius: var(--radius-inner);
  background: var(--tint-butter);
  color: var(--text-1);
  font-size: 13px;
  line-height: 1.7;
}

.quest-hint-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  flex: none;
  margin-top: 2px;
  border-radius: 50%;
  background: var(--bg-card);
  font-size: 11px;
  font-weight: 600;
}

.quest-hint-placeholder {
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--text-2);
}

.quest-answer {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 14px;
  border-top: 1px dashed var(--border-strong);
}

.quest-answer-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.quest-answer-item .code-block {
  width: 100%;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  font-family: var(--font-mono);
}

.quest-answer-text {
  font-size: 13px;
  line-height: 1.8;
  color: var(--text-1);
}

.quest-answer-source {
  font-size: 12px;
  line-height: 1.65;
  color: var(--text-2);
}

.quest-schema {
  margin-top: auto;
  padding-top: 16px;
  border-top: 1px solid var(--border);
}

.quest-schema summary {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  font-size: 12.5px;
  font-weight: 550;
  color: var(--text-2);
  transition: color var(--dur-fast) var(--ease);
}

.quest-schema summary:hover {
  color: var(--text-1);
}

.quest-schema summary :deep(svg) {
  width: 14px;
  height: 14px;
}

.quest-schema .code-block {
  margin-top: 10px;
  max-height: 260px;
  overflow: auto;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  font-family: var(--font-mono);
}

/* ---------- 右栏：SQL 工作台 ---------- */

.quest-code-pane {
  display: flex;
  flex-direction: column;
}

.quest-workbench-bar {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  flex-wrap: wrap;
  padding: 13px 18px;
  border-bottom: 1px solid var(--border);
}

.quest-workbench-id {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.quest-engine-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex: none;
  border-radius: 11px;
  background: var(--tint-mint);
  color: var(--text-1);
}

.quest-engine-icon :deep(svg) {
  width: 17px;
  height: 17px;
}

.quest-workbench-title {
  font-size: 15px;
  font-weight: 680;
  line-height: 1.35;
  color: var(--text-1);
}

.quest-engine-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 1px;
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--text-2);
}

.quest-engine-dot {
  width: 6px;
  height: 6px;
  flex: none;
  border-radius: 50%;
  background: var(--success);
}

.quest-editor-area {
  display: flex;
  flex: 1.12 1 0;
  flex-direction: column;
  gap: 9px;
  min-width: 0;
  min-height: 200px;
  padding: 12px 16px;
  overflow-y: auto;
}

.quest-editor-head {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.quest-editor-caption {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
  min-width: 0;
}

.quest-editor-title {
  font-size: 13px;
  font-weight: 650;
  line-height: 1.5;
  color: var(--text-1);
}

.quest-editor-note {
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--text-2);
}

.quest-editor-area :deep(.sql-editor) {
  min-height: 106px;
  border: 1px solid var(--border);
}

.quest-actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.quest-status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
  font-size: 12px;
  color: var(--text-2);
}

.quest-status :deep(svg) {
  width: 14px;
  height: 14px;
}

.is-spinning {
  animation: quest-spin 0.9s linear infinite;
}

@keyframes quest-spin {
  to {
    transform: rotate(360deg);
  }
}

.quest-editor-area .notice {
  flex: none;
  margin: 0;
}

/* ---------- 运行结果与判定 ---------- */

.quest-output-pane {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  min-height: 0;
  border-top: 1px solid var(--border);
  background: var(--bg-card);
}

.quest-output-pane.is-collapsed {
  flex: 0 0 auto;
}

.quest-output-head {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 46px;
  padding: 7px 12px 7px 18px;
  border-bottom: 1px solid var(--border);
  background: var(--bg-subtle);
}

.quest-output-pane.is-collapsed .quest-output-head {
  border-bottom: none;
}

.quest-output-heading {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  flex-wrap: wrap;
  min-width: 0;
}

.quest-output-title {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  font-weight: 650;
  line-height: 1.5;
  color: var(--text-1);
  white-space: nowrap;
}

.quest-output-title :deep(svg) {
  width: 15px;
  height: 15px;
  color: var(--text-2);
}

.quest-output-hint {
  overflow: hidden;
  font-size: 11.5px;
  color: var(--text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.quest-output-toggle {
  width: 32px;
  height: 32px;
  background: var(--bg-card);
}

.quest-output-toggle :deep(svg) {
  width: 17px;
  height: 17px;
}

.quest-output-toggle:hover {
  background: var(--bg-hover);
}

.quest-output-body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  padding: 14px 18px 18px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}

.quest-output-body :deep(.quest-result) {
  flex: 1 1 auto;
}

.quest-output-body :deep(.quest-result-placeholder) {
  flex: 1 1 auto;
  justify-content: center;
  min-height: 110px;
}

.quest-output-body :deep(.quest-result-table-wrap) {
  max-height: none;
}

.quest-retry-banner {
  align-items: flex-start;
}

.quest-retry-banner :deep(svg) {
  margin-top: 2px;
}

.quest-retry-title {
  font-weight: 600;
}

.quest-retry-text {
  margin-top: 4px;
  opacity: 0.9;
}

.quest-feedback {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 8px;
  padding: 14px 16px;
  border-radius: var(--radius-inner);
}

.quest-feedback.is-correct {
  background: var(--success-bg);
}

.quest-feedback.is-wrong {
  background: var(--danger-bg);
}

.quest-feedback-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.quest-feedback-icon {
  width: 18px;
  height: 18px;
  flex: none;
}

.quest-feedback.is-correct .quest-feedback-icon,
.quest-feedback.is-correct .quest-feedback-title {
  color: var(--success);
}

.quest-feedback.is-wrong .quest-feedback-icon,
.quest-feedback.is-wrong .quest-feedback-title {
  color: var(--danger);
}

.quest-feedback-title {
  font-size: 15px;
  font-weight: 650;
}

.quest-feedback-meta {
  margin-left: auto;
  font-size: 12px;
  color: var(--text-2);
}

.quest-feedback.is-wrong .quest-feedback-meta {
  color: var(--danger);
}

.quest-feedback.is-correct .quest-feedback-meta {
  color: var(--success);
}

.quest-feedback .tag.is-danger {
  background: var(--bg-card);
}

.quest-feedback-text {
  font-size: 13.5px;
  line-height: 1.75;
  color: var(--text-1);
}

.quest-feedback-samples {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--bg-card);
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 1.65;
  color: var(--text-1);
}

.quest-unavailable {
  padding: 40px 24px;
  border-radius: var(--radius-card);
  background: var(--bg-card);
  font-size: 13px;
  color: var(--text-2);
  text-align: center;
}

/* ---------- 响应式 ---------- */

@media (max-width: 1100px) {
  .quest-workbench {
    grid-template-columns: minmax(0, 1fr);
    height: auto;
  }

  .quest-left-column {
    gap: var(--bento-gap);
  }

  .quest-problem-pane {
    flex: none;
  }

  .quest-problem-scroll {
    flex: none;
    overflow: visible;
  }

  .quest-schema {
    margin-top: 0;
  }

  .quest-code-pane {
    height: clamp(580px, 74vh, 780px);
    height: clamp(580px, 74dvh, 780px);
  }
}

@media (max-width: 720px) {
  .quest-problem-head {
    padding: 14px 16px;
  }

  .quest-problem-scroll {
    gap: 16px;
    padding: 18px 16px 22px;
  }

  .quest-task-title {
    font-size: 20px;
  }

  .quest-task-text {
    font-size: 14px;
    line-height: 1.9;
  }

  .quest-workbench-bar {
    align-items: flex-start;
    padding: 12px 14px;
  }

  .quest-bank-toggle {
    padding: 9px 12px;
  }

  .quest-bank-body {
    padding: 4px 6px 12px;
  }

  .quest-bank-section-head {
    gap: 9px;
    padding: 11px 8px 7px;
  }

  .quest-bank-list {
    padding: 0 2px 4px;
  }

  .quest-bank-item {
    gap: 7px;
    padding: 6px 8px;
    font-size: 12.5px;
  }

  .quest-editor-area {
    padding: 10px 12px 12px;
  }

  .quest-actions .btn {
    flex: 1 1 calc(50% - 4px);
  }

  .quest-status {
    width: 100%;
    margin-left: 0;
  }

  .quest-output-head {
    padding: 7px 10px 7px 12px;
  }

  .quest-output-hint {
    display: none;
  }

  .quest-output-body {
    padding: 12px 12px 16px;
  }

  .quest-code-pane {
    height: min(680px, 82dvh);
    min-height: 560px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .quest-bank-scrim,
  .quest-bank-scrim.is-leaving,
  .quest-bank-pane.is-open,
  .quest-bank-pane.is-open .quest-bank-body {
    animation: none;
  }
}
</style>
