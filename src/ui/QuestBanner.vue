<script setup lang="ts">
import { computed } from 'vue'
import { DRAGON_EGG_ICON, QUESTS, RESOURCES, RESOURCE_IDS, TRAVEL_STONE } from '../game/config'
import { QUEST_COUNTED_FROM_START, currentQuest, questDone, questProgress, type GameState } from '../game/rules'
import { CHARACTERS, EPILOGUE, chapterOf, chronicle, originOf, taleOf } from '../game/story'
import { formatAmount } from './format'
import { useSpeech } from './speech'

const say = useSpeech()

// L'objectif du moment : ce qu'il faut faire, où on en est, et la récompense à recevoir. Son bouton, « Y aller » puis
// « Recevoir la récompense », reste collé en bas du panneau : l'histoire est longue sur un petit écran.
const props = defineProps<{ state: GameState }>()
const emit = defineEmits<{ claim: [quest: string]; go: [] }>()

const quest = computed(() => currentQuest(props.state))
/** Les objectifs se suivent : celui du moment vient après ceux déjà récompensés. */
const number = computed(() => props.state.quests.length + 1)
const progress = computed(() => (quest.value ? questProgress(props.state, quest.value) : null))
const ratio = computed(() => (progress.value ? Math.min(1, progress.value.current / progress.value.target) : 0))
const done = computed(() => (quest.value ? questDone(props.state, quest.value) : false))
// L'histoire : le chapitre de l'objectif, la réplique qui l'accompagne, et la chronique des pages déjà vécues.
const chapter = computed(() => (quest.value ? chapterOf(quest.value.id) : null))
const tale = computed(() => {
  const page = quest.value ? taleOf(quest.value.id) : undefined
  return page ? { ...page, who: CHARACTERS[page.speaker] } : null
})
const book = computed(() => chronicle(props.state.quests))
const origin = computed(() => originOf(props.state.race))
/** Le premier objectif d'un chapitre : sa page d'ouverture se lit au-dessus de l'objectif. */
const opening = computed(() => (quest.value && chapter.value?.first === quest.value.id ? chapter.value : null))
const reward = computed(() => {
  const r = quest.value?.reward ?? {}
  return RESOURCE_IDS.filter((id) => r[id]).map((id) => ({ id, amount: r[id] ?? 0 }))
})
</script>

