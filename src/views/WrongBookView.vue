<script setup>
import { computed } from 'vue'

import EmptyState from '../components/EmptyState.vue'
import { useMistakesStore } from '../stores/mistakes'

const mistakes = useMistakesStore()

const isEmpty = computed(() => mistakes.items.length === 0)
</script>

<template>
  <section class="page">
    <h1>错题本</h1>
    <EmptyState
      v-if="isEmpty"
      title="还没有错题"
      description="答错的题目会自动收录到这里，复练通过后标记为已掌握。"
      icon="M12 3.75 2.75 20.25h18.5L12 3.75Zm0 6v5.25m0 2.25v.75"
    />
  </section>
</template>
