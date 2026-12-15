<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import ResultTable from '../components/ResultTable.vue'
import SqlEditor from '../components/SqlEditor.vue'
import { useToast } from '../composables/useToast'
import { getLevelConfig, listConfiguredLevels } from '../data/levelConfigs'
import { judgeSubmission } from '../engine/judge'
import { createSqlEngine } from '../engine/sqlEngine'
import { ENGINE_EVENT, ERROR_CATEGORY } from '../engine/workerProtocol'
import { useLevelsStore } from '../stores/levels'
import { useMistakesStore } from '../stores/mistakes'
import { useProgressStore } from '../stores/progress'

const DIFFICULTY_LABELS = Object.freeze({
  basic: '基础',
  intermediate: '进阶',
  comprehensive: '综合',
})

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

let engine = null
let unsubscribe = null

const canRun = computed(
  () => Boolean(levelConfig.value) && !busy.value && !initializing.value && engineReady.value,
)

const difficultyLabel = computed(
  () => DIFFICULTY_LABELS[levelConfig.value?.difficulty] || levelConfig.value?.difficulty || '',
)

const hintTotal = computed(() => levelConfig.value?.hints?.length || 0)
const revealedHints = computed(() => (levelConfig.value?.hints || []).slice(0, hintCount.value))
const hintLabel = computed(() => {
  if (!hintTotal.value) return '暂无提示'
  return hintCount.value >= hintTotal.value ? `提示 ${hintTotal.value}/${hintTotal.value}` : `提示 ${hintCount.value}/${hintTotal.value}`
})

const levelRecord = computed(() => progress.records[selectedLevelId.value] || null)

const retryMistakeId = computed(() =>
  typeof route.query.retry === 'string' ? route.query.retry : '',
)
const retryTarget = computed(
  () => mistakes.items.find((item) => item.id === retryMistakeId.value) || null,
)
const isRetryMode = computed(
  () => Boolean(retryTarget.value) && retryTarget.value.levelId === selectedLevelId.value,
)

