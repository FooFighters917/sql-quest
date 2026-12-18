<script setup>
import { Inbox } from 'lucide-vue-next'

defineProps({
  title: {
    type: String,
    default: '暂无数据',
  },
  description: {
    type: String,
    default: '',
  },
  icon: {
    type: [Object, Function],
    default: null,
  },
  /** 卡片内的空态不再需要虚线外框 */
  flush: {
    type: Boolean,
    default: false,
  },
})
</script>

<template>
  <div class="empty-state" :class="{ 'is-flush': flush }" role="status">
    <span class="empty-state-icon" aria-hidden="true">
      <component :is="icon || Inbox" />
    </span>
    <p class="empty-state-title">{{ title }}</p>
    <p v-if="description" class="empty-state-description">{{ description }}</p>
    <div v-if="$slots.default" class="empty-state-actions">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 40px 24px;
  border-radius: var(--radius-card);
  background: var(--bg-card);
  text-align: center;
}

.empty-state.is-flush {
  padding: 28px 16px;
  border: none;
  background: transparent;
}

.empty-state-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  margin-bottom: 4px;
  border-radius: 50%;
  background: var(--bg-subtle);
  color: var(--text-3);
}

.empty-state-icon :deep(svg) {
  width: 20px;
  height: 20px;
}

.empty-state-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}

.empty-state-description {
  max-width: 30rem;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-2);
}

.empty-state-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 8px;
}
</style>
