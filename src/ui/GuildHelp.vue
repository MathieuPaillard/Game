<script setup lang="ts">
import { computed } from 'vue'
import { HELP_MIN_SECONDS, HELP_SHARE } from '../game/config'
import { maxHelps, sameWork } from '../game/guilds'
import { getBuilding, getTech, inCare, workInProgress, type GameState, type HelpWork } from '../game/rules'
import { plural } from '../game/words'
import { guildServer, type GuildPage } from './api'
import { formatDuration } from './format'
import { useGuild, workName } from './guild'
import { useSpeech } from './speech'

const say = useSpeech()

type InGuild = Extract<GuildPage, { guild: object }>

// L'entraide : demander de l'aide pour ses travaux en cours, et aider ceux des autres membres.
const props = defineProps<{ page: InGuild; state: GameState; now: number }>()
const guild = useGuild()

const share = Math.round(HELP_SHARE * 100)
const minutes = HELP_MIN_SECONDS / 60
const most = computed(() => maxHelps(props.page.guild.techs))

/** Les travaux en cours dans la cité, et l'aide déjà demandée pour chacun. */
const works = computed(() => {
  const list: { key: string; work: HelpWork; label: string; startedAt: number; endsAt: number }[] = []
  for (const c of props.state.constructions) {
    list.push({
      key: `construction-${c.building}`,
      work: { kind: 'construction', building: c.building },
      label: `🏗️ ${say(getBuilding(c.building).name)}, niveau ${c.targetLevel}`,
      startedAt: c.startedAt,
      endsAt: c.endsAt,
    })
  }
  const research = props.state.research
  if (research) {
    list.push({
      key: 'research',
      work: { kind: 'research' },
      label: `📜 ${getTech(research.tech).name}, niveau ${research.targetLevel}`,
      startedAt: research.startedAt,
      endsAt: research.endsAt,
    })
  }
  const healing = workInProgress(props.state, { kind: 'healing' }, props.now)
  if (healing) {
    list.push({
      key: 'healing',
      work: { kind: 'healing' },
      label: `🩹 Soins de ${plural(inCare(props.state), 'blessé')}`,
      startedAt: healing.startedAt,
      endsAt: healing.endsAt,
    })
  }
  return list
    .filter((item) => item.endsAt > props.now)
    .map((item) => ({
      ...item,
      asked: props.page.helps.find((help) => help.mine && sameWork(help.work, item.work) && help.startedAt === item.startedAt) ?? null,
    }))
})

const others = computed(() => props.page.helps.filter((help) => !help.mine && help.endsAt > props.now))
const helpable = computed(() => others.value.filter((help) => !help.helped && help.helps < help.max))

function ask(work: HelpWork) {
  void guild?.send((token) => guildServer.askHelp(token, work))
}

function help(id: number) {
  void guild?.send((token) => guildServer.help(token, id))
}

function helpAll() {
  void guild?.send((token) => guildServer.helpAll(token))
}
</script>

<template>
  <div class="help">
    <p class="muted">
      Chaque aide d’un membre raccourcit le travail de {{ share }} % de sa durée (au moins {{ minutes }} minute), jusqu’à {{ most }} aides
      par demande. Aider rapporte un point de contribution.
    </p>

    <section aria-labelledby="my-works">
      <h3 id="my-works" class="sub-title">Tes travaux en cours</h3>
      <p v-if="!works.length" class="muted">Rien en cours : lance un chantier, une recherche ou des soins pour demander de l’aide.</p>
      <ul v-else class="rows">
        <li v-for="item in works" :key="item.key" class="row">
          <span class="row-main">
            {{ item.label }}
            <span class="muted"> · encore {{ formatDuration(item.endsAt - now) }}</span>
          </span>
          <span v-if="item.asked" class="asked">Aides reçues : {{ item.asked.helps }} / {{ item.asked.max }}</span>
          <button v-else class="btn" type="button" @click="ask(item.work)">Demander de l’aide</button>
        </li>
      </ul>
    </section>

    <section aria-labelledby="their-works">
      <h3 id="their-works" class="sub-title">Aider les autres</h3>
      <p v-if="!others.length" class="muted">Personne ne demande d’aide pour l’instant.</p>
      <template v-else>
        <button class="btn help-all" type="button" :disabled="!helpable.length" @click="helpAll">
          Aider tout le monde ({{ helpable.length }})
        </button>
        <ul class="rows">
          <li v-for="request in others" :key="request.id" class="row">
            <span class="row-main">
              <strong>{{ request.name }}</strong> : {{ workName(request.work) }}
              <span class="muted">
                · encore {{ formatDuration(request.endsAt - now) }} · {{ request.helps }} / {{ request.max }} aides</span
              >
            </span>
            <button class="btn" type="button" :disabled="request.helped || request.helps >= request.max" @click="help(request.id)">
              {{ request.helped ? 'Aidé' : 'Aider' }}
            </button>
          </li>
        </ul>
      </template>
    </section>
  </div>
</template>

<style scoped>
.help {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.asked {
  color: var(--heal);
  font-variant-numeric: tabular-nums;
}

.help-all {
  align-self: flex-start;
  margin-bottom: 0.5rem;
}
</style>
