<script lang="ts">
import type { RaceId } from '../game/config'
import type { Target } from '../game/rules'

/** La cité, comme cible d'un ordre : y rentrer. */
export const CITY_TARGET: Target = { type: 'city' }
</script>

<script setup lang="ts">
import HealthBar from './HealthBar.vue'
import MapButton from './MapButton.vue'
import MapEmoji from './MapEmoji'
import MapPicture, { castlePicture } from './MapPicture'
import { formatShort } from './format'
import type { Point } from './maps'
import type { FightFx } from './melee'
import type { Selection } from './world'

// Sa cité, sur la grande carte : la toucher y fait entrer, ou y fait rentrer l'armée choisie. Pendant un siège, la vie
// de ses défenseurs et les coups qu'ils reçoivent. On peut aussi en tirer une nouvelle armée, du doigt jusqu'à sa
// destination (`grab`, quand le doigt se pose).
defineProps<{
  place: Point
  name: string
  race: RaceId
  /** L'armée choisie a ordre d'y rentrer. */
  ordered: boolean
  /** Une armée est choisie : toucher la cité l'y fait rentrer. */
  armySelected: boolean
  /** Pendant un siège, ce qui anime ses défenseurs. */
  fight: FightFx | null
}>()
const emit = defineEmits<{ select: [selection: Selection]; grab: [event: PointerEvent] }>()
</script>

<template>
  <MapButton
    class="spot city"
    :class="{ selected: ordered }"
    :transform="`translate(${place.x} ${place.y})`"
    :aria-label="armySelected ? `${name} : y faire rentrer ce que tu as choisi` : `${name} : entrer dans la cité`"
    :data-target="JSON.stringify(CITY_TARGET)"
    @pointerdown="emit('grab', $event)"
    @press="emit('select', { kind: 'target', target: CITY_TARGET })"
  >
    <g class="far-scale steady">
      <ellipse class="spot-ring" rx="96" ry="40" cy="46" />
      <g :key="`city-${fight?.round ?? 0}`" :class="{ hit: (fight?.round ?? 0) > 0 }">
        <MapPicture :picture="castlePicture(race)" :size="165" :y="31" />
      </g>
      <text class="map-label" y="100">{{ name }}</text>
      <template v-if="fight">
        <HealthBar :ratio="fight.ratio" :y="-78" :width="96" />
        <text v-if="fight.taken > 0" :key="`city-taken-${fight.round}`" class="float-damage ally" y="-96">
          −{{ formatShort(fight.taken) }}
        </text>
        <text v-if="fight.healed > 0" :key="`city-healed-${fight.round}`" class="float-damage heal" y="-120">
          +{{ formatShort(fight.healed) }}
        </text>
        <MapEmoji
          v-if="fight.spells"
          :key="`city-spells-${fight.round}`"
          class="emoji spell-burst"
          icon="✨"
          :size="32"
          :x="-70"
          :y="-40"
        />
      </template>
    </g>
  </MapButton>
</template>
