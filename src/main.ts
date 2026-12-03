import { createApp } from 'vue'
import App from './App.vue'
import { applyMotion } from './ui/motion'
import './style.css'

document.documentElement.lang = 'fr'
// Les animations choisies (ou celles qui conviennent à l'appareil), avant le premier dessin.
applyMotion()
createApp(App).mount('#app')
