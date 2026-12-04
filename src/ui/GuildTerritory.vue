<script setup lang="ts">
// Le territoire de la guilde : son fort et ses tours, finis ou en chantier, et comment l'agrandir ou s'y installer.
// On bâtit et on s'installe depuis la carte des alentours, en touchant un endroit ou un bâtiment.
import { computed } from 'vue'
import { GUILD_MAX_TOWERS, TRAVEL_STONE } from '../game/config'
import { can } from '../game/guilds'
import type { GameState } from '../game/rules'
import { getStructure, standing } from '../game/territory'
import type { GuildPage } from './api'
import { formatClock } from './format'

type InGuild = Extract<GuildPage, { guild: object }>

const props = defineProps<{ page: InGuild; state: GameState; now: number }>()
const emit = defineEmits<{ show: [id: number] }>()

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
      Le fort d’abord, puis des tours, bâties sur la terre que tient déjà la guilde : chacune l’agrandit. Les Sénéchaux et le
      Suzerain les bâtissent avec le trésor, en touchant un endroit de la carte des alentours. Sur ce territoire, chaque membre
      peut installer sa cité avec une {{ TRAVEL_STONE.name.toLowerCase() }}.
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
      La guilde n’a pas encore de territoire.<template v-if="builder"> Touche un endroit de la carte des alentours pour y bâtir son fort.</template>
    </p>
    <p v-if="list.length" class="muted">Tours : {{ towers }} / {{ GUILD_MAX_TOWERS }}</p>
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
</style>
