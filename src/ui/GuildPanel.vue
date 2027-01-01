<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { GUILD_MAX_MEMBERS } from '../game/config'
import type { GameState } from '../game/rules'
import type { HolyView } from './api'
import GuildChat from './GuildChat.vue'
import GuildHelp from './GuildHelp.vue'
import GuildJoin from './GuildJoin.vue'
import GuildMembers from './GuildMembers.vue'
import GuildTerritory from './GuildTerritory.vue'
import GuildTreasury from './GuildTreasury.vue'
import { useGuild } from './guild'

// La page de la guilde (en ligne seulement) : sans guilde, en trouver ou en fonder une ; dans une guilde,
// ses onglets Membres, Discussion, Entraide, Trésor et Territoire. Ouverte, elle se relit toutes les 5 secondes.
defineProps<{ state: GameState; now: number; holy: HolyView[] }>()
const emit = defineEmits<{ showStructure: [id: number]; showPlace: [id: string] }>()
const guild = useGuild()
const page = computed(() => guild?.page.value ?? null)

type Tab = 'members' | 'chat' | 'help' | 'treasury' | 'territory'
const TABS: { id: Tab; label: string }[] = [
  { id: 'members', label: 'Membres' },
  { id: 'chat', label: 'Discussion' },
  { id: 'help', label: 'Entraide' },
  { id: 'treasury', label: 'Trésor' },
  { id: 'territory', label: 'Territoire' },
]
const tab = ref<Tab>('members')

/** Ce qui attend dans un onglet : des demandes d'aide à donner, des demandes d'entrée. */
const waiting = computed<Partial<Record<Tab, number>>>(() => {
  const current = page.value
  if (!current?.guild) return {}
  return {
    help: current.helps.filter((help) => !help.mine && !help.helped && help.helps < help.max).length,
    members: current.requests.length,
  }
})

let timer = 0
onMounted(() => {
  void guild?.refresh()
  timer = window.setInterval(() => {
    if (document.visibilityState === 'visible') void guild?.refresh()
  }, 5000)
})
onUnmounted(() => window.clearInterval(timer))
</script>

<template>
  <section class="guild" aria-labelledby="guild-title">
    <h2 id="guild-title" class="title">Guilde</h2>
    <p v-if="!page" class="muted" role="status">Lecture de la guilde…</p>
    <GuildJoin v-else-if="!page.guild" :state="state" :requests="page.requests" />
    <template v-else>
      <header class="plaque-head">
        <span class="plaque-icon" aria-hidden="true">{{ page.guild.emblem }}</span>
        <div>
          <h3 class="plaque-name">[{{ page.guild.tag }}] {{ page.guild.name }}</h3>
          <p class="plaque-level">
            {{ page.guild.members }} / {{ GUILD_MAX_MEMBERS }} membres · {{ page.guild.open ? 'ouverte' : 'sur demande' }}
          </p>
        </div>
      </header>
      <p v-if="page.guild.description" class="description">{{ page.guild.description }}</p>
      <div class="tabs" role="tablist" aria-label="La guilde">
        <button
          v-for="item in TABS"
          :key="item.id"
          type="button"
          role="tab"
          class="chip"
          :aria-selected="tab === item.id"
          :aria-pressed="tab === item.id"
          @click="tab = item.id"
        >
          {{ item.label }}
          <span v-if="waiting[item.id]" class="count">{{ waiting[item.id] }}</span>
        </button>
      </div>
      <GuildMembers v-if="tab === 'members'" :page="page" :state="state" :now="now" />
      <GuildChat v-else-if="tab === 'chat'" :messages="page.messages" />
      <GuildHelp v-else-if="tab === 'help'" :page="page" :state="state" :now="now" />
      <GuildTreasury v-else-if="tab === 'treasury'" :page="page" :state="state" :now="now" />
      <GuildTerritory
        v-else
        :page="page"
        :state="state"
        :now="now"
        :holy="holy"
        @show="(id) => emit('showStructure', id)"
        @show-place="(id) => emit('showPlace', id)"
      />
    </template>
  </section>
</template>

<style scoped>
.guild {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.title {
  font: 700 1.4rem/1.1 var(--font-display);
  margin: 0;
}

.description {
  font-style: italic;
}

.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.count {
  display: inline-grid;
  place-items: center;
  min-width: 1.3rem;
  height: 1.3rem;
  padding: 0 0.3rem;
  border-radius: 999px;
  background: var(--ember);
  color: var(--gilt-deep);
  font-size: 0.75rem;
}
</style>
