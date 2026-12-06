<script setup lang="ts">
// Un endroit de la grande carte, touché sur le sol : sa région et les monstres qui y vivent (une fois explorée), et la
// guilde dont c'est le territoire. On y envoie un éclaireur, du Relais des éclaireurs. Dans une guilde, les
// Sénéchaux et le Suzerain y bâtissent le fort, puis des tours ; sur le territoire de sa guilde, chacun peut y
// installer sa cité avec une pierre de passage.
import { computed } from 'vue'
import { RESOURCES, RESOURCE_IDS, TRAVEL_STONE, ZONES, type Point } from '../game/config'
import { isExplored } from '../game/fog'
import { levelOf, regionAt } from '../game/geography'
import { can } from '../game/guilds'
import { routeLength } from '../game/terrain'
import { checkScout, checkTeleport, exploredAt, routeBetween, scoutSpeed, type GameState } from '../game/rules'
import { checkStructure, getStructure, holds, inTerritory } from '../game/territory'
import { guildServer, type MapStructure } from './api'
import { formatAmount, formatDuration } from './format'
import { useGuild } from './guild'

const props = defineProps<{ state: GameState; now: number; place: Point; structures: MapStructure[] }>()
const emit = defineEmits<{ flash: [text: string, good: boolean]; scout: [place: Point] }>()
const guild = useGuild()

/** L'endroit est-il exploré ? Sous la brume, on n'en sait rien. */
const explored = computed(() => isExplored(exploredAt(props.state, props.now), props.place))

// --- Envoyer un éclaireur ---
const scouting = computed(() => checkScout(props.state, props.place))
/** Le temps de son voyage jusque-là (il en met autant pour rentrer). */
const travel = computed(() => {
  const route = routeBetween(props.state, props.state.city, props.place)
  return route ? (routeLength(route) / scoutSpeed(props.state)) * 1000 : null
})

const page = computed(() => {
  const current = guild?.page.value
  return current?.guild ? current : null
})

const region = computed(() => {
  const found = regionAt(props.place)
  return { name: found.region.name, zone: ZONES.find((zone) => zone.id === found.zone)?.name ?? '' }
})
const level = computed(() => levelOf(props.place))

/** La guilde dont cet endroit est le territoire (un de ses bâtiments finis le tient), s'il y en a une. */
const holder = computed(() => props.structures.find((structure) => holds(structure, props.place, props.now)) ?? null)
const ours = computed(() => holder.value !== null && holder.value.guild === page.value?.guild.id)

// --- Bâtir ---
const canBuild = computed(() => page.value !== null && can(page.value.me.rank, 'build'))
const own = computed(() => page.value?.structures ?? [])
const kind = computed(() => (own.value.some((structure) => structure.kind === 'fort') ? 'tower' : 'fort'))
const def = computed(() => getStructure(kind.value))
const problem = computed(() => {
  const current = page.value
  if (!current) return null
  // On ne bâtit que sur une terre qu'on a explorée.
  if (!explored.value) return 'Cet endroit est encore sous la brume : explore-le d’abord'
  const others = props.structures.filter((structure) => structure.guild !== current.guild.id)
  return checkStructure(kind.value, props.place, own.value, others, current.guild.treasury, props.now)
})
const cost = computed(() =>
  RESOURCE_IDS.filter((id) => (def.value.cost[id] ?? 0) > 0).map((id) => ({
    id,
    amount: def.value.cost[id] ?? 0,
    short: (page.value?.guild.treasury[id] ?? 0) < (def.value.cost[id] ?? 0),
  })),
)

async function build() {
  const done = await guild?.send((token) => guildServer.build(token, kind.value, props.place))
  if (done) emit('flash', `${def.value.icon} ${def.value.name} : le chantier commence.`, true)
}

// --- S'installer ---
const settleable = computed(() => page.value !== null && inTerritory(props.place, own.value, props.now))
const teleport = computed(() => checkTeleport(props.state))
const stones = computed(() => props.state.travelStones)
/** La cité est-elle déjà sur le territoire de sa guilde ? Une pierre ne ferait que la déplacer. */
const settled = computed(() => inTerritory(props.state.city, own.value, props.now))

