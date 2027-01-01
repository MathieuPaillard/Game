<script setup lang="ts">
// Les ralliements de la guilde qui se rassemblent : leur cible, leur départ, qui y est déjà ; on les rejoint d'ici (autant de
// fois qu'on a de héros libres), et leur meneur peut les annuler.
import { computed, ref } from 'vue'
import { RALLY_MAX_TROOPS } from '../game/config'
import { getHeroDef, type GameState, type RallyTarget, type Target } from '../game/rules'
import { of, plural } from '../game/words'
import { guildServer, type GuildPage } from './api'
import { formatAmount, formatClock, formatDuration } from './format'
import { useGuild } from './guild'
import RallyForm from './RallyForm.vue'

type InGuild = Extract<GuildPage, { guild: object }>

const props = defineProps<{ page: InGuild; state: GameState; now: number }>()
const emit = defineEmits<{ show: [target: Target] }>()
const guild = useGuild()

const rallies = computed(() =>
  props.page.rallies
    .filter((rally) => rally.leavesAt > props.now)
    .map((rally) => ({
      ...rally,
      left: rally.leavesAt - props.now,
      troops: rally.armies.reduce((sum, army) => sum + army.troops, 0),
      mine: rally.leader.account === props.page.me.id,
      joined: rally.armies.some((army) => army.mine),
      // On ne montre sur la carte que ce que sa partie connaît.
      shown: props.state.camps.some((camp) => rally.target.type === 'camp' && camp.id === rally.target.camp),
    })),
)

/** (Une cité n'a pas ce bouton : `shown`.) */
function show(target: RallyTarget) {
  if (target.type !== 'player') emit('show', target)
}

const joining = ref<number | null>(null)
const confirming = ref<number | null>(null)
function cancel(id: number) {
  if (confirming.value !== id) {
    confirming.value = id
    return
  }
  confirming.value = null
  void guild?.send((token) => guildServer.cancelRally(token, id))
}
</script>

<template>
  <div class="rallies">
    <p class="muted">
      Un ralliement réunit les armées de la guilde contre un campement ou une cité trop forts pour un seul joueur. Elles se rassemblent à la
      cité du meneur, partent ensemble à l’heure dite, à l’allure de la plus lente, et attaquent à la même seconde. Le butin se partage
      d’après les coups de chacun. {{ formatAmount(RALLY_MAX_TROOPS) }} troupes au plus, et autant de héros que tu veux : ces armées
      s’ajoutent à celles que tu peux avoir dehors.
    </p>
    <p v-if="rallies.length === 0">
      Aucun ralliement pour l’instant. Pour en lancer un, touche un camp de monstres ou la cité d’un autre joueur, puis « Ralliement ».
    </p>
    <article v-for="rally in rallies" :key="rally.id" class="plaque">
      <header class="plaque-head">
        <span class="plaque-icon" aria-hidden="true">📯</span>
        <div>
          <h3 class="plaque-name">{{ rally.name }}</h3>
          <p class="plaque-level">
            Ralliement {{ of(rally.leader.name) }} · départ dans <strong>{{ formatClock(rally.left) }}</strong>
          </p>
        </div>
      </header>
      <p>
        <strong>{{ formatAmount(rally.troops) }}</strong> / {{ formatAmount(RALLY_MAX_TROOPS) }} troupes ·
        {{ plural(rally.armies.length, 'armée') }}
      </p>
      <ul class="rows">
        <li v-for="(army, i) in rally.armies" :key="i" class="row" :class="{ mine: army.mine }">
          <span class="row-main">
            <span aria-hidden="true">{{ getHeroDef(army.hero).icon }}</span> <strong>{{ army.name }}</strong> ·
            {{ formatAmount(army.troops) }}
          </span>
          <span class="muted">{{ army.arriveAt <= now ? 'au rendez-vous' : `dans ${formatDuration(army.arriveAt - now)}` }}</span>
        </li>
      </ul>
      <div class="actions">
        <button
          v-if="joining !== rally.id"
          class="btn"
          type="button"
          :disabled="rally.troops >= RALLY_MAX_TROOPS"
          @click="joining = rally.id"
        >
          {{ rally.joined ? 'Envoyer une autre armée' : 'Rejoindre' }}
        </button>
        <button v-else class="btn-quiet" type="button" @click="joining = null">Ne pas rejoindre</button>
        <button v-if="rally.shown" class="btn-quiet" type="button" @click="show(rally.target)">Voir la cible</button>
        <button v-if="rally.mine" class="btn-quiet" type="button" @click="cancel(rally.id)">
          {{ confirming === rally.id ? 'Confirmer : annuler le ralliement' : 'Annuler' }}
        </button>
      </div>
      <RallyForm v-if="joining === rally.id" :state="state" :now="now" :target="rally.target" :rally="rally" @sent="joining = null" />
    </article>
  </div>
</template>

<style scoped>
.rallies {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.mine {
  border-color: var(--gilt);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}
</style>
