<script lang="ts">
import type { DragonNature, HeroDef, RaceId } from '../game/config'
import type { FieldArmy } from '../game/rules'
import type { RestCampMark } from './MapPicture'
import type { FightFx } from './melee'

/** Une de tes armées, telle que la grande carte la montre (voir `armies`, dans WorldMap). */
export interface ArmyMark {
  key: number
  x: number
  y: number
  /** Ce qu'elle fait. */
  icon: string
  hero: HeroDef | null
  /** Ses troupes. */
  size: number
  selected: boolean
  /** On la tire du doigt vers sa destination. */
  dragged: boolean
  /** Le peuple de ses soldats. */
  race: RaceId
  status: FieldArmy['status']
  /** En chemin (et pas arrivée à sa garnison). */
  walking: boolean
  fight: FightFx | null
  /** Attaquée d'au moins trois côtés : son attaque baisse. */
  surrounded: boolean
  /** Le dragon qui l'accompagne. */
  dragon: { nature: DragonNature; level: number } | null
  /** Le dragon est parti seul : aucune troupe autour de lui. */
  solo: boolean
  hasKey: boolean
  /** Au combat, son adversaire est à sa gauche ; null sans adversaire. */
  foeOnLeft: boolean | null
  /** Elle accourt dans une bataille où d'autres se battent déjà, ou fuit. */
  hurry: boolean
  /** Ce qui vient de lui arriver, quelques instants (voir armyFates.ts). */
  mood: 'born' | 'won' | 'fled' | null
  /** Son campement, quand elle se repose. */
  camp: RestCampMark | null
}
</script>

<script setup lang="ts">
import { computed } from 'vue'
import DragonFigure from './DragonFigure.vue'
import { dragonAge, dragonSize, type DragonMove } from './dragonPictures'
import HealthBar from './HealthBar.vue'
import MapButton from './MapButton.vue'
import MapEmoji from './MapEmoji'
import MapFilm from './MapFilm.vue'
import MapPicture, { ARMY_GROUND, armyFilm, armyPicture, restCampFilm } from './MapPicture'
import MapPuff from './MapPuff.vue'
import { formatShort } from './format'
import { useHeading } from './heading'
import type { Lod } from './maps'
import type { Selection } from './world'

// Une de tes armées sur la grande carte : la toucher la choisit ; on peut aussi la tirer du doigt jusqu'à sa destination
// (`grab`, quand le doigt se pose). Pendant une mêlée, sa vie et ce qui lui arrive à chaque manche.
const props = defineProps<{ army: ArmyMark; lod: Lod }>()
const emit = defineEmits<{ select: [selection: Selection]; grab: [event: PointerEvent] }>()

/** Le côté de son image, en unités de la carte, et où les soldats touchent le sol. */
const SIZE = 150
const FEET = 30
const { leftward, away } = useHeading(() => props.army)
/** De près, elle marche vraiment ; de plus loin, son image avance d'un pas balancé. */
const move = computed(() => {
  const { fight, mood, walking } = props.army
  if (fight) return 'attack'
  if (mood === 'won') return 'victory'
  return !walking ? 'idle' : away.value ? 'walkBack' : 'walk'
})
const film = computed(() => (props.lod === 'near' ? armyFilm(props.army.race, move.value) : null))
const filmSize = computed(() => SIZE * (film.value?.scale ?? 1))
/** Au combat, elle fait face à son adversaire ; en marche, à son chemin. */
const mirrored = computed(() => (props.army.fight ? props.army.foeOnLeft : props.army.walking && leftward.value))
/** Le côté de son campement de repos. */
const CAMP_SIZE = 230
const camp = computed(() => props.army.camp && restCampFilm(props.army.camp))
/** Le dragon, derrière elle : en route, il marche ou vole ; au combat, il mord ou crache ; et il fête la victoire avec elle. */
const dragonMove = computed<DragonMove>(() => {
  const { fight } = props.army
  if (fight) return fight.round ? (fight.dragon ?? 'idle') : 'idle'
  return move.value === 'attack' ? 'idle' : move.value
})
/** Parti seul, il prend toute la place ; sa vie et les coups reçus s'affichent au-dessus de lui. */
const alone = computed(() => props.army.solo && props.army.dragon !== null)
const lift = computed(() => (alone.value ? Math.round(dragonSize(props.army.dragon!.level) * 0.5) - 50 : 0))
/** En marche, ceux qui volent passent au-dessus des soldats. */
const dragonHeight = computed(() => (props.army.dragon && props.army.walking && dragonAge(props.army.dragon.level) >= 3 ? 40 : 0))
/** Plus il est grand, plus il se tient à l'écart : la bannière ne lui cache pas la tête. */
const dragonAside = computed(() => 20 + 0.27 * dragonSize(props.army.dragon?.level ?? 1))
const label = computed(() => {
  const { size, hero, dragon, solo, surrounded } = props.army
  if (solo) return `Ton dragon, seul${surrounded ? ', encerclé' : ''}`
  return `Ton armée de ${size} troupes${hero ? `, menée par ${hero.name}` : ''}${dragon ? ', avec le dragon' : ''}${surrounded ? ', encerclée' : ''}`
})
const running = computed(() => props.army.walking && props.army.hurry && !props.army.fight)
</script>

