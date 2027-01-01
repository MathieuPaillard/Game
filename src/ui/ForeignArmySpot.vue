<script lang="ts">
/** L'armée d'un autre joueur, telle que la grande carte la montre (voir `foreigners`, dans WorldMap). */
export interface ForeignArmyMark {
  key: string
  x: number
  y: number
  /** Son joueur, avec le sigle de sa guilde. */
  name: string
  /** Ce qu'elle fait. */
  icon: string
  label: string
  walking: boolean
  /** Le chemin qu'on lui connaît part vers la gauche. */
  startsLeft: boolean
  /** Une armée de la guilde du joueur. */
  allied: boolean
  selected: boolean
}
</script>

<script setup lang="ts">
import { computed } from 'vue'
import MapButton from './MapButton.vue'
import MapEmoji from './MapEmoji'
import MapFilm from './MapFilm.vue'
import MapPicture, { ARMY, ARMY_FILMS } from './MapPicture'
import { useHeading } from './heading'
import type { Lod } from './maps'
import type { Selection } from './world'

// L'armée d'un autre joueur, qui passe : la toucher dit à qui elle est. Les mêmes soldats que les tiens, un peu plus
// petits, sur un sol bleu (vert pour ta guilde) au lieu de l'or, avec le nom de leur joueur au lieu de leur nombre.
const props = defineProps<{ army: ForeignArmyMark; lod: Lod }>()
const emit = defineEmits<{ select: [selection: Selection] }>()

const SIZE = 125
const FEET = 26
const { leftward, away } = useHeading(() => props.army, props.army.startsLeft)
// Ses combats se jouent dans la partie de son joueur : on n'en voit pas les coups, elle se tient donc sur place.
const film = computed(() => (props.lod === 'near' ? ARMY_FILMS[!props.army.walking ? 'idle' : away.value ? 'walkBack' : 'walk'] : null))
</script>

<template>
  <MapButton
    class="mover spot foreign"
    :class="{ selected: army.selected, allied: army.allied }"
    :style="{ transform: `translate(${army.x}px, ${army.y}px)` }"
    :aria-label="army.label"
    :aria-pressed="army.selected"
    @press="emit('select', { kind: 'foreign', id: army.key })"
  >
    <g class="far-scale steady">
      <!-- De très loin, un fanion suffit -->
      <template v-if="lod === 'far'">
        <circle r="26" class="foreign-dot" />
        <MapEmoji class="emoji" :icon="army.icon" :size="26" />
      </template>
      <template v-else>
        <ellipse rx="52" ry="23" cy="20" class="foreign-base" />
        <ellipse rx="56" ry="26" cy="20" class="spot-ring" />
        <ellipse rx="40" ry="48" cy="-18" fill="transparent" />
        <g class="walker" :class="{ walking: army.walking && !film }" pointer-events="none">
          <g :transform="leftward ? 'scale(-1 1)' : undefined">
            <MapFilm
              v-if="film"
              :film="film"
              :size="SIZE * (film.scale ?? 1)"
              :x="(-SIZE * (film.scale ?? 1)) / 2"
              :y="FEET - SIZE * (film.scale ?? 1) * (film.ground ?? ARMY.ground)"
            />
            <MapPicture v-else :picture="ARMY" :size="SIZE" :y="FEET" />
          </g>
        </g>
        <g transform="translate(-48 20)">
          <circle r="15" class="badge foreign-badge" />
          <MapEmoji class="emoji" :icon="army.icon" :size="18" />
        </g>
        <text class="map-label foreign-name" y="-78">{{ army.name }}</text>
      </template>
    </g>
  </MapButton>
</template>

<style scoped>
/* Les mêmes couleurs que les cités des autres joueurs : bleu, et vert pour ta guilde. */
.foreign {
  --side: #9ec0e6;
  --ground: #3f5f95;
}

.foreign.allied {
  --side: var(--heal);
  --ground: #3c7a50;
}

.foreign-base {
  fill: var(--ground);
  stroke: var(--side);
  stroke-width: 3;
  opacity: 0.6;
}

.foreign-dot {
  fill: var(--ground);
  stroke: var(--side);
  stroke-width: 4;
}

.foreign-badge {
  stroke: var(--side);
}

.foreign-name {
  fill: var(--side);
}
</style>
