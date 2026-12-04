<script setup lang="ts">
// Un fort ou une tour d'une guilde, sur la carte : sa guilde, son chantier ou la terre qu'il tient. Pour les membres
// de sa guilde, y installer sa cité (une pierre de passage) ; pour ses Sénéchaux et son Suzerain, le démolir.
import { computed, ref } from 'vue'
import { TRAVEL_STONE } from '../game/config'
import { can } from '../game/guilds'
import { checkTeleport, type GameState } from '../game/rules'
import { getStructure, inTerritory, standing } from '../game/territory'
import { guildServer, type MapStructure } from './api'
import { formatClock } from './format'
import { useGuild } from './guild'

const props = defineProps<{ state: GameState; now: number; structure: MapStructure }>()
const emit = defineEmits<{ flash: [text: string, good: boolean] }>()
const guild = useGuild()

const def = computed(() => getStructure(props.structure.kind))
/** Le joueur, dans la guilde qui l'a bâti : son rang. */
const member = computed(() => {
  const page = guild?.page.value
  return page?.guild && page.guild.id === props.structure.guild ? page.me : null
})
const built = computed(() => standing(props.structure, props.now))
const left = computed(() => Math.max(0, props.structure.endsAt - props.now))
const ratio = computed(() => {
  const total = props.structure.endsAt - props.structure.startedAt
  return total > 0 ? Math.min(1, Math.max(0, (props.now - props.structure.startedAt) / total)) : 1
})
const canDemolish = computed(() => member.value !== null && can(member.value.rank, 'build'))
/** La cité est-elle déjà sur le territoire de sa guilde ? Une pierre ne ferait que la déplacer. */
const settled = computed(() => {
  const page = guild?.page.value
  return member.value !== null && page?.guild ? inTerritory(props.state.city, page.structures, props.now) : false
})
const teleport = computed(() => checkTeleport(props.state))
const stones = computed(() => props.state.travelStones)
/** Démolir demande un second appui. */
const confirming = ref(false)

async function settle() {
  const done = await guild?.send((token) => guildServer.teleport(token, props.structure))
  if (done) emit('flash', `${TRAVEL_STONE.icon} Ta cité s’installe sur le territoire de la guilde.`, true)
}

async function demolish() {
  if (!confirming.value) {
    confirming.value = true
    return
  }
  confirming.value = false
  const done = await guild?.send((token) => guildServer.demolish(token, props.structure.id))
  if (done) emit('flash', `${def.value.name} : démoli.`, false)
}
</script>

<template>
  <article class="plaque structure">
    <header class="plaque-head">
      <span class="plaque-icon" aria-hidden="true">{{ def.icon }}</span>
      <div>
        <h2 class="plaque-name">{{ def.name }}</h2>
        <p class="plaque-level" :class="{ allied: member }">
          {{ structure.emblem }} [{{ structure.tag }}] {{ structure.guildName }}<template v-if="member"> · ta guilde</template>
        </p>
      </div>
    </header>
    <p>{{ def.description }}</p>
    <p v-if="built">Il tient la terre à {{ def.radius }} alentour : c’est le territoire de sa guilde.</p>
    <template v-else>
      <p>En chantier : il sera bâti dans {{ formatClock(left) }}. Sa terre ne compte qu’ensuite.</p>
      <div class="progress" role="progressbar" :aria-valuenow="Math.round(ratio * 100)" aria-valuemin="0" aria-valuemax="100">
        <div class="progress-fill" :style="{ width: `${ratio * 100}%` }" />
      </div>
    </template>

    <template v-if="member">
      <h3 class="sub-title">Installer ta cité ici</h3>
      <p>
        {{ TRAVEL_STONE.icon }}
        <template v-if="stones > 0">{{ stones }} {{ stones > 1 ? TRAVEL_STONE.plural.toLowerCase() : TRAVEL_STONE.name.toLowerCase() }}</template>
        <template v-else>Aucune {{ TRAVEL_STONE.name.toLowerCase() }} : on en gagne avec certains objectifs, au dernier palier des défis, et parfois sur un camp ou un chef vaincu.</template>
      </p>
      <p class="muted">
        Une pierre téléporte ta cité, une seule fois, à la place libre de ce territoire la plus proche de ce bâtiment. Tes
        armées doivent être rentrées.
      </p>
      <p v-if="settled" class="muted">Ta cité est déjà sur ce territoire : une pierre la déplacerait vers une autre place libre.</p>
      <p v-if="!built" class="muted">Attends que le chantier soit fini.</p>
      <p v-else-if="!teleport.ok" class="muted">{{ teleport.reason }}.</p>
      <p v-if="confirming" class="warning" role="alert">
        {{ structure.kind === 'fort' ? 'Sans son fort, tout le territoire de la guilde tombe, tours comprises.' : 'La tour et sa terre disparaîtront.' }}
        Touche encore pour confirmer.
      </p>
      <div class="action-bar">
        <button v-if="canDemolish" class="btn-quiet" type="button" @click="demolish">
          {{ confirming ? 'Confirmer : démolir' : 'Démolir' }}
        </button>
        <button class="btn" type="button" :disabled="!built || !teleport.ok" @click="settle">
          {{ TRAVEL_STONE.icon }} Installer ma cité ici
        </button>
      </div>
    </template>
    <p v-else class="muted">Le territoire d’une autre guilde. On ne peut pas encore l’attaquer.</p>
  </article>
</template>

<style scoped>
.allied {
  color: var(--heal);
}

.warning {
  color: var(--ember);
}
</style>
