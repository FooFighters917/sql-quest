<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  CircleCheck,
  CircleX,
  Database,
  Eye,
  EyeOff,
  Lightbulb,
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
const levelsStore = useLevelsStore()
const progress = useProgressStore()
const mistakes = useMistakesStore()
const { showCorrect, showWrong } = useToast()

const levelOptions = computed(() => levelsStore.list)
const configuredLevels = computed(() =>
  levelOptions.value.filter((level) => configuredIds.has(level.id)),
)
const knownIds = new Set(levelOptions.value.map((level) => level.id))

function resolveLevelId(value) {
  if (typeof value === 'string' && knownIds.has(value)) return value
  return configuredLevels.value[0]?.id || ''
}

const selectedLevelId = ref(resolveLevelId(route.query.level))
const levelConfig = ref(null)
const sqlText = ref('')
const result = ref(null)
const judgement = ref(null)
const hintCount = ref(0)
const showAnswerConfirm = ref(false)
const answerRevealed = ref(false)
const busy = ref(false)
const initializing = ref(false)
const engineReady = ref(false)
const environmentNotice = ref('')
const actionNotice = ref('')

const editorRef = ref(null)

useEscapeKey(showAnswerConfirm, () => {
  showAnswerConfirm.value = false
})

let engine = null
let unsubscribe = null

const canRun = computed(
  () => Boolean(levelConfig.value) && !busy.value && !initializing.value && engineReady.value,
)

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

async function activateLevel(levelId) {
  const config = getLevelConfig(levelId)
  levelConfig.value = config
  result.value = null
  judgement.value = null
  sqlText.value = ''
  hintCount.value = 0
  showAnswerConfirm.value = false
  answerRevealed.value = false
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

function onLevelChange(event) {
  const nextId = event.target.value
  selectedLevelId.value = nextId
  activateLevel(nextId)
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
  showWrong('这次还没通过，看看「结果与反馈」里的说明')
}

async function submitAnswer() {
  if (!canRun.value || !levelConfig.value) return
  if (!sqlText.value.trim()) {
    showWrong('请先写下你的 SQL 语句')
    return
  }

  busy.value = true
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
    environmentNotice.value = ''
    actionNotice.value = '练习环境已重置，数据恢复到初始状态'
  } finally {
    busy.value = false
  }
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
  activateLevel(selectedLevelId.value)
})

onBeforeUnmount(() => {
  engineReady.value = false
  if (unsubscribe) unsubscribe()
  if (engine) engine.dispose()
})
</script>

<template>
  <section class="quest-page">
    <div v-if="levelConfig" class="bento-grid quest-grid">
      <!-- 任务说明 -->
      <aside class="bento-card quest-task-panel span-4">
        <div class="quest-task-meta">
          <span class="tag" :class="difficultyTone">{{ difficultyLabel }}</span>
          <span class="tag">{{ levelConfig.knowledgePoint }}</span>
          <span v-if="isPassed" class="tag is-success"><CircleCheck /> 已通过</span>
        </div>

        <h2 class="quest-task-title">{{ levelConfig.title }}</h2>
        <p class="quest-task-text">{{ levelConfig.task }}</p>

        <p v-if="levelRecord" class="quest-record">
          累计提交 {{ levelRecord.submissionCount }} 次
          <template v-if="levelRecord.firstPassedAt">
            · 首次通过 {{ formatDateTime(levelRecord.firstPassedAt) }}
          </template>
        </p>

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

        <section v-if="answerRevealed" class="quest-answer">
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
        </section>

        <details class="quest-schema">
          <summary>
            <Database />
            查看本关用到的表结构
          </summary>
          <pre class="code-block">{{ levelConfig.schemaSQL }}</pre>
        </details>
      </aside>

      <!-- 编辑器 -->
      <section class="bento-card quest-editor-panel span-8">
        <div class="card-head quest-editor-head">
          <div>
            <h2 class="card-title">SQL 编辑器</h2>
            <p class="card-note">Ctrl / Cmd + Enter 快速执行查询</p>
          </div>
          <div class="quest-level-picker">
            <label class="quest-level-label" for="quest-level-select">选择关卡</label>
            <select
              id="quest-level-select"
              class="field"
              :value="selectedLevelId"
              :disabled="busy || initializing"
              @change="onLevelChange"
            >
              <option v-for="level in levelOptions" :key="level.id" :value="level.id">
                {{ level.title }}{{ configuredIds.has(level.id) ? '' : '（暂无内容）' }}
              </option>
            </select>
          </div>
        </div>

        <SqlEditor
          ref="editorRef"
          v-model="sqlText"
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
      </section>

      <!-- 结果与反馈 -->
      <section class="bento-card quest-result-panel span-12">
        <div class="card-head">
          <h2 class="card-title">结果与反馈</h2>
          <Table2 class="quest-result-icon" />
        </div>

        <div v-if="isRetryMode" class="notice is-warning quest-retry-banner">
          <RotateCcw />
          <div>
            <p class="quest-retry-title">错题复练中</p>
            <p class="quest-retry-text">
              {{ retryTarget.knowledgePoint }} · {{ levelsStore.byId(retryTarget.levelId)?.title }}（已答错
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
            <component :is="judgement.passed ? CircleCheck : CircleX" class="quest-feedback-icon" />
            <h3 class="quest-feedback-title">{{ judgement.passed ? '判定通过' : '判定未通过' }}</h3>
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

