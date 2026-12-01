<script lang="ts">
/** Chaque carte reçoit un numéro, pour la règle de style qui ne vaut que pour elle (voir plus bas). */
let mapCount = 0
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch, watchEffect } from 'vue'
import type { Area, Point } from './maps'

// Une carte qui remplit tout son cadre. On la fait glisser (doigt ou souris) et on la zoome
// (molette, pincement ou boutons). Le dessin lui-même est fourni par le composant parent, en
// unités de la carte. Toucher la carte ailleurs que sur un repère donne l'endroit touché, en
// unités de la carte (événement `tap`). La carte dit aussi quelle partie du monde elle montre
// (événement `area`), pour qu'on ne dessine que ce qui s'y trouve.
const props = defineProps<{
  /** Taille du monde dessiné, en unités de la carte. */
  width: number
  height: number
  /** Le point montré au centre au départ, et quand on recentre. */
  center: Point
  /** Ce qu'on veut voir au départ autour de ce point : une largeur et une hauteur, en unités de la carte. */
  span: number
  spanHeight: number
  /** Nom de la carte, pour les lecteurs d'écran. */
  label: string
}>()
const emit = defineEmits<{ tap: [point: Point]; area: [area: Area] }>()

const MAX_SCALE = 2.5
const host = ref<HTMLDivElement | null>(null)
/** Le calque qui porte le dessin : on le déplace et on le zoome. */
const layer = ref<SVGGElement | null>(null)
const view = reactive({ x: 0, y: 0, scale: 1 })
const grabbing = ref(false)
/** La taille du cadre, en pixels. */
const box = reactive({ width: 1, height: 1 })

/**
 * La taille du cadre, mesurée à l'instant : elle change quand un panneau s'ouvre à côté de la carte.
 * Une carte rangée (on regarde l'autre) n'a plus de taille : elle garde la dernière, et on répond non.
 */
function measure(): boolean {
  const el = host.value
  if (!el || el.clientWidth <= 1 || el.clientHeight <= 1) return false
  box.width = el.clientWidth
  box.height = el.clientHeight
  return true
}

/** On peut dézoomer jusqu'à voir la carte entière, pas davantage. */
function minScale() {
  return Math.min(box.width / props.width, box.height / props.height)
}

function clamp() {
  view.scale = Math.min(MAX_SCALE, Math.max(minScale(), view.scale))
  const width = props.width * view.scale
  const height = props.height * view.scale
  // Plus petite que le cadre, la carte reste au milieu ; sinon, on ne voit jamais au-delà de son bord.
  view.x = width <= box.width ? (box.width - width) / 2 : Math.min(0, Math.max(box.width - width, view.x))
  view.y = height <= box.height ? (box.height - height) / 2 : Math.min(0, Math.max(box.height - height, view.y))
}

// Un point demandé avant que la carte ait une taille : on le montrera dès qu'elle sera cadrée.
let pending: Point | null = null

/** Montre un point du monde au milieu de la carte. */
function centerOn(point: Point) {
  if (!framed.value) {
    pending = point
    return
  }
  measure()
  view.x = box.width / 2 - point.x * view.scale
  view.y = box.height / 2 - point.y * view.scale
  clamp()
}

/** Zoome en gardant immobile le point de l'écran (px, py). */
function zoomAt(px: number, py: number, factor: number) {
  const worldX = (px - view.x) / view.scale
  const worldY = (py - view.y) / view.scale
  view.scale = Math.min(MAX_SCALE, Math.max(minScale(), view.scale * factor))
  view.x = px - worldX * view.scale
  view.y = py - worldY * view.scale
  clamp()
}

function zoom(factor: number) {
  zoomAt(box.width / 2, box.height / 2, factor)
}

/** Revient à la vue de départ : jamais plus zoomée que la taille réelle du dessin. */
function recenter() {
  measure()
  view.scale = Math.min(box.width / props.span, box.height / props.spanHeight, 1)
  centerOn(props.center)
}

/** L'endroit de la carte qui se trouve sous un point de l'écran. */
function toWorld(clientX: number, clientY: number): Point {
  const rect = host.value!.getBoundingClientRect()
  return { x: (clientX - rect.left - view.x) / view.scale, y: (clientY - rect.top - view.y) / view.scale }
}

// --- Glisser et pincer, avec les « pointer events » (souris, doigt, stylet) ---

const pointers = new Map<number, Point>()
let start: Point = { x: 0, y: 0 }
let dragged = false

function local(e: MouseEvent): Point {
  const rect = host.value!.getBoundingClientRect()
  return { x: e.clientX - rect.left, y: e.clientY - rect.top }
}

function onPointerDown(e: PointerEvent) {
  pointers.set(e.pointerId, local(e))
  if (pointers.size === 1) {
    start = local(e)
    dragged = false
  }
}

