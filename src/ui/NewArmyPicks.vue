<script setup lang="ts">
// Ce que l'on choisit pour une nouvelle armée (newArmy.ts), dans son formulaire : le héros à sa tête, le dragon et ses
// troupes ; puis ce que la fiche ajoute (le contenu de ce composant), et les avertissements : la faim à l'arrivée
// (`march` : la marche, depuis la cité), le mana qui manque à ses lanceurs de sorts. Pas pour une récolte. Dans la petite
// fenêtre d'une sortie (`compact`), les héros montrent leur figurine, et les réglettes des troupes restent repliées.
import { computed } from 'vue'
import { DRAGON_SOLO_REST_SECONDS, DRAGON_SOLO_SPEED, REST_STYLES, STARVATION_ATTACK_MALUS, TEMPERS } from '../game/config'
import { getUnit, soloLoad, timeUntilFamine, suppliesCost, type GameState } from '../game/rules'
import CostList from './CostList.vue'
import CountPicker from './CountPicker.vue'
import ManaList from './ManaList.vue'
import { formatAmount, formatDuration } from './format'
import { heroPicture } from './heroPictures'
import type { NewArmy } from './newArmy'
import { useSpeech } from './speech'
import { mixText, temperName } from './temper'

const say = useSpeech()

const props = defineProps<{ state: GameState; army: NewArmy; formId: string; march: number; compact?: boolean }>()

// Les réserves de nourriture seront-elles vides quand l'armée arrivera ?
const hungryOnArrival = computed(() => {
  const famineIn = timeUntilFamine(props.state)
  return !props.army.gathering && famineIn !== null && famineIn < props.march
})
/** Ce que l'armée peut emporter : la part de ses troupes qu'elle pourra relever. */
const style = computed(() => REST_STYLES[props.state.race])
const kits = computed(() => [
  { share: 0, name: 'Rien' },
  { share: 0.5, name: 'Pour la moitié' },
  { share: 1, name: 'Pour toute l’armée' },
  ...(style.value.kit > 1 ? [{ share: style.value.kit, name: 'Une fois et demie' }] : []),
])
/** Pour des Humains : ce que vaut le mélange des troupes choisies. */
const mix = computed(() => mixText(props.state.race, { ...props.army.selection }))
/** Le dragon seul : combien il vole plus vite qu'une armée ne marche. */
const fasterPercent = Math.round((DRAGON_SOLO_SPEED - 1) * 100)
const malusPercent = Math.round(STARVATION_ATTACK_MALUS * 100)
</script>