.quest-grid {
  align-items: start;
}

/* ---------- 任务说明 ---------- */

.quest-task-panel {
  gap: 12px;
}

.quest-task-meta {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.quest-task-title {
  font-size: 19px;
  font-weight: 650;
  line-height: 1.35;
  color: var(--text-1);
}

.quest-task-text {
  font-size: 14px;
  line-height: 1.8;
  color: var(--text-1);
}

.quest-record {
  font-size: 12px;
  color: var(--text-2);
}

.quest-task-tools {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  padding-top: 4px;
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
  line-height: 1.65;
}

.quest-hint-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  flex: none;
  margin-top: 1px;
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
  padding-top: 12px;
  border-top: 1px solid var(--border);
}

.quest-answer-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.quest-answer-item .code-block {
  width: 100%;
}

.quest-answer-text {
  font-size: 13px;
  line-height: 1.75;
  color: var(--text-1);
}

.quest-answer-source {
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-2);
}

.quest-schema {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--border);
}

.quest-schema summary {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  font-size: 12.5px;
  font-weight: 500;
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
  margin-top: 8px;
  max-height: 260px;
  overflow: auto;
}

/* ---------- 编辑器 ---------- */

.quest-editor-panel {
  gap: 16px;
}

.quest-editor-head {
  align-items: center;
}

.quest-level-picker {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}

.quest-level-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-2);
  white-space: nowrap;
}

.quest-level-picker .field {
  width: 232px;
}

.quest-actions {
  display: flex;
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

/* ---------- 结果与反馈 ---------- */

.quest-result-panel {
  gap: 16px;
}

.quest-result-icon {
  width: 18px;
  height: 18px;
  color: var(--text-3);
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
  flex-direction: column;
  gap: 8px;
  padding: 16px;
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
  font-weight: 600;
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
  line-height: 1.7;
  color: var(--text-1);
}

.quest-feedback-samples {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px;
  border-radius: 8px;
  background: var(--bg-card);
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 1.6;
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

@media (max-width: 1180px) {
  .quest-task-panel {
    order: 1;
  }

  .quest-editor-panel {
    order: 2;
  }

  .quest-result-panel {
    order: 3;
  }
}

@media (max-width: 720px) {
  .quest-editor-head {
    flex-direction: column;
    align-items: stretch;
  }

  .quest-level-picker {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }

  .quest-level-picker .field {
    width: 100%;
  }

  .quest-actions .btn {
    flex: 1 1 calc(50% - 4px);
  }

  .quest-status {
    width: 100%;
    margin-left: 0;
  }
}
</style>
