<script setup lang="ts">
import { computed, onBeforeUnmount, onDeactivated, onMounted, ref, watch } from 'vue'
import { BUILDINGS, DRAGON_EGG_ICON, DRAGON_HATCH_SECONDS, DRAGON_ICON, RESOURCES, type BuildingId } from '../game/config'
import {
  armySize,
  fighterHealth,
  foeSurvivors,
  checkArrange,
  checkUpgrade,
  cityPlots,
  constructionOf,
  dragonArmy,
  dragonLevel,
  dragonResting,
  cityDefenders,
  siegeOf,
  attributePoints,
  talentPoints,
  type GameState,
} from '../game/rules'
import { festivalAt } from '../game/events'
import { CITY_PLOTS, CITY_SIEGE, CITY_SPOTS, footprint, movable, occupant } from '../game/layout'
import BuildingWorkers from './BuildingWorkers.vue'
import { buildingPicture, garrisonPicture, heroesPicture, RIVER, wallPicture, workStage } from './buildingPictures'
import HealthBar from './HealthBar.vue'
import MapButton from './MapButton.vue'
import MapEmoji from './MapEmoji'
import MapGround from './MapGround.vue'
import MapPicture, { fieldPicture, peakPicture, treePicture } from './MapPicture'
import MapPuff from './MapPuff.vue'
import MapViewport from './MapViewport.vue'
import { formatShort } from './format'
import {
  CITY_DECOR,
  CITY_FESTIVE_SPOTS,
  CITY_MAP,
  CITY_MOUNTAINS,
  type Point,
  treesAround,
  fieldsAround,
  nameLines,
  wallPath,
} from './maps'
import type { Arranging, CitySelection } from './screen'
import { fightFx, shotsOf, strikerFamily } from './melee'
import MonsterFigure from './MonsterFigure.vue'
import { bandFigures, type Figure, type Move } from './monsterPictures'
import ShotFlight from './ShotFlight.vue'
import { monstersGroup } from './world'
import { useSpeech } from './speech'

const say = useSpeech()

// La cité vue d'en haut : chaque bâtiment sur son emplacement, la garnison et les héros. Toucher
// l'un d'eux le choisit ; toucher le fond de la carte ne choisit rien. L'enceinte montre le niveau
// des Remparts ; pendant un siège, les monstres se pressent devant la porte sud.
// Quand on aménage (`arranging`), un bâtiment se tire du doigt jusqu'à sa nouvelle place ; ou on le touche (`pick`), puis
// on touche sa place. `put` dit où on l'a posé : c'est l'écran de jeu qui vérifie, et qui donne l'ordre.
const props = defineProps<{ state: GameState; now: number; selection: CitySelection | null; arranging: Arranging | null }>()
const emit = defineEmits<{ select: [selection: CitySelection]; tap: []; pick: [id: BuildingId]; put: [id: BuildingId, at: Point] }>()

const viewport = ref<InstanceType<typeof MapViewport> | null>(null)
const selectedBuilding = computed(() => (props.selection?.kind === 'building' ? props.selection.id : null))

// La place de chaque bâtiment ; celui qu'on va construire est déjà là où l'on vient de le poser, avant d'avoir confirmé.
const places = computed(() => {
  const plots = cityPlots(props.state)
  const mode = props.arranging
  return mode?.building && mode.at ? { ...plots, [mode.building]: mode.at } : plots
})
const trees = computed(() => treesAround(places.value))
const fields = computed(() =>
  fieldsAround(places.value).map(({ x, y, w, h }) => ({ picture: fieldPicture(x, y), size: w * 1.3, x: x + w / 2, y: y + h / 2 })),
)

// Ce qu'on vient de choisir vient au milieu de la carte (une fois le panneau ouvert à côté), y compris
// quand la carte s'affiche pour la première fois avec un choix déjà fait.
function focus(selection: CitySelection | null) {
  if (!selection) return
  viewport.value?.centerOn(selection.kind === 'building' ? places.value[selection.id] : CITY_SPOTS[selection.kind])
}
watch(() => props.selection, focus, { flush: 'post' })

// Un siège commence : la carte se tourne vers la porte sud, entre le mur et les monstres qui s'y pressent.
// (Sinon, au cadrage de départ, on ne voyait que leurs barres de vie dépasser au bas de l'écran.)
const siegeId = computed(() => siegeOf(props.state)?.id ?? null)
function focusSiege() {
  const wall = places.value.walls
  viewport.value?.centerOn({ x: (wall.x + CITY_SIEGE.x) / 2, y: (wall.y + CITY_SIEGE.y) / 2 })
}
// On va construire un bâtiment : on le montre, pour lui choisir sa place.
const building = computed(() => (props.arranging?.build ? props.arranging.building : null))
watch(building, (id) => id && viewport.value?.centerOn(places.value[id]), { flush: 'post' })

