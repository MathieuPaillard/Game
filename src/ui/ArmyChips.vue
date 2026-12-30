<script setup lang="ts">
import { computed } from 'vue'
import { armySize, bandFighting, getHeroDef, type GameState } from '../game/rules'
import { plural } from '../game/words'
import { STATUS_ICONS, armyStatusText, chasers } from './world'

// Tes armées dehors, en haut à droite de l'écran, aux alentours : une étiquette chacune (ce qu'elle fait, ses troupes, son
// héros, et un « ❗ » quand une bande la poursuit). La toucher la choisit sur la carte. Leur allure, celle des étiquettes
// de l'écran (`.hud-chip`), est dans GameScreen.
const props = defineProps<{
  state: GameState
  /** L'armée choisie sur la carte. */
  selected: number | null
}>()
const emit = defineEmits<{ select: [army: number] }>()

const armies = computed(() =>
  props.state.armies.map((army) => ({
    id: army.id,
    // En marche sur la cité d'un autre joueur : les épées croisées.
    icon: army.war ? '⚔️' : army.post ? '🛡️' : STATUS_ICONS[army.status],
    hero: army.hero === null ? null : getHeroDef(army.hero).icon,
    size: armySize(army.troops),
    status: armyStatusText(props.state, army),
    steps: army.plan.length,
    // Une bande la poursuit (sans compter celle qu'elle combat déjà).
    chased: chasers(props.state, army.id).some((band) => !bandFighting(props.state, band.id)),
  })),
)
</script>

<template>
  <ul v-if="armies.length" class="army-list" aria-label="Tes armées dehors">
    <li v-for="army in armies" :key="army.id">
      <button type="button" class="hud-chip army-chip" :aria-pressed="selected === army.id" @click="emit('select', army.id)">
        <span aria-hidden="true">{{ army.icon }}</span>
        <span v-if="army.hero" aria-hidden="true">{{ army.hero }}</span>
        <span>{{ army.size }}</span>
        <span class="text tag">{{ army.status }}</span>
        <span v-if="army.steps" :title="`Encore ${plural(army.steps, 'étape')} dans son plan`">
          <span aria-hidden="true">+{{ army.steps }}</span
          ><span class="sr-only">, encore {{ plural(army.steps, 'étape') }}</span>
        </span>
        <span v-if="army.chased" class="chased" title="Une bande la poursuit">
          <span aria-hidden="true">❗</span><span class="sr-only">poursuivie</span>
        </span>
      </button>
    </li>
  </ul>
</template>

<style scoped>
.army-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  max-width: 100%;
  flex-direction: column;
  align-items: flex-end;
}

.army-list li {
  max-width: 100%;
}

/* Une bande poursuit cette armée. */
.army-chip .chased {
  flex: none;
}
</style>
