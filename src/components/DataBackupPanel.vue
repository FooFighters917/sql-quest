<script setup>
import { computed, ref } from 'vue'

import { useBackupStore } from '../stores/backup'

const backup = useBackupStore()

const fileInput = ref(null)
const pending = ref(null)
const status = ref(null)
const busy = ref(false)

const local = computed(() => backup.localSummary)
const skippedCount = computed(() => {
  if (!pending.value) return 0
  const { skippedRecords, skippedSubmissions, skippedMistakes } = pending.value.summary
  return skippedRecords + skippedSubmissions + skippedMistakes
})

function setStatus(type, message) {
  status.value = { type, message }
}

function pad(value) {
  return String(value).padStart(2, '0')
}

function buildFileName(date = new Date()) {
  const stamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(
    date.getHours(),
  )}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  return `sql-quest-backup-${stamp}.json`
}

function formatTimestamp(value) {
  if (!value) return '未知'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '未知'
  return date.toLocaleString('zh-CN', { hour12: false })
}

function exportBackup() {
  try {
    const content = backup.createBackupText()
    const fileName = buildFileName()
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setStatus(
      'success',
      `已导出 ${fileName}（关卡记录 ${local.value.recordCount} 条、提交 ${local.value.submissionCount} 次、错题 ${local.value.mistakeCount} 条）。`,
    )
  } catch (error) {
    setStatus('error', `导出失败：${error instanceof Error ? error.message : '未知错误'}`)
  }
}

function chooseFile() {
  if (!fileInput.value) return
  fileInput.value.value = ''
  fileInput.value.click()
}

async function onFileChange(event) {
  const file = event.target.files?.[0]
  if (!file) return
  pending.value = null
  busy.value = true
  try {
    const text = await file.text()
    const inspected = backup.inspectBackup(text)
    if (!inspected.ok) {
      setStatus('error', `无法导入：${inspected.error}`)
      return
    }
    pending.value = { ...inspected, fileName: file.name }
    status.value = null
  } catch (error) {
    setStatus('error', `读取文件失败：${error instanceof Error ? error.message : '未知错误'}`)
  } finally {
    busy.value = false
    event.target.value = ''
  }
}

function cancelImport() {
  pending.value = null
  setStatus('info', '已取消导入，本机记录保持不变。')
}

function confirmImport() {
  if (!pending.value) return
  const result = backup.applyBackup(pending.value)
  if (!result.ok) {
    setStatus('error', result.error)
    pending.value = null
    return
  }
  const summary = result.summary
  setStatus(
    'success',
    `导入完成：关卡记录 ${summary.recordCount} 条、提交 ${summary.submissionCount} 次、错题 ${summary.mistakeCount} 条${
      skippedCount.value ? `；另有 ${skippedCount.value} 条不属于当前关卡的记录已忽略` : ''
    }。`,
  )
  pending.value = null
}
</script>

<template>
  <section class="backup-panel">
    <header class="backup-head">
      <div>
        <p class="backup-eyebrow">数据管理</p>
        <h2 class="backup-title">学习记录备份</h2>
      </div>
      <p class="backup-local">
        本机现有：已通过 {{ local.passedCount }} 关 · 提交 {{ local.submissionCount }} 次 · 错题
        {{ local.mistakeCount }} 条
      </p>
    </header>

    <p class="backup-desc">
      导出的 JSON 只包含本机的关卡进度、提交流水与错题本，不含任何其他数据。导入会覆盖本机现有学习记录，
      建议先导出当前备份；文件全程在本机处理，不会上传。
    </p>

    <div class="backup-actions">
      <button type="button" class="backup-button is-primary" :disabled="busy" @click="exportBackup">
        导出 JSON 备份
      </button>
      <button type="button" class="backup-button" :disabled="busy" @click="chooseFile">
        导入 JSON 备份
      </button>
      <input
        ref="fileInput"
        class="backup-file-input"
        type="file"
        accept=".json,application/json"
        aria-label="选择备份文件"
        @change="onFileChange"
      />
    </div>

    <div v-if="pending" class="backup-confirm" role="alertdialog" aria-label="确认导入备份">
      <p class="backup-confirm-title">确认导入 {{ pending.fileName }}？</p>
      <p class="backup-confirm-text">
        导入将覆盖本机现有学习记录。备份内容：关卡记录
        {{ pending.summary.recordCount }} 条、提交 {{ pending.summary.submissionCount }} 次、错题
        {{ pending.summary.mistakeCount }} 条，导出时间 {{ formatTimestamp(pending.exportedAt) }}。
      </p>
      <p v-if="skippedCount" class="backup-confirm-warning">
        另有 {{ skippedCount }} 条记录不属于当前关卡（关卡记录 {{ pending.summary.skippedRecords }}
        条、提交 {{ pending.summary.skippedSubmissions }} 次、错题 {{ pending.summary.skippedMistakes }}
        条），导入时会被忽略。
      </p>
      <div class="backup-confirm-actions">
        <button type="button" class="backup-button is-danger" @click="confirmImport">
          确认覆盖导入
        </button>
        <button type="button" class="backup-button" @click="cancelImport">取消</button>
      </div>
    </div>

    <p
      v-if="status"
      class="backup-status"
      :class="`is-${status.type}`"
      :role="status.type === 'error' ? 'alert' : 'status'"
    >
      {{ status.message }}
    </p>
  </section>
</template>

<style scoped>
.backup-panel {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1.1rem;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-background-soft);
}

.backup-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.backup-eyebrow {
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: hsla(160, 100%, 30%, 1);
  text-transform: uppercase;
}

.backup-title {
  margin-top: 0.15rem;
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-heading);
}

.backup-local {
  font-size: 0.75rem;
  opacity: 0.7;
}

.backup-desc {
  font-size: 0.8125rem;
  line-height: 1.6;
  opacity: 0.8;
}

.backup-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.backup-file-input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.backup-button {
  padding: 0.45rem 0.85rem;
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

.backup-button:hover:not(:disabled) {
  background: var(--color-background-mute);
}

.backup-button.is-primary {
  border-color: hsla(160, 100%, 30%, 1);
  background: hsla(160, 100%, 30%, 1);
  color: #fff;
}

.backup-button.is-primary:hover:not(:disabled) {
  background: hsla(160, 100%, 26%, 1);
}

.backup-button.is-danger {
  border-color: rgba(220, 38, 38, 0.5);
  background: rgba(220, 38, 38, 0.1);
  color: rgb(153, 27, 27);
}

.backup-button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.backup-confirm {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding: 0.8rem;
  border: 1px solid rgba(217, 119, 6, 0.4);
  border-radius: 10px;
  background: rgba(217, 119, 6, 0.08);
  font-size: 0.8125rem;
}

.backup-confirm-title {
  font-weight: 600;
  color: var(--color-heading);
}

.backup-confirm-text {
  opacity: 0.9;
}

.backup-confirm-warning {
  color: rgb(146, 64, 14);
}

.backup-confirm-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-top: 0.25rem;
}

.backup-status {
  padding: 0.45rem 0.7rem;
  border-radius: 8px;
  font-size: 0.8125rem;
}

.backup-status.is-success {
  background: rgba(22, 163, 74, 0.12);
  color: rgb(21, 128, 61);
}

.backup-status.is-error {
  background: rgba(220, 38, 38, 0.1);
  color: rgb(153, 27, 27);
}

.backup-status.is-info {
  background: var(--color-background-mute);
  color: var(--color-text);
}
</style>