watch(siegeId, (id, before) => id !== null && before === null && focusSiege(), { flush: 'post' })
onMounted(() => (props.selection ? focus(props.selection) : siegeId.value !== null && focusSiege()))

// Ce qui s'active dans un bâtiment : un entraînement à la Caserne, une recherche à l'Académie, une pièce à la Forge, un sort
// lancé depuis la Tour des mages, des blessés en soins à l'Hôpital.
const busy = computed<Partial<Record<string, string>>>(() => ({
  ...(props.state.trainings.length > 0 ? { barracks: '⚔️' } : {}),
  ...(props.state.research ? { academy: '✨' } : {}),
  ...(props.state.crafting ? { forge: '⚒️' } : {}),
  ...(props.state.spells.length > 0 ? { mageTower: '✨' } : {}),
  ...(props.state.healing ? { hospital: '🩹' } : {}),
}))

// Les bâtiments du bas de la carte sont dessinés en dernier, pour passer devant ceux du haut.
const plots = computed(() =>
  BUILDINGS.map((building, index) => {
    const level = props.state.levels[building.id]
    const works = constructionOf(props.state, building.id) ?? null
    const progress = works ? Math.min(1, Math.max(0, (props.now - works.startedAt) / (works.endsAt - works.startedAt))) : 0
    const stage = works ? workStage(level, progress) : null
    return {
      building,
      name: nameLines(say(building.name)),
      ...places.value[building.id],
      level,
      works,
      progress,
      stage,
      ...buildingPicture(building.id, stage, props.state.race),
      locked: level === 0 && props.state.levels.castle < building.unlockedAtCastleLevel,
      ready: checkUpgrade(props.state, building.id).ok,
      // La vie du bâtiment : ce qu'il produit s'envole de temps en temps, et ce qui s'y fait se voit.
      puff: level > 0 && building.produces ? RESOURCES[building.produces].icon : null,
      puffDelay: `${-index * 1.3}s`,
      busy: busy.value[building.id] ?? null,
    }
  }).sort((a, b) => a.y - b.y),
)

/** Les bâtiments dont l'image vient de changer (une étape de plus, ou la fin du chantier) : un nuage de poussière s'en lève. */
const dusty = ref(new Set<BuildingId>())
watch(
  () => Object.fromEntries(plots.value.map((plot) => [plot.building.id, plot.stage])) as Record<BuildingId, number | null>,
  (stages, before) => {
    for (const { id } of BUILDINGS) {
      if (stages[id] === before[id] || dusty.value.has(id)) continue
      dusty.value.add(id)
      window.setTimeout(() => dusty.value.delete(id), 1200)
    }
  },
)

// --- Aménager : tirer un bâtiment du doigt ---

/** Le bâtiment qu'on tire : sa place sous le doigt, et l'écart entre le doigt et son milieu. */
const drag = ref<{ id: BuildingId; at: Point; dx: number; dy: number; fromX: number; fromY: number; moved: boolean } | null>(null)
/** On vient de lâcher un bâtiment : le « clic » qui suit n'est pas un toucher. */
let justDropped = false

/** Peut-on déplacer ce bâtiment en ce moment ? Avant une construction, seulement celui qu'on va construire. */
function canMove(id: BuildingId): boolean {
  const mode = props.arranging
  return mode !== null && movable(id) && (!mode.build || mode.building === id)
}

