<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import ResultTable from '../components/ResultTable.vue'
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

const levelsStore = useLevelsStore()
const progress = useProgressStore()
const mistakes = useMistakesStore()
const { showCorrect, showWrong } = useToast()

const levelOptions = computed(() => levelsStore.list)
const configuredLevels = computed(() => levelOptions.value.filter((level) => configuredIds.has(level.id)))
const selectedLevelId = ref(configuredLevels.value[0]?.id || levelOptions.value[0]?.id || '')
const levelConfig = ref(null)
const sqlText = ref('')
const result = ref(null)
const judgement = ref(null)
const showHints = ref(false)
const busy = ref(false)
const initializing = ref(false)
const engineReady = ref(false)
const environmentNotice = ref('')

let engine = null
let unsubscribe = null

const canRun = computed(
  () => Boolean(levelConfig.value) && !busy.value && !initializing.value && engineReady.value,
)

const difficultyLabel = computed(
  () => DIFFICULTY_LABELS[levelConfig.value?.difficulty] || levelConfig.value?.difficulty || '',
)

async function activateLevel(levelId) {
  levelConfig.value = getLevelConfig(levelId)
  result.value = null
  judgement.value = null
  sqlText.value = ''
  showHints.value = false
  environmentNotice.value = ''
  if (!levelConfig.value || !engine) return

  initializing.value = true
  try {
    await engine.init({
      schemaSQL: levelConfig.value.schemaSQL,
      seedSQL: levelConfig.value.seedSQL,
    })
  } catch (error) {
    showWrong('练习环境初始化失败，请重试')
  } finally {
    initializing.value = false
  }
}

function onLevelChange(event) {
  selectedLevelId.value = event.target.value
  activateLevel(event.target.value)
}

async function runQuery() {
  if (!canRun.value || !sqlText.value.trim()) return

  busy.value = true
  try {
    environmentNotice.value = ''
    result.value = await engine.execute(sqlText.value)
    judgement.value = null
  } finally {
    busy.value = false
  }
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
      showCorrect(outcome.feedback)
      return
    }

    showWrong('这次还没通过，看看下方的反馈')
    mistakes.addOrMergeMistake({
      levelId: levelConfig.value.id,
      knowledgePoint: levelConfig.value.knowledgePoint,
      questionText: levelConfig.value.task,
      wrongSql: sqlText.value,
      errorMessage: outcome.feedback,
    })
  } finally {
    busy.value = false
  }
}

