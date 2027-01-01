<script setup lang="ts">
import { computed, reactive } from 'vue'
import {
  GIFT_CASTLE_LEVEL,
  GIFT_PER_CONTRIBUTION,
  GUILD_TECHS,
  GUILD_TECH_MAX_LEVEL,
  RESOURCES,
  RESOURCE_IDS,
  type GuildTechId,
} from '../game/config'
import { can, checkGuildResearch, getGuildTech, guildTechCost, guildTechDuration } from '../game/guilds'
import type { GameState } from '../game/rules'
import { guildServer, type GuildPage } from './api'
import { formatAmount, formatDuration } from './format'
import { useGuild } from './guild'
import { useSpeech } from './speech'

const say = useSpeech()

type InGuild = Extract<GuildPage, { guild: object }>

// Le trésor de la guilde : ce que chaque membre y donne, et les recherches de guilde qu'il paie, qui
// profitent à la cité de chaque membre.
const props = defineProps<{ page: InGuild; state: GameState; now: number }>()
const guild = useGuild()

const info = computed(() => props.page.guild)
const canResearch = computed(() => can(props.page.me.rank, 'research'))

// --- Donner ---
const gift = reactive<Record<string, number>>(Object.fromEntries(RESOURCE_IDS.map((id) => [id, 0])))
const giftTotal = computed(() => RESOURCE_IDS.reduce((sum, id) => sum + (gift[id] || 0), 0))

/** Un trop petit Château ne donne pas encore (le serveur le vérifie aussi). */
const tooSmall = computed(() => props.state.levels.castle < GIFT_CASTLE_LEVEL)

function owned(id: (typeof RESOURCE_IDS)[number]): number {
  return Math.floor(props.state.resources[id])
}

async function give() {
  const resources = Object.fromEntries(RESOURCE_IDS.filter((id) => gift[id] > 0).map((id) => [id, Math.floor(gift[id])]))
  const done = await guild?.send((token) => guildServer.give(token, resources))
  if (done) for (const id of RESOURCE_IDS) gift[id] = 0
}

// --- Les recherches de guilde ---
const research = computed(() => {
  const current = info.value.research
  if (!current) return null
  const total = current.endsAt - current.startedAt
  return {
    ...current,
    def: getGuildTech(current.tech),
    left: Math.max(0, current.endsAt - props.now),
    ratio: total > 0 ? Math.min(1, Math.max(0, (props.now - current.startedAt) / total)) : 1,
  }
})

const techs = computed(() =>
  GUILD_TECHS.map((tech) => {
    const level = info.value.techs[tech.id] ?? 0
    const next = level + 1
    const done = level >= GUILD_TECH_MAX_LEVEL
    const cost = done ? null : guildTechCost(next)
    return {
      tech,
      level,
      cost,
      short: cost ? RESOURCE_IDS.filter((id) => info.value.treasury[id] < cost[id]) : [],
      duration: done ? 0 : guildTechDuration(next),
      problem: done ? null : checkGuildResearch(info.value.techs, info.value.research, info.value.treasury, tech.id),
    }
  }),
)

function start(tech: GuildTechId) {
  void guild?.send((token) => guildServer.research(token, tech))
}
</script>

<template>
  <div class="treasury">
    <section aria-labelledby="treasury-title">
      <h3 id="treasury-title" class="sub-title">Le trésor</h3>
      <ul class="cost">
        <li v-for="id in RESOURCE_IDS" :key="id">
          <span aria-hidden="true">{{ RESOURCES[id].icon }}</span> {{ formatAmount(info.treasury[id]) }}
          <span class="sr-only">{{ RESOURCES[id].name }}</span>
        </li>
      </ul>
    </section>

    <section aria-labelledby="give-title">
      <h3 id="give-title" class="sub-title">Donner au trésor</h3>
      <p class="muted">Chaque centaine de ressources données rapporte un point de contribution.</p>
      <p v-if="tooSmall" class="muted">Tu pourras donner {{ say('à partir du Château') }} niveau {{ GIFT_CASTLE_LEVEL }}.</p>
      <form v-else class="give" @submit.prevent="give">
        <label v-for="id in RESOURCE_IDS" :key="id" class="field">
          <span
            ><span aria-hidden="true">{{ RESOURCES[id].icon }}</span> {{ RESOURCES[id].name }}
            <span class="muted">(tu as {{ formatAmount(owned(id)) }})</span></span
          >
          <input v-model.number="gift[id]" type="number" min="0" :max="owned(id)" step="1" inputmode="numeric" />
        </label>
        <button class="btn" type="submit" :disabled="giftTotal <= 0">
          Donner<template v-if="giftTotal > 0"> (+{{ Math.floor(giftTotal / GIFT_PER_CONTRIBUTION) }} pts)</template>
        </button>
      </form>
    </section>

    <section aria-labelledby="guild-research-title">
      <h3 id="guild-research-title" class="sub-title">Les recherches de guilde</h3>
      <p class="muted">
        Une à la fois, payées par le trésor<template v-if="!canResearch">, lancées par les Sénéchaux et le Suzerain</template>. Chaque
        niveau compte dans la cité de chaque membre, dès sa fin, même pendant son absence.
      </p>
      <article v-if="research" class="plaque working">
        <header class="plaque-head">
          <span class="plaque-icon" aria-hidden="true">{{ research.def.icon }}</span>
          <div>
            <h4 class="plaque-name">{{ research.def.name }}</h4>
            <p class="plaque-level">Niveau {{ research.level }} en cours · encore {{ formatDuration(research.left) }}</p>
          </div>
        </header>
        <div class="progress" role="progressbar" :aria-valuenow="Math.round(research.ratio * 100)" aria-valuemin="0" aria-valuemax="100">
          <span class="progress-fill" :style="{ width: `${research.ratio * 100}%` }"></span>
        </div>
      </article>
      <ul class="grid techs">
        <li v-for="item in techs" :key="item.tech.id" class="plaque">
          <header class="plaque-head">
            <span class="plaque-icon" aria-hidden="true">{{ item.tech.icon }}</span>
            <div>
              <h4 class="plaque-name">{{ item.tech.name }}</h4>
              <p class="plaque-level">Niveau {{ item.level }} / {{ GUILD_TECH_MAX_LEVEL }}</p>
            </div>
          </header>
          <p>{{ say(item.tech.description) }}</p>
          <div v-if="item.cost" class="plaque-foot">
            <ul class="cost" aria-label="Coût du niveau suivant">
              <li v-for="id in RESOURCE_IDS" :key="id" :class="{ short: item.short.includes(id) }">
                <span aria-hidden="true">{{ RESOURCES[id].icon }}</span> {{ formatAmount(item.cost[id]) }}
                <span class="sr-only">{{ RESOURCES[id].name }}</span>
              </li>
            </ul>
            <p class="reason">Niveau {{ item.level + 1 }} : {{ formatDuration(item.duration) }}</p>
            <button v-if="canResearch" class="btn" type="button" :disabled="item.problem !== null" @click="start(item.tech.id)">
              Lancer le niveau {{ item.level + 1 }}
            </button>
            <p v-if="canResearch && item.problem && !research" class="reason">{{ say(item.problem) }}</p>
          </div>
          <p v-else class="reason">Dernier niveau atteint.</p>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.treasury {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.give {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.give .btn {
  align-self: flex-start;
}

.techs {
  list-style: none;
  margin: 0.6rem 0 0;
  padding: 0;
}
</style>