function grab(id: BuildingId, e: PointerEvent) {
  // Un seul doigt tire ; les autres (pincer) restent à la carte.
  if (!canMove(id) || !viewport.value || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return
  // La carte ne doit pas glisser : c'est le bâtiment qu'on tire.
  e.stopPropagation()
  const finger = viewport.value.toWorld(e.clientX, e.clientY)
  const at = places.value[id]
  drag.value = { id, at, dx: at.x - finger.x, dy: at.y - finger.y, fromX: e.clientX, fromY: e.clientY, moved: false }
  emit('pick', id)
  window.addEventListener('pointermove', onDrag)
  window.addEventListener('pointerup', onDrop)
  window.addEventListener('pointercancel', stopDrag)
}

function onDrag(e: PointerEvent) {
  const current = drag.value
  if (!current || !viewport.value || !e.isPrimary) return
  // En dessous de quelques pixels, c'est un simple toucher.
  if (!current.moved && Math.hypot(e.clientX - current.fromX, e.clientY - current.fromY) < 8) return
  const finger = viewport.value.toWorld(e.clientX, e.clientY)
  drag.value = { ...current, at: { x: Math.round(finger.x + current.dx), y: Math.round(finger.y + current.dy) }, moved: true }
}

function onDrop(e: PointerEvent) {
  if (!e.isPrimary) return
  const current = drag.value
  stopDrag()
  if (!current?.moved) return
  justDropped = true
  window.setTimeout(() => (justDropped = false), 0)
  emit('put', current.id, current.at)
}

function stopDrag() {
  window.removeEventListener('pointermove', onDrag)
  window.removeEventListener('pointerup', onDrop)
  window.removeEventListener('pointercancel', stopDrag)
  drag.value = null
}
onBeforeUnmount(stopDrag)
onDeactivated(stopDrag)

/** Un bâtiment touché : on le choisit pour le déplacer, ou on ouvre sa fiche. */
function press(id: BuildingId) {
  if (justDropped) return
  if (!props.arranging) emit('select', { kind: 'building', id })
  else if (canMove(id)) emit('pick', id)
}

/** La garnison et la statue des héros, dans le style de son peuple. */
const camp = computed(() => garrisonPicture(props.state.race))
const statue = computed(() => heroesPicture(props.state.race))

/** La garnison, les héros, le siège : pendant qu'on aménage, ils n'ouvrent rien. */
function open(selection: CitySelection) {
  if (!props.arranging) emit('select', selection)
}

/** Le sol touché : le bâtiment choisi s'y pose. */
function onTap(point: Point) {
  if (justDropped) return
  const mode = props.arranging
  if (!mode) emit('tap')
  else if (mode.building) emit('put', mode.building, { x: Math.round(point.x), y: Math.round(point.y) })
}

/** Le terrain de chaque bâtiment, montré pendant qu'on aménage : vert ou rouge sous celui qu'on tire. */
const grounds = computed(() => {
  const mode = props.arranging
  if (!mode) return []
  return BUILDINGS.map(({ id }) => {
    const held = drag.value?.id === id ? drag.value : null
    const area = footprint(id, held?.at ?? places.value[id])
    return {
      id,
      area,
      picked: mode.building === id,
      fixed: !canMove(id),
      refused: held !== null && !checkArrange(props.state, id, held.at).ok,
    }
  })
})

// Les troupes au repos dans la cité, et les héros à ton service.
const garrison = computed(() => formatShort(armySize(props.state.troops)))
const heroes = computed(() => ({
  count: props.state.heroes.length,
  // Un point de talent ou d'attribut attend d'être placé.
  ready: props.state.heroes.some((hero) => talentPoints(hero) > 0 || attributePoints(hero) > 0),
}))

// L'Aire du dragon : l'œuf qui attend ou éclôt, ou le dragon quand il est chez lui (endormi s'il se repose).
const lair = computed(() => {
  const dragon = props.state.dragon
  if (!dragon) return null
  if (dragon.stage !== 'grown') {
    const at = dragon.stage === 'hatching' ? dragon.hatchAt : null
    const progress = at === null ? null : Math.min(1, Math.max(0, 1 - (at - props.now) / (DRAGON_HATCH_SECONDS * 1000)))
    return { icon: DRAGON_EGG_ICON, egg: true, resting: false, progress }
  }
  // Parti avec une armée, il n'est pas dans son aire.
  if (dragonArmy(props.state)) return null
  return { icon: DRAGON_ICON, egg: false, resting: dragonResting(props.state, props.now), progress: null }
})

// Pendant une fête du calendrier (Lanternes, Citrouilles, Feux de l'Hiver…), la cité se pare de ses couleurs.
const festive = computed(() => {
  const festival = festivalAt(props.now)
  if (!festival) return []
  const icons = festival.def.decorations
  return CITY_FESTIVE_SPOTS.map((spot, i) => ({ ...spot, icon: icons[i % icons.length], delay: `${-i * 0.7}s` })).filter(
    // Un bâtiment posé là prend la place de la décoration.
    // Un siège aussi : les monstres se pressent devant la porte.
    (spot) =>
      !occupant(places.value, { x: spot.x, y: spot.y, halfWidth: 0, halfHeight: 0 }) &&
      !(siegeId.value !== null && spot.y > CITY_PLOTS.walls.y),
  )
})

// L'enceinte change d'allure avec le niveau des Remparts.
const wall = computed(() => wallPicture(props.state.levels.walls))

// Le siège en cours : où en est la bataille, qui attaque (un raid, ou plusieurs), et la vie qui reste
// à chaque camp : tes défenseurs, et tous les raids ensemble.
/**
 * Devant la porte, chaque raid a sa place autour de `CITY_SIEGE` : à droite de la porte, à gauche, puis plus loin à
 * droite. S'il en vient d'autres, ils attendent derrière : seul leur nombre se lit.
 */
const RAID_PLACES: Point[] = [
  { x: 0, y: 0 },
  { x: 2 * (CITY_PLOTS.walls.x - CITY_SIEGE.x), y: 0 },
  { x: 175, y: -18 },
]
/** Face aux bâtiments, les monstres sont plus grands que sur la carte du monde. */
const RAID_SCALE = 1.35
/** D'où partent les flèches des défenseurs : le haut de la porte. */
const GATE: Point = { x: CITY_PLOTS.walls.x, y: CITY_PLOTS.walls.y - 50 }

interface RaidMark {
  key: string
  at: Point
  figures: Figure[]
  /** À droite de la porte, ils regardent à gauche. */
  mirrored: boolean
}

const siege = computed(() => {
  const battle = siegeOf(props.state)
  const city = cityDefenders(battle)
  if (!battle || !city) return null
  const raids = battle.foes.map(fighterHealth)
  const start = raids.reduce((sum, health) => sum + health.start, 0)
  const now = raids.reduce((sum, health) => sum + health.now, 0)
  const marks: RaidMark[] = battle.foes.slice(0, RAID_PLACES.length).map((foe, i) => ({
    key: foe.ref,
    at: RAID_PLACES[i],
    figures: bandFigures(monstersGroup(foeSurvivors(foe))),
    mirrored: CITY_SIEGE.x + RAID_PLACES[i].x > GATE.x,
  }))
  // À chaque manche, les défenseurs et les monstres échangent leurs coups.
  const shots = shotsOf(
    marks.map(({ key, at }, i) => ({
      key: `${battle.id}-${key}`,
      from: GATE,
      to: { x: CITY_SIEGE.x + at.x, y: CITY_SIEGE.y + at.y },
      round: battle.round,
      side: 'ally' as const,
      family: strikerFamily(city),
      back: strikerFamily(battle.foes[i]),
    })),
  )
  return {
    id: battle.id,
    round: battle.round + 1,
    raids: battle.foes.length,
    marks,
    shots,
    // Un gros monstre dépasse : les barres de vie et les chiffres montent avec lui.
    rise: Math.min(0, ...(marks[0]?.figures ?? []).map((f) => (f.y - f.size * f.picture.ground) * RAID_SCALE + 72)),
    city: fightFx(battle, city),
    foe: {
      ratio: start > 0 ? now / start : 0,
      taken: battle.round > 0 ? battle.foes.reduce((sum, foe) => sum + foe.taken, 0) : 0,
      // Les coups critiques que les raids viennent de recevoir, et ceux qu'ils ont esquivés.
      crits: battle.foes.reduce((sum, foe) => sum + fightFx(battle, foe).crits, 0),
      dodged: battle.foes.reduce((sum, foe) => sum + fightFx(battle, foe).dodged, 0),
      // Le cône du dragon de la cité vient de toucher des raids.
      burned: battle.round > 0 && battle.foes.some((foe) => foe.burned === battle.round),
    },
  }
})

/** Le siège vient de finir : les monstres tombent, ou fêtent leur victoire, le temps de le voir. */
const AFTERMATH_MS = 1900
const aftermath = ref<{ marks: RaidMark[]; move: Move } | null>(null)
let aftermathTimer = 0
watch(siege, (now, before) => {
  if (now || !before) return
  const report = props.state.reports.find((r) => r.siege !== null)
  aftermath.value = { marks: before.marks, move: report?.outcome === 'defeat' ? 'victory' : 'death' }
  window.clearTimeout(aftermathTimer)
  aftermathTimer = window.setTimeout(() => (aftermath.value = null), AFTERMATH_MS)
})
onBeforeUnmount(() => window.clearTimeout(aftermathTimer))

/** La place d'un bâtiment sur la carte ; celui qu'on tire suit le doigt. */
function placeOf(plot: (typeof plots.value)[number]): string {
  const at = drag.value?.id === plot.building.id ? drag.value.at : plot
  return `translate(${at.x} ${at.y})`
}

/** Où se pose l'image d'un bâtiment, sous le milieu de sa place : juste au-dessus de son nom. */
const GROUND = 20

/** La largeur d'une étiquette de nombre, selon le nombre de chiffres. */
function pill(text: string | number): number {
  return 20 + 10 * String(text).length
}

/** Ce qui s'écrit sous le nom d'un bâtiment : plus bas, quand le nom a deux lignes. */
function underName(plot: (typeof plots.value)[number]): number {
  return plot.name.length > 1 ? 95 : 88
}

function describe(plot: (typeof plots.value)[number]): string {
  const name = say(plot.building.name)
  if (plot.locked) return `${name} : ${say('se débloque au Château')} niveau ${plot.building.unlockedAtCastleLevel}`
  if (plot.level === 0) return `${name} : pas encore construit${lairText(plot.building.id)}`
  return `${name} : niveau ${plot.level}${plot.works ? ', en construction' : ''}${lairText(plot.building.id)}`
}

/** Ce que l'on voit sur l'Aire du dragon, pour les lecteurs d'écran. */
function lairText(id: string): string {
  const dragon = props.state.dragon
  if (id !== 'dragonRoost' || !dragon) return ''
  if (dragon.stage === 'egg') return ', un œuf de dragon attend d’être couvé'
  if (dragon.stage === 'hatching') return ', l’œuf de dragon est en train d’éclore'
  if (!lair.value) return ', le dragon est parti avec une armée'
  return `, le dragon de niveau ${dragonLevel(props.state)}${lair.value.resting ? ' s’y repose, blessé' : ' est là'}`
}
</script>

<template>
  <MapViewport
    ref="viewport"
    :width="CITY_MAP.width"
    :height="CITY_MAP.height"
    :center="CITY_MAP.center"
    :span="800"
    :span-height="600"
    label="Carte de la cité"
    @tap="onTap"
  >
    <!-- Le décor -->
    <MapGround id="city" :width="CITY_MAP.width" :height="CITY_MAP.height" :patches="CITY_DECOR.patches" />
    <path :d="wallPath(28)" class="meadow" />
    <image v-bind="RIVER" aria-hidden="true" />
    <path :d="CITY_DECOR.river" class="river-light" />
    <MapPicture v-for="(field, i) in fields" :key="`field-${i}`" v-bind="field" aria-hidden="true" />
    <path v-if="siege" :d="wallPath()" class="wall-alarm" />
    <image v-bind="wall" aria-hidden="true" />
    <MapPicture
      v-for="(mountain, i) in CITY_MOUNTAINS"
      :key="`mountain-${i}`"
      :picture="peakPicture(mountain.x, mountain.y)"
      :size="mountain.w * 1.3"
      :x="mountain.x"
      :y="mountain.y"
      aria-hidden="true"
    />
    <MapPicture
      v-for="(tree, i) in trees"
      :key="`tree-${i}`"
      :picture="treePicture(tree.icon, tree.x, tree.y)"
      :size="72 * tree.size"
      :x="tree.x"
      :y="tree.y + 22 * tree.size"
      aria-hidden="true"
    />

    <!-- Une fête : ses décorations entre les bâtiments -->
    <g v-for="(deco, i) in festive" :key="`festive-${i}`" :transform="`translate(${deco.x} ${deco.y})`" aria-hidden="true">
      <MapEmoji class="emoji festive" :icon="deco.icon" :size="30" :style="{ animationDelay: deco.delay }" />
    </g>

    <!-- Aménager : le terrain de chaque bâtiment -->
    <rect
      v-for="ground in grounds"
      :key="`ground-${ground.id}`"
      class="ground"
      :class="{ picked: ground.picked, refused: ground.refused, fixed: ground.fixed }"
      :x="ground.area.x - ground.area.halfWidth"
      :y="ground.area.y - ground.area.halfHeight + 20"
      :width="2 * ground.area.halfWidth"
      :height="2 * ground.area.halfHeight"
      rx="14"
    />

    <!-- Les bâtiments -->
    <MapButton
      v-for="plot in plots"
      :key="plot.building.id"
      class="spot"
      :class="{
        selected: plot.building.id === (arranging ? arranging.building : selectedBuilding),
        locked: plot.locked,
        empty: plot.level === 0 && !plot.works,
        movable: canMove(plot.building.id),
      }"
      :transform="placeOf(plot)"
      :aria-label="describe(plot)"
      :aria-pressed="plot.building.id === (arranging ? arranging.building : selectedBuilding)"
      @pointerdown="grab(plot.building.id, $event)"
      @press="press(plot.building.id)"
    >
      <ellipse class="spot-ring" :rx="plot.size * 0.42" :ry="plot.size * 0.2" :cy="GROUND + 4" />
      <!-- L'image déborde sur les voisins : c'est ce rectangle qu'on touche -->
      <rect class="touch" x="-62" :y="-plot.size * 0.4" width="124" :height="plot.size * 0.4 + 56" />
      <circle v-if="plot.building.id === 'manaWell' && plot.level > 0" r="46" cy="-4" class="mana-glow" />
      <g class="building">
        <MapPicture class="spot-icon" :picture="plot.picture" :size="plot.size" :y="GROUND" />
        <g v-if="plot.stage !== null" :transform="`translate(0 ${GROUND})`">
          <BuildingWorkers :id="plot.building.id" :stage="plot.stage" />
        </g>
        <MapPuff v-if="dusty.has(plot.building.id)" />
      </g>
      <MapEmoji v-if="plot.locked" class="emoji" icon="🔒" :size="32" />
      <MapEmoji
        v-if="plot.puff"
        class="emoji puff"
        :icon="plot.puff"
        :size="26"
        :x="-30"
        :y="-30"
        :style="{ animationDelay: plot.puffDelay }"
      />
      <MapEmoji v-if="plot.busy" class="emoji busy" :icon="plot.busy" :size="28" :x="-42" :y="-30" />
      <g v-if="plot.building.id === 'dragonRoost' && lair" class="lair" transform="translate(4 -46)">
        <MapEmoji class="emoji" :class="lair.egg ? 'wobble' : 'breathe'" :icon="lair.icon" :size="lair.egg ? 34 : 48" />
        <MapEmoji v-if="lair.resting" class="emoji zzz" icon="💤" :size="22" :x="20" :y="-28" />
      </g>
    </MapButton>

    <!-- La garnison : les troupes au repos dans la cité -->
    <MapButton
      class="spot"
      :class="{ selected: selection?.kind === 'garrison' }"
      :transform="`translate(${CITY_SPOTS.garrison.x} ${CITY_SPOTS.garrison.y})`"
      :aria-label="`Garnison : ${garrison} troupes dans la cité`"
      :aria-pressed="selection?.kind === 'garrison'"
      @press="open({ kind: 'garrison' })"
    >
      <ellipse class="spot-ring" rx="56" ry="27" cy="16" />
      <rect class="touch" x="-46" y="-44" width="92" height="112" />
      <MapPicture class="building" :picture="camp.picture" :size="camp.size" :y="12" />
      <g transform="translate(-34 -26)">
        <rect :x="-pill(garrison) / 2" y="-14" :width="pill(garrison)" height="28" rx="14" class="badge" />
        <text class="badge-text">{{ garrison }}</text>
      </g>
      <text class="map-label" y="56">Garnison</text>
    </MapButton>

    <!-- Les héros -->
    <MapButton
      class="spot"
      :class="{ selected: selection?.kind === 'heroes' }"
      :transform="`translate(${CITY_SPOTS.heroes.x} ${CITY_SPOTS.heroes.y})`"
      :aria-label="`Héros : ${heroes.count} à ton service${heroes.ready ? ', des points à placer' : ''}`"
      :aria-pressed="selection?.kind === 'heroes'"
      @press="open({ kind: 'heroes' })"
    >
      <ellipse class="spot-ring" rx="56" ry="27" cy="16" />
      <rect class="touch" x="-46" y="-44" width="92" height="112" />
      <MapPicture class="building" :picture="statue.picture" :size="statue.size" :y="12" />
      <g transform="translate(34 -26)">
        <circle r="16" class="badge" :class="{ ready: heroes.ready }" />
        <text class="badge-text">{{ heroes.count }}</text>
      </g>
      <text class="map-label" y="56">Héros</text>
    </MapButton>

    <!-- Les noms, les niveaux et l'avancement, par-dessus tous les bâtiments : un toit ne cache pas le nom d'un autre -->
    <g v-for="plot in plots" :key="`tag-${plot.building.id}`" class="tag" :transform="placeOf(plot)" aria-hidden="true">
      <g v-if="plot.level > 0 || plot.ready" :transform="`translate(56 ${-plot.size * 0.24})`">
        <circle r="16" class="badge" :class="{ ready: plot.ready }" />
        <text class="badge-text">{{ plot.level > 0 ? plot.level : '+' }}</text>
      </g>
      <text v-if="plot.name.length === 1" class="map-label" y="74">{{ plot.name[0] }}</text>
      <text v-else class="map-label long">
        <tspan x="0" y="62">{{ plot.name[0] }}</tspan>
        <tspan x="0" y="81">{{ plot.name[1] }}</tspan>
      </text>
      <g v-if="plot.works" :transform="`translate(-50 ${underName(plot)})`">
        <rect width="100" height="9" rx="4.5" class="bar" />
        <rect :width="100 * plot.progress" height="9" rx="4.5" class="bar-fill" />
      </g>
      <g v-else-if="plot.building.id === 'dragonRoost' && lair?.progress != null" :transform="`translate(-50 ${underName(plot)})`">
        <rect width="100" height="9" rx="4.5" class="bar" />
        <rect :width="100 * lair.progress" height="9" rx="4.5" class="bar-fill hatch" />
      </g>
      <text v-else-if="plot.locked" class="map-sublabel" :y="underName(plot) + 8">
        {{ say('Château') }} niv. {{ plot.building.unlockedAtCastleLevel }}
      </text>
    </g>

    <!-- Le siège : les monstres devant la porte sud. Le toucher ouvre la défense de la cité. -->
    <MapButton
      v-if="siege"
      class="spot siege"
      :transform="`translate(${CITY_SIEGE.x} ${CITY_SIEGE.y})`"
      :aria-label="`La cité est assiégée : manche ${siege.round}. Voir la défense de la cité.`"
      @press="open({ kind: 'building', id: 'walls' })"
    >
      <ellipse class="spot-ring" rx="82" ry="31" cy="26" />
      <g v-for="mark in siege.marks" :key="mark.key" :transform="`translate(${mark.at.x} ${mark.at.y})`">
        <ellipse class="spot-base siege-base" rx="74" ry="25" cy="24" />
        <g :key="`siege-hit-${siege.city.round}`" :class="{ hit: siege.city.round > 0 }">
          <g :transform="mark.mirrored ? `scale(${-RAID_SCALE} ${RAID_SCALE})` : `scale(${RAID_SCALE})`">
            <MonsterFigure
              v-for="(f, k) in mark.figures"
              :key="k"
              :figure="f"
              :y="20"
              near
              move="attack"
              :rank="k"
              :round="siege.city.round"
            />
          </g>
        </g>
      </g>
      <MapEmoji v-if="siege.foe.burned" :key="`siege-burned-${siege.city.round}`" class="emoji flame-burst" icon="🔥" :size="48" />
      <text class="map-label siege-label" y="66">
        Siège · manche {{ siege.round }}{{ siege.raids > 1 ? ` · ${siege.raids} raids` : '' }}
      </text>
      <g :transform="`translate(0 ${siege.rise})`">
        <!-- La vie des deux camps : tes défenseurs (en doré), puis les monstres (en rouge) -->
        <HealthBar :ratio="siege.city.ratio" :y="-72" :width="104" />
        <HealthBar :ratio="siege.foe.ratio" :y="-57" :width="104" foe />
        <text
          v-if="siege.city.taken > 0"
          :key="`siege-taken-${siege.city.round}`"
          class="float-damage ally"
          :class="{ crit: siege.city.crits > 0 }"
          x="-50"
          y="-92"
        >
          {{ siege.city.crits > 0 ? '💥 ' : '' }}−{{ formatShort(siege.city.taken) }}
        </text>
        <text v-if="siege.city.dodged > 0" :key="`siege-dodged-${siege.city.round}`" class="float-tag dodge" x="-100" y="-64">
          💨 ×{{ siege.city.dodged }}
        </text>
        <text v-if="siege.city.healed > 0" :key="`siege-healed-${siege.city.round}`" class="float-damage heal" x="-36" y="-116">
          +{{ formatShort(siege.city.healed) }}
        </text>
        <!-- Les lanceurs de sorts de la cité viennent de lancer leurs sorts -->
        <MapEmoji
          v-if="siege.city.spells"
          :key="`siege-spells-${siege.city.round}`"
          class="emoji spell-burst"
          icon="✨"
          :size="30"
          :x="-74"
          :y="-30"
        />
        <text
          v-if="siege.foe.taken > 0"
          :key="`siege-dealt-${siege.city.round}`"
          class="float-damage foe"
          :class="{ crit: siege.foe.crits > 0 }"
          x="50"
          y="-92"
        >
          {{ siege.foe.crits > 0 ? '💥 ' : '' }}−{{ formatShort(siege.foe.taken) }}
        </text>
        <text v-if="siege.foe.dodged > 0" :key="`siege-foe-dodged-${siege.city.round}`" class="float-tag dodge" x="100" y="-64">
          💨 ×{{ siege.foe.dodged }}
        </text>
      </g>
    </MapButton>
    <!-- Les coups qui volent entre la porte et les monstres -->
    <ShotFlight v-for="shot in siege?.shots ?? []" :key="shot.key" :shot="shot" />
    <!-- Le siège vient de finir -->
    <g v-if="aftermath" :transform="`translate(${CITY_SIEGE.x} ${CITY_SIEGE.y})`" class="aftermath" aria-hidden="true">
      <g v-for="mark in aftermath.marks" :key="mark.key" :transform="`translate(${mark.at.x} ${mark.at.y})`">
        <g :transform="mark.mirrored ? `scale(${-RAID_SCALE} ${RAID_SCALE})` : `scale(${RAID_SCALE})`">
          <MonsterFigure v-for="(f, n) in mark.figures" :key="n" :figure="f" :y="20" near :move="aftermath.move" :rank="n" />
        </g>
      </g>
    </g>
  </MapViewport>
