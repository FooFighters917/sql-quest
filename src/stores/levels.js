import { ref, computed } from 'vue'
import { defineStore } from 'pinia'

import { LEVEL_META } from '../data/levels.js'

/**
 * @typedef {import('../data/levels').LevelMeta} LevelMeta
 */

export const useLevelsStore = defineStore('levels', () => {
  const list = ref(LEVEL_META)

  const totalCount = computed(() => list.value.length)

  const byId = computed(() => (id) => list.value.find((level) => level.id === id) ?? null)

  const byKnowledgePoint = computed(
    () => (knowledgePoint) =>
      list.value.filter((level) => level.knowledgePoint === knowledgePoint),
  )

  return { list, totalCount, byId, byKnowledgePoint }
})