<template>
  <section v-if="quest && progress" class="quest" :class="{ done }" aria-labelledby="quest-title">
    <p v-if="chapter" class="chapter">Chapitre {{ chapter.number }} · {{ chapter.title }}</p>
    <p v-if="opening" class="opening">
      {{ say(opening.number === 1 ? `${origin} ${opening.intro}` : opening.intro) }}
    </p>
    <p class="eyebrow">Objectif {{ number }} sur {{ QUESTS.length }}</p>
    <h2 id="quest-title" class="quest-name">{{ say(quest.name) }}</h2>
    <figure v-if="tale" class="tale">
      <span class="speaker-icon" aria-hidden="true">{{ tale.who.icon }}</span>
      <div>
        <blockquote>« {{ say(tale.text) }} »</blockquote>
        <figcaption>
          <strong>{{ tale.who.name }}</strong>, <span>{{ tale.who.title.toLowerCase() }}</span>
        </figcaption>
      </div>
    </figure>
    <p>{{ say(quest.description) }}</p>
    <p v-if="QUEST_COUNTED_FROM_START.includes(quest.goal.kind)" class="since">
      Seul compte ce que tu accomplis depuis l’arrivée de cet objectif.
    </p>
    <div class="quest-progress">
      <div
        class="progress"
        role="progressbar"
        :aria-valuenow="Math.round(ratio * 100)"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-label="Avancement"
      >
        <span class="progress-fill" :style="{ width: `${ratio * 100}%` }"></span>
      </div>
      <span class="count"> {{ formatAmount(Math.min(progress.current, progress.target)) }} / {{ formatAmount(progress.target) }} </span>
    </div>
    <div class="quest-foot">
      <p class="reward">
        Récompense :
        <span v-for="item in reward" :key="item.id" class="reward-item">
          <span aria-hidden="true">{{ RESOURCES[item.id].icon }}</span> {{ formatAmount(item.amount) }}
          <span class="sr-only">{{ RESOURCES[item.id].name }}</span>
        </span>
        <span v-if="quest.gift === 'dragonEgg'" class="reward-item gift">
          <span aria-hidden="true">{{ DRAGON_EGG_ICON }}</span> un œuf de dragon !
        </span>
        <span v-if="quest.stones" class="reward-item gift">
          <span aria-hidden="true">{{ TRAVEL_STONE.icon }}</span>
          {{ quest.stones > 1 ? `${quest.stones} ${TRAVEL_STONE.plural.toLowerCase()}` : `une ${TRAVEL_STONE.name.toLowerCase()}` }}
        </span>
      </p>
    </div>
  </section>
  <section v-else class="quest done" aria-labelledby="quest-title">
    <p class="chapter">Épilogue</p>
    <h2 id="quest-title" class="quest-name">Le premier livre s’achève</h2>
    <p class="opening">{{ say(EPILOGUE) }}</p>
  </section>

  <!-- La chronique : les chapitres ouverts, et la page de chaque objectif déjà accompli -->
  <details v-if="state.quests.length > 0" class="chronicle">
    <summary>📖 Relire la chronique ({{ state.quests.length }} {{ state.quests.length > 1 ? 'pages' : 'page' }})</summary>
    <section v-for="part in book" :key="part.chapter.number" class="chronicle-chapter">
      <h3>Chapitre {{ part.chapter.number }} · {{ part.chapter.title }}</h3>
      <p class="opening">
        {{ say(part.chapter.number === 1 ? `${origin} ${part.chapter.intro}` : part.chapter.intro) }}
      </p>
      <p v-for="page in part.pages" :key="page.questId" class="chronicle-page">
        <span aria-hidden="true">{{ CHARACTERS[page.tale.speaker].icon }}</span>
        <strong>{{ say(page.quest) }}.</strong> {{ CHARACTERS[page.tale.speaker].name }} : « {{ say(page.tale.text) }} »
      </p>
    </section>
  </details>

  <div v-if="quest" class="action-bar">
    <strong>{{ say(quest.action) }}</strong>
    <button v-if="done" class="btn" type="button" @click="emit('claim', quest.id)">Recevoir la récompense</button>
    <button v-else class="btn" type="button" @click="emit('go')">Y aller</button>
  </div>
</template>

<style scoped>
.chapter {
  font: 700 0.95rem/1.2 var(--font-display);
  letter-spacing: 0.04em;
  color: var(--gilt);
}

.opening {
  font-style: italic;
  color: var(--faded);
  line-height: 1.45;
}

.tale {
  display: flex;
  gap: 0.6rem;
  align-items: flex-start;
  margin: 0.15rem 0;
  padding: 0.55rem 0.7rem;
  background: var(--stone-raised);
  border-left: 3px solid var(--gilt);
  border-radius: 0 var(--radius) var(--radius) 0;
}

.speaker-icon {
  flex: none;
  font-size: 1.6rem;
  line-height: 1;
}

.tale blockquote {
  margin: 0;
  line-height: 1.4;
}

.tale figcaption {
  margin-top: 0.25rem;
  font-size: 0.85rem;
  color: var(--faded);
}

.since {
  font-size: 0.85rem;
  color: var(--faded);
}

.chronicle {
  margin-top: 0.75rem;
  padding: 0.6rem 1rem;
  background: var(--stone);
  border: 1px solid var(--seam);
  border-radius: var(--radius);
}

.chronicle summary {
  min-height: 44px;
  display: flex;
  align-items: center;
  cursor: pointer;
  font-weight: 600;
}

.chronicle-chapter {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin-top: 0.6rem;
}

.chronicle-chapter h3 {
  font: 700 1.1rem/1.2 var(--font-display);
  color: var(--gilt);
}

.chronicle-page {
  line-height: 1.4;
}

.quest {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding: 0.9rem 1rem;
  background: var(--stone);
  border: 1px solid var(--seam);
  border-radius: var(--radius);
}

.quest.done {
  border-color: var(--gilt);
}

.quest-name {
  font: 700 1.35rem/1.1 var(--font-display);
}

.quest-progress {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.quest-progress .progress {
  flex: 1;
}

.count {
  flex: none;
  font-variant-numeric: tabular-nums;
  color: var(--faded);
}

.quest-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem 1rem;
}

.reward {
  font-variant-numeric: tabular-nums;
}

.reward-item {
  margin-left: 0.5rem;
  white-space: nowrap;
}
</style>
