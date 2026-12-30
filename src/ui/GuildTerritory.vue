<script setup lang="ts">
// Le territoire de la guilde : son fort et ses tours, finis ou en chantier, et comment l'agrandir ou s'y installer ;
// puis les lieux saints qu'elle tient, et ceux qu'elle est en train de prendre. On bâtit, on s'installe et on attaque
// les gardiens depuis la carte des alentours, en touchant un endroit, un bâtiment ou un lieu saint.
import { computed } from 'vue'
import { GUILD_MAX_TOWERS, TRAVEL_STONE } from '../game/config'
import { getPlace } from '../game/holy'
import { can } from '../game/guilds'
import type { GameState } from '../game/rules'
import { getStructure, standing } from '../game/territory'
import type { GuildPage, HolyView } from './api'
import { formatClock } from './format'
import { ownProgress, placeBonusText } from './holy'

type InGuild = Extract<GuildPage, { guild: object }>

const props = defineProps<{ page: InGuild; state: GameState; now: number; holy: HolyView[] }>()
const emit = defineEmits<{ show: [id: number]; showPlace: [id: string] }>()

/** Les lieux saints que tient la guilde, avec ce qu'ils rapportent ; puis ceux qu'elle est en train de prendre. */
const held = computed(() =>
  props.holy.flatMap((view) => {
    const place = getPlace(view.id)
    if (!place || view.holder?.id !== props.page.guild.id) return []
    return [{ id: place.id, icon: place.icon, name: place.name, bonus: placeBonusText(place), reinforcement: view.reinforcement }]
  }),
)
const racing = computed(() =>
  props.holy.flatMap((view) => {
    const place = getPlace(view.id)
    const done = ownProgress(view, props.page.guild.id)
    if (!place || view.holder?.id === props.page.guild.id || done === 0) return []
    return [{ id: place.id, icon: place.icon, name: place.name, done, needed: view.needed }]
  }),
)

const builder = computed(() => can(props.page.me.rank, 'build'))
const towers = computed(() => props.page.structures.filter((structure) => structure.kind === 'tower').length)
const list = computed(() =>
  props.page.structures.map((structure) => {
    const def = getStructure(structure.kind)
    return {
      id: structure.id,
      icon: def.icon,
      name: def.name,
      built: standing(structure, props.now),
      left: Math.max(0, structure.endsAt - props.now),
    }
  }),
)
</script>

<template>
  <section class="territory" aria-labelledby="territory-title">
    <h3 id="territory-title" class="sub-title">Le territoire</h3>
    <p class="muted">
      Le fort d’abord, puis des tours, bâties sur la terre que tient déjà la guilde : chacune l’agrandit. Les Sénéchaux et le Suzerain les
      bâtissent avec le trésor, en touchant un endroit de la carte des alentours. Sur ce territoire, chaque membre peut installer sa cité
      avec une {{ TRAVEL_STONE.name.toLowerCase() }}.
    </p>
    <p>
      {{ TRAVEL_STONE.icon }} Tes {{ TRAVEL_STONE.plural.toLowerCase() }} : <strong>{{ state.travelStones }}</strong>
    </p>
    <ul v-if="list.length" class="structures">
      <li v-for="item in list" :key="item.id">
        <span aria-hidden="true">{{ item.icon }}</span>
        <span class="name">{{ item.name }}</span>
        <span class="muted">{{ item.built ? 'bâti' : `en chantier · ${formatClock(item.left)}` }}</span>
        <button class="btn-quiet" type="button" @click="emit('show', item.id)">Voir</button>
      </li>
    </ul>
    <p v-else class="muted">
      La guilde n’a pas encore de territoire.<template v-if="builder">
        Touche un endroit de la carte des alentours pour y bâtir son fort.</template
      >
    </p>
    <p v-if="list.length" class="muted">Tours : {{ towers }} / {{ GUILD_MAX_TOWERS }}</p>

    <h3 class="sub-title">Les lieux saints</h3>
    <p class="muted">
      Des compagnies de gardiens les tiennent. Chaque compagnie qu’un membre y vainc compte pour la guilde : la première qui les a toutes
      vaincues prend le lieu, et chacune de ses cités en profite. Touche un lieu saint sur la carte des alentours pour attaquer ses
      gardiens.
    </p>
    <ul v-if="held.length" class="structures">
      <li v-for="item in held" :key="item.id">
        <span aria-hidden="true">{{ item.icon }}</span>
        <span class="place-text">
          <span class="name">{{ item.name }}</span>
          <span class="muted">
            {{ item.bonus }}<template v-if="item.reinforcement > 0"> · renforcé de {{ item.reinforcement }}</template>
          </span>
        </span>
        <button class="btn-quiet" type="button" @click="emit('showPlace', item.id)">Voir</button>
      </li>
    </ul>
    <p v-else class="muted">La guilde ne tient encore aucun lieu saint.</p>
    <ul v-if="racing.length" class="structures">
      <li v-for="item in racing" :key="item.id">
        <span aria-hidden="true">⚔️</span>
        <span class="place-text">
          <span class="name">{{ item.name }}</span>
          <span class="muted">{{ item.done }} / {{ item.needed }} compagnies vaincues</span>
        </span>
        <button class="btn-quiet" type="button" @click="emit('showPlace', item.id)">Voir</button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.territory {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.structures {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.structures li {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.structures .name {
  font-weight: 700;
}

.structures .btn-quiet {
  margin-left: auto;
}

.place-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
</style>
