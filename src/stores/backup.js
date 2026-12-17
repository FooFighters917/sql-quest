import { computed } from 'vue'
import { defineStore } from 'pinia'

import { createBackupPayload, parseBackupText, serializeBackup } from '../storage/backup.js'
import { useLevelsStore } from './levels.js'
import { useMistakesStore } from './mistakes.js'
import { useProgressStore } from './progress.js'

/**
 * 学习记录备份导出与导入。
 * 导出内容来自 Pinia 中的真实记录；导入先在内存中完成校验，确认后才覆盖本机状态，
 * 状态变化交给持久化插件写回 IndexedDB。
 */
export const useBackupStore = defineStore('backup', () => {
  const levels = useLevelsStore()
  const progress = useProgressStore()
  const mistakes = useMistakesStore()

  const localSummary = computed(() => ({
    recordCount: Object.keys(progress.records).length,
    passedCount: progress.passedCount,
    submissionCount: progress.submissions.length,
    mistakeCount: mistakes.items.length,
  }))

  function createBackupText() {
    const payload = createBackupPayload({
      records: progress.records,
      submissions: progress.submissions,
      mistakes: mistakes.items,
      meta: {
        lastActivityAt: progress.lastActivityAt,
        lastLevelId: progress.lastLevelId,
      },
    })
    return serializeBackup(payload)
  }

  function inspectBackup(text) {
    const parsed = parseBackupText(text)
    if (!parsed.ok) return parsed

    const knownLevelIds = new Set(levels.list.map((level) => level.id))
    const records = {}
    let skippedRecords = 0
    Object.entries(parsed.snapshot.records).forEach(([levelId, record]) => {
      if (knownLevelIds.has(levelId)) {
        records[levelId] = { ...record, levelId }
      } else {
        skippedRecords += 1
      }
    })

    let skippedSubmissions = 0
    const submissions = []
    parsed.snapshot.submissions.forEach((entry) => {
      if (knownLevelIds.has(entry.levelId)) {
        submissions.push(entry)
      } else {
        skippedSubmissions += 1
      }
    })

    let skippedMistakes = 0
    const importedMistakes = []
    parsed.snapshot.mistakes.forEach((item) => {
      if (knownLevelIds.has(item.levelId)) {
        importedMistakes.push(item)
      } else {
        skippedMistakes += 1
      }
    })

    const lastLevelId =
      parsed.snapshot.meta.lastLevelId && knownLevelIds.has(parsed.snapshot.meta.lastLevelId)
        ? parsed.snapshot.meta.lastLevelId
        : null

    return {
      ok: true,
      exportedAt: parsed.exportedAt,
      snapshot: {
        records,
        submissions,
        mistakes: importedMistakes,
        meta: {
          lastActivityAt: parsed.snapshot.meta.lastActivityAt,
          lastLevelId,
        },
      },
      summary: {
        recordCount: Object.keys(records).length,
        passedCount: Object.values(records).filter((record) => record.passed).length,
        submissionCount: submissions.length,
        mistakeCount: importedMistakes.length,
        skippedRecords,
        skippedSubmissions,
        skippedMistakes,
      },
    }
  }

  function applyBackup(inspected) {
    if (!inspected || inspected.ok !== true || !inspected.snapshot) {
      return { ok: false, error: '备份数据无效，请重新选择文件' }
    }

    progress.$patch((state) => {
      state.records = inspected.snapshot.records
      state.submissions = inspected.snapshot.submissions
      state.lastActivityAt = inspected.snapshot.meta.lastActivityAt
      state.lastLevelId = inspected.snapshot.meta.lastLevelId
    })
    mistakes.$patch((state) => {
      state.items = inspected.snapshot.mistakes
    })

    return { ok: true, summary: inspected.summary }
  }

  return {
    localSummary,
    createBackupText,
    inspectBackup,
    applyBackup,
  }
})
