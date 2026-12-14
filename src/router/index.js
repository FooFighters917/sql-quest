import { createRouter, createWebHashHistory } from 'vue-router'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      name: 'Home',
      component: () => import('../views/HomeView.vue'),
    },
    {
      path: '/manual',
      name: 'Manual',
      component: () => import('../views/ManualView.vue'),
    },
    {
      path: '/quest',
      name: 'Quest',
      component: () => import('../views/QuestView.vue'),
    },
    {
      path: '/wrong-book',
      name: 'WrongBook',
      component: () => import('../views/WrongBookView.vue'),
    },
    {
      path: '/analysis',
      name: 'Analysis',
      component: () => import('../views/AnalysisView.vue'),
    },
  ],
})

export default router
