<script setup lang="ts">
import { unitPicture } from './unitPictures'
import { computed, reactive, ref } from 'vue'
import { STARVATION_ATTACK_MALUS, UNIT_IDS, type Army } from '../game/config'
import {
  allTroops,
  allySurvivors,
  armySize,
  bedsTaken,
  checkDismiss,
  emptyArmy,
  getUnit,
  netPerHour,
  cityDefenders,
  siegeOf,
  timeUntilFamine,
  upkeepPerHour,
  type ConditionId,
  type GameState,
} from '../game/rules'
import { plural } from '../game/words'
import ConditionCard from './ConditionCard.vue'
import CountPicker from './CountPicker.vue'
import ManaList from './ManaList.vue'
import { formatAmount, formatDuration, formatRate } from './format'
import { fightingMana, restingMana, tired } from './mana'
import { useRace, useSpeech } from './speech'

const say = useSpeech()
const race = useRace()

// La garnison : les troupes au repos dans la cité. On y voit ce qu'elles mangent, et on peut en renvoyer.
const props = defineProps<{ state: GameState; now: number }>()
const emit = defineEmits<{ dismiss: [troops: Army]; repair: [target: ConditionId | 'all']; openBarracks: []; openHospital: [] }>()

const home = computed(() => UNIT_IDS.filter((id) => props.state.troops[id] > 0))
// Les troupes dehors : toutes les troupes, moins celles de la cité.
const away = computed(() => armySize(allTroops(props.state)) - armySize(props.state.troops))
const upkeep = computed(() => upkeepPerHour(props.state))
const foodRate = computed(() => netPerHour(props.state).food)
const famineIn = computed(() => timeUntilFamine(props.state))
const malusPercent = Math.round(STARVATION_ATTACK_MALUS * 100)
// Les blessés de l'hôpital : ceux qui attendent, et ceux en soins.
const wounded = computed(() => armySize(props.state.wounded) + bedsTaken(props.state))
// Les lanceurs de sorts qui n'ont pas tout leur mana : ils se reposent, ou défendent la cité pendant un siège.
const defenders = computed(() => cityDefenders(siegeOf(props.state)) ?? null)
const resting = computed(() => {
  const city = defenders.value
  if (city) return tired(fightingMana(allySurvivors(city).troops, city.mana))
  return tired(restingMana(props.state.troops, props.state.garrisonMana, props.now))
})

// Renvoi de troupes : le formulaire est replié, et rien n'est sélectionné au départ.
const dismissing = ref(false)
const toDismiss = reactive<Army>(emptyArmy())
const dismissCheck = computed(() => checkDismiss(props.state, { ...toDismiss }))

function openDismiss() {
  for (const id of UNIT_IDS) toDismiss[id] = 0
  dismissing.value = true
}

function confirmDismiss() {
  if (!dismissCheck.value.ok) return
  emit('dismiss', { ...toDismiss })
  dismissing.value = false
}
</script>

<template>
  <article class="plaque">
    <header class="plaque-head">
      <span class="plaque-icon" aria-hidden="true">🪖</span>
      <div>
        <h2 class="plaque-name">Garnison</h2>
        <p class="plaque-level">
          {{ armySize(state.troops) }} dans la cité<template v-if="away"> · {{ away }} dehors</template>
        </p>
      </div>
    </header>

    <p v-if="siegeOf(state)" class="besieged" role="status">
      <strong>La cité est assiégée :</strong> tes troupes défendent les remparts. Elles ne peuvent ni sortir ni être renvoyées avant la fin
      du siège.
    </p>
    <p class="muted">
      Les troupes au repos dans la cité. Elles la défendent contre les raids, avec {{ say('les gardes des Remparts') }}. Pour les envoyer en
      campagne, touche une cible aux alentours.
    </p>

    <ConditionCard id="garrison" :state="state" :now="now" @repair="(target) => emit('repair', target)" />

    <ul v-if="home.length" class="troops" aria-label="Troupes dans la cité">
      <li v-for="id in home" :key="id">
        <img class="troop-picture" :src="unitPicture(id, race())" alt="" /> {{ say(getUnit(id).name) }}
        <strong>{{ state.troops[id] }}</strong>
      </li>
    </ul>
    <p v-else>Aucune troupe dans la cité.</p>
    <template v-if="resting.length">
      <p v-if="defenders" class="muted">Le mana de tes lanceurs de sorts, sur les remparts :</p>
      <p v-else class="muted">Tes lanceurs de sorts se reposent : leur mana remonte.</p>
      <ManaList :casters="resting" />
    </template>
    <p v-if="wounded">
      <span aria-hidden="true">🩹</span> {{ plural(wounded, 'blessé') }} {{ say('à l’Hôpital') }}.
      <button class="btn-quiet" type="button" @click="emit('openHospital')">Les soigner</button>
    </p>

    <p>
      Entretien : <strong><span aria-hidden="true">🌾</span> {{ formatAmount(upkeep) }}</strong> de nourriture par heure, troupes dehors
      comprises.
    </p>
    <p v-if="famineIn !== null" class="hungry" role="status">
      <template v-if="state.resources.food >= 1">
        <strong>Famine en vue.</strong> Ton armée mange plus que tes fermes ne produisent ({{ formatRate(foodRate) }}). Dans
        {{ formatDuration(famineIn) }}, tes réserves seront vides : tes troupes auront faim et perdront {{ malusPercent }} % de leur
        attaque.
      </template>
      <template v-else>
        <strong>Famine.</strong> Tes réserves de nourriture sont vides ({{ formatRate(foodRate) }}) : tes troupes ont faim et perdent
        {{ malusPercent }} % de leur attaque.
      </template>
      {{ say('Améliore ta Ferme') }}, ou renvoie des troupes.
    </p>

    <div class="plaque-foot">
      <form v-if="dismissing" class="dismiss-form" @submit.prevent="confirmDismiss">
        <p class="muted">Les troupes renvoyées rentrent chez elles : elles ne mangent plus, mais elles quittent ton armée pour de bon.</p>
        <div v-for="id in home" :key="id" class="pick">
          <label :for="`dismiss-${id}`">
            {{ getUnit(id).icon }} {{ say(getUnit(id).name) }} <span class="muted">(max {{ state.troops[id] }})</span>
          </label>
          <CountPicker
            :id="`dismiss-${id}`"
            v-model="toDismiss[id]"
            :max="state.troops[id]"
            :label="`${say(getUnit(id).name)} à renvoyer`"
          />
        </div>
        <p v-if="!dismissCheck.ok" class="reason">{{ say(dismissCheck.reason) }}</p>
        <div class="actions">
          <button class="btn btn-danger" type="submit" :disabled="!dismissCheck.ok">Renvoyer</button>
          <button class="btn-quiet" type="button" @click="dismissing = false">Annuler</button>
        </div>
      </form>
      <div v-else class="actions">
        <button class="btn" type="button" @click="emit('openBarracks')">Entraîner des troupes</button>
        <button v-if="home.length" class="btn-quiet" type="button" @click="openDismiss">Renvoyer des troupes</button>
      </div>
    </div>
  </article>
</template>

<style scoped>
.troop-picture {
  width: 2.2rem;
  height: 2.8rem;
  vertical-align: middle;
}

.troops {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1.1rem;
  font-variant-numeric: tabular-nums;
}

.hungry strong,
.besieged strong {
  color: var(--ember);
}

.dismiss-form {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}
</style>
