<script setup lang="ts">
// Envoyer une armée vers un endroit lointain, que les bandes la laissent rejoindre : attaquer la cité d'un autre joueur
// ou le poste d'une autre guilde, ou tenir garnison à un poste de la sienne. Une armée déjà dehors y va d'un geste ; une
// nouvelle armée se compose ici (un héros libre à sa tête, le dragon, les troupes), et part du bouton de la barre
// d'action, collée en bas du panneau. Le parent dit ce qui est possible (`checkNew`, `checkArmy`) et envoie la demande.
import { computed } from 'vue'
import type { ArmyRequest } from '../game/actions'
import type { Army, HeroId, Point } from '../game/config'
import { armySize, getHeroDef, marchDuration, type Check, type GameState } from '../game/rules'
import { agree } from '../game/words'
import NewArmyPicks from './NewArmyPicks.vue'
import { formatAmount, formatDuration } from './format'
import { useNewArmy } from './newArmy'
import { STATUS_ICONS, armyStatusText } from './world'

const props = defineProps<{
  state: GameState
  now: number
  /** Où l'armée ira. */
  place: Point
  /** Le verbe du bouton (« Attaquer », « Tenir garnison »), et le nom du formulaire (unique dans la page). */
  verb: string
  formId: string
  /** Une nouvelle armée de ces troupes, menée par ce héros, avec ou sans le dragon, peut-elle partir ? */
  checkNew: (troops: Army, hero: HeroId | null, dragon: boolean) => Check
  /** Une armée déjà dehors peut-elle y aller ? */
  checkArmy: (army: number) => Check
}>()
const emit = defineEmits<{ send: [request: ArmyRequest] }>()

// --- Les armées déjà dehors : un geste suffit pour les y envoyer ---

const fieldArmies = computed(() =>
  props.state.armies
    .filter((army) => army.war === null && army.status !== 'fighting')
    .map((army) => ({
      id: army.id,
      icon: army.post ? '🛡️' : STATUS_ICONS[army.status],
      hero: army.hero === null ? null : getHeroDef(army.hero).icon,
      size: armySize(army.troops),
      status: armyStatusText(props.state, army),
      ok: props.checkArmy(army.id).ok,
    })),
)

// --- La nouvelle armée : toutes les troupes de la cité, et un héros libre à sa tête ---

const newArmy = useNewArmy(props)
/** Le temps de marche depuis sa cité, montagnes contournées, avec le héros choisi. */
const march = computed(() => marchDuration(props.state, props.state.city, props.place, newArmy.hero))
const check = computed(() => props.checkNew({ ...newArmy.selection }, newArmy.hero, newArmy.takeDragon))

function send() {
  if (!check.value.ok) return
  emit('send', { troops: { ...newArmy.selection }, hero: newArmy.hero, dragon: newArmy.takeDragon })
}
</script>

<template>
  <section v-if="fieldArmies.length" class="field-armies" :aria-labelledby="`${formId}-field`">
    <h3 :id="`${formId}-field`" class="sub-title">Envoyer une armée déjà dehors</h3>
    <ul class="chips">
      <li v-for="army in fieldArmies" :key="army.id">
        <button type="button" class="chip" :disabled="!army.ok" @click="emit('send', { army: army.id })">
          <span aria-hidden="true">{{ army.icon }}</span>
          <span v-if="army.hero" aria-hidden="true">{{ army.hero }}</span>
          {{ army.size }}
          <span class="chip-tag">{{ army.status }}</span>
        </button>
      </li>
    </ul>
  </section>

  <form v-if="newArmy.available.length" :id="formId" class="send" @submit.prevent="send">
    <h3 class="sub-title">Nouvelle armée, depuis la cité · {{ formatDuration(march) }} de marche</h3>
    <NewArmyPicks :state="state" :army="newArmy" :form-id="formId" :march="march">
      <p class="muted">Les troupes qui partent ne défendront pas ta cité pendant leur absence.</p>
    </NewArmyPicks>
  </form>
  <p v-else class="reason">Aucune troupe dans la cité : entraîne-en à la Caserne.</p>

  <!-- Le départ de la nouvelle armée, collé en bas du panneau : on le voit sans défiler -->
  <div v-if="newArmy.available.length" class="action-bar">
    <p class="reason">{{ check.ok ? `${formatAmount(newArmy.sentCount)} ${agree(newArmy.sentCount, 'troupe')}` : check.reason }}</p>
    <button class="btn" type="submit" :form="formId" :disabled="!check.ok">{{ verb }}</button>
  </div>
</template>

<style scoped>
.sub-title {
  font: 700 1rem/1.2 var(--font-body);
}

.field-armies,
.send {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--seam);
}
</style>
