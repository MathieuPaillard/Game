<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { GUILD_DESCRIPTION_MAX, GUILD_EMBLEMS, GUILD_MAX_MEMBERS, GUILD_NAME_MAX, type GuildRankId } from '../game/config'
import { can, checkExclusion, getRank, outranks, rankIndex } from '../game/guilds'
import type { GameState } from '../game/rules'
import { of } from '../game/words'
import { guildServer, type GuildMember, type GuildPage } from './api'
import { rankChoices, rankLabel, seenText, useGuild } from './guild'
import { formatDuration, resourcesText } from './format'
import ConvoyForm from './ConvoyForm.vue'

type InGuild = Extract<GuildPage, { guild: object }>

// Les membres de la guilde : leurs rangs, leur contribution, et ce que le joueur peut en faire selon son
// rang (accueillir, promouvoir, exclure) ; puis quitter la guilde, ou (Suzerain) la régler et la dissoudre.
const props = defineProps<{ page: InGuild; state: GameState; now: number }>()
const guild = useGuild()

const me = computed(() => props.page.me)
const members = computed(() =>
  [...props.page.members].sort((a, b) => rankIndex(a.rank) - rankIndex(b.rank) || b.contribution - a.contribution),
)

/** Sa propre entrée dans la liste : depuis quand il est membre. */
const joinedAt = computed(() => props.page.members.find((member) => member.id === me.value.id)?.joinedAt ?? props.now)
/** Le membre à qui l'on prépare un convoi. */
const sendingTo = ref<number | null>(null)
/** Les convois en route vers sa cité, le premier attendu d'abord. */
const coming = computed(() => props.state.convoys.filter((convoy) => !convoy.arrived).sort((a, b) => a.arriveAt - b.arriveAt))

/** Ce que le joueur peut faire d'un membre : changer son rang (vers ces rangs), l'exclure. */
function actions(member: GuildMember) {
  if (member.id === me.value.id) return { ranks: [] as GuildRankId[], exclude: false }
  return {
    ranks: rankChoices(me.value.rank, member, props.page.members),
    exclude: checkExclusion(me.value.rank, member.rank) === null,
  }
}

function rankOption(member: GuildMember, rank: GuildRankId): string {
  if (rank === 'suzerain') return `👑 Lui transmettre ton titre de Suzerain`
  return `${outranks(rank, member.rank) ? 'Promouvoir' : 'Rétrograder'} : ${rankLabel(rank)}`
}

// Les gestes graves (exclure, quitter, dissoudre, transmettre le titre) demandent un second appui.
const confirming = ref<string | null>(null)
let confirmTimer = 0
function confirmFirst(key: string, run: () => void) {
  if (confirming.value === key) {
    confirming.value = null
    run()
    return
  }
  confirming.value = key
  window.clearTimeout(confirmTimer)
  confirmTimer = window.setTimeout(() => (confirming.value = null), 4000)
}

const chosenRank = reactive<Record<number, GuildRankId | ''>>({})

function applyRank(member: GuildMember) {
  const rank = chosenRank[member.id]
  if (!rank) return
  const run = () => {
    chosenRank[member.id] = ''
    void guild?.send((token) => guildServer.setRank(token, member.id, rank))
  }
  if (rank === 'suzerain') confirmFirst(`titre-${member.id}`, run)
  else run()
}

function exclude(member: GuildMember) {
  confirmFirst(`exclure-${member.id}`, () => void guild?.send((token) => guildServer.exclude(token, member.id)))
}

function answer(account: number, accept: boolean) {
  void guild?.send((token) => guildServer.answer(token, account, accept))
}

const alone = computed(() => props.page.members.length === 1)
function leave() {
  confirmFirst('quitter', () => void guild?.send((token) => guildServer.leave(token)))
}
function dissolve() {
  confirmFirst('dissoudre', () => void guild?.send((token) => guildServer.dissolve(token)))
}

// --- Les réglages : le nom, le sigle, le blason et l'ouverture (Suzerain), la description (Sénéchaux) ---
const settings = reactive({ name: '', tag: '', emblem: '', open: true, description: '' })
function resetSettings() {
  const info = props.page.guild
  Object.assign(settings, { name: info.name, tag: info.tag, emblem: info.emblem, open: info.open, description: info.description })
}
watch(() => props.page.guild.id, resetSettings, { immediate: true })

async function saveSettings() {
  const info = props.page.guild
  const changes: Record<string, unknown> = {}
  if (can(me.value.rank, 'settings')) {
    if (settings.name !== info.name) changes.name = settings.name
    if (settings.tag.toUpperCase() !== info.tag) changes.tag = settings.tag
    if (settings.emblem !== info.emblem) changes.emblem = settings.emblem
    if (settings.open !== info.open) changes.open = settings.open
  }
  if (settings.description !== info.description) changes.description = settings.description
  if (Object.keys(changes).length === 0) return
  await guild?.send((token) => guildServer.settings(token, changes))
  resetSettings()
}
</script>

