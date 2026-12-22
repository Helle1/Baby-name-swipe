import '@fontsource/baloo-2/latin-600.css'
import '@fontsource/baloo-2/latin-ext-600.css'
import '@fontsource-variable/nunito/wght.css'
import './styles/main.css'
import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import { i18n } from './i18n'
import { router } from './router'

createApp(App).use(createPinia()).use(i18n).use(router).mount('#app')
