import { onBeforeUnmount, watch } from 'vue'

/**
 * 弹窗打开期间按 Escape 关闭。
 * @param {import('vue').Ref<boolean>} isOpen 弹窗是否打开
 * @param {() => void} onEscape 关闭回调
 */
export function useEscapeKey(isOpen, onEscape) {
  function handleKeydown(event) {
    if (event.key === 'Escape') onEscape()
  }

  watch(
    isOpen,
    (open) => {
      if (open) window.addEventListener('keydown', handleKeydown)
      else window.removeEventListener('keydown', handleKeydown)
    },
    { immediate: true },
  )

  onBeforeUnmount(() => {
    window.removeEventListener('keydown', handleKeydown)
  })
}
