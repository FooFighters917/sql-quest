<script setup>
import { Check, X } from 'lucide-vue-next'

import { useToast } from '../composables/useToast'

const { toasts, dismissToast } = useToast()

const TOAST_ICONS = {
  correct: Check,
  wrong: X,
}
</script>

<template>
  <div class="app-toast-stack" aria-live="polite">
    <TransitionGroup name="app-toast" tag="div" class="app-toast-list">
      <div
        v-for="toast in toasts"
        :key="toast.id"
        :class="['app-toast', `app-toast-${toast.type}`]"
        role="status"
      >
        <span class="app-toast-icon" aria-hidden="true">
          <component :is="TOAST_ICONS[toast.type]" />
        </span>
        <span class="app-toast-message">{{ toast.message }}</span>
        <button
          type="button"
          class="app-toast-close"
          aria-label="关闭提示"
          @click="dismissToast(toast.id)"
        >
          <X />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.app-toast-stack {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 40;
  display: flex;
  justify-content: flex-end;
  pointer-events: none;
}

.app-toast-list {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}

.app-toast {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 14rem;
  max-width: 24rem;
  padding: 12px;
  border-radius: var(--radius-inner);
  background: var(--bg-card);
  box-shadow: var(--shadow-pop);
  color: var(--text-1);
  font-size: 13px;
  pointer-events: auto;
}

.app-toast-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  flex: none;
  border-radius: 7px;
}

.app-toast-icon :deep(svg) {
  width: 14px;
  height: 14px;
  stroke-width: 2.4;
}

.app-toast-correct .app-toast-icon {
  background: var(--success-bg);
  color: var(--success);
}

.app-toast-wrong .app-toast-icon {
  background: var(--danger-bg);
  color: var(--danger);
}

.app-toast-message {
  flex: 1;
  line-height: 1.5;
}

.app-toast-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  flex: none;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--text-3);
  transition:
    background-color var(--dur-fast) var(--ease),
    color var(--dur-fast) var(--ease);
}

.app-toast-close :deep(svg) {
  width: 14px;
  height: 14px;
}

.app-toast-close:hover {
  background: var(--bg-hover);
  color: var(--text-1);
}

.app-toast-enter-active,
.app-toast-leave-active {
  transition:
    opacity var(--dur-base) var(--ease),
    transform var(--dur-base) var(--ease);
}

.app-toast-enter-from,
.app-toast-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

@media (max-width: 720px) {
  .app-toast-stack {
    right: 12px;
    bottom: 12px;
    left: 12px;
  }

  .app-toast {
    min-width: 0;
    max-width: none;
    width: 100%;
  }
}
</style>