function formatTimestamp(timestamp) {
  if (!timestamp) return ''
  return new Date(timestamp).toLocaleString('zh-CN', { hour12: false })
}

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
  } catch (error) {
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
  showWrong('这次还没通过，看看右侧的反馈')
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
    <header class="quest-header">
      <div>
        <h1>实训闯关</h1>
        <p class="quest-subtitle">在浏览器内的 SQLite 中真实执行 SQL，按结果集判定对错。</p>
      </div>
      <div class="quest-level-picker">
        <label for="quest-level-select">选择关卡</label>
        <select
          id="quest-level-select"
          :value="selectedLevelId"
          :disabled="busy || initializing"
          @change="onLevelChange"
        >
          <option v-for="level in levelOptions" :key="level.id" :value="level.id">
            {{ level.title }}{{ configuredIds.has(level.id) ? '' : '（待开放）' }}
          </option>
        </select>
      </div>
    </header>

    <div v-if="levelConfig" class="quest-grid">
      <aside class="quest-panel quest-task-panel">
        <div class="quest-task-meta">
          <span class="quest-chip">{{ difficultyLabel }}</span>
          <span class="quest-chip quest-chip-muted">{{ levelConfig.knowledgePoint }}</span>
          <span v-if="progress.isPassed(levelConfig.id)" class="quest-chip quest-chip-done">
            已通过
          </span>
        </div>
        <h2 class="quest-panel-title">{{ levelConfig.title }}</h2>
        <p class="quest-task-text">{{ levelConfig.task }}</p>

        <div v-if="levelRecord" class="quest-record">
          <span>累计提交 {{ levelRecord.submissionCount }} 次</span>
          <span v-if="levelRecord.firstPassedAt">
            首次通过 {{ formatTimestamp(levelRecord.firstPassedAt) }}
          </span>
        </div>

        <details class="quest-schema">
          <summary>查看表结构</summary>
          <pre>{{ levelConfig.schemaSQL }}</pre>
        </details>

        <div class="quest-hints">
          <p class="quest-section-label">提示</p>
          <ol v-if="revealedHints.length" class="quest-hint-list">
            <li v-for="(hint, index) in revealedHints" :key="index">{{ hint }}</li>
          </ol>
          <p v-else class="quest-hint-placeholder">
            需要帮助时点击操作区「{{ hintLabel }}」，提示会逐条展开。
          </p>
        </div>

        <section v-if="answerRevealed" class="quest-answer">
          <p class="quest-section-label">参考答案</p>
          <div
            v-for="(query, index) in levelConfig.referenceQueries"
            :key="index"
            class="quest-answer-item"
          >
            <pre>{{ query }}</pre>
            <button type="button" class="quest-link-button" @click="applyAnswer(query)">
              填入编辑器
            </button>
          </div>
          <p class="quest-section-label">知识点解析</p>
          <p class="quest-answer-text">{{ levelConfig.explanation }}</p>
          <p class="quest-answer-source">出处：{{ levelConfig.source }}</p>
        </section>
      </aside>

      <section class="quest-panel quest-editor-panel">
        <div class="quest-panel-heading">
          <h2 class="quest-panel-title">SQL 编辑器</h2>
          <span v-if="initializing" class="quest-status">正在准备练习环境…</span>
        </div>

        <SqlEditor
          ref="editorRef"
          v-model="sqlText"
          :disabled="!levelConfig || busy || initializing"
          placeholder="在这里输入 SQL，例如：SELECT * FROM students;"
          @run="runQuery"
        />
        <p class="quest-editor-hint">Ctrl / Cmd + Enter 执行查询</p>

        <div class="quest-actions">
          <button type="button" class="quest-button is-primary" :disabled="!canRun" @click="runQuery">
            执行查询
          </button>
          <button type="button" class="quest-button" :disabled="!canRun" @click="submitAnswer">
            提交答案
          </button>
          <button
            type="button"
            class="quest-button"
            :disabled="!canRun || (!result && !judgement)"
            @click="retryAttempt"
          >
            重试
          </button>
          <button
            type="button"
            class="quest-button"
            :disabled="!engineReady || busy || !levelConfig"
            @click="resetEnvironment"
          >
            重置环境
          </button>
          <button
            type="button"
            class="quest-button"
            :disabled="!canRun || hintCount >= hintTotal"
            @click="revealHint"
          >
            {{ hintLabel }}
          </button>
          <button
            type="button"
            class="quest-button"
            :disabled="!canRun"
            @click="requestAnswer"
          >
            {{ answerRevealed ? '收起答案' : '查看答案' }}
          </button>
        </div>

        <div v-if="showAnswerConfirm" class="quest-answer-confirm" role="alertdialog">
          <p>查看答案会直接显示参考答案与知识点解析，确认现在查看吗？</p>
          <div class="quest-answer-confirm-actions">
            <button type="button" class="quest-button is-danger" @click="confirmAnswer">
              确认查看
            </button>
            <button type="button" class="quest-button" @click="showAnswerConfirm = false">
              取消
            </button>
          </div>
        </div>

        <p v-if="environmentNotice" class="quest-notice is-alert" role="status">
          {{ environmentNotice }}
        </p>
        <p v-if="actionNotice" class="quest-notice" role="status">{{ actionNotice }}</p>
      </section>

      <section class="quest-panel quest-result-panel">
        <h2 class="quest-panel-title">结果与反馈</h2>

        <div v-if="isRetryMode" class="quest-retry-banner">
          <p class="quest-retry-title">错题复练中</p>
          <p class="quest-retry-text">
            {{ retryTarget.knowledgePoint }} · {{ levelsStore.byId(retryTarget.levelId)?.title }}
            （已答错 {{ retryTarget.wrongCount }} 次）
          </p>
          <p class="quest-retry-text">
            {{
              retryTarget.mastered
                ? '该错题已标记为掌握，仍可继续练习巩固。'
                : '提交通过后该错题将自动标记为已掌握。'
            }}
          </p>
        </div>

        <div
          v-if="judgement"
          class="quest-feedback"
          :class="judgement.passed ? 'is-correct' : 'is-wrong'"
        >
          <p class="quest-feedback-title">{{ judgement.passed ? '判定通过' : '判定未通过' }}</p>
          <p class="quest-feedback-text">{{ judgement.feedback }}</p>
          <p class="quest-feedback-meta">
            匹配度 {{ Math.round(judgement.matchRate * 100) }}%
            <span v-if="judgement.errorCategory"> · 错误分类 {{ judgement.errorCategory }}</span>
          </p>
        </div>

        <ResultTable :result="result" />
      </section>
    </div>

    <p v-else class="quest-unavailable">
      该关卡内容尚未配置。当前开放 {{ configuredLevels.length }} 道关卡，可在上方下拉框中切换。
    </p>
  </section>
</template>

<style scoped>
.quest-page {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.quest-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.quest-subtitle {
  margin-top: 0.25rem;
  font-size: 0.875rem;
  opacity: 0.7;
}

.quest-level-picker {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  font-size: 0.8125rem;
}

.quest-level-picker select {
  min-width: 15rem;
  padding: 0.4rem 0.6rem;
  border: 1px solid var(--color-border-hover);
  border-radius: 8px;
  background: var(--color-background-soft);
  color: var(--color-text);
  font-size: 0.875rem;
}

.quest-grid {
  display: grid;
  grid-template-columns: minmax(17rem, 0.95fr) minmax(21rem, 1.15fr) minmax(19rem, 1fr);
  gap: 1rem;
  align-items: start;
}

.quest-panel {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  min-width: 0;
  padding: 1.1rem;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-background-soft);
}

.quest-panel-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.quest-panel-title {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-heading);
}

.quest-status {
  font-size: 0.75rem;
  opacity: 0.65;
}

.quest-task-meta {
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
}

.quest-chip {
  padding: 0.1rem 0.55rem;
  border-radius: 999px;
  background: hsla(160, 100%, 37%, 0.16);
  font-size: 0.75rem;
  font-weight: 600;
  color: hsla(160, 100%, 26%, 1);
}