function onPointerMove(e: PointerEvent) {
  const previous = pointers.get(e.pointerId)
  if (!previous) return
  const point = local(e)
  if (pointers.size === 1) {
    // Un vrai glissement commence au-delà de quelques pixels : en dessous, c'est un simple toucher.
    if (!dragged && Math.hypot(point.x - start.x, point.y - start.y) > 6) {
      dragged = true
      grabbing.value = true
      host.value?.setPointerCapture(e.pointerId)
    }
    if (dragged) {
      view.x += point.x - previous.x
      view.y += point.y - previous.y
      clamp()
    }
  } else if (pointers.size === 2) {
    // Deux doigts : on zoome autour du point entre les deux.
    dragged = true
    const other = [...pointers.entries()].find(([id]) => id !== e.pointerId)?.[1]
    if (other) {
      const before = Math.hypot(previous.x - other.x, previous.y - other.y)
      const after = Math.hypot(point.x - other.x, point.y - other.y)
      if (before > 0) zoomAt((point.x + other.x) / 2, (point.y + other.y) / 2, after / before)
    }
  }
  pointers.set(e.pointerId, point)
}

function onPointerUp(e: PointerEvent) {
  pointers.delete(e.pointerId)
  if (pointers.size === 0) grabbing.value = false
}

/** Après un glissement, le « clic » qui suit ne doit pas sélectionner ce qui est sous le doigt. */
function onClickCapture(e: MouseEvent) {
  if (!dragged) return
  e.stopPropagation()
  e.preventDefault()
  dragged = false
}

/** Un simple toucher (sans glisser) sur le fond de la carte : on donne l'endroit touché. */
function onClick(e: MouseEvent) {
  if (e.target instanceof Element && e.target.closest('.map-controls')) return
  emit('tap', toWorld(e.clientX, e.clientY))
}

function onWheel(e: WheelEvent) {
  const point = local(e)
  zoomAt(point.x, point.y, Math.exp(-e.deltaY * 0.0015))
}

function onKeydown(e: KeyboardEvent) {
  const step = 60
  const moves: Record<string, Point> = {
    ArrowLeft: { x: step, y: 0 },
    ArrowRight: { x: -step, y: 0 },
    ArrowUp: { x: 0, y: step },
    ArrowDown: { x: 0, y: -step },
  }
  const move = moves[e.key]
  if (move) {
    view.x += move.x
    view.y += move.y
    clamp()
  } else if (e.key === '+' || e.key === '=') zoom(1.25)
  else if (e.key === '-') zoom(0.8)
  else return
  e.preventDefault()
}

// La carte se cadre dès qu'elle a une vraie taille, puis garde sa vue (même quand on la range un moment
// pour regarder l'autre carte).
const framed = ref(false)
let observer: ResizeObserver | null = null
onMounted(() => {
  const el = host.value
  if (!el) return
  observer = new ResizeObserver(() => {
    if (!measure()) return
    if (framed.value) return clamp()
    framed.value = true
    recenter()
    // Ce qu'on avait choisi avant que la carte s'affiche (une alerte touchée depuis l'autre carte…).
    if (pending) centerOn(pending)
    pending = null
  })
  observer.observe(el)
})
onBeforeUnmount(() => observer?.disconnect())

// Glisser ou zoomer la carte ne change que la place du calque : on la lui donne directement. Écrite dans
// le gabarit (template), elle ferait refaire tout le dessin de la carte à chaque pixel, car Vue refait le
// contenu d'un slot en même temps que le composant qui l'affiche.
//
// Ce qui doit garder sa taille à l'écran quand on s'éloigne (les noms des régions, la cité vue de loin…)
// porte la classe `steady`, et reçoit l'inverse du zoom (--inv-zoom) d'une règle de style propre à cette
// carte. Donné au calque, il passait à tout le dessin : à chaque cran de zoom, le navigateur recalculait le
// style de milliers d'éléments. Par cette règle, il ne recalcule que ceux qui s'en servent.
const mapId = `carte-${++mapCount}`
const steadyStyle = document.createElement('style')
steadyStyle.textContent = `[data-map="${mapId}"] .steady { --inv-zoom: 1; }`
document.head.appendChild(steadyStyle)
const steadyRule = steadyStyle.sheet?.cssRules[0] as CSSStyleRule | undefined
onBeforeUnmount(() => steadyStyle.remove())

