<script setup lang="ts">
// Ce que l'on choisit pour une nouvelle armée (newArmy.ts), dans son formulaire : le héros à sa tête, le dragon et ses
// troupes ; puis ce que la fiche ajoute (le contenu de ce composant), et les avertissements : la faim à l'arrivée
// (`march` : la marche, depuis la cité), le mana qui manque à ses lanceurs de sorts. Pas pour une récolte.
import { computed } from 'vue'
import { STARVATION_ATTACK_MALUS } from '../game/config'
import { getUnit, timeUntilFamine, type GameState } from '../game/rules'
import CountPicker from './CountPicker.vue'
import ManaList from './ManaList.vue'
import { formatAmount, formatDuration } from './format'
import type { NewArmy } from './newArmy'

const props = defineProps<{ state: GameState; army: NewArmy; formId: string; march: number }>()

// Les réserves de nourriture seront-elles vides quand l'armée arrivera ?
const hungryOnArrival = computed(() => {
  const famineIn = timeUntilFamine(props.state)
  return !props.army.gathering && famineIn !== null && famineIn < props.march
})
const malusPercent = Math.round(STARVATION_ATTACK_MALUS * 100)
</script>

<template>
  <fieldset v-if="army.freeHeroes.length" class="hero-pick">
    <legend>Héros à sa tête</legend>
    <ul class="chips">
      <li>
        <button type="button" class="chip" :aria-pressed="army.hero === null" @click="army.chooseHero(null)">Aucun</button>
      </li>
      <li v-for="h in army.freeHeroes" :key="h.id">
        <button type="button" class="chip" :aria-pressed="army.hero === h.id" @click="army.chooseHero(h.id)">
          <span aria-hidden="true">{{ h.def.icon }}</span>
          {{ h.def.name }}
          <span class="chip-tag">niv. {{ h.level }} · 📣 {{ formatAmount(h.command) }}</span>
          <span v-if="h.rest !== null" class="chip-tag" title="Blessé">🤕</span>
        </button>
      </li>
    </ul>
    <p v-if="army.chosenHero?.rest != null" class="muted">
      Blessé{{ army.chosenHero.words.e }}, {{ army.chosenHero.def.name }} mènera l’armée sans se battre en personne :
      {{ army.chosenHero.words.il }} se remet encore {{ formatDuration(army.chosenHero.rest) }}.
    </p>
  </fieldset>
  <p v-else-if="state.heroes.length" class="muted">Tes héros mènent déjà d’autres armées.</p>

  <div v-if="army.dragon" class="dragon-pick">
    <button type="button" class="chip" :aria-pressed="army.takeDragon" :disabled="!army.dragon.ok" @click="army.toggleDragon()">
      <span aria-hidden="true">🐉</span>
      Emmener le dragon
      <span class="chip-tag">niv. {{ army.dragon.level }}</span>
    </button>
    <p v-if="army.dragon.reason" class="muted">{{ army.dragon.reason }}.</p>
    <p v-else-if="army.takeDragon" class="muted">Parti avec l’armée, il ne défendra pas ta cité.</p>
  </div>

  <div class="command">
    <p :class="{ over: army.sentCount > army.limit }">
      <span aria-hidden="true">📣</span> Commandement :
      <strong>{{ formatAmount(army.sentCount) }} / {{ formatAmount(army.limit) }}</strong> troupes
    </p>
    <p v-if="army.hero === null" class="muted">Sans héros, une armée compte bien moins de troupes.</p>
    <div class="command-picks">
      <button v-if="army.last" class="btn btn-quiet btn-small" type="button" @click="army.takeLast()">Dernière sortie</button>
      <button class="btn btn-quiet btn-small" type="button" @click="army.takeMost()">Au maximum</button>
      <button v-if="army.sentCount > army.limit" class="btn btn-small" type="button" @click="army.reduce()">
        Réduire à {{ formatAmount(army.limit) }}
      </button>
    </div>
  </div>

  <div v-for="id in army.available" :key="id" class="pick">
    <label :for="`${formId}-${id}`">
      {{ getUnit(id).icon }} {{ getUnit(id).name }} <span class="muted">(max {{ state.troops[id] }})</span>
    </label>
    <CountPicker
      :id="`${formId}-${id}`"
      :model-value="army.selection[id]"
      :max="state.troops[id]"
      :label="`${getUnit(id).name} à envoyer`"
      @update:model-value="army.setCount(id, $event)"
    />
  </div>

  <slot />

  <p v-if="hungryOnArrival" class="warning">
    Tes réserves de nourriture seront vides à l’arrivée : tes troupes affamées perdront {{ malusPercent }} % de leur attaque.
  </p>
  <template v-if="!army.gathering && army.sentMana.length">
    <p class="warning">
      Tes lanceurs de sorts n’ont pas retrouvé tout leur mana : ils lanceront moins de sorts. Leur mana remonte pendant la marche.
    </p>
    <ManaList :casters="army.sentMana" />
  </template>
</template>

<style scoped>
.warning {
  font-size: 0.9rem;
  color: var(--ember);
}

.hero-pick {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.hero-pick legend {
  margin-bottom: 0.4rem;
  padding: 0;
  color: var(--faded);
}

.command {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.command .over {
  color: var(--ember);
}

.command-picks {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.dragon-pick {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}
</style>
