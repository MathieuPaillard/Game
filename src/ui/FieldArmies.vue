<script setup lang="ts">
// Les armées déjà dehors, à envoyer d'un geste là où va la fiche : une étiquette chacune (ce qu'elle fait, son héros, ses
// troupes). Le parent dit lesquelles il propose, et lesquelles ne peuvent pas y aller (`allowed`).
import { computed } from 'vue'
import { armySize, getHeroDef, type FieldArmy, type GameState } from '../game/rules'
import { STATUS_ICONS, armyStatusText } from './world'

const props = defineProps<{
  state: GameState
  armies: FieldArmy[]
  /** L'identifiant du titre, unique dans la page. */
  titleId: string
  allowed?: (army: number) => boolean
}>()
const emit = defineEmits<{ send: [army: number] }>()

const chips = computed(() =>
  props.armies.map((army) => ({
    id: army.id,
    icon: army.post ? '🛡️' : STATUS_ICONS[army.status],
    hero: army.hero === null ? null : getHeroDef(army.hero).icon,
    size: armySize(army.troops),
    status: armyStatusText(props.state, army),
    ok: props.allowed?.(army.id) ?? true,
  })),
)
</script>

<template>
  <section v-if="chips.length" class="field-armies" :aria-labelledby="titleId">
    <h3 :id="titleId" class="sub-title">Envoyer une armée déjà dehors</h3>
    <ul class="chips">
      <li v-for="army in chips" :key="army.id">
        <button type="button" class="chip" :disabled="!army.ok" @click="emit('send', army.id)">
          <span aria-hidden="true">{{ army.icon }}</span>
          <span v-if="army.hero" aria-hidden="true">{{ army.hero }}</span>
          {{ army.size }}
          <span class="chip-tag">{{ army.status }}</span>
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.sub-title {
  font: 700 1rem/1.2 var(--font-body);
}

.field-armies {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--seam);
}
</style>
