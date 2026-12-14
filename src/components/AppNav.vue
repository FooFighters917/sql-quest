<script setup>
const navItems = [
  {
    name: 'Home',
    path: '/',
    label: '首页',
    icon: 'M3 10.5 12 3l9 7.5M5.25 9.75V21h4.5v-5.25h4.5V21h4.5V9.75',
  },
  {
    name: 'Manual',
    path: '/manual',
    label: '知识手册',
    icon: 'M12 5.25C10.5 4.2 8.7 3.75 6.75 3.75H4.5v15h2.25c1.95 0 3.75.45 5.25 1.5m0-15c1.5-1.05 3.3-1.5 5.25-1.5h2.25v15H17.25c-1.95 0-3.75.45-5.25 1.5m0-15v15',
  },
  {
    name: 'Quest',
    path: '/quest',
    label: '闯关',
    icon: 'M5.25 21V3m0 1.5h11.25l-1.8 3.75 1.8 3.75H5.25',
  },
  {
    name: 'WrongBook',
    path: '/wrong-book',
    label: '错题',
    icon: 'M12 3.75 2.75 20.25h18.5L12 3.75Zm0 6v5.25m0 2.25v.75',
  },
  {
    name: 'Analysis',
    path: '/analysis',
    label: '分析',
    icon: 'M3.75 20.25h16.5M7.5 20.25V11.25m4.5 9V5.25m4.5 15v-6',
  },
]
</script>

<template>
  <header class="app-nav">
    <div class="app-nav-inner">
      <span class="app-nav-brand">SQL Quest</span>
      <nav class="app-nav-links">
        <RouterLink
          v-for="item in navItems"
          :key="item.name"
          :to="item.path"
          class="app-nav-link"
        >
          <svg
            class="app-nav-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path :d="item.icon" />
          </svg>
          <span>{{ item.label }}</span>
        </RouterLink>
      </nav>
    </div>
  </header>
</template>

<style scoped>
.app-nav {
  position: sticky;
  top: 0;
  z-index: 10;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-background);
}

.app-nav-inner {
  display: flex;
  align-items: center;
  gap: 1.5rem;
  max-width: 1280px;
  margin: 0 auto;
  padding: 0.75rem 2rem;
  flex-wrap: wrap;
}

.app-nav-brand {
  font-size: 1rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--color-heading);
}

.app-nav-links {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  flex-wrap: wrap;
}

.app-nav-link {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.4rem 0.75rem;
  border-radius: 6px;
  font-size: 0.875rem;
  color: var(--color-text);
  text-decoration: none;
  transition:
    background-color 0.2s,
    color 0.2s;
}

.app-nav-link:hover {
  background: var(--color-background-mute);
}

.app-nav-icon {
  width: 18px;
  height: 18px;
  flex: none;
}

.app-nav-link.router-link-exact-active {
  color: hsla(160, 100%, 30%, 1);
  background: hsla(160, 100%, 37%, 0.16);
  font-weight: 600;
}

@media (max-width: 640px) {
  .app-nav-inner {
    padding: 0.75rem 1rem;
    gap: 0.75rem;
  }

  .app-nav-link {
    padding: 0.35rem 0.5rem;
    font-size: 0.8125rem;
  }
}
</style>
