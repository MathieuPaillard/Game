<script setup lang="ts">
import { computed } from 'vue'
import type { UnitId } from '../game/config'
import { UNIT_STRIKES, unitPicture } from './unitPictures'

// Une troupe au combat : à chaque manche (`blow` change), elle porte son coup une fois, puis reprend sa pose. Sans
// animation dessinée, elle garde son image fixe.
const props = defineProps<{ id: UnitId; blow: number }>()
const strike = computed(() => UNIT_STRIKES[props.id])
</script>

<template>
  <span class="fighter">
    <span
      v-if="strike"
      class="frame"
      :style="{
        left: `${strike.x * 100}%`,
        top: `${strike.y * 100}%`,
        width: `${strike.scale * 100}%`,
        height: `${strike.scale * 100}%`,
      }"
    >
      <img
        :key="blow"
        :class="{ strike: blow > 0 }"
        :src="strike.href"
        alt=""
        :style="{
          width: `${strike.frames * 100}%`,
          animationDuration: `${strike.seconds}s`,
          animationTimingFunction: `steps(${strike.frames})`,
        }"
      />
    </span>
    <img v-else class="still" :src="unitPicture(id)" alt="" />
  </span>
</template>

<style scoped>
.fighter {
  position: relative;
  display: block;
}

.still {
  display: block;
  width: 100%;
  height: 100%;
}

/* Le coup déborde de l'image, par-dessus le nom de la troupe. */
.frame {
  position: absolute;
  z-index: 1;
  overflow: hidden;
  pointer-events: none;
}

.frame img {
  display: block;
  max-width: none;
  height: 100%;
}

.strike {
  animation: strike 0.75s 1;
}

@keyframes strike {
  to {
    transform: translateX(-100%);
  }
}
</style>
