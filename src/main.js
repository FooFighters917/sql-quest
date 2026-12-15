import './assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'
import { setupPersistence } from './storage/piniaPersistence.js'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)

const persistence = setupPersistence(pinia)
persistence.ready.finally(() => app.mount('#app'))
