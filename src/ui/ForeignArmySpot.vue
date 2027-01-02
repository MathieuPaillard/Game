<script lang="ts">
import type { RestCampMark } from './MapPicture'
import type { DragonNature, RaceId } from '../game/config'
import type { FightFx } from './melee'
/** L'armée d'un autre joueur, telle que la grande carte la montre (voir `foreigners`, dans WorldMap). */
export interface ForeignArmyMark {
  key: string
  x: number
  y: number
  /** Le peuple de ses soldats. */
  race: RaceId
  /** Un dragon parti seul, au lieu de soldats. */
  dragon: { nature: DragonNature; level: number } | null
  /** Son joueur, avec le sigle de sa guilde. */
  name: string
  /** Ce qu'elle fait. */
  icon: string
  label: string
  walking: boolean
  /** Son campement, quand elle se repose. */
  camp: RestCampMark | null
  /** Le chemin qu'on lui connaît part vers la gauche. */
  startsLeft: boolean
  /** Une armée de la guilde du joueur. */
  allied: boolean
  selected: boolean
  /** Elle se bat contre une de tes armées : sa vie, les coups qu'elle reçoit ; et la tienne est à sa gauche. */
  duel: { fight: FightFx; foeOnLeft: boolean } | null
}
</script>

<script setup lang="ts">
import { computed } from 'vue'
import DragonFigure from './DragonFigure.vue'
import { dragonSize, type DragonMove } from './dragonPictures'
import HealthBar from './HealthBar.vue'
import MapButton from './MapButton.vue'
import MapEmoji from './MapEmoji'
import MapFilm from './MapFilm.vue'
import MapPicture, { ARMY_GROUND, armyFilm, armyPicture, restCampFilm } from './MapPicture'
import { formatShort } from './format'
import { useHeading } from './heading'
import type { Lod } from './maps'
import type { Selection } from './world'

// L'armée d'un autre joueur, qui passe : la toucher dit à qui elle est. Les soldats de son peuple, un peu plus petits que les
// tiens, sur un sol bleu (vert pour ta guilde) au lieu de l'or, avec le nom de leur joueur au lieu de leur nombre.
const props = defineProps<{ army: ForeignArmyMark; lod: Lod }>()
const emit = defineEmits<{ select: [selection: Selection] }>()

const SIZE = 125
const FEET = 26
const { leftward, away } = useHeading(() => props.army, props.army.startsLeft)
// Ses combats contre des monstres se jouent dans la partie de son joueur : on n'en voit pas les coups, elle se tient donc
// sur place. Contre une de tes armées, on les voit.
const fight = computed(() => props.army.duel?.fight ?? null)
const move = computed(() => (fight.value ? 'attack' : !props.army.walking ? 'idle' : away.value ? 'walkBack' : 'walk'))
const film = computed(() => (props.lod === 'near' ? armyFilm(props.army.race, move.value) : null))
/** Le côté de son campement de repos, à l'échelle de ses soldats. */
const CAMP_SIZE = 192
const camp = computed(() => props.army.camp && restCampFilm(props.army.camp))
/** Un peu plus petit que le tien, comme les soldats ; en vol quand il se déplace. */
const dragonSide = computed(() => (props.army.dragon ? Math.round(dragonSize(props.army.dragon.level) * (SIZE / 150)) : 0))
const lift = computed(() => (props.army.dragon ? Math.round(dragonSide.value * 0.5) - 42 : 0))
const dragonMove = computed<DragonMove>(() => {
  if (fight.value) return fight.value.round ? (fight.value.dragon ?? 'idle') : 'idle'
  return !props.army.walking ? 'idle' : away.value ? 'walkBack' : 'walk'
})
const mirrored = computed(() => (props.army.duel ? props.army.duel.foeOnLeft : leftward.value))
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
        <MapEmoji class="emoji" :icon="army.dragon ? '🐉' : army.icon" :size="26" />
      </template>
      <template v-else>
        <ellipse rx="52" ry="23" cy="20" class="foreign-base" />
        <ellipse rx="56" ry="26" cy="20" class="spot-ring" />
        <ellipse rx="40" ry="48" cy="-18" fill="transparent" />
        <template v-if="army.dragon">
          <ellipse rx="60" :ry="50 + lift / 2" :cy="-20 - lift / 2" fill="transparent" />
          <g :transform="`translate(0 ${army.walking && !fight ? -14 : 20})`">
            <DragonFigure
              v-bind="army.dragon"
              :move="dragonMove"
              :size="dragonSide"
              :mirrored="mirrored"
              :near="lod === 'near'"
              :round="fight?.round"
            />
          </g>
        </template>
        <g v-else-if="camp" pointer-events="none">
          <MapFilm
            :film="camp.film"
            :size="CAMP_SIZE"
            :x="-CAMP_SIZE / 2"
            :y="17 - CAMP_SIZE * (camp.film.ground ?? 0.5)"
            :frame="camp.frame"
            :still="lod !== 'near'"
          />
        </g>
        <g v-else class="walker" :class="{ walking: army.walking && !film }" pointer-events="none">
          <g :transform="mirrored ? 'scale(-1 1)' : undefined">
            <MapFilm
              v-if="film"
              :key="`${move}-${fight?.round ?? 0}`"
              :film="film"
              :size="SIZE * (film.scale ?? 1)"
              :x="(-SIZE * (film.scale ?? 1)) / 2"
              :y="FEET - SIZE * (film.scale ?? 1) * (film.ground ?? ARMY_GROUND)"
              :once="move === 'attack' ? 'back' : undefined"
              :still="move === 'attack' && !fight?.round"
            />
            <MapPicture v-else :picture="armyPicture(army.race)" :size="SIZE" :y="FEET" />
          </g>
        </g>
        <g :transform="camp ? 'translate(-82 28)' : 'translate(-48 20)'">
          <circle r="15" class="badge foreign-badge" />
          <MapEmoji class="emoji" :icon="army.icon" :size="18" />
        </g>
        <text class="map-label foreign-name" :y="camp ? -114 : -78 - lift">{{ army.name }}</text>
        <g v-if="fight" :transform="`translate(0 ${-48 - lift})`">
          <HealthBar :ratio="fight.ratio" foe :y="-56" />
          <text
            v-if="fight.taken > 0"
            :key="`foreign-taken-${fight.round}`"
            class="float-damage"
            :class="{ crit: fight.crits > 0 }"
            y="-72"
          >
            {{ fight.crits > 0 ? '💥 ' : '' }}−{{ formatShort(fight.taken) }}
          </text>
          <MapEmoji v-if="fight.burned" :key="`foreign-burst-${fight.round}`" class="emoji flame-burst" icon="🔥" :size="46" :y="20" />
        </g>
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
