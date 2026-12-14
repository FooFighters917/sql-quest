import { ref } from 'vue'

export const TOAST_TYPES = Object.freeze({
  CORRECT: 'correct',
  WRONG: 'wrong',
})

const TOAST_DEFAULT_MESSAGE = Object.freeze({
  [TOAST_TYPES.CORRECT]: '回答正确，继续保持',
  [TOAST_TYPES.WRONG]: '回答错误，检查一下再试一次',
})

const TOAST_DURATION_MS = 2600

const toasts = ref([])
let nextToastId = 1

function dismissToast(id) {
  const index = toasts.value.findIndex((toast) => toast.id === id)
  if (index !== -1) {
    toasts.value.splice(index, 1)
  }
}

function showToast(type, message) {
  const toast = {
    id: nextToastId,
    type,
    message: message || TOAST_DEFAULT_MESSAGE[type] || '',
  }
  nextToastId += 1
  toasts.value.push(toast)
  setTimeout(() => dismissToast(toast.id), TOAST_DURATION_MS)
  return toast.id
}

function showCorrect(message) {
  return showToast(TOAST_TYPES.CORRECT, message)
}

function showWrong(message) {
  return showToast(TOAST_TYPES.WRONG, message)
}

export function useToast() {
  return { toasts, showToast, showCorrect, showWrong, dismissToast }
}
