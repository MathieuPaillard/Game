<script setup lang="ts">
import { computed, ref, useSlots } from 'vue'
import type { BuildingDef } from '../game/config'
import { checkUpgrade, maxLevelOf, type ConditionId, type GameState } from '../game/rules'
import BuildingCard from './BuildingCard.vue'
import ConditionCard from './ConditionCard.vue'
import { useSpeech } from './speech'

const say = useSpeech()

// Le panneau d'un bâtiment : sa fonction d'abord (entraîner, rechercher, lancer un sort…), puis son amélioration,
// dans deux onglets. Le coût et le bouton de l'action principale restent collés en bas du panneau.
// `task` nomme l'onglet de sa fonction (le contenu vient de l'emplacement) ; `taskAtZero` le montre même avant
// que le bâtiment soit construit (les Remparts disent les raids qui viennent, l'Aire où trouver l'œuf).
// `upgradeFirst` l'ouvre sur son amélioration : c'est elle que demande l'objectif.
const props = defineProps<{
  building: BuildingDef
  state: GameState
  now: number
  task?: string
  taskAtZero?: boolean
  upgradeFirst?: boolean
}>()
const emit = defineEmits<{ upgrade: []; repair: [target: ConditionId | 'all'] }>()
const slots = useSlots()

const level = computed(() => props.state.levels[props.building.id])
const maxed = computed(() => level.value >= maxLevelOf(props.building))
const hasTask = computed(() => Boolean(props.task && slots.default && (level.value > 0 || props.taskAtZero)))
/** Un bâtiment construit ouvre d'abord sa fonction ; un bâtiment à construire, son chantier. */
const tab = ref<'task' | 'upgrade'>(hasTask.value && level.value > 0 && !props.upgradeFirst ? 'task' : 'upgrade')
const canUpgrade = computed(() => checkUpgrade(props.state, props.building.id).ok)
</script>

<template>
  <div class="building-panel">
    <!-- Son état, et sa réparation ; au Château et aux Remparts, celle de toute la cité -->
    <ConditionCard
      v-if="level > 0"
      :id="building.id"
      :state="state"
      :now="now"
      :all="building.id === 'castle' || building.id === 'walls'"
      @repair="(target) => emit('repair', target)"
    />
    <div v-if="hasTask" class="tabs" role="tablist" :aria-label="say(building.name)">
      <button
        id="tab-task"
        type="button"
        class="tab"
        role="tab"
        aria-controls="tabpanel-task"
        :aria-selected="tab === 'task'"
        @click="tab = 'task'"
      >
        {{ task }}
      </button>
      <button
        id="tab-upgrade"
        type="button"
        class="tab"
        role="tab"
        aria-controls="tabpanel-upgrade"
        :aria-selected="tab === 'upgrade'"
        @click="tab = 'upgrade'"
      >
        <template v-if="level === 0">Construire</template>
        <template v-else-if="maxed">Niveau maximum</template>
        <template v-else>Améliorer → niv. {{ level + 1 }}</template>
        <span v-if="canUpgrade" class="tab-dot"><span class="sr-only">(possible)</span></span>
      </button>
    </div>
    <div v-if="hasTask && tab === 'task'" id="tabpanel-task" class="tab-panel" role="tabpanel" aria-labelledby="tab-task">
      <slot />
    </div>
    <BuildingCard
      v-else
      id="tabpanel-upgrade"
      :role="hasTask ? 'tabpanel' : undefined"
      :aria-labelledby="hasTask ? 'tab-upgrade' : undefined"
      :building="building"
      :state="state"
      :now="now"
      @upgrade="emit('upgrade')"
    />
  </div>
</template>

<style scoped>
/* Le panneau remplit la hauteur : la barre d'action se pose en bas, et y reste quand il défile. */
.building-panel,
.tab-panel {
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.building-panel > :deep(.plaque),
.tab-panel > :deep(section) {
  flex: 1 0 auto;
}

/* Les onglets remontent contre ce qui les précède : l'état du bâtiment garde sa distance. */
.building-panel > .condition {
  margin-bottom: 0.9rem;
}

/* La fiche du bâtiment, ou celle de sa fonction, est le panneau lui-même : pas de cadre autour (sa barre d'action
   touche les bords). */
.building-panel > :deep(.plaque),
.tab-panel > :deep(.plaque) {
  padding: 0;
  background: none;
  border: 0;
}
</style>