<template>
  <MapButton
    class="mover spot army"
    :class="{ selected: army.selected, dragged: army.dragged, surrounded: army.surrounded }"
    :style="{ transform: `translate(${army.x}px, ${army.y}px)` }"
    :aria-label="label"
    :aria-pressed="army.selected"
    :data-army="army.key"
    @pointerdown="emit('grab', $event)"
    @press="emit('select', { kind: 'army', id: army.key })"
  >
    <g class="far-scale steady">
      <ellipse rx="62" ry="27" cy="24" class="army-base" />
      <ellipse rx="66" ry="30" cy="24" class="spot-ring army-ring" />
      <!-- Ce qu'on touche : les soldats et leur bannière, pas tout le carré de l'image -->
      <ellipse v-if="alone" rx="70" :ry="60 + lift / 2" :cy="-26 - lift / 2" fill="transparent" />
      <ellipse v-else rx="46" ry="58" cy="-22" fill="transparent" />
      <MapPuff v-if="army.mood === 'born'" />
      <g
        v-if="army.dragon"
        :transform="
          alone ? `translate(0 ${24 - dragonHeight})` : `translate(${mirrored ? dragonAside : -dragonAside} ${-4 - dragonHeight})`
        "
      >
        <DragonFigure
          v-bind="army.dragon"
          :move="dragonMove"
          :size="dragonSize(army.dragon.level)"
          :mirrored="mirrored ?? false"
          :near="lod === 'near'"
          :round="army.fight?.round"
        />
      </g>
      <g v-if="camp" pointer-events="none">
        <MapFilm
          :film="camp.film"
          :size="CAMP_SIZE"
          :x="-CAMP_SIZE / 2"
          :y="20 - CAMP_SIZE * (camp.film.ground ?? 0.5)"
          :frame="camp.frame"
          :still="lod !== 'near'"
        />
      </g>
      <g v-else-if="!alone" class="walker" :class="{ walking: army.walking && !film, born: army.mood === 'born' }">
        <g :key="`army-hit-${army.fight?.round ?? 0}`" :class="{ hit: (army.fight?.round ?? 0) > 0 }">
          <g pointer-events="none" :transform="film && mirrored ? 'scale(-1 1)' : undefined">
            <!-- En pleine course, elle se penche et soulève la poussière -->
            <g v-if="running && film" class="dust" aria-hidden="true">
              <circle cx="-52" cy="26" r="9" />
              <circle cx="-42" cy="32" r="11" />
              <circle cx="-62" cy="33" r="8" />
            </g>
            <g :class="{ lean: running && film }">
              <MapFilm
                v-if="film"
                :key="`${move}-${army.fight?.round ?? 0}`"
                :film="film"
                :size="filmSize"
                :x="-filmSize / 2"
                :y="FEET - filmSize * (film.ground ?? ARMY_GROUND)"
                :pace="running ? 0.65 : 1"
                :once="move === 'attack' ? 'back' : undefined"
                :still="move === 'attack' && !army.fight?.round"
              />
              <MapPicture v-else :picture="armyPicture(army.race)" :size="SIZE" :y="FEET" />
            </g>
          </g>
        </g>
      </g>
      <g :transform="camp ? 'translate(-98 34)' : 'translate(-58 24)'">
        <circle r="16" class="badge" />
        <MapEmoji class="emoji" :class="{ swing: army.status === 'gathering' }" :icon="army.icon" :size="19" />
      </g>
      <g v-if="army.hero" transform="translate(54 -26)">
        <circle r="17" class="badge" />
        <MapEmoji class="emoji" :icon="army.hero.icon" :size="20" />
      </g>
      <g v-if="army.hasKey" transform="translate(58 24)">
        <circle r="15" class="badge key-badge" />
        <MapEmoji class="emoji" icon="🗝️" :size="18" />
      </g>
      <text v-if="!army.solo" class="map-label" :y="camp ? -136 : -94">{{ army.size }}</text>
      <g v-if="army.fight" :transform="`translate(0 ${-48 - lift})`">
        <HealthBar :ratio="army.fight.ratio" :y="-74" />
        <text
          v-if="army.fight.taken > 0"
          :key="`army-taken-${army.fight.round}`"
          class="float-damage ally"
          :class="{ crit: army.fight.crits > 0 }"
          y="-90"
        >
          {{ army.fight.crits > 0 ? '💥 ' : '' }}−{{ formatShort(army.fight.taken) }}
        </text>
        <text v-if="army.fight.healed > 0" :key="`army-healed-${army.fight.round}`" class="float-damage heal" y="-114">
          +{{ formatShort(army.fight.healed) }}
        </text>
        <g v-if="army.fight.healed > 0" :key="`army-crosses-${army.fight.round}`" class="heal-rise">
          <text class="cross" x="-20" y="-6">✚</text>
          <text class="cross" x="14" y="-14">✚</text>
          <text class="cross" x="2" y="8">✚</text>
        </g>
        <text v-if="army.fight.dodged > 0" :key="`army-dodged-${army.fight.round}`" class="float-tag dodge" x="-54" y="-58">
          💨 ×{{ army.fight.dodged }}
        </text>
        <text v-if="army.fight.poisoned > 0" :key="`army-poison-${army.fight.round}`" class="float-tag poison" x="54" y="-58">
          ☠️ −{{ formatShort(army.fight.poisoned) }}
        </text>
        <text v-if="army.fight.heroFell" :key="`army-hero-fell-${army.fight.round}`" class="float-tag hurt" x="30" y="-50"> 🤕 </text>
        <!-- La compétence de son héros : une bannière qui se déploie -->
        <g v-if="army.fight.skill" transform="translate(0 -142)">
          <g :key="`army-skill-${army.fight.round}`" class="skill-banner">
            <rect x="-110" y="-17" width="220" height="34" rx="17" class="skill-ribbon" />
            <text class="skill-text">{{ army.fight.skill.icon }} {{ army.fight.skill.name }} !</text>
          </g>
        </g>
        <text v-if="army.fight.fled" :key="`army-fled-${army.fight.round}`" class="float-tag fled" y="-170"> 🏳️ Ils fuient ! </text>
        <!-- Ses lanceurs de sorts viennent de lancer leurs sorts -->
        <MapEmoji
          v-if="army.fight.spells"
          :key="`army-spells-${army.fight.round}`"
          class="emoji spell-burst"
          icon="✨"
          :size="24"
          :x="-36"
          :y="-30"
        />
      </g>
    </g>
  </MapButton>
</template>

<style scoped>
.army {
  cursor: grab;
}

.army.dragged {
  cursor: grabbing;
}

.army-base {
  fill: var(--gilt);
  stroke: var(--gilt-deep);
  stroke-width: 3;
  opacity: 0.45;
}

.army-ring {
  stroke-width: 6;
}

/* Une armée encerclée (attaquée d'au moins trois côtés) : son anneau rougit, et bat comme une alarme. */
.army.surrounded .army-ring {
  stroke: var(--ember);
  stroke-width: 8;
  animation: alarm 1.2s steps(2, jump-none) infinite alternate;
}
</style>
