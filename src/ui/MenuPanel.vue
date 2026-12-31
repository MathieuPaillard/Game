<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { TRAVEL_STONE, TRIAL_BOOST } from '../game/config'
import { getRace, type GameState } from '../game/rules'
import AccountLine from './AccountLine.vue'
import { CHANNELS, sound } from './audio'
import { MOTIONS, chooseMotion, motion } from './motion'

// Le menu : la cité et sa race, ses pierres de passage, le compte, le plein écran, les sons, les animations, le mode d'essai (sans
// compte), et recommencer une partie.
const props = defineProps<{
  state: GameState
  cityName: string
  /** Le joueur connecté, ou null pour une partie sans compte. */
  player: string | null
}>()
const emit = defineEmits<{ logout: []; goOnline: []; trial: [on: boolean]; restart: [] }>()

const race = computed(() => getRace(props.state.race))

const canFullscreen = document.fullscreenEnabled === true
const fullscreen = ref(document.fullscreenElement !== null)
function onFullscreenChange() {
  fullscreen.value = document.fullscreenElement !== null
}

/** Le plein écran, quand le navigateur le permet. Sur téléphone, il peut aussi bloquer l'écran en paysage. */
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen()
      return
    }
    await document.documentElement.requestFullscreen()
    const orientation = screen.orientation as ScreenOrientation & { lock?: (kind: string) => Promise<void> }
    await orientation.lock?.('landscape')
  } catch {
    // Refusé par le navigateur : on reste comme on est.
  }
}

/** Recommencer efface la cité : on le confirme d'un second appui. */
const confirmingRestart = ref(false)

onMounted(() => document.addEventListener('fullscreenchange', onFullscreenChange))
onBeforeUnmount(() => document.removeEventListener('fullscreenchange', onFullscreenChange))
</script>

<template>
  <section class="menu" aria-labelledby="menu-title">
    <h2 id="menu-title" class="section-title">{{ cityName }}</h2>
    <p class="muted">{{ race.bonuses.join(' · ') }}</p>
    <p>
      {{ TRAVEL_STONE.icon }} {{ TRAVEL_STONE.plural }} : <strong>{{ state.travelStones }}</strong>
      <span class="muted"> · chacune téléporte ta cité, une fois, sur le territoire de ta guilde.</span>
    </p>
    <AccountLine :player="player" @logout="emit('logout')" @go-online="emit('goOnline')" />
    <p class="muted">
      Le jeu est pensé pour le mode paysage : sur téléphone, tourne l’écran. Touche un bâtiment, une troupe ou un lieu sur la carte pour
      agir.
    </p>
    <button v-if="canFullscreen" class="btn" type="button" @click="toggleFullscreen">
      {{ fullscreen ? 'Quitter le plein écran' : 'Plein écran' }}
    </button>
    <div class="sound" role="group" aria-labelledby="sound-title">
      <p id="sound-title" class="motion-title">Sons</p>
      <button class="btn-quiet" type="button" :aria-pressed="sound.on" @click="sound.on = !sound.on">
        {{ sound.on ? 'Couper les sons' : 'Remettre les sons' }}
      </button>
      <label v-for="channel in CHANNELS" :key="channel.id" class="volume">
        <span>{{ channel.label }}</span>
        <input v-model.number="sound[channel.id]" type="range" min="0" max="100" step="5" :disabled="!sound.on" />
      </label>
    </div>
    <div class="motion" role="group" aria-labelledby="motion-title">
      <p id="motion-title" class="motion-title">Animations</p>
      <div class="motion-choices">
        <button
          v-for="choice in MOTIONS"
          :key="choice.id"
          class="motion-choice"
          type="button"
          :aria-pressed="motion === choice.id"
          @click="chooseMotion(choice.id)"
        >
          {{ choice.label }}
        </button>
      </div>
      <p class="muted">{{ MOTIONS.find((choice) => choice.id === motion)?.hint }}</p>
    </div>
    <div v-if="player === null" class="trial">
      <p class="muted">
        Mode d’essai : tes troupes et ton dragon frappent et encaissent {{ TRIAL_BOOST }} fois plus, pour tester seul ce qui demandera
        plusieurs joueurs. Il n’existe que dans les parties sans compte.
      </p>
      <button class="btn-quiet" type="button" :aria-pressed="state.trial" @click="emit('trial', !state.trial)">
        {{ state.trial ? 'Couper le mode d’essai' : 'Activer le mode d’essai' }}
      </button>
    </div>
    <div class="restart">
      <button v-if="!confirmingRestart" class="btn-quiet" type="button" @click="confirmingRestart = true">Recommencer une partie</button>
      <template v-else>
        <p>Ta cité sera effacée pour de bon.</p>
        <button class="btn btn-danger" type="button" @click="emit('restart')">Effacer et recommencer</button>
        <button class="btn-quiet" type="button" @click="confirmingRestart = false">Annuler</button>
      </template>
    </div>
  </section>
</template>

<style scoped>
.menu {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.8rem;
}

.trial {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.4rem;
}

.restart {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  padding-top: 0.6rem;
  border-top: 1px solid var(--seam);
  width: 100%;
}

/* Le réglage des sons : un bouton pour tout couper, et une réglette par volume. */
.sound {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.4rem;
  width: 100%;
}

.volume {
  display: grid;
  grid-template-columns: 6rem minmax(0, 1fr);
  align-items: center;
  gap: 0.6rem;
  width: 100%;
  max-width: 24rem;
}

.volume input {
  width: 100%;
  height: var(--touch);
  accent-color: var(--gilt);
}

/* Le réglage des animations : trois boutons côte à côte, celui du moment en or. */
.motion {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  width: 100%;
}

.motion-title {
  font-weight: 700;
}

.motion-choices {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.motion-choice {
  min-height: 44px;
  padding: 0.4rem 0.9rem;
  color: var(--parchment);
  background: var(--stone-raised);
  border: 1px solid var(--seam);
  border-radius: 999px;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.motion-choice[aria-pressed='true'] {
  color: var(--gilt-deep);
  background: var(--gilt);
  border-color: var(--gilt);
}
</style>
