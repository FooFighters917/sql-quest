<script setup>
import { useToast } from '../composables/useToast'

const { toasts, dismissToast } = useToast()

const TOAST_ICONS = {
  correct: 'M4.5 12.75l5.25 5.25L19.5 6.75',
  wrong: 'M6 6l12 12M18 6 6 18',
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
        <svg
          class="app-toast-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path :d="TOAST_ICONS[toast.type]" />
        </svg>
        <span class="app-toast-message">{{ toast.message }}</span>
        <button
          type="button"
          class="app-toast-close"
          aria-label="关闭提示"
          @click="dismissToast(toast.id)"
        >
          ×
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.app-toast-stack {
  position: fixed;
  top: 4.5rem;
  right: 1.5rem;
  z-index: 20;
  display: flex;
  justify-content: flex-end;
  pointer-events: none;
}

.app-toast-list {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.5rem;
}

.app-toast {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 12rem;
  max-width: 22rem;
  padding: 0.6rem 0.7rem;
  border: 1px solid var(--color-border);
  border-left: 3px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-background);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  color: var(--color-text);
  font-size: 0.875rem;
  pointer-events: auto;
}

.app-toast-correct {
  border-left-color: hsla(160, 100%, 37%, 1);
}

.app-toast-wrong {
  border-left-color: hsla(5, 78%, 55%, 1);
}

.app-toast-icon {
  width: 18px;
  height: 18px;
  flex: none;
}

.app-toast-correct .app-toast-icon {
  color: hsla(160, 100%, 30%, 1);
}

.app-toast-wrong .app-toast-icon {
  color: hsla(5, 78%, 45%, 1);
}

.app-toast-message {
  flex: 1;
}

.app-toast-close {
  flex: none;
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font-size: 1rem;
  line-height: 1;
  opacity: 0.5;
  cursor: pointer;
}

.app-toast-close:hover {
  opacity: 1;
}

.app-toast-enter-active,
.app-toast-leave-active {
  transition:
    opacity 0.2s,
    transform 0.2s;
}

.app-toast-enter-from,
.app-toast-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

@media (max-width: 640px) {
  .app-toast-stack {
    right: 1rem;
    left: 1rem;
  }

  .app-toast {
    max-width: none;
    width: 100%;
  }
}
</style>