.quest-chip-muted {
  background: var(--color-background-mute);
  color: var(--color-text);
  opacity: 0.8;
}

.quest-chip-done {
  background: rgba(22, 163, 74, 0.16);
  color: rgb(21, 128, 61);
}

.quest-task-text {
  font-size: 0.9375rem;
}

.quest-record {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  font-size: 0.75rem;
  opacity: 0.7;
}

.quest-schema summary {
  cursor: pointer;
  font-size: 0.8125rem;
  opacity: 0.75;
}

.quest-schema pre,
.quest-answer-item pre {
  margin-top: 0.5rem;
  padding: 0.6rem 0.7rem;
  border-radius: 8px;
  background: var(--color-background-mute);
  font-family: 'Cascadia Code', 'Fira Code', Consolas, monospace;
  font-size: 0.75rem;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
}

.quest-section-label {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-heading);
}

.quest-hints {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.quest-hint-list {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding-left: 1.1rem;
  font-size: 0.8125rem;
  opacity: 0.9;
}

.quest-hint-placeholder {
  font-size: 0.8125rem;
  opacity: 0.6;
}

.quest-answer {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding-top: 0.5rem;
  border-top: 1px dashed var(--color-border-hover);
}

.quest-answer-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.25rem;
}

.quest-link-button {
  padding: 0;
  border: none;
  background: none;
  color: hsla(160, 100%, 30%, 1);
  font-size: 0.75rem;
  cursor: pointer;
}

.quest-answer-text {
  font-size: 0.8125rem;
  opacity: 0.88;
}

.quest-answer-source {
  font-size: 0.75rem;
  opacity: 0.6;
}

.quest-editor-panel {
  gap: 0.6rem;
}

.quest-editor-hint {
  font-size: 0.75rem;
  opacity: 0.6;
}

.quest-actions {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(6.5rem, 1fr));
  gap: 0.5rem;
}

.quest-button {
  padding: 0.45rem 0.8rem;
  border: 1px solid var(--color-border-hover);
  border-radius: 8px;
  background: var(--color-background-soft);
  color: var(--color-text);
  font-size: 0.8125rem;
  cursor: pointer;
  transition:
    background-color 0.2s,
    border-color 0.2s;
}

.quest-button:hover:not(:disabled) {
  background: var(--color-background-mute);
}

.quest-button.is-primary {
  border-color: hsla(160, 100%, 30%, 1);
  background: hsla(160, 100%, 30%, 1);
  color: #fff;
}

.quest-button.is-primary:hover:not(:disabled) {
  background: hsla(160, 100%, 26%, 1);
}

.quest-button.is-danger {
  border-color: rgba(220, 38, 38, 0.5);
  background: rgba(220, 38, 38, 0.1);
  color: rgb(153, 27, 27);
}

.quest-button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.quest-answer-confirm {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.75rem;
  border: 1px solid rgba(220, 38, 38, 0.35);
  border-radius: 10px;
  background: rgba(220, 38, 38, 0.05);
  font-size: 0.8125rem;
}

.quest-answer-confirm-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.quest-notice {
  padding: 0.35rem 0.7rem;
  border-radius: 8px;
  background: hsla(160, 100%, 37%, 0.12);
  color: hsla(160, 100%, 24%, 1);
  font-size: 0.8125rem;
}

.quest-notice.is-alert {
  background: rgba(220, 38, 38, 0.08);
  color: rgb(153, 27, 27);
}

.quest-result-panel {
  gap: 0.7rem;
}

.quest-retry-banner {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.7rem 0.8rem;
  border: 1px solid hsla(160, 100%, 37%, 0.35);
  border-radius: 10px;
  background: hsla(160, 100%, 37%, 0.08);
  font-size: 0.8125rem;
}

.quest-retry-title {
  font-weight: 600;
  color: hsla(160, 100%, 26%, 1);
}

.quest-retry-text {
  opacity: 0.85;
}

.quest-feedback {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding: 0.8rem;
  border: 1px solid var(--color-border);
  border-radius: 10px;
}

.quest-feedback.is-correct {
  border-color: rgba(22, 163, 74, 0.4);
  background: rgba(22, 163, 74, 0.08);
}

.quest-feedback.is-wrong {
  border-color: rgba(220, 38, 38, 0.35);
  background: rgba(220, 38, 38, 0.06);
}

.quest-feedback-title {
  font-size: 0.9375rem;
  font-weight: 600;
}

.quest-feedback-text {
  font-size: 0.875rem;
}

.quest-feedback-meta {
  font-size: 0.75rem;
  opacity: 0.7;
}

.quest-unavailable {
  padding: 1.5rem;
  border: 1px dashed var(--color-border-hover);
  border-radius: 10px;
  font-size: 0.875rem;
  opacity: 0.75;
}

@media (max-width: 1180px) {
  .quest-grid {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }

  .quest-task-panel {
    grid-column: 1 / -1;
  }
}

@media (max-width: 760px) {
  .quest-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .quest-task-panel {
    grid-column: auto;
  }

  .quest-level-picker select {
    min-width: 0;
    width: 100%;
  }
}
</style>
