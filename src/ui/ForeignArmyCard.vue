<script setup lang="ts">
// L'armée d'un autre joueur, qui passe sur la grande carte : à qui elle est, sa taille en gros, ce qu'elle fait. On peut
// l'attaquer (ArmySender) : une armée part à sa poursuite, et la bataille commence quand elle la touche. Le serveur
// vérifie le reste : lui seul sait, par exemple, si elle marche sur une cité ou tient garnison.
import { computed } from 'vue'
import type { ArmyRequest, WarRequest } from '../game/actions'
import { WAR_CASTLE_LEVEL, type Army, type HeroId } from '../game/config'
import { checkWarMarch, checkWarOrder, duelOf, type Check, type GameState, type WarMarch } from '../game/rules'
import type { ForeignArmy } from './api'
import ArmySender from './ArmySender.vue'
import MarchingArmies from './MarchingArmies.vue'
import { doing, doingIcon, doingText, foreignPosition, sizeName } from './foreignArmies'
import { useSpeech } from './speech'

const say = useSpeech()

const props = defineProps<{
  state: GameState
  now: number
  army: ForeignArmy
  /** La guilde du joueur (null : sans guilde). */
  guild: number | null
  /** Le niveau du Château de son joueur, quand on voit sa cité. */
  castle: number | null
}>()
const emit = defineEmits<{ attack: [request: WarRequest] }>()

const allied = computed(() => props.army.guild !== null && props.army.guild.id === props.guild)
const status = computed(() => doing(props.army, props.now))

/** Une de tes armées se bat déjà contre elle. */
const dueling = computed(() =>
  props.state.armies.some((army) => {
    const duel = duelOf(army)
    return duel !== null && duel.foe.account === props.army.account && duel.foeArmy === props.army.army
  }),
)
/** Ce qui empêche de l'attaquer, quelles que soient les troupes. */
const sheltered = computed(() => {
  if (allied.value) return 'C’est une armée de ta guilde : on ne s’attaque pas entre membres.'
  if (props.castle !== null && props.castle < WAR_CASTLE_LEVEL) {
    return `Son joueur est encore à l’abri des attaques : son Château n’a pas atteint le niveau ${WAR_CASTLE_LEVEL}.`
  }
  if (props.state.levels.castle < WAR_CASTLE_LEVEL) {
    return `${say('Il te faut le Château')} niveau ${WAR_CASTLE_LEVEL} pour attaquer un autre joueur : d’ici là, on ne t’attaque pas non plus.`
  }
  return null
})

const aims = (war: WarMarch) => war.target?.account === props.army.account && war.prey?.army === props.army.army
const place = computed(() => foreignPosition(props.army, props.now))
const checkNew = (troops: Army, hero: HeroId | null, dragon: boolean): Check =>
  checkWarMarch(props.state, place.value, troops, hero, dragon)
const checkArmy = (army: number): Check => checkWarOrder(props.state, army, place.value)

function send(request: ArmyRequest) {
  emit('attack', { prey: { account: props.army.account, army: props.army.army }, ...request })
}
</script>

<template>
  <article class="plaque">
    <header class="plaque-head">
      <span class="plaque-icon" aria-hidden="true">{{ army.dragon ? '🐉' : doingIcon(army, now) }}</span>
      <div>
        <h2 class="plaque-name">{{ army.name }}</h2>
        <p class="plaque-level">{{ sizeName(army) }} · {{ doingText(army, now) }}</p>
      </div>
    </header>

    <p v-if="army.guild" class="guild" :class="{ allied }">
      <span aria-hidden="true">{{ army.guild.emblem }}</span>
      <span>
        Guilde <strong>{{ army.guild.name }}</strong> [{{ army.guild.tag }}]<template v-if="allied"> : ta guilde</template>
      </span>
    </p>
    <p v-else class="muted">Sans guilde.</p>

    <p v-if="dueling" class="warning" role="status">⚔️ {{ army.dragon ? 'Il' : 'Elle' }} se bat contre ton armée.</p>
    <p v-else-if="status === 'fighting'">
      {{ army.dragon ? 'Il' : 'Elle' }} se bat. Une armée qui vient l’attaquer attend la fin de son combat.
    </p>
    <p v-else-if="status === 'gathering'">Elle récolte un gisement : il est pris jusqu’à son départ.</p>
    <p v-else-if="status === 'resting'">🏕️ Elle se repose et soigne ses blessés. Une attaque lèverait son campement.</p>
    <p v-if="sheltered" class="muted">{{ sheltered }}</p>
    <template v-else-if="!dueling">
      <p class="muted">
        L’attaquer : ton armée la poursuit, et la bataille commence quand elle la touche, une manche toutes les quelques secondes. Le
        vainqueur prend ce que l’autre transporte. Si elle quitte ta vue ou rentre à sa cité, ton armée s’arrête là où elle est.
      </p>
      <MarchingArmies :state="state" :now="now" :aims="aims" hunt />
      <ArmySender
        :state="state"
        :now="now"
        :place="place"
        verb="Attaquer"
        form-id="attack-army"
        :check-new="checkNew"
        :check-army="checkArmy"
        @send="send"
      />
    </template>
  </article>
</template>

<style scoped>
.warning {
  font-size: 0.9rem;
  color: var(--ember);
}

.guild {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
}

.guild.allied {
  color: var(--heal);
}
</style>