<template>
  <div class="members">
    <section v-if="page.requests.length" aria-labelledby="join-requests">
      <h3 id="join-requests" class="sub-title">Demandes d’entrée</h3>
      <ul class="rows">
        <li v-for="request in page.requests" :key="request.id" class="row">
          <span class="row-main">
            <strong>{{ request.name }}</strong>
            <span class="muted"> · il y a {{ formatDuration(Math.max(0, now - request.at)) }}</span>
          </span>
          <button class="btn" type="button" :disabled="page.members.length >= GUILD_MAX_MEMBERS" @click="answer(request.id, true)">
            Accueillir
          </button>
          <button class="btn-quiet" type="button" @click="answer(request.id, false)">Refuser</button>
        </li>
      </ul>
    </section>

    <section v-if="coming.length" aria-labelledby="convoys-title">
      <h3 id="convoys-title" class="sub-title">En route vers ta cité</h3>
      <ul class="rows">
        <li v-for="convoy in coming" :key="convoy.id" class="row">
          <span class="row-main">
            <span aria-hidden="true">🐎</span> Convoi {{ of(convoy.from) }} : {{ resourcesText(convoy.resources) }}
            <span class="muted"> · dans {{ formatDuration(Math.max(0, convoy.arriveAt - now)) }}</span>
          </span>
        </li>
      </ul>
    </section>

    <section aria-labelledby="member-list">
      <h3 id="member-list" class="sub-title">Membres ({{ page.members.length }} / {{ GUILD_MAX_MEMBERS }})</h3>
      <ul class="rows">
        <li v-for="member in members" :key="member.id" class="row" :class="{ mine: member.id === me.id }">
          <span class="row-main">
            <strong>{{ member.name }}</strong><span v-if="member.id === me.id" class="muted"> (toi)</span>
            <br />
            <span class="rank">{{ rankLabel(member.rank) }}</span>
            <span class="muted"> · {{ member.contribution }} pts · {{ seenText(member.seenAt, now) }}</span>
          </span>
          <template v-if="actions(member).ranks.length">
            <select
              v-model="chosenRank[member.id]"
              class="text-input rank-select"
              :aria-label="`Changer le rang ${of(member.name)}`"
              @change="applyRank(member)"
            >
              <option value="">Changer de rang…</option>
              <option v-for="rank in actions(member).ranks" :key="rank" :value="rank">{{ rankOption(member, rank) }}</option>
            </select>
            <button v-if="confirming === `titre-${member.id}`" class="btn btn-danger" type="button" @click="applyRank(member)">
              Confirmer : {{ member.name }} devient Suzerain
            </button>
          </template>
          <button
            v-if="member.id !== me.id"
            class="btn-quiet"
            type="button"
            :aria-expanded="sendingTo === member.id"
            @click="sendingTo = sendingTo === member.id ? null : member.id"
          >
            Envoyer des ressources
          </button>
          <button v-if="actions(member).exclude" class="btn-quiet" type="button" @click="exclude(member)">
            {{ confirming === `exclure-${member.id}` ? `Confirmer : exclure ${member.name}` : 'Exclure' }}
          </button>
          <ConvoyForm v-if="sendingTo === member.id" :state="state" :member="member" :joined-at="joinedAt" :now="now" />
        </li>
      </ul>
      <p class="muted powers">
        {{ getRank(me.rank).name }} : tu peux discuter, demander et donner de l’aide, envoyer des ressources et donner au trésor<template
          v-if="can(me.rank, 'accept')"
          >, accueillir les nouveaux membres</template
        ><template v-if="can(me.rank, 'promote')">, changer les rangs en dessous du tien, exclure, lancer les recherches</template
        ><template v-if="can(me.rank, 'appoint')">, nommer les Sénéchaux et régler la guilde</template>.
      </p>
    </section>

    <details v-if="can(me.rank, 'describe')" class="settings">
      <summary>Réglages de la guilde</summary>
      <form class="settings-form" @submit.prevent="saveSettings">
        <template v-if="can(me.rank, 'settings')">
          <label class="labelled">
            <span>Nom</span>
            <input v-model="settings.name" class="text-input" :maxlength="GUILD_NAME_MAX" required />
          </label>
          <label class="labelled">
            <span>Sigle</span>
            <input v-model="settings.tag" class="text-input tag-input" maxlength="3" required />
          </label>
          <label class="labelled">
            <span>Blason</span>
            <select v-model="settings.emblem" class="text-input emblem-select">
              <option v-for="emblem in GUILD_EMBLEMS" :key="emblem" :value="emblem">{{ emblem }}</option>
            </select>
          </label>
          <label class="check">
            <input v-model="settings.open" type="checkbox" />
            Ouverte à tous (sinon, sur demande)
          </label>
        </template>
        <label class="labelled">
          <span>Description</span>
          <textarea v-model="settings.description" class="text-input" rows="2" :maxlength="GUILD_DESCRIPTION_MAX"></textarea>
        </label>
        <button class="btn" type="submit">Enregistrer</button>
      </form>
    </details>

    <div class="leave">
      <template v-if="me.rank === 'suzerain'">
        <p v-if="!alone" class="muted">Pour quitter la guilde, transmets d’abord ton titre de Suzerain à un autre membre.</p>
        <button class="btn btn-danger" type="button" @click="dissolve">
          {{
            confirming === 'dissoudre'
              ? 'Confirmer : dissoudre la guilde'
              : alone
                ? 'Quitter et dissoudre la guilde'
                : 'Dissoudre la guilde'
          }}
        </button>
      </template>
      <button v-else class="btn btn-danger" type="button" @click="leave">
        {{ confirming === 'quitter' ? 'Confirmer : quitter la guilde' : 'Quitter la guilde' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.members {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.mine {
  border-color: var(--gilt);
}

.rank {
  color: var(--gilt);
}

.rank-select {
  width: auto;
  max-width: 100%;
}

.powers {
  margin-top: 0.5rem;
  font-size: 0.9rem;
}

.settings summary {
  cursor: pointer;
  font-weight: 700;
}

.settings-form {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  margin-top: 0.7rem;
}

.tag-input {
  width: 6rem;
  text-transform: uppercase;
}

.emblem-select {
  width: 5rem;
  font-size: 1.3rem;
}

.leave {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.4rem;
}
</style>
