<script setup lang="ts">
import { computed, ref } from 'vue'
import { CONVOY_CASTLE_LEVEL, CONVOY_HOURS, CONVOY_LOSS, CONVOY_MEMBER_HOURS } from '../game/config'
import { checkConvoy, convoyLoad, emptyResources, type GameState } from '../game/rules'
import { guildServer, type GuildMember } from './api'
import { formatDuration, resourcesText } from './format'
import { useGuild } from './guild'
import ResourcePicks from './ResourcePicks.vue'
import { useSpeech } from './speech'

// Envoyer un convoi de ressources à un membre de sa guilde. Le serveur vérifie ce que l'autre cité peut recevoir, et dit
// quand le convoi arrivera.
const props = defineProps<{ state: GameState; member: GuildMember; joinedAt: number; now: number }>()
const say = useSpeech()
const guild = useGuild()

const picked = ref(emptyResources())
const load = computed(() => resourcesText(convoyLoad(picked.value)))
const arrival = ref<{ at: number; text: string } | null>(null)

/** Ce qui empêche d'envoyer, avant même de choisir : un trop petit Château, ou une entrée trop récente dans la guilde. */
const closed = computed(() => {
  if (props.state.levels.castle < CONVOY_CASTLE_LEVEL) {
    return `${say('Il te faut le Château')} niveau ${CONVOY_CASTLE_LEVEL} pour envoyer un convoi.`
  }
  const left = Math.max(props.joinedAt, props.member.joinedAt) + CONVOY_MEMBER_HOURS * 3_600_000 - props.now
  if (left <= 0) return null
  const who = props.joinedAt >= props.member.joinedAt ? 'Tu viens' : `${props.member.name} vient`
  return `${who} d’entrer dans la guilde : les convois s’ouvrent dans ${formatDuration(left)}.`
})
const check = computed(() => checkConvoy(props.state, picked.value))

async function send() {
  const resources = Object.fromEntries(Object.entries(picked.value).filter(([, amount]) => amount > 0))
  const text = load.value
  const sent = await guild?.send((token) => guildServer.convoy(token, props.member.id, resources))
  if (!sent) return
  arrival.value = { at: sent.arriveAt, text }
  picked.value = emptyResources()
}
</script>

<template>
  <div class="convoy">
    <p v-if="closed" class="muted">{{ closed }}</p>
    <form v-else class="picks" @submit.prevent="send">
      <p class="muted">
        Un convoi part pour sa cité, à la vitesse d’une armée : personne ne peut l’arrêter, mais {{ Math.round(CONVOY_LOSS * 100) }} % se
        perdent en route. Une cité reçoit au plus {{ CONVOY_HOURS }} h de sa production par jour.
      </p>
      <ResourcePicks v-model="picked" :resources="state.resources" />
      <p v-if="load">{{ member.name }} recevra : {{ load }}</p>
      <p v-if="load && !check.ok" class="reason">{{ say(check.reason) }}</p>
      <button class="btn" type="submit" :disabled="!check.ok">Envoyer le convoi</button>
    </form>
    <p v-if="arrival" role="status">
      <span aria-hidden="true">🐎</span>
      {{ arrival.at > now ? `En route : ${arrival.text}, dans ${formatDuration(arrival.at - now)}.` : `Arrivé : ${arrival.text}.` }}
    </p>
  </div>
</template>

<style scoped>
.convoy,
.picks {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.convoy {
  width: 100%;
}

.picks .btn {
  align-self: flex-start;
}
</style>
