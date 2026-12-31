<script lang="ts">
import type { TerrainId } from '../game/config'
import { REGION_SHAPES, boundsOf, type Area } from './maps'
import grain from './images/grain.webp'
import ancient from './images/motif_anciennes.webp'
import hills from './images/motif_cailloux.webp'
import plains from './images/motif_herbe.webp'
import marsh from './images/motif_marais.webp'
import rock from './images/motif_roche.webp'
import forest from './images/motif_sousbois.webp'

/** Le côté d'un motif, en unités de la carte. */
const PATTERN = 512
/** Le motif de chaque terrain, et celui des massifs. */
const PATTERNS: Record<TerrainId | 'rock', string> = { plains, forest, hills, marsh, ancient, rock }

const REGIONS = REGION_SHAPES.map((region) => ({
  key: region.key,
  terrain: region.terrain,
  points: region.points,
  bounds: boundsOf(
    region.points.split(' ').map((pair) => {
      const [x, y] = pair.split(',').map(Number)
      return { x, y }
    }),
  ),
}))
</script>

<script setup lang="ts">
import { computed } from 'vue'
import { groundImage } from './ground'
import MapGround from './MapGround.vue'
import { WORLD_DECOR, WORLD_MAP, overlaps, type Lod } from './maps'

// Le sol de la grande carte : une image des couleurs de ses terrains, et d'assez près, par-dessus, les herbes, les
// cailloux ou les flaques de chacun, en motifs qui se répètent. Sans l'image (un navigateur qui ne sait pas la dessiner),
// un voile de couleur par région.
const props = defineProps<{ area: Area | null; lod: Lod }>()

const href = groundImage()
const regions = computed(() => {
  const shown = props.area
  return shown && props.lod !== 'far' ? REGIONS.filter((region) => overlaps(shown, region.bounds)) : []
})
const patches = computed(() => {
  const shown = props.area
  return shown && props.lod !== 'far' ? WORLD_DECOR.patches.filter((tile) => overlaps(shown, tile)) : []
})
</script>

<template>
  <defs>
    <pattern
      v-for="(picture, name) in PATTERNS"
      :id="`ground-${name}`"
      :key="name"
      :width="PATTERN"
      :height="PATTERN"
      patternUnits="userSpaceOnUse"
    >
      <image :href="grain" :width="PATTERN" :height="PATTERN" :class="{ faint: lod !== 'near' }" />
      <image :href="picture" :width="PATTERN" :height="PATTERN" :class="{ faint: lod !== 'near' }" />
    </pattern>
  </defs>
  <template v-if="href">
    <image :href="href" :width="WORLD_MAP.width" :height="WORLD_MAP.height" preserveAspectRatio="none" class="colours" />
    <polygon
      v-for="region in regions"
      :key="`ground-${region.key}`"
      :points="region.points"
      :fill="`url(#ground-${region.terrain})`"
      class="detail"
    />
  </template>
  <MapGround v-else id="world" :width="WORLD_MAP.width" :height="WORLD_MAP.height" :patches="patches">
    <template #terrain>
      <g clip-path="url(#world-map-clip)">
        <polygon
          v-for="region in REGION_SHAPES"
          :key="`region-${region.key}`"
          :points="region.points"
          class="region"
          :class="region.terrain"
        />
      </g>
    </template>
  </MapGround>
</template>

<style scoped>
.colours,
.detail {
  pointer-events: none;
}

/* D'assez loin, les cailloux et les herbes s'effacent un peu : on ne voit pas que le motif se répète. */
.faint {
  opacity: 0.6;
}

/* Sans l'image du sol : un voile par région, de la couleur de son terrain. */
.region.plains {
  fill: var(--map-plains);
  opacity: 0.3;
}

.region.forest {
  fill: var(--map-forest);
  opacity: 0.55;
}

.region.hills {
  fill: var(--map-hills);
  opacity: 0.35;
}

.region.marsh {
  fill: var(--map-marsh);
  opacity: 0.5;
}

.region.ancient {
  fill: var(--map-ancient);
  opacity: 0.4;
}
</style>
