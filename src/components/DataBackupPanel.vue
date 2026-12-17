<script setup>
import { computed, ref } from 'vue'
import { CircleAlert, CircleCheck, Download, FileJson, Info, Upload } from 'lucide-vue-next'

import { useBackupStore } from '../stores/backup'
import { formatDateTime } from '../utils/format'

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

const statusIcon = computed(() => {
  if (!status.value) return Info
  if (status.value.type === 'success') return CircleCheck
  if (status.value.type === 'error') return CircleAlert
  return Info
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
      `已导出 ${fileName}：关卡记录 ${local.value.recordCount} 条、提交 ${local.value.submissionCount} 次、错题 ${local.value.mistakeCount} 条。`,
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
  <section class="backup-panel bento-card">
    <div class="card-head">
      <div>
        <h2 class="card-title">学习记录备份</h2>
        <p class="card-note">换设备或清理浏览器前，先把学习记录导出保存</p>
      </div>
      <FileJson class="backup-icon" />
    </div>

    <p class="backup-desc">
      备份文件只包含你的关卡进度、提交记录和错题本。导入会覆盖这台设备上现有的学习记录，建议先导出一份当前记录。文件全程在本机处理，不会上传。
    </p>

    <ul class="backup-local">
      <li><span>已通过</span><strong class="is-num">{{ local.passedCount }} 关</strong></li>
      <li><span>提交记录</span><strong class="is-num">{{ local.submissionCount }} 次</strong></li>
      <li><span>错题</span><strong class="is-num">{{ local.mistakeCount }} 条</strong></li>
    </ul>

    <div class="backup-actions">
      <button type="button" class="btn is-primary" :disabled="busy" @click="exportBackup">
        <Download />
        导出备份
      </button>
      <button type="button" class="btn" :disabled="busy" @click="chooseFile">
        <Upload />
        导入备份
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
        导入将覆盖这台设备上现有的学习记录。备份内容：关卡记录
        {{ pending.summary.recordCount }} 条、提交 {{ pending.summary.submissionCount }} 次、错题
        {{ pending.summary.mistakeCount }} 条，导出时间 {{ formatDateTime(pending.exportedAt) }}。
      </p>
      <p v-if="skippedCount" class="backup-confirm-warning">
        另有 {{ skippedCount }} 条记录不属于当前关卡（关卡记录 {{ pending.summary.skippedRecords }}
        条、提交 {{ pending.summary.skippedSubmissions }} 次、错题 {{ pending.summary.skippedMistakes }}
        条），导入时会被忽略。
      </p>
      <div class="backup-confirm-actions">
        <button type="button" class="btn is-danger" @click="confirmImport">确认覆盖导入</button>
        <button type="button" class="btn" @click="cancelImport">取消</button>
      </div>
    </div>

    <p
      v-if="status"
      class="backup-status notice"
      :class="`is-${status.type}`"
      :role="status.type === 'error' ? 'alert' : 'status'"
    >
      <component :is="statusIcon" />
      <span>{{ status.message }}</span>
    </p>
  </section>
</template>

<style scoped>
.backup-panel {
  gap: 16px;
}

.backup-icon {
  width: 18px;
  height: 18px;
  flex: none;
  color: var(--text-3);
}

.backup-desc {
  font-size: 13px;
  line-height: 1.75;
  color: var(--text-2);
}

.backup-local {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.backup-local li {
  display: flex;
  flex-direction: column;
  gap: 0;
  padding: 12px;
  border-radius: var(--radius-inner);
  background: var(--bg-subtle);
}

.backup-local span {
  font-size: 12px;
  color: var(--text-2);
}

.backup-local strong {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}

.backup-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.backup-file-input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.backup-confirm {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
  border-radius: var(--radius-inner);
  background: var(--warning-bg);
  font-size: 13px;
  line-height: 1.65;
}

.backup-confirm-title {
  font-weight: 600;
  color: var(--warning);
}

.backup-confirm-text {
  color: var(--text-1);
}

.backup-confirm-warning {
  color: var(--warning);
}

.backup-confirm-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 4px;
}

@media (max-width: 720px) {
  .backup-local {
    grid-template-columns: minmax(0, 1fr);
  }

  .backup-local li {
    flex-direction: row;
    align-items: baseline;
    justify-content: space-between;
  }
}
</style>