</template>

<style scoped>
/* L'eau est peinte : il ne reste que son courant, discret. */
.river-light {
  stroke-width: 3;
  opacity: 0.45;
}

/* Ni l'image d'un bâtiment, qui déborde sur ses voisins, ni son nom ne se touchent : c'est `.touch`, en dessous. */
.building,
.tag {
  pointer-events: none;
}

.touch {
  fill: transparent;
}

/*
 * Pendant un siège, une lueur rouge bat autour du mur. Elle couvre presque toute la cité : en deux
 * temps seulement (steps), sinon un téléphone modeste la repeint à chaque image et ralentit.
 */
.wall-alarm {
  fill: none;
  stroke-width: 42;
  stroke: var(--ember);
  opacity: 0.45;
  pointer-events: none;
  animation: wall-alarm 1.2s steps(2, jump-none) infinite alternate;
}

@keyframes wall-alarm {
  from {
    opacity: 0.2;
  }
  to {
    opacity: 0.6;
  }
}

.siege-base {
  fill: var(--map-aggro-badge);
  stroke: var(--ember);
  stroke-width: 3;
}

.aftermath {
  pointer-events: none;
  animation: aftermath 1.9s ease-in forwards;
}

@keyframes aftermath {
  70% {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}

.siege-label {
  fill: var(--ember);
}

/* Aménager : le terrain de chaque bâtiment, en pointillés ; celui qu'on déplace est vert, ou rouge s'il n'a pas la place. */
.ground {
  fill: var(--parchment);
  fill-opacity: 0.07;
  stroke: var(--parchment);
  stroke-opacity: 0.45;
  stroke-width: 2;
  stroke-dasharray: 8 7;
  pointer-events: none;
}

.ground.fixed {
  stroke-opacity: 0.18;
}

.ground.picked {
  fill: var(--regen);
  fill-opacity: 0.22;
  stroke: var(--regen);
  stroke-opacity: 1;
}

.ground.refused {
  fill: var(--ember);
  fill-opacity: 0.3;
  stroke: var(--ember);
}

.movable {
  cursor: move;
}

/* Ce qu'un bâtiment produit s'envole de temps en temps. */
.puff {
  opacity: 0;
  pointer-events: none;
  animation: puff 4.6s ease-out infinite;
}

@keyframes puff {
  0% {
    opacity: 0;
    transform: translateY(0);
  }
  12% {
    opacity: 0.95;
  }
  55%,
  100% {
    opacity: 0;
    transform: translateY(-48px);
  }
}

/* L'œuf de dragon remue ; le dragon respire, endormi s'il se repose. */
.wobble {
  transform-box: fill-box;
  transform-origin: 50% 90%;
  animation: wobble 1.6s ease-in-out infinite;
}

/* Les décorations d'une fête se balancent doucement, comme suspendues. */
.festive {
  pointer-events: none;
  transform-box: fill-box;
  transform-origin: 50% 10%;
  animation: festive-sway 3.2s ease-in-out infinite;
}

@keyframes festive-sway {
  0%,
  100% {
    transform: rotate(-7deg);
  }
  50% {
    transform: rotate(7deg);
  }
}

@keyframes wobble {
  0%,
  60%,
  100% {
    transform: rotate(0deg);
  }
  70% {
    transform: rotate(-12deg);
  }
  80% {
    transform: rotate(10deg);
  }
  90% {
    transform: rotate(-5deg);
  }
}

.breathe {
  transform-box: fill-box;
  transform-origin: 50% 80%;
  animation: breathe 3s ease-in-out infinite;
}

@keyframes breathe {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.06);
  }
}

/* Le dragon blessé dort : ses 💤 vont et viennent, sans jamais disparaître. */
.zzz {
  animation: snooze 2.6s ease-in-out infinite alternate;
}

@keyframes snooze {
  from {
    opacity: 0.55;
  }
  to {
    opacity: 1;
  }
}

.bar-fill.hatch {
  fill: var(--ember);
}

/* Le puits de mana luit doucement. */
.mana-glow {
  fill: #9a7bff;
  opacity: 0.14;
  animation: glow 2.6s ease-in-out infinite alternate;
}

@keyframes glow {
  from {
    opacity: 0.08;
  }
  to {
    opacity: 0.3;
  }
}

/* Un bâtiment au travail : les épées de la Caserne s'agitent, les étincelles de l'Académie et de la
   Tour des mages brillent. */
.busy {
  transform-box: fill-box;
  transform-origin: center;
  animation: busy 1.1s ease-in-out infinite alternate;
}

@keyframes busy {
  from {
    transform: rotate(-12deg) scale(0.9);
    opacity: 0.7;
  }
  to {
    transform: rotate(12deg) scale(1.1);
    opacity: 1;
  }
}
.tag .long {
  font-size: 19px;
}
</style>
