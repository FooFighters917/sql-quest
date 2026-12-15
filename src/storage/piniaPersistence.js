import { useMistakesStore } from '../stores/mistakes'
import { useProgressStore } from '../stores/progress'
import { loadLearningSnapshot, loadMistakeEntries, saveLearningSnapshot, saveMistakeEntries } from './index.js'

/**
 * Pinia 订阅式持久化：挂载前先恢复快照，之后每次状态变更按顺序写回 IndexedDB。
 * 视图层不直接接触 IndexedDB，所有读写收敛在 storage 层。
 * @param {import('pinia').Pinia} pinia
 */
export function setupPersistence(pinia) {
  const progress = useProgressStore(pinia)
  const mistakes = useMistakesStore(pinia)

  let hydrating = true
  let writeQueue = Promise.resolve()

  function enqueue(task) {
    writeQueue = writeQueue.then(task).catch(() => {})
    return writeQueue
  }

  const ready = Promise.all([loadLearningSnapshot(), loadMistakeEntries()])
    .then(([snapshot, mistakeItems]) => {
      progress.$patch({
        records: snapshot.records,
        submissions: snapshot.submissions,
        lastActivityAt: snapshot.meta.lastActivityAt,
        lastLevelId: snapshot.meta.lastLevelId,
      })
      mistakes.$patch({ items: mistakeItems })
    })
    .catch(() => {})
    .finally(() => {
      hydrating = false
    })

  progress.$subscribe(
    () => {
      if (hydrating) return
      enqueue(() =>
        saveLearningSnapshot({
          records: progress.records,
          submissions: progress.submissions,
          meta: {
            lastActivityAt: progress.lastActivityAt,
            lastLevelId: progress.lastLevelId,
          },
        }),
      )
    },
    { detached: true },
  )

  mistakes.$subscribe(
    () => {
      if (hydrating) return
      enqueue(() => saveMistakeEntries(mistakes.items))
    },
    { detached: true },
  )

  return { ready, flush: () => writeQueue }
}
