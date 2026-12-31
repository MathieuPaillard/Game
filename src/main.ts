import { createApp } from 'vue'
import App from './App.vue'
import { startAudio } from './ui/audio'
import { applyMotion } from './ui/motion'
// Les polices sont servies avec le jeu : l'adresse des joueurs ne part pas chez un tiers.
import '@fontsource/alegreya-sans/400.css'
import '@fontsource/alegreya-sans/700.css'
import '@fontsource/grenze-gotisch/700.css'
import './style.css'

document.documentElement.lang = 'fr'
// Les animations choisies (ou celles qui conviennent à l'appareil), avant le premier dessin.
applyMotion()
startAudio()
createApp(App).mount('#app')
