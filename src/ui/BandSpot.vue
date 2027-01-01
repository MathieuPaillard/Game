<script lang="ts">
import type { MonsterId } from '../game/config'
import type { Target } from '../game/rules'
import type { FightFx } from './melee'

/**
 * Une bande de monstres (en patrouille, un chef du grand campement, ou un raid), telle que la grande carte la montre
 * (voir `bands`, dans WorldMap) : ce que dessine BandSpot, et ce que dessine la carte autour d'elle (son cercle, sa ronde).
 */
export interface BandMark {
  key: string
  target: Target
  x: number
  y: number
  raid: boolean
  /** Un chef du grand campement garde sa place : pas de ronde, mais un insigne (`chief`). */
  still: boolean
  chief: string | null
  /** L'insigne de l'invasion d'un envahisseur. */
  invader: string | null
  /** Sa ronde (les points d'un polygone), vide pour un chef ou un raid. */
  loop: string
  /** Son cercle : sa vue pour une patrouille, sa zone d'aggro pour un chef ou un raid. */
  radius: number
  name: string
  /** Sous son nom : l'état d'un raid, ou sa poursuite. */
  sublabel: string | null
  /** Ce qu'en entend un lecteur d'écran. */
  label: string
  /** Le niveau que voit le joueur. */
  level: number
  /** Les monstres qui la montrent, trois au plus, le premier en tête. */
  group: MonsterId[]
  /** Elle guette le chemin choisi. */
  danger: boolean
  selected: boolean
  fight: FightFx | null
  /** Elle poursuit une de tes armées. */
  hunting: boolean
  /** Elle court aider les siens contre une de tes armées. */
  helping: boolean
  /** Au grand campement, son cercle n'a pas de bord (ils se chevauchent tous). */
  faint: boolean
  walking: boolean
  hurry: boolean
}
</script>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import HealthBar from './HealthBar.vue'
import MapButton from './MapButton.vue'
import MapEmoji from './MapEmoji'
import MonsterFigure from './MonsterFigure.vue'
import { bandFigures, MONSTER_FILMS } from './monsterPictures'
import { formatShort } from './format'
import type { Lod } from './maps'
import type { Selection } from './world'

// Une bande sur la grande carte : son niveau, ses insignes, et pendant une mêlée, sa vie et les coups qu'elle reçoit.
// La toucher ouvre sa fiche (ou l'envoie attaquer par l'armée choisie).
const props = defineProps<{ band: BandMark; lod: Lod }>()
const emit = defineEmits<{ select: [selection: Selection] }>()

/** Où ses pieds touchent le socle. */
const FEET = 24
const figures = computed(() => bandFigures(props.band.group))
/** De près, une bande dont tous les monstres ont leur film marche vraiment ; les autres avancent d'un pas balancé. */
const animated = computed(() => props.lod === 'near' && figures.value.every((f) => MONSTER_FILMS[f.id]))
/** Où elle va, d'après son dernier bout de chemin : elle se tourne à gauche ou à droite, de face ou de dos. */
const leftward = ref(Math.round(props.band.x) % 2 === 0) // immobile, une bande sur deux regarde à gauche
const away = ref(false)
let turnedAt = { x: props.band.x, y: props.band.y }
watch(
  () => [props.band.x, props.band.y],
  ([x, y]) => {
    const dx = x - turnedAt.x
    const dy = y - turnedAt.y
    if (Math.hypot(dx, dy) < 4) return
    // Presque à l'horizontale ou à la verticale, elle garde l'autre moitié de sa direction, pour ne pas hésiter.
    if (Math.abs(dx) > 1) leftward.value = dx < 0
    if (Math.abs(dy) > 1) away.value = dy < 0
    turnedAt = { x, y }
  },
)
/** Un gros monstre dépasse : sa vie et ses insignes montent, et s'écartent, avec lui. */
const rise = computed(() => Math.min(0, ...figures.value.map((f) => FEET + f.y - f.size * f.picture.ground + 40)))
const spread = computed(() => Math.max(0, ...figures.value.map((f) => Math.abs(f.x) + f.size * 0.32 - 26)))
</script>

