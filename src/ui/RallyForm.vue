<script setup lang="ts">
// Composer l'armée qu'on envoie à un ralliement de sa guilde : toujours depuis la cité, avec un héros à sa tête. Sans
// `rally`, on en lance un contre `target` : on choisit aussi le délai avant le départ. Le serveur note le ralliement, et
// renvoie la partie avec l'armée en route.
import { computed, ref } from 'vue'
import { RALLY_DELAYS, RALLY_MAX_TROOPS, type Point } from '../game/config'
import { armySize, checkRally, checkRallyGoal, marchDuration, checkPacked, type Check, type RallyTarget } from '../game/rules'
import type { GameState } from '../game/rules'
import { agree } from '../game/words'
import { guildServer, type GuildRally } from './api'
import NewArmyPicks from './NewArmyPicks.vue'
import { formatAmount, formatDuration } from './format'
import { useGuild } from './guild'
import { useNewArmy } from './newArmy'
import { useSpeech } from './speech'

const props = defineProps<{
  state: GameState
  now: number
  target: RallyTarget
  rally?: GuildRally
  /** La place de la cité visée, pour un ralliement contre un joueur. */ city?: Point
}>()
const emit = defineEmits<{ sent: [] }>()
const say = useSpeech()
const guild = useGuild()

const newArmy = useNewArmy(props, false, false)
const delay = ref(RALLY_DELAYS[1])
const meet = computed(() => props.rally?.meet ?? props.state.city)
const march = computed(() => (props.rally ? marchDuration(props.state, props.state.city, meet.value, newArmy.hero) : 0))
/** La place qui reste dans l'armée réunie. */
const room = computed(() => RALLY_MAX_TROOPS - (props.rally?.armies.reduce((sum, army) => sum + army.troops, 0) ?? 0))
const formId = computed(() => `rally-${props.rally?.id ?? 'new'}`)

const check = computed<Check>(() => {
  const goal = props.rally ? { ok: true as const } : checkRallyGoal(props.state, props.target, props.city)
  if (!goal.ok) return goal
  const troops = { ...newArmy.selection }
  const leavesAt = props.rally?.leavesAt ?? props.now + delay.value * 60_000
  const fit = checkRally(
    props.state,
    { meet: meet.value, leavesAt, target: props.target },
    troops,
    newArmy.hero,
    newArmy.takeDragon,
    props.now,
  )
  const army = checkPacked(fit, props.state, troops, newArmy.supplies)
  if (!army.ok || armySize(troops) <= room.value) return army
  return { ok: false, reason: `Il ne reste de place que pour ${formatAmount(room.value)} troupes` }
})

const sending = ref(false)
async function send() {
  const { hero } = newArmy
  if (!check.value.ok || hero === null || sending.value) return
  sending.value = true
  const army = { troops: { ...newArmy.selection }, hero, dragon: newArmy.takeDragon, supplies: { ...newArmy.supplies } }
  const { rally } = props
  const target = props.target.type === 'player' ? { type: 'player' as const, account: props.target.account } : props.target
  const sent = await guild?.send((token) =>
    rally ? guildServer.joinRally(token, rally.id, army) : guildServer.rally(token, { target, delay: delay.value, ...army }),
  )
  sending.value = false
  if (sent) emit('sent')
}
</script>

<template>
  <p v-if="newArmy.available.length === 0" class="reason">{{ say('Aucune troupe dans la cité : entraîne-en à la Caserne.') }}</p>
  <p v-else-if="newArmy.freeHeroes.length === 0" class="reason">Il te faut un héros libre : il mènera ton armée.</p>
  <template v-else>
    <form :id="formId" class="rally-form" @submit.prevent="send">
      <fieldset v-if="!rally" class="delays">
        <legend>Départ dans</legend>
        <ul class="chips">
          <li v-for="minutes in RALLY_DELAYS" :key="minutes">
            <button type="button" class="chip" :aria-pressed="delay === minutes" @click="delay = minutes">{{ minutes }} min</button>
          </li>
        </ul>
      </fieldset>
      <NewArmyPicks :state="state" :army="newArmy" :form-id="formId" :march="march">
        <p v-if="rally" class="muted">{{ formatDuration(march) }} de marche jusqu’au rassemblement.</p>
        <p class="muted">Les troupes qui partent ne défendront pas ta cité pendant leur absence.</p>
      </NewArmyPicks>
    </form>
    <div class="action-bar">
      <p class="reason">{{ check.ok ? `${formatAmount(newArmy.sentCount)} ${agree(newArmy.sentCount, 'troupe')}` : say(check.reason) }}</p>
      <button class="btn" type="submit" :form="formId" :disabled="!check.ok || sending">
        {{ rally ? 'Rejoindre' : 'Lancer le ralliement' }}
      </button>
    </div>
  </template>
</template>

<style scoped>
.rally-form {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.delays {
  margin: 0;
  padding: 0;
  border: 0;
}

.delays legend {
  margin-bottom: 0.4rem;
  padding: 0;
  color: var(--faded);
}
</style>
