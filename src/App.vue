<script setup>
import { computed } from 'vue'

import AppToast from './components/AppToast.vue'
import AppNav from './components/AppNav.vue'
import AppTopBar from './components/AppTopBar.vue'
import { useUiState } from './composables/useUiState'

const {
  isMobile,
  sidebarCollapsed,
  mobileNavOpen,
  toggleSidebar,
  openMobileNav,
  closeMobileNav,
} = useUiState()

const navCollapsed = computed(() => (isMobile.value ? false : sidebarCollapsed.value))
</script>

<template>
  <div class="app-shell">
    <AppNav
      :collapsed="navCollapsed"
      :mobile-open="mobileNavOpen"
      @toggle="toggleSidebar"
      @close-mobile="closeMobileNav"
    />

    <div class="app-body">
      <AppTopBar @open-nav="openMobileNav" />
      <main class="app-main">
        <RouterView v-slot="{ Component, route }">
          <Transition name="page-fade" mode="out-in">
            <component :is="Component" :key="route.name" />
          </Transition>
        </RouterView>
      </main>
    </div>

    <AppToast />
  </div>
</template>

<style scoped>
.app-shell {
  display: flex;
  min-height: 100vh;
}

.app-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.app-main {
  flex: 1;
  width: 100%;
  max-width: 1440px;
  margin: 0 auto;
  padding: 16px 32px 48px;
}

@media (max-width: 1180px) {
  .app-main {
    padding: 16px 20px 32px;
  }
}

@media (max-width: 720px) {
  .app-main {
    padding: 12px 16px 28px;
  }
}
</style>
