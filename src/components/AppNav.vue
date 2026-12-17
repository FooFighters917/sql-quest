<script setup>
import { computed, nextTick, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  BookOpen,
  ChartColumn,
  Database,
  Flag,
  House,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  Sun,
  TriangleAlert,
  X,
} from 'lucide-vue-next'

import { useEscapeKey } from '../composables/useEscapeKey'
import { useUiState } from '../composables/useUiState'
import { useLevelsStore } from '../stores/levels'
import { useMistakesStore } from '../stores/mistakes'
import { useProgressStore } from '../stores/progress'

const props = defineProps({
  collapsed: {
    type: Boolean,
    default: false,
  },
  mobileOpen: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['toggle', 'close-mobile'])

const router = useRouter()
const levels = useLevelsStore()
const progress = useProgressStore()
const mistakes = useMistakesStore()
const { isDark, isMobile, applyTheme, toggleTheme } = useUiState()

const settingsOpen = ref(false)

useEscapeKey(settingsOpen, () => {
  settingsOpen.value = false
})

const navItems = computed(() => [
  { name: 'Home', path: '/', label: '首页', icon: House },
  { name: 'Manual', path: '/manual', label: '知识手册', icon: BookOpen },
  {
    name: 'Quest',
    path: '/quest',
    label: '实训闯关',
    icon: Flag,
    badge: `${progress.passedCount}/${levels.totalCount}`,
    badgeTone: 'muted',
  },
  {
    name: 'WrongBook',
    path: '/wrong-book',
    label: '错题本',
    icon: TriangleAlert,
    badge: mistakes.unmastered.length ? String(mistakes.unmastered.length) : '',
    badgeTone: 'alert',
  },
  { name: 'Analysis', path: '/analysis', label: '学习分析', icon: ChartColumn },
])

async function goToBackup() {
  settingsOpen.value = false
  emit('close-mobile')
  await router.push({ name: 'Home' })
  await nextTick()
  window.requestAnimationFrame(() => {
    document.querySelector('.backup-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })
}
</script>

<template>
  <div v-if="props.mobileOpen" class="sidebar-backdrop" @click="emit('close-mobile')"></div>

  <aside
    class="app-nav"
    :class="{ 'is-collapsed': props.collapsed, 'is-mobile-open': props.mobileOpen }"
    aria-label="主导航"
  >
    <div class="nav-brand">
      <span class="nav-logo" aria-hidden="true">
        <Database />
      </span>
      <div class="nav-brand-text">
        <span class="nav-brand-name">SQL Quest</span>
        <span class="nav-brand-tagline">智数闯关</span>
      </div>
      <button
        type="button"
        class="icon-btn nav-mobile-close"
        aria-label="关闭导航"
        @click="emit('close-mobile')"
      >
        <X />
      </button>
    </div>

    <nav class="nav-links">
      <RouterLink
        v-for="item in navItems"
        :key="item.name"
        :to="item.path"
        class="nav-item"
        :title="props.collapsed ? item.label : undefined"
        @click="emit('close-mobile')"
      >
        <component :is="item.icon" class="nav-icon" />
        <span class="nav-label">{{ item.label }}</span>
        <span
          v-if="item.badge"
          class="nav-badge"
          :class="[`is-${item.badgeTone}`, { 'is-dot': props.collapsed }]"
          :title="props.collapsed ? item.badge : undefined"
        >
          {{ item.badge }}
        </span>
      </RouterLink>
    </nav>

    <div class="nav-footer">
      <button
        type="button"
        class="nav-tool"
        :title="props.collapsed ? (isDark ? '切换到浅色主题' : '切换到深色主题') : undefined"
        @click="toggleTheme"
      >
        <Moon v-if="!isDark" class="nav-icon" />
        <Sun v-else class="nav-icon" />
        <span class="nav-label">{{ isDark ? '浅色主题' : '深色主题' }}</span>
      </button>

      <button
        type="button"
        class="nav-tool"
        :title="props.collapsed ? '设置' : undefined"
        @click="settingsOpen = true"
      >
        <Settings class="nav-icon" />
        <span class="nav-label">设置</span>
      </button>

      <button
        v-if="!isMobile"
        type="button"
        class="nav-tool nav-collapse"
        :aria-label="props.collapsed ? '展开导航栏' : '折叠导航栏'"
        :title="props.collapsed ? '展开导航栏' : '折叠导航栏'"
        @click="emit('toggle')"
      >
        <PanelLeftOpen v-if="props.collapsed" class="nav-icon" />
        <PanelLeftClose v-else class="nav-icon" />
        <span class="nav-label">收起导航</span>
      </button>
    </div>
  </aside>

  <Teleport to="body">
    <Transition name="modal-fade">
      <div v-if="settingsOpen" class="modal-backdrop" @click.self="settingsOpen = false">
        <div class="modal-panel settings-panel" role="dialog" aria-modal="true" aria-label="设置">
          <div class="card-head">
            <h2 class="modal-title">设置</h2>
            <button
              type="button"
              class="icon-btn"
              aria-label="关闭设置"
              @click="settingsOpen = false"
            >
              <X />
            </button>
          </div>

          <div class="settings-row">
            <div>
              <p class="settings-label">外观</p>
              <p class="settings-hint">选择你更习惯的阅读色调</p>
            </div>
            <div class="segmented" role="group" aria-label="主题">
              <button
                type="button"
                class="seg-btn"
                :class="{ 'is-active': !isDark }"
                @click="applyTheme('light')"
              >
                浅色
              </button>
              <button
                type="button"
                class="seg-btn"
                :class="{ 'is-active': isDark }"
                @click="applyTheme('dark')"
              >
                深色
              </button>
            </div>
          </div>

          <div class="settings-row">
            <div>
              <p class="settings-label">学习记录</p>
              <p class="settings-hint">
                进度、提交记录和错题本只保存在这台设备的浏览器里，不会上传到任何服务器。
              </p>
            </div>
            <button type="button" class="btn is-sm" @click="goToBackup">备份与恢复</button>
          </div>

          <div class="settings-about">
            <ShieldCheck />
            <span>所有功能都在浏览器本地运行，断网也能照常练习。</span>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.sidebar-backdrop {
  position: fixed;
  inset: 0;
  z-index: 44;
  background: var(--backdrop);
}

.app-nav {
  position: sticky;
  top: 0;
  z-index: 45;
  display: flex;
  flex-direction: column;
  flex: none;
  width: var(--nav-width);
  height: 100vh;
  padding: 24px 16px;
  background: var(--bg-card);
  overflow-x: hidden;
  overflow-y: auto;
  transition: width var(--dur-base) var(--ease);
}

.app-nav.is-collapsed {
  width: var(--nav-width-collapsed);
}

/* ---------- 品牌 ---------- */

.nav-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 48px;
  padding: 0 4px;
  margin-bottom: 24px;
}

.nav-logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex: none;
  border-radius: 50%;
  background: var(--primary-solid);
  color: var(--on-primary);
}

.nav-logo :deep(svg) {
  width: 18px;
  height: 18px;
}

.nav-brand-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.2;
  white-space: nowrap;
}

.nav-brand-name {
  font-size: 15px;
  font-weight: 650;
  letter-spacing: -0.01em;
  color: var(--text-1);
}

.nav-brand-tagline {
  font-size: 11px;
  color: var(--text-2);
}

.nav-mobile-close {
  display: none;
  margin-left: auto;
}

/* ---------- 导航项 ---------- */

.nav-links {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.nav-item,
.nav-tool {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  height: 44px;
  padding: 0 12px;
  border: none;
  border-radius: var(--radius-btn);
  background: transparent;
  color: var(--text-2);
  font-size: 13.5px;
  font-weight: 500;
  text-align: left;
  white-space: nowrap;
  transition:
    background-color var(--dur-fast) var(--ease),
    color var(--dur-fast) var(--ease);
}

.nav-item:hover,
.nav-tool:hover {
  background: var(--bg-hover);
  color: var(--text-1);
}

.nav-item.router-link-exact-active {
  background: var(--primary-solid);
  color: var(--on-primary);
}

.nav-item.router-link-exact-active .nav-badge {
  background: var(--bg-card);
  color: var(--text-1);
}

.nav-icon {
  width: 18px;
  height: 18px;
  flex: none;
  stroke-width: 1.9;
}

.nav-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
}

.nav-badge {
  flex: none;
  padding: 0 8px;
  border-radius: var(--radius-tag);
  background: var(--bg-subtle);
  color: var(--text-2);
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1.5;
}

.nav-badge.is-alert {
  background: var(--tint-butter);
  color: var(--text-1);
}

/* ---------- 底部工具 ---------- */

.nav-footer {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: auto;
  padding-top: 16px;
}

/* ---------- 折叠态 ---------- */

.app-nav.is-collapsed .nav-brand {
  justify-content: center;
  padding: 0;
}

.app-nav.is-collapsed .nav-brand-text,
.app-nav.is-collapsed .nav-label {
  display: none;
}

.app-nav.is-collapsed .nav-item,
.app-nav.is-collapsed .nav-tool {
  justify-content: center;
  width: 48px;
  height: 48px;
  margin: 0 auto;
  padding: 0;
  border-radius: 50%;
}

.app-nav.is-collapsed .nav-badge {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 12px;
  height: 12px;
  padding: 0;
  border: 2px solid var(--bg-card);
  border-radius: 50%;
  font-size: 0;
}

.app-nav.is-collapsed .nav-badge.is-muted {
  display: none;
}

.app-nav.is-collapsed .nav-badge.is-alert {
  background: var(--primary);
}

/* ---------- 设置弹窗 ---------- */

.settings-panel {
  max-width: 480px;
}

.settings-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 0;
  border-top: 1px solid var(--border);
}

.settings-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.settings-hint {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-2);
}

.settings-about {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 12px;
  border-radius: var(--radius-inner);
  background: var(--bg-subtle);
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-2);
}

.settings-about :deep(svg) {
  width: 15px;
  height: 15px;
  flex: none;
  margin-top: 2px;
  color: var(--success);
}

/* ---------- 移动端抽屉 ---------- */

@media (max-width: 720px) {
  .app-nav {
    position: fixed;
    top: 0;
    bottom: 0;
    left: 0;
    z-index: 45;
    width: min(272px, 84vw);
    box-shadow: var(--shadow-pop);
    transform: translateX(-100%);
    transition: transform var(--dur-slow) var(--ease);
  }

  .app-nav.is-mobile-open {
    transform: translateX(0);
  }

  .nav-mobile-close {
    display: inline-flex;
  }
}
</style>