<template>
  <MapButton
    class="mover spot band"
    :class="{ selected: band.selected, raid: band.raid }"
    :style="{ transform: `translate(${band.x}px, ${band.y}px)` }"
    :aria-label="band.label"
    :aria-pressed="band.selected"
    :data-target="JSON.stringify(band.target)"
    @press="emit('select', { kind: 'target', target: band.target })"
  >
    <!-- De loin, un raid (et tout ce qu'on voit encore de très loin) garde sa taille à l'écran -->
    <g :class="{ 'far-scale steady': band.raid || lod === 'far' }">
      <ellipse class="spot-base band-base" rx="34" ry="13" cy="20" />
      <ellipse class="spot-ring" rx="44" ry="19" cy="20" />
      <g class="walker" :class="{ walking: band.walking && !animated, hurry: band.hurry }">
        <g :key="`band-hit-${band.fight?.round ?? 0}`" :class="{ hit: (band.fight?.round ?? 0) > 0 }">
          <g :transform="animated && leftward ? 'scale(-1 1)' : undefined">
            <MonsterFigure
              v-for="(f, i) in figures"
              :key="i"
              :figure="f"
              :y="FEET"
              :animated="animated"
              :walking="band.walking"
              :back="away"
              :hurry="band.hurry"
              :rank="i"
            />
          </g>
          <MapEmoji v-if="!figures.length" class="emoji" icon="❔" :size="44" />
        </g>
      </g>
      <g :transform="`translate(${26 + spread} ${rise - 22})`">
        <circle r="14" class="badge level" />
        <text class="badge-text">{{ band.level }}</text>
      </g>
      <g v-if="band.chief" :transform="`translate(${-28 - spread} ${rise - 22})`">
        <circle r="15" class="badge key-badge" />
        <MapEmoji class="emoji" :icon="band.chief" :size="18" />
      </g>
      <!-- Un envahisseur : l'insigne de son invasion -->
      <g v-if="band.invader" :transform="`translate(${30 + spread} 24)`">
        <circle r="15" class="badge invader-badge" />
        <MapEmoji class="emoji" :icon="band.invader" :size="18" />
      </g>
      <!-- Elle a repéré une de tes armées -->
      <g v-if="band.hunting" :transform="`translate(${-28 - spread} ${rise - 22})`" class="alert-badge">
        <circle r="14" class="badge hunt-badge" />
        <MapEmoji v-if="band.helping" class="emoji" icon="📯" :size="18" />
        <text v-else class="badge-text">!</text>
      </g>
      <!-- D'assez loin, plus de noms : on ne les lirait plus -->
      <template v-if="lod !== 'mid'">
        <text class="map-label" y="50">{{ band.name }}</text>
        <text v-if="band.sublabel" class="map-sublabel raid-state" y="72">{{ band.sublabel }}</text>
      </template>
      <g v-if="band.fight" :transform="`translate(0 ${rise})`">
        <HealthBar :ratio="band.fight.ratio" :y="-54" foe />
        <text
          v-if="band.fight.taken > 0"
          :key="`band-dealt-${band.fight.round}`"
          class="float-damage foe"
          :class="{ crit: band.fight.crits > 0 }"
          y="-70"
        >
          {{ band.fight.crits > 0 ? '💥 ' : '' }}−{{ formatShort(band.fight.taken) }}
        </text>
        <text v-if="band.fight.dodged > 0" :key="`band-dodged-${band.fight.round}`" class="float-tag dodge" x="46" y="-40">
          💨 ×{{ band.fight.dodged }}
        </text>
        <text v-if="band.fight.regen > 0" :key="`band-regen-${band.fight.round}`" class="float-damage regen" y="-94">
          ♻️ +{{ formatShort(band.fight.regen) }}
        </text>
        <!-- Étourdie par la compétence d'un héros : elle ne frappe pas de la manche -->
        <g v-if="band.fight.stunned" :key="`band-stun-${band.fight.round}`" class="stun" transform="translate(0 -34)">
          <MapEmoji class="emoji" icon="💫" :size="24" />
        </g>
        <!-- Le cône de flammes du dragon l'a touchée ; un dragon de Givre l'affaiblit pour la manche suivante -->
        <MapEmoji v-if="band.fight.burned" :key="`band-burned-${band.fight.round}`" class="emoji flame-burst" icon="🔥" :size="46" />
        <MapEmoji v-if="band.fight.chilled" class="emoji" icon="❄️" :size="20" :x="30" :y="-34" />
      </g>
    </g>
  </MapButton>
</template>

<style scoped>
.band-base {
  fill: var(--map-camp);
  opacity: 0.85;
}

/* Un raid : son socle et son niveau sont rouges. */
.band.raid .band-base {
  fill: var(--map-aggro-badge);
  stroke: var(--ember);
  stroke-width: 3;
}

.raid-state {
  fill: var(--ember);
}

/* L'insigne d'un envahisseur : la couleur des alertes, pour qu'on le repère de loin. */
.invader-badge {
  fill: var(--stone);
  stroke: var(--ember);
  stroke-width: 2;
}

.hunt-badge {
  fill: var(--ember);
  stroke: var(--map-halo);
}
</style>
