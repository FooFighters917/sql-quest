<script setup>
import EmptyState from '../components/EmptyState.vue'
import { useStatsStore } from '../stores/stats'

const stats = useStatsStore()
</script>

<template>
  <section class="page">
    <h1>分析</h1>
    <EmptyState
      v-if="stats.isEmpty"
      title="数据不足"
      description="至少提交一次答案后，这里才会展示真实的完成率、正确率与薄弱知识点。"
      icon="M3.75 20.25h16.5M7.5 20.25V11.25m4.5 9V5.25m4.5 15v-6"
    />
  </section>
</template>