async function settle() {
  const done = await guild?.send((token) => guildServer.teleport(token, props.place))
  if (done) emit('flash', `${TRAVEL_STONE.icon} Ta cité s’installe sur le territoire de la guilde.`, true)
}
</script>

<template>
  <article class="plaque place">
    <header class="plaque-head">
      <span class="plaque-icon" aria-hidden="true">{{ explored ? '📍' : '☁️' }}</span>
      <div>
        <h2 class="plaque-name">{{ explored ? region.name : 'Terres inexplorées' }}</h2>
        <p class="plaque-level">
          <template v-if="explored">{{ region.zone }} · monstres de niveau {{ level }}</template>
          <template v-else>Sous la brume : on ne sait pas ce qui s’y cache.</template>
        </p>
      </div>
    </header>
    <template v-if="explored">
      <p v-if="holder" :class="{ allied: ours }">
        Territoire de {{ holder.emblem }} [{{ holder.tag }}] {{ holder.guildName }}<template v-if="ours"> : ta guilde</template>.
      </p>
      <p v-else class="muted">Ces terres n’appartiennent à aucune guilde.</p>
    </template>

    <h3 class="sub-title">Envoyer un éclaireur</h3>
    <p class="muted">
      <template v-if="explored">La brume est déjà levée ici ; un éclaireur l’écarterait encore autour.</template>
      <template v-else>Il dissipe la brume sur son chemin, et tout autour de l’endroit, puis il rentre.</template>
      <template v-if="travel !== null"> Le voyage : {{ formatDuration(travel) }} pour y aller, autant pour rentrer.</template>
    </p>
    <p v-if="!scouting.ok" class="muted">{{ scouting.reason }}.</p>

    <template v-if="canBuild">
      <h3 class="sub-title">{{ kind === 'fort' ? 'Bâtir le fort de la guilde' : 'Élever une tour de la guilde' }}</h3>
      <p class="muted">
        {{ def.description }} Sa terre : {{ def.radius }} alentour, une fois bâti. Le chantier dure
        {{ formatDuration(def.buildSeconds * 1000) }}, payé par le trésor.
      </p>
      <ul class="cost" aria-label="Coût, payé par le trésor">
        <li v-for="item in cost" :key="item.id" :class="{ short: item.short }">
          <span aria-hidden="true">{{ RESOURCES[item.id].icon }}</span> {{ formatAmount(item.amount) }}
          <span class="sr-only">{{ RESOURCES[item.id].name }}</span>
        </li>
      </ul>
      <p v-if="problem" class="muted">{{ problem }}</p>
    </template>

    <template v-if="settleable">
      <h3 class="sub-title">Installer ta cité ici</h3>
      <p>
        {{ TRAVEL_STONE.icon }}
        <template v-if="stones > 0">{{ stones }} {{ stones > 1 ? TRAVEL_STONE.plural.toLowerCase() : TRAVEL_STONE.name.toLowerCase() }}</template>
        <template v-else>Aucune {{ TRAVEL_STONE.name.toLowerCase() }} pour l’instant.</template>
      </p>
      <p class="muted">Ta cité prend la place libre du territoire la plus proche d’ici. Tes armées doivent être rentrées.</p>
      <p v-if="settled" class="muted">Ta cité est déjà sur ce territoire : une pierre la déplacerait vers une autre place libre.</p>
      <p v-if="!teleport.ok" class="muted">{{ teleport.reason }}.</p>
    </template>

    <p v-if="page && !canBuild && !settleable" class="muted">
      Seuls les Sénéchaux et le Suzerain bâtissent le territoire ; sur celui de ta guilde, tu pourras y installer ta cité.
    </p>

    <div class="action-bar">
      <button class="btn" type="button" :disabled="!scouting.ok" @click="emit('scout', place)">🔭 Envoyer un éclaireur</button>
      <button v-if="settleable" class="btn" type="button" :disabled="!teleport.ok" @click="settle">
        {{ TRAVEL_STONE.icon }} Installer ma cité ici
      </button>
      <button v-if="canBuild" class="btn" type="button" :disabled="problem !== null" @click="build">
        {{ def.icon }} Bâtir ici
      </button>
    </div>
  </article>
</template>

<style scoped>
.allied {
  color: var(--heal);
}
</style>
