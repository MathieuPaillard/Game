<script setup lang="ts">
// Le Relais des éclaireurs : tes éclaireurs, ceux qui sont dehors (ce qu'ils vont voir, où ils en sont), et comment les
// envoyer : explorer en touchant un endroit de la grande carte, espionner en touchant une cité ou un poste.
import { computed } from 'vue'
import { MARCH_SPEED, SCOUT_EXPLORE_RADIUS, SCOUT_LEVEL_STEP, SPY_CASTLE_LEVEL, type Point } from '../game/config'
import { freeScouts, getBuilding, scoutCount, scoutSpeed, type GameState } from '../game/rules'
import { scoutGoalText, scoutStatus } from './scouting'
import { useSpeech } from './speech'

const say = useSpeech()

const props = defineProps<{ state: GameState; now: number }>()
const emit = defineEmits<{ show: [place: Point]; reports: [] }>()

const count = computed(() => scoutCount(props.state))
const free = computed(() => freeScouts(props.state))
/** Combien de fois plus vite qu'une armée ils vont : « 2 », « 2,3 ». */
const pace = computed(() => (scoutSpeed(props.state) / MARCH_SPEED).toLocaleString('fr-FR', { maximumFractionDigits: 1 }))
/** Le niveau du Relais qui donne l'éclaireur suivant, s'il en reste un à gagner. */
const nextLevel = computed(() => {
  const level = 1 + count.value * SCOUT_LEVEL_STEP
  return level <= (getBuilding('scoutRelay').maxLevel ?? level) ? level : null
})
const out = computed(() =>
  props.state.scouts.map((scout) => ({
    id: scout.id,
    place: scout.place,
    icon: scout.target.type === 'point' ? '🔭' : '🔍',
    goal: scoutGoalText(scout.target, scout.place),
    status: scoutStatus(scout, props.now),
  })),
)
</script>

<template>
  <article class="plaque scouts">
    <p>
      Éclaireurs {{ say('au Relais des éclaireurs') }} : <strong>{{ free }}</strong> sur {{ count }}.
      <span class="muted">Ils vont {{ pace }} fois plus vite qu’une armée, et les bandes les laissent passer.</span>
    </p>
    <p v-if="nextLevel" class="muted">Un éclaireur de plus au niveau {{ nextLevel }} {{ say('du Relais des éclaireurs') }}.</p>

    <h3 class="sub-title">Dehors</h3>
    <ul v-if="out.length" class="out">
      <li v-for="scout in out" :key="scout.id">
        <span>
          <span aria-hidden="true">{{ scout.icon }}</span> {{ scout.goal }}
          <span class="muted">· {{ scout.status }}</span>
        </span>
        <button class="btn-quiet" type="button" @click="emit('show', scout.place)">Voir</button>
      </li>
    </ul>
    <p v-else class="muted">Aucun : tous attendent {{ say('au Relais des éclaireurs') }}.</p>

    <h3 class="sub-title">Les envoyer</h3>
    <p>
      🔭 <strong>Explorer</strong> : touche un endroit de la grande carte, même sous la brume, puis « Envoyer un éclaireur ». La brume se
      lève sur son chemin, et à {{ SCOUT_EXPLORE_RADIUS }} autour de l’endroit. Lieux saints, grands campements et cités des autres joueurs
      s’y cachent.
    </p>
    <p>
      🔍 <strong>Espionner</strong> ({{ say('Château') }} {{ SPY_CASTLE_LEVEL }}, en ligne) : touche la cité d’un autre joueur, ou le fort,
      une tour ou le lieu saint d’une autre guilde. L’éclaireur voit ses troupes, ses gardes, son dragon et ce qu’elle a à piller ; l’autre
      joueur apprend qu’il a été espionné.
    </p>
    <button class="btn-quiet reports" type="button" @click="emit('reports')">📜 Lire les rapports d’éclaireurs</button>
  </article>
</template>

<style scoped>
.scouts {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.out {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.reports {
  align-self: flex-start;
}

.out li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
}
</style>
