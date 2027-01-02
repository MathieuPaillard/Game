<script setup lang="ts">
// Envoyer une armée vers un endroit lointain, que les bandes la laissent rejoindre : attaquer la cité d'un autre joueur
// ou le poste d'une autre guilde, ou tenir garnison à un poste de la sienne. Une armée déjà dehors y va d'un geste ; une
// nouvelle armée se compose ici (un héros libre à sa tête, le dragon, les troupes), et part du bouton de la barre
// d'action, collée en bas du panneau. Le parent dit ce qui est possible (`checkNew`, `checkArmy`) et envoie la demande.
import { computed } from 'vue'
import type { ArmyRequest } from '../game/actions'
import type { Army, HeroId, Point } from '../game/config'
import { marchDuration, checkPacked, type Check, type GameState } from '../game/rules'
import FieldArmies from './FieldArmies.vue'
import NewArmyPicks from './NewArmyPicks.vue'
import { formatDuration } from './format'
import { useNewArmy } from './newArmy'
import { useSpeech } from './speech'

const say = useSpeech()

const props = withDefaults(
  defineProps<{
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
    /** Le dragon peut-il y aller seul ? (Pas pour tenir garnison.) */
    lone?: boolean
  }>(),
  { lone: true },
)
const emit = defineEmits<{ send: [request: ArmyRequest] }>()

// --- Les armées déjà dehors : un geste suffit pour les y envoyer ---

const fieldArmies = computed(() =>
  props.state.armies.filter((army) => army.war === null && army.rally === null && army.status !== 'fighting'),
)

// --- La nouvelle armée : un héros libre, et les troupes qu'il mène ---

const newArmy = useNewArmy(props, false, props.lone)
/** Le temps de marche depuis sa cité, montagnes contournées, avec le héros choisi ; ou de vol, tout droit, pour le dragon seul. */
const march = computed(() => marchDuration(props.state, props.state.city, props.place, newArmy.sent.hero, newArmy.solo))
const check = computed(() => {
  const { troops, hero, dragon, supplies } = newArmy.sent
  return checkPacked(props.checkNew(troops, hero, dragon), props.state, troops, supplies)
})

function send() {
  if (!check.value.ok) return
  emit('send', newArmy.sent)
}
</script>

<template>
  <FieldArmies
    :state="state"
    :armies="fieldArmies"
    :title-id="`${formId}-field`"
    :allowed="(army) => checkArmy(army).ok"
    @send="emit('send', { army: $event })"
  />

  <form v-if="newArmy.ready" :id="formId" class="send" @submit.prevent="send">
    <h3 class="sub-title">
      {{ newArmy.solo ? 'Ton dragon, seul' : 'Nouvelle armée' }}, depuis la cité · {{ formatDuration(march) }} de
      {{ newArmy.solo ? 'vol' : 'marche' }}
    </h3>
    <NewArmyPicks :state="state" :army="newArmy" :form-id="formId" :march="march">
      <p v-if="!newArmy.solo" class="muted">Les troupes qui partent ne défendront pas ta cité pendant leur absence.</p>
    </NewArmyPicks>
  </form>
  <p v-else class="reason">{{ say('Aucune troupe dans la cité : entraîne-en à la Caserne.') }}</p>

  <!-- Le départ de la nouvelle armée, collé en bas du panneau : on le voit sans défiler -->
  <div v-if="newArmy.ready" class="action-bar">
    <p class="reason">{{ check.ok ? newArmy.summary : say(check.reason) }}</p>
    <button class="btn" type="submit" :form="formId" :disabled="!check.ok">{{ verb }}</button>
  </div>
</template>

<style scoped>
.sub-title {
  font: 700 1rem/1.2 var(--font-body);
}

.send {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--seam);
}
</style>