<template>
  <fieldset v-if="!army.solo && army.freeHeroes.length" class="hero-pick">
    <legend>Héros à sa tête</legend>
    <ul class="chips" :class="{ figures: compact }">
      <li>
        <button type="button" class="chip" :aria-pressed="army.hero === null" @click="army.chooseHero(null)">Aucun</button>
      </li>
      <li v-for="h in army.freeHeroes" :key="h.id">
        <button type="button" class="chip" :aria-pressed="army.hero === h.id" @click="army.chooseHero(h.id)">
          <img v-if="compact" class="hero-figure" :src="heroPicture(h.id)" alt="" width="56" height="56" />
          <span v-else aria-hidden="true">{{ h.def.icon }}</span>
          {{ compact ? h.def.name.split(' ')[0] : h.def.name }}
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
  <p v-else-if="!army.solo && state.heroes.length" class="muted">Tes héros mènent déjà d’autres armées.</p>

  <div v-if="army.dragon" class="dragon-pick">
    <button
      type="button"
      class="chip"
      :aria-pressed="army.takeDragon && !army.solo"
      :disabled="!army.dragon.ok"
      @click="army.toggleDragon()"
    >
      <span aria-hidden="true">🐉</span>
      Emmener le dragon
      <span class="chip-tag">niv. {{ army.dragon.level }}</span>
    </button>
    <button
      v-if="army.soloChoice"
      type="button"
      class="chip"
      :aria-pressed="army.solo"
      :disabled="!army.soloChoice.ok"
      @click="army.toggleSolo()"
    >
      <span aria-hidden="true">🐉</span>
      Envoyer le dragon seul
      <span v-if="army.dragon.ok && army.soloChoice.reason" class="chip-tag">{{ army.soloChoice.reason }}</span>
    </button>
    <p v-if="army.dragon.reason" class="muted">{{ say(army.dragon.reason) }}.</p>
    <p v-else-if="army.solo" class="muted">
      Sans troupes ni héros, il vole tout droit, par-dessus les montagnes, {{ fasterPercent }} % plus vite qu’une armée. Il ne rapporte que
      {{ formatAmount(soloLoad(state)) }} ressources au plus. S’il tombe, il se repose
      {{ formatDuration(DRAGON_SOLO_REST_SECONDS * 1000) }} dans son aire. Pendant son absence, il ne défendra pas ta cité.
    </p>
    <p v-else-if="army.takeDragon" class="muted">Parti avec l’armée, il ne défendra pas ta cité.</p>
  </div>

  <template v-if="!army.solo">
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

    <p v-if="!army.gathering" class="muted">
      <strong>{{ temperName(state.race) }}</strong> : <template v-if="mix">{{ mix }}.</template>
      <template v-else>{{ TEMPERS[state.race].motto.toLowerCase() }}.</template>
    </p>

    <component :is="compact ? 'details' : 'div'" class="troops">
      <summary v-if="compact">Régler les troupes</summary>
      <div v-for="id in army.available" :key="id" class="pick">
        <label :for="`${formId}-${id}`">
          {{ getUnit(id).icon }} {{ say(getUnit(id).name) }} <span class="muted">(max {{ state.troops[id] }})</span>
        </label>
        <CountPicker
          :id="`${formId}-${id}`"
          :model-value="army.selection[id]"
          :max="state.troops[id]"
          :label="`${say(getUnit(id).name)} à envoyer`"
          @update:model-value="army.setCount(id, $event)"
        />
      </div>
    </component>

    <fieldset v-if="!army.gathering" class="hero-pick">
      <legend>De quoi soigner en route</legend>
      <ul class="chips">
        <li v-for="choice in kits" :key="choice.share">
          <button type="button" class="chip" :aria-pressed="army.kit === choice.share" @click="army.chooseKit(choice.share)">
            {{ choice.name }}
          </button>
        </li>
      </ul>
      <template v-if="army.kit > 0">
        <p class="muted">
          🩹 {{ formatAmount(army.supplies.bandages) }} bandages et 🍞 {{ formatAmount(army.supplies.rations) }} rations : arrêtée, ton
          armée pourra monter un campement et relever ses blessés. Ce qui reste au retour t’est rendu.
          <template v-if="army.kit > 1">
            Tant qu’elle portera ce surplus, elle rapportera {{ Math.round(style.burden * 100) }} % de butin et de récolte en moins.
          </template>
        </p>
        <p class="muted">
          <strong>{{ style.icon }} {{ style.name }}</strong> : {{ style.motto.toLowerCase() }}.
        </p>
        <CostList :cost="suppliesCost(army.supplies)" :reserves="state.resources" label="Coût des bandages et des provisions" />
      </template>
    </fieldset>
  </template>

  <slot />

  <p v-if="hungryOnArrival" class="warning">
    Tes réserves de nourriture seront vides à l’arrivée :
    {{ army.solo ? 'ton dragon affamé perdra' : 'tes troupes affamées perdront' }} {{ malusPercent }} % de
    {{ army.solo ? 'son' : 'leur' }} attaque.
  </p>
  <template v-if="!army.gathering && !army.solo && army.sentMana.length">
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

/* Dans la petite fenêtre, une vignette par héros : sa figurine au-dessus de son nom, trois par ligne. */
.figures {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.figures .chip {
  flex-direction: column;
  justify-content: center;
  gap: 0.1rem;
  width: 100%;
  height: 100%;
  padding: 0.3rem;
  border-radius: var(--radius);
}

.figures .chip-tag {
  font-size: 0.78rem;
}

.hero-figure {
  object-fit: contain;
}

/* Les réglettes se rangent comme les autres lignes du formulaire, sauf repliées dans la petite fenêtre. */
div.troops {
  display: contents;
}

.troops summary {
  min-height: var(--touch);
  align-content: center;
  color: var(--gilt);
  cursor: pointer;
}

.troops .pick + .pick {
  margin-top: 0.6rem;
}

div.troops .pick + .pick {
  margin-top: 0;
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
