<script setup lang="ts">
import { computed } from 'vue'
import { armySize, bandFighting, getHeroDef, type GameState } from '../game/rules'
import { maxArmies } from '../game/rules'
import { plural } from '../game/words'
import { huntersOf } from './duels'
import { STATUS_ICONS, armyStatusText, chasers, reinforcements } from './world'

// Tes armées dehors, en haut à droite de l'écran, aux alentours : une étiquette chacune (ce qu'elle fait, ses troupes, son
// héros, et un « ❗ » quand une bande la poursuit). La toucher la choisit sur la carte. Leur allure, celle des étiquettes
// de l'écran (`.hud-chip`), est dans GameScreen.
const props = defineProps<{
  state: GameState
  /** Les armées choisies sur la carte. */
  selected: number[]
}>()
const emit = defineEmits<{
  select: [army: number]
  /** Ctrl ou Maj et un clic : l'ajouter au choix, ou l'en retirer. */
  add: [army: number]
  /** Choisir toutes les armées dehors (ou n'en plus choisir aucune, si elles le sont déjà). */
  all: []
}>()

function press(army: number, e: MouseEvent) {
  if (e.ctrlKey || e.metaKey || e.shiftKey) emit('add', army)
  else emit('select', army)
}
const allSelected = computed(() => props.state.armies.every((army) => props.selected.includes(army.id)))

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
    helpers: reinforcements(props.state, army.id).length,
    chased: chasers(props.state, army.id).some((band) => !bandFighting(props.state, band.id)),
    // L'armée d'un autre joueur la poursuit.
    hunted: huntersOf(props.state, army.id).length > 0,
  })),
)
</script>

<template>
  <div class="armies">
    <button v-if="armies.length > 1" type="button" class="hud-chip count" :aria-pressed="allSelected" @click="emit('all')">
      Armées dehors : {{ armies.length }} / {{ maxArmies(state) }}
      <span class="tag">{{ allSelected ? 'Aucune' : 'Toutes' }}</span>
    </button>
    <p v-else class="hud-chip static count">Armées dehors : {{ armies.length }} / {{ maxArmies(state) }}</p>
    <ul v-if="armies.length" class="army-list" aria-label="Tes armées dehors">
      <li v-for="army in armies" :key="army.id">
        <button type="button" class="hud-chip army-chip" :aria-pressed="selected.includes(army.id)" @click="press(army.id, $event)">
          <span aria-hidden="true">{{ army.icon }}</span>
          <span v-if="army.hero" aria-hidden="true">{{ army.hero }}</span>
          <span>{{ army.size }}</span>
          <span class="text tag">{{ army.status }}</span>
          <span v-if="army.steps" :title="`Encore ${plural(army.steps, 'étape')} dans son plan`">
            <span aria-hidden="true">+{{ army.steps }}</span
            ><span class="sr-only">, encore {{ plural(army.steps, 'étape') }}</span>
          </span>
          <span v-if="army.helpers" class="chased" title="Des renforts ennemis arrivent">
            <span aria-hidden="true">📯</span><span class="sr-only">, des renforts ennemis arrivent</span>
          </span>
          <span v-else-if="army.hunted" class="chased" title="L’armée d’un autre joueur la poursuit">
            <span aria-hidden="true">❗</span><span class="sr-only">, poursuivie par un autre joueur</span>
          </span>
          <span v-else-if="army.chased" class="chased" title="Une bande la poursuit">
            <span aria-hidden="true">❗</span><span class="sr-only">poursuivie</span>
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.armies {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.35rem;
  max-width: 100%;
}

.count {
  white-space: nowrap;
}

/* Un groupe est choisi : sa fiche liste déjà ses armées. Sur un petit écran, leurs étiquettes cacheraient la carte. */
@container stage (max-width: 40rem) {
  .grouped .army-list {
    display: none;
  }
}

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