async function resetEnvironment() {
  if (!engine || busy.value || !levelConfig.value) return

  busy.value = true
  try {
    await engine.reset()
    result.value = null
    judgement.value = null
    environmentNotice.value = ''
  } finally {
    busy.value = false
  }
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
        <h1>闯关</h1>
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

    <article v-if="levelConfig" class="quest-task">
      <div class="quest-task-meta">
        <span class="quest-chip">{{ difficultyLabel }}</span>
        <span class="quest-chip quest-chip-muted">{{ levelConfig.knowledgePoint }}</span>
        <span v-if="progress.isPassed(levelConfig.id)" class="quest-chip quest-chip-done">已通过</span>
      </div>
      <h2>{{ levelConfig.title }}</h2>
      <p class="quest-task-text">{{ levelConfig.task }}</p>

      <details class="quest-schema">
        <summary>查看表结构</summary>
        <pre>{{ levelConfig.schemaSQL }}</pre>
      </details>

      <div class="quest-hints">
        <button type="button" class="quest-link-button" @click="showHints = !showHints">
          {{ showHints ? '收起提示' : '查看提示' }}
        </button>
        <ol v-if="showHints" class="quest-hint-list">
          <li v-for="hint in levelConfig.hints" :key="hint">{{ hint }}</li>
        </ol>
      </div>
    </article>

    <p v-else class="quest-unavailable">
      该关卡内容尚未配置。当前开放 8 道基础关卡，可在上方下拉框中切换。
    </p>

    <section class="quest-workbench">
      <label class="quest-editor-label" for="quest-sql">SQL 编辑器</label>
      <textarea
        id="quest-sql"
        v-model="sqlText"
        class="quest-editor"
        spellcheck="false"
        placeholder="在这里输入 SQL，例如：SELECT * FROM students;"
        :disabled="!levelConfig || busy || initializing"
        @keydown.ctrl.enter.prevent="runQuery"
        @keydown.meta.enter.prevent="runQuery"
      ></textarea>
      <p class="quest-editor-hint">
        Ctrl / Cmd + Enter 执行查询
        <span v-if="initializing"> · 正在准备练习环境…</span>
      </p>

      <div class="quest-actions">
        <button type="button" class="quest-button is-primary" :disabled="!canRun" @click="runQuery">
          执行查询
        </button>
        <button type="button" class="quest-button" :disabled="!canRun" @click="submitAnswer">
          提交判分
        </button>
        <button
          type="button"
          class="quest-button"
          :disabled="!engineReady || busy || !levelConfig"
          @click="resetEnvironment"
        >
          重置环境
        </button>
      </div>
      <p v-if="environmentNotice" class="quest-notice" role="status">{{ environmentNotice }}</p>
    </section>

    <section v-if="judgement" class="quest-feedback" :class="judgement.passed ? 'is-correct' : 'is-wrong'">
      <p class="quest-feedback-title">{{ judgement.passed ? '判定通过' : '判定未通过' }}</p>
      <p class="quest-feedback-text">{{ judgement.feedback }}</p>
      <p class="quest-feedback-meta">
        匹配度 {{ Math.round(judgement.matchRate * 100) }}%
        <span v-if="judgement.errorCategory"> · 错误分类 {{ judgement.errorCategory }}</span>
      </p>
    </section>

    <ResultTable :result="result" />
  </section>
</template>

<style scoped>
.quest-page {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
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

.quest-task {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding: 1.25rem;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-background-soft);
}

.quest-task h2 {
  font-size: 1.125rem;
  font-weight: 600;
  color: var(--color-heading);
}

.quest-task-meta {
  display: flex;
  gap: 0.5rem;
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

.quest-schema summary {
  cursor: pointer;
  font-size: 0.8125rem;
  opacity: 0.75;
}

.quest-schema pre {
  margin-top: 0.5rem;
  padding: 0.75rem;
  border-radius: 8px;
  background: var(--color-background-mute);
  font-family: 'Cascadia Code', 'Fira Code', Consolas, monospace;
  font-size: 0.8125rem;
  line-height: 1.5;
  overflow-x: auto;
}

.quest-hints {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.quest-link-button {
  align-self: flex-start;
  padding: 0;
  border: none;
  background: none;
  color: hsla(160, 100%, 30%, 1);
  font-size: 0.8125rem;
  cursor: pointer;
}

.quest-hint-list {
  padding-left: 1.25rem;
  font-size: 0.875rem;
  opacity: 0.85;
}

.quest-unavailable {
  padding: 1.5rem;
  border: 1px dashed var(--color-border-hover);
  border-radius: 10px;
  font-size: 0.875rem;
  opacity: 0.75;
}

.quest-workbench {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.quest-editor-label {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-heading);
}

.quest-editor {
  min-height: 9rem;
  padding: 0.75rem;
  border: 1px solid var(--color-border-hover);
  border-radius: 10px;
  background: var(--color-background-soft);
  color: var(--color-text);
  font-family: 'Cascadia Code', 'Fira Code', Consolas, monospace;
  font-size: 0.875rem;
  line-height: 1.6;
  resize: vertical;
}

.quest-editor:focus {
  outline: 2px solid hsla(160, 100%, 37%, 0.4);
  outline-offset: 1px;
}

.quest-editor-hint {
  font-size: 0.75rem;
  opacity: 0.6;
}

.quest-actions {
  display: flex;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.quest-button {
  padding: 0.45rem 1rem;
  border: 1px solid var(--color-border-hover);
  border-radius: 8px;
  background: var(--color-background-soft);
  color: var(--color-text);
  font-size: 0.875rem;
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

.quest-button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.quest-notice {
  align-self: flex-start;
  padding: 0.35rem 0.75rem;
  border-radius: 8px;
  background: rgba(220, 38, 38, 0.08);
  color: rgb(153, 27, 27);
  font-size: 0.8125rem;
}

.quest-feedback {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding: 1rem;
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

@media (max-width: 640px) {
  .quest-level-picker select {
    min-width: 0;
    width: 100%;
  }
}
</style>
