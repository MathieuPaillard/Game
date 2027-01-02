<script lang="ts">
import type { MonsterId, Point } from '../game/config'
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
  /** La cité que vise un raid. */
  goal: Point | null
  /** Un chef du grand campement garde sa place : pas de ronde, mais un insigne (`chief`). */
  still: boolean
  chief: string | null
  /** Un boss : la part de sa vie qui lui reste ; null pour les autres. */
  boss: number | null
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
  /** Le pouvoir de ce boss qui vient de jouer, à la dernière manche. */
  power: string | null
  /** Elle guette le chemin choisi. */
  danger: boolean
  selected: boolean
  fight: FightFx | null
  /** Elle poursuit une de tes armées. */
  hunting: boolean
  /** Elle court aider les siens contre une de tes armées. */
  helping: boolean
  /** En ligne, un autre joueur la combat en ce moment. */
  taken: boolean
  /** Au grand campement, son cercle n'a pas de bord (ils se chevauchent tous). */
  faint: boolean
  walking: boolean
  hurry: boolean
  /** Au combat : son adversaire est à sa gauche (ou à sa droite). Sinon, rien. */
  foeOnLeft: boolean | null
  /** Ce qui vient de lui arriver, le temps de le montrer : elle apparaît, ou fête sa victoire. */
  mood: 'born' | 'won' | null
}
</script>

<script setup lang="ts">
import { computed } from 'vue'
import HealthBar from './HealthBar.vue'
import MapButton from './MapButton.vue'
import MapEmoji from './MapEmoji'
import MapPuff from './MapPuff.vue'
import MonsterFigure from './MonsterFigure.vue'
import { bandFigures, type Move } from './monsterPictures'
import { formatShort } from './format'
import { useHeading } from './heading'
import type { Lod } from './maps'
import type { Selection } from './world'

// Une bande sur la grande carte : son niveau, ses insignes, et pendant une mêlée, sa vie et les coups qu'elle reçoit.
// La toucher ouvre sa fiche (ou l'envoie attaquer par l'armée choisie).
const props = defineProps<{ band: BandMark; lod: Lod }>()
const emit = defineEmits<{ select: [selection: Selection] }>()

/** Où ses pieds touchent le socle. */
const FEET = 24
const figures = computed(() => bandFigures(props.band.group))
/** De près, les monstres ont leurs films ; d'un peu plus loin, leur image avance d'un pas balancé. */
const near = computed(() => props.lod === 'near')
/** Ce que font ses monstres. Au combat, ils restent en garde et frappent à chaque manche. */
const move = computed<Move>(() =>
  props.band.fight ? 'attack' : props.band.mood === 'won' ? 'victory' : props.band.walking ? 'walk' : 'idle',
)
/** Elle court : à la poursuite d'une armée, ou au secours des siens. */
const running = computed(() => move.value === 'walk' && props.band.hurry)
/** Où elle va ; immobile, une bande sur deux regarde à gauche. */
const { leftward, away } = useHeading(() => props.band, Math.round(props.band.x) % 2 === 0)
const mirrored = computed(() => near.value && (props.band.foeOnLeft ?? leftward.value))
/** Un gros monstre dépasse : sa vie et ses insignes montent, et s'écartent, avec lui. */
const rise = computed(() => Math.min(0, ...figures.value.map((f) => FEET + f.y - f.size * f.picture.ground + 40)))
const spread = computed(() => Math.max(0, ...figures.value.map((f) => Math.abs(f.x) + f.size * 0.32 - 26)))
</script>

<template>
  <MapButton
    class="mover spot band"
    :class="{ selected: band.selected, raid: band.raid, boss: band.boss !== null }"
    :style="{ transform: `translate(${band.x}px, ${band.y}px)` }"
    :aria-label="band.label"
    :aria-pressed="band.selected"
    :data-target="JSON.stringify(band.target)"
    @press="emit('select', { kind: 'target', target: band.target })"
  >
    <!-- De loin, un raid (et tout ce qu'on voit encore de très loin) garde sa taille à l'écran -->
    <g :class="{ 'far-scale steady': band.raid || lod === 'far' }">
      <ellipse class="spot-base band-base" :rx="band.boss === null ? 34 : 96" :ry="band.boss === null ? 13 : 38" cy="20" />
      <ellipse class="spot-ring" :rx="band.boss === null ? 44 : 106" :ry="band.boss === null ? 19 : 44" cy="20" />
      <!-- Un boss se touche partout où on le voit -->
      <ellipse v-if="band.boss !== null" rx="92" ry="100" cy="-56" fill="transparent" />
      <MapPuff v-if="band.mood === 'born'" />
      <g :class="{ born: band.mood === 'born' }">
        <g :key="`band-hit-${band.fight?.round ?? 0}`" :class="{ hit: (band.fight?.round ?? 0) > 0 }">
          <g :transform="mirrored ? 'scale(-1 1)' : undefined">
            <!-- En pleine course, ils se penchent et soulèvent la poussière -->
            <g v-if="running && near" class="dust" aria-hidden="true">
              <circle cx="-34" cy="22" r="8" />
              <circle cx="-26" cy="26" r="10" />
              <circle cx="-42" cy="27" r="7" />
            </g>
            <g :class="{ lean: running && near }">
              <MonsterFigure
                v-for="(f, i) in figures"
                :key="i"
                :figure="f"
                :y="FEET"
                :near="near"
                :move="move"
                :back="away"
                :hurry="running"
                :rank="i"
                :round="band.fight?.round"
              />
            </g>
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
      <!-- Un boss blessé montre la vie qui lui reste, même sans combat -->
      <HealthBar v-if="band.boss !== null && band.boss < 1 && !band.fight" :ratio="band.boss" :y="rise - 54" :width="120" foe />
      <!-- Elle a repéré une de tes armées -->
      <g v-if="band.hunting" :transform="`translate(${-28 - spread} ${rise - 22})`" class="alert-badge">
        <circle r="14" class="badge hunt-badge" />
        <MapEmoji v-if="band.helping" class="emoji" icon="📯" :size="18" />
        <text v-else class="badge-text">!</text>
      </g>
      <!-- Un autre joueur la combat -->
      <g v-if="band.taken" :transform="`translate(${-28 - spread} ${rise - 22})`">
        <circle r="14" class="badge invader-badge" />
        <MapEmoji class="emoji" icon="⚔️" :size="18" />
      </g>
      <!-- D'assez loin, plus de noms : on ne les lirait plus -->
      <template v-if="lod !== 'mid' || band.boss !== null">
        <text class="map-label" :y="band.boss === null ? 50 : 88">{{ band.name }}</text>
        <text v-if="band.sublabel" class="map-sublabel raid-state" :y="band.boss === null ? 72 : 110">{{ band.sublabel }}</text>
      </template>
      <g v-if="band.fight" :transform="`translate(0 ${rise})`">
        <HealthBar :ratio="band.boss ?? band.fight.ratio" :y="-54" :width="band.boss === null ? 64 : 120" foe />
        <!-- Son pouvoir vient de jouer -->
        <text v-if="band.power" :key="`band-power-${band.fight.round}`" class="float-tag power" y="-112">{{ band.power }}</text>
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

/* Le socle d'un boss, sombre, et le nom de son pouvoir quand il joue. */
.band.boss .band-base {
  fill: var(--map-aggro-badge);
  opacity: 0.4;
}

.power {
  fill: var(--ember);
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
