/**
 * 界面状态：主题（浅色 / 深色）、侧栏折叠、移动端抽屉开关与断点。
 * 主题与折叠状态持久化到 localStorage；首屏防闪烁脚本在 index.html 中同步执行，
 * 这里只读取其写入的 data-theme。
 */
import { computed, ref, watch } from 'vue'

export const THEME = Object.freeze({
  LIGHT: 'light',
  DARK: 'dark',
})

const STORAGE_KEYS = Object.freeze({
  theme: 'sql-quest:theme',
  collapsed: 'sql-quest:sidebar-collapsed',
})

const THEME_TRANSITION_MS = 300

/** 断点与 assets/main.css 中 Bento Grid 的断点保持一致 */
const BREAKPOINTS = Object.freeze({
  mobile: '(max-width: 720px)',
})

function readStored(key) {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStored(key, value) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    /* 无痕模式等场景下写入失败，忽略即可 */
  }
}

function createMediaFlag(query) {
  const flag = ref(false)
  const media = window.matchMedia(query)
  flag.value = media.matches
  media.addEventListener('change', (event) => {
    flag.value = event.matches
  })
  return flag
}

const theme = ref(document.documentElement.dataset.theme === THEME.DARK ? THEME.DARK : THEME.LIGHT)
const sidebarCollapsed = ref(readStored(STORAGE_KEYS.collapsed) !== '0')
const mobileNavOpen = ref(false)
const isMobile = createMediaFlag(BREAKPOINTS.mobile)

watch(
  theme,
  (value) => {
    document.documentElement.dataset.theme = value
    writeStored(STORAGE_KEYS.theme, value)
  },
  { immediate: true },
)

watch(sidebarCollapsed, (value) => {
  writeStored(STORAGE_KEYS.collapsed, value ? '1' : '0')
})

watch(mobileNavOpen, (open) => {
  document.body.style.overflow = open ? 'hidden' : ''
})

watch(isMobile, (mobile) => {
  if (!mobile) mobileNavOpen.value = false
})

let themeTransitionTimer = 0

/**
 * 切换主题时临时给 <html> 加类，让所有表面一起过渡颜色；
 * 过渡结束后移除，避免给常规 hover 等交互带来拖尾。
 */
function applyTheme(next) {
  if (next === theme.value) return
  const root = document.documentElement
  root.classList.add('is-switching-theme')
  theme.value = next
  window.clearTimeout(themeTransitionTimer)
  themeTransitionTimer = window.setTimeout(() => {
    root.classList.remove('is-switching-theme')
  }, THEME_TRANSITION_MS)
}

export function useUiState() {
  const isDark = computed(() => theme.value === THEME.DARK)

  function toggleTheme() {
    applyTheme(isDark.value ? THEME.LIGHT : THEME.DARK)
  }

  function toggleSidebar() {
    sidebarCollapsed.value = !sidebarCollapsed.value
  }

  function openMobileNav() {
    mobileNavOpen.value = true
  }

  function closeMobileNav() {
    mobileNavOpen.value = false
  }

  return {
    theme,
    isDark,
    isMobile,
    sidebarCollapsed,
    mobileNavOpen,
    applyTheme,
    toggleTheme,
    toggleSidebar,
    openMobileNav,
    closeMobileNav,
  }
}