watchEffect(() => {
  layer.value?.setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.scale})`)
  steadyRule?.style.setProperty('--inv-zoom', String(1 / view.scale))
})

/**
 * La partie du monde que montre la carte, élargie jusqu'aux lignes d'une grille dont le pas suit le zoom
 * (environ un huitième de ce qu'on voit) : quand on glisse la carte, elle ne change qu'en passant une
 * ligne, et c'est seulement alors qu'on redessine ce qui entre et ce qui sort (avant que l'écran ne
 * s'affiche : rien ne manque jamais au bord).
 */
const area = computed<Area | null>((previous) => {
  if (!framed.value) return null
  const width = box.width / view.scale
  const height = box.height / view.scale
  const step = 2 ** Math.ceil(Math.log2(Math.max(width, height, 8) / 8))
  const left = -view.x / view.scale
  const top = -view.y / view.scale
  const next = {
    left: Math.floor(left / step) * step,
    top: Math.floor(top / step) * step,
    right: Math.ceil((left + width) / step) * step,
    bottom: Math.ceil((top + height) / step) * step,
  }
  // La même zone qu'avant : on garde l'ancienne, pour ne rien redessiner.
  const same =
    previous &&
    previous.left === next.left &&
    previous.top === next.top &&
    previous.right === next.right &&
    previous.bottom === next.bottom
  return same ? previous : next
})
watch(area, (shown) => shown && emit('area', shown))

defineExpose({ centerOn, toWorld })
</script>

<template>
  <div
    ref="host"
    class="viewport"
    :class="{ grabbing }"
    :data-map="mapId"
    tabindex="0"
    role="region"
    :aria-label="`${label}. Glisse pour te déplacer, pince ou utilise les boutons pour zoomer.`"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
    @click.capture="onClickCapture"
    @click="onClick"
    @wheel.prevent="onWheel"
    @keydown="onKeydown"
  >
    <svg class="map" width="100%" height="100%">
      <!-- Sa place (le glissement et le zoom) lui est donnée plus haut, par `watchEffect`. -->
      <g ref="layer">
        <slot />
      </g>
    </svg>
    <!-- Par-dessus la carte : quelques nuages qui passent, et les bords assombris, comme vus de haut. -->
    <div class="sky" aria-hidden="true">
      <span class="cloud cloud-1"></span>
      <span class="cloud cloud-2"></span>
      <span class="cloud cloud-3"></span>
    </div>
    <div class="vignette" aria-hidden="true"></div>
    <div class="map-controls">
      <button type="button" aria-label="Recentrer la carte" @click="recenter">⌖</button>
      <button type="button" class="zoom" aria-label="Zoomer" @click="zoom(1.3)">+</button>
      <button type="button" class="zoom" aria-label="Dézoomer" @click="zoom(1 / 1.3)">−</button>
    </div>
  </div>
</template>

<style scoped>
.viewport {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--map-ground);
  cursor: grab;
  /* Le navigateur ne doit ni faire défiler la page ni zoomer quand on glisse sur la carte. */
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}

.viewport.grabbing {
  cursor: grabbing;
}

.viewport:focus-visible {
  outline: 2px solid var(--parchment);
  outline-offset: -2px;
}

.map {
  display: block;
}

/* Les nuages et le bord assombri ne gênent jamais le doigt. */
.sky,
.vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.sky {
  overflow: hidden;
}

.vignette {
  background: radial-gradient(ellipse at center, transparent 58%, rgba(6, 8, 14, 0.42) 100%);
}

/* Un nuage : une tache claire et floue qui traverse lentement la carte. */
.cloud {
  position: absolute;
  left: 0;
  width: 26rem;
  height: 10rem;
  border-radius: 50%;
  background: radial-gradient(ellipse at center, rgba(255, 255, 255, 0.13), rgba(255, 255, 255, 0) 70%);
  animation: drift 120s linear infinite;
}

.cloud-1 {
  top: 8%;
  animation-delay: -30s;
}

.cloud-2 {
  top: 46%;
  width: 34rem;
  height: 12rem;
  animation-duration: 160s;
  animation-delay: -110s;
}

.cloud-3 {
  top: 70%;
  width: 22rem;
  animation-duration: 140s;
  animation-delay: -70s;
}

@keyframes drift {
  from {
    transform: translateX(-36rem);
  }
  to {
    transform: translateX(calc(100vw + 4rem));
  }
}

/* Les boutons de la carte : l'écran de jeu dit où les poser (voir GameScreen). */
.map-controls {
  position: absolute;
  left: var(--map-controls-left, auto);
  right: var(--map-controls-right, auto);
  bottom: var(--map-controls-bottom, 0.6rem);
  display: flex;
  gap: 0.35rem;
}

.map-controls button {
  width: 2.5rem;
  height: 2.5rem;
  border: 1px solid var(--seam);
  border-radius: 50%;
  background: var(--hud);
  color: var(--parchment);
  font: 700 1.2rem/1 var(--font-body);
  cursor: pointer;
}

.map-controls button:hover {
  border-color: var(--gilt);
}

/* Au doigt, on zoome en pinçant : les boutons + et − ne servent qu'à la souris. */
@media (pointer: coarse) {
  .map-controls .zoom {
    display: none;
  }
}
</style>
