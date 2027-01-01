<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { GUILD_CASTLE_LEVEL, GUILD_COST, GUILD_DESCRIPTION_MAX, GUILD_EMBLEMS, GUILD_MAX_MEMBERS, GUILD_NAME_MAX } from '../game/config'
import { checkCost, type GameState } from '../game/rules'
import { guildServer, type GuildSummary } from './api'
import { resourcesText } from './format'
import { useGuild } from './guild'
import { useSpeech } from './speech'

const say = useSpeech()

// Sans guilde : les demandes d'entrée qui attendent, chercher une guilde, ou fonder la sienne.
const props = defineProps<{ state: GameState; requests: { guild: GuildSummary; at: number }[] }>()
const guild = useGuild()

const query = ref('')
const results = ref<GuildSummary[] | null>(null)
const searching = ref(false)

/** Cherche les guildes dont le nom ou le sigle contient le texte (au début, les plus grandes). */
async function search() {
  if (!guild) return
  searching.value = true
  const found = await guild.read((token) => guildServer.search(token, query.value))
  searching.value = false
  if (found) results.value = found.guilds
}
onMounted(search)

async function join(target: GuildSummary) {
  const answer = await guild?.send((token) => guildServer.join(token, target.id))
  // Sur demande : la liste montre maintenant la demande envoyée.
  if (answer && !answer.joined) await search()
}

async function cancel(id: number) {
  await guild?.send((token) => guildServer.cancelRequest(token, id))
  await search()
}

function joinLabel(target: GuildSummary): string {
  if (target.members >= GUILD_MAX_MEMBERS) return 'Complète'
  if (target.requested) return 'Demande envoyée'
  return target.open ? 'Rejoindre' : 'Demander à entrer'
}

// --- Fonder une guilde ---
const form = reactive({ name: '', tag: '', emblem: GUILD_EMBLEMS[0], description: '', open: true })
const cost = resourcesText(GUILD_COST)
const blocked = computed(() => {
  if (props.state.levels.castle < GUILD_CASTLE_LEVEL) return `Il faut le Château niveau ${GUILD_CASTLE_LEVEL} pour fonder une guilde.`
  const pay = checkCost(props.state.resources, GUILD_COST)
  return pay.ok ? null : `${pay.reason}.`
})

async function found() {
  await guild?.send((token) => guildServer.found(token, { ...form }))
}
</script>

<template>
  <div class="join">
    <p class="muted">
      Une guilde, c’est s’entraider (chaque aide raccourcit un chantier, une recherche ou des soins), discuter, et réunir un trésor pour des
      recherches qui profitent à la cité de chaque membre.
    </p>

    <section v-if="requests.length" aria-labelledby="my-requests">
      <h3 id="my-requests" class="sub-title">Tes demandes</h3>
      <ul class="rows">
        <li v-for="request in requests" :key="request.guild.id" class="row">
          <span class="emblem" aria-hidden="true">{{ request.guild.emblem }}</span>
          <span class="row-main">
            <strong>[{{ request.guild.tag }}] {{ request.guild.name }}</strong>
            <span class="muted"> attend de répondre à ta demande.</span>
          </span>
          <button class="btn-quiet" type="button" @click="cancel(request.guild.id)">Retirer</button>
        </li>
      </ul>
    </section>

    <section aria-labelledby="find-guild">
      <h3 id="find-guild" class="sub-title">Trouver une guilde</h3>
      <form class="search" role="search" @submit.prevent="search">
        <input
          v-model="query"
          type="search"
          class="text-input"
          :maxlength="GUILD_NAME_MAX"
          placeholder="Nom ou sigle"
          aria-label="Nom ou sigle de la guilde"
        />
        <button class="btn" type="submit" :disabled="searching">Chercher</button>
      </form>
      <p v-if="results && !results.length" class="muted">
        {{ query.trim() ? 'Aucune guilde ne porte ce nom.' : 'Aucune guilde pour l’instant.' }} Et si tu fondais la tienne ?
      </p>
      <ul v-if="results?.length" class="cards">
        <li v-for="result in results" :key="result.id" class="plaque">
          <header class="plaque-head">
            <span class="plaque-icon" aria-hidden="true">{{ result.emblem }}</span>
            <div>
              <h4 class="plaque-name">[{{ result.tag }}] {{ result.name }}</h4>
              <p class="plaque-level">
                {{ result.members }} / {{ GUILD_MAX_MEMBERS }} membres · {{ result.open ? 'ouverte' : 'sur demande' }}
              </p>
            </div>
          </header>
          <p v-if="result.description">{{ result.description }}</p>
          <button class="btn" type="button" :disabled="result.requested || result.members >= GUILD_MAX_MEMBERS" @click="join(result)">
            {{ joinLabel(result) }}
          </button>
        </li>
      </ul>
    </section>

    <section aria-labelledby="found-guild">
      <h3 id="found-guild" class="sub-title">Fonder une guilde</h3>
      <form class="found" @submit.prevent="found">
        <label class="labelled">
          <span>Nom</span>
          <input v-model="form.name" class="text-input" :maxlength="GUILD_NAME_MAX" required autocomplete="off" />
        </label>
        <label class="labelled">
          <span>Sigle (3 lettres ou chiffres)</span>
          <input v-model="form.tag" class="text-input tag-input" maxlength="3" required autocomplete="off" />
        </label>
        <fieldset class="emblems">
          <legend>Blason</legend>
          <label v-for="emblem in GUILD_EMBLEMS" :key="emblem" class="emblem-choice">
            <input v-model="form.emblem" type="radio" name="emblem" :value="emblem" class="sr-only" />
            <span :class="{ chosen: form.emblem === emblem }">{{ emblem }}</span>
          </label>
        </fieldset>
        <label class="labelled">
          <span>Description</span>
          <textarea v-model="form.description" class="text-input" rows="2" :maxlength="GUILD_DESCRIPTION_MAX"></textarea>
        </label>
        <label class="check">
          <input v-model="form.open" type="checkbox" />
          Ouverte à tous (sinon, on y entre sur demande)
        </label>
        <p class="muted">Coût : {{ cost }} · {{ say('Château') }} niveau {{ GUILD_CASTLE_LEVEL }}. Tu en deviens le Suzerain.</p>
        <p v-if="blocked" class="reason">{{ say(blocked) }}</p>
        <button class="btn" type="submit" :disabled="blocked !== null">Fonder la guilde</button>
      </form>
    </section>
  </div>
</template>

<style scoped>
.join {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.search {
  display: flex;
  gap: 0.5rem;
}

.search .text-input {
  flex: 1;
  min-width: 0;
}

.cards {
  list-style: none;
  margin: 0.6rem 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.found {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}

.tag-input {
  width: 6rem;
  text-transform: uppercase;
}

.emblems {
  margin: 0;
  padding: 0;
  border: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
}

.emblems legend {
  margin-bottom: 0.3rem;
  color: var(--faded);
}

.emblem-choice span {
  display: grid;
  place-items: center;
  width: var(--touch);
  height: var(--touch);
  font-size: 1.4rem;
  border: 1px solid var(--seam);
  border-radius: 6px;
  cursor: pointer;
}

.emblem-choice span.chosen {
  border-color: var(--gilt);
  background: var(--stone-raised);
}

.emblem-choice input:focus-visible + span {
  outline: 2px solid var(--parchment);
  outline-offset: 2px;
}
</style>
