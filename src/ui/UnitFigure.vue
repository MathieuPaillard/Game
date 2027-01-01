<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { RaceId, UnitId } from '../game/config'
import { STRIKE_FRAMES, STRIKE_WIDE, unitPicture, unitStrike } from './unitPictures'

// Une troupe au combat : à chaque manche (`blow` change), elle porte son coup une fois, puis reprend sa pose. Son image
// fixe tient la place tant que l'attaque n'est pas chargée ; sans attaque dessinée, c'est elle qui s'élance.
const props = defineProps<{ id: UnitId; race: RaceId; blow: number }>()
const strike = computed(() => unitStrike(props.id, props.race))
const loaded = ref(false)
watch(
  () => [props.id, props.race],
  () => (loaded.value = false),
)
</script>

<template>
  <span class="fighter">
    <img
      v-if="!loaded"
      :key="strike ? 0 : blow"
      class="still"
      :class="{ lunge: !strike && blow > 0 }"
      :src="unitPicture(id, race)"
      alt=""
    />
    <span v-if="strike" class="frame" :style="{ width: `${STRIKE_WIDE * 100}%` }">
      <img
        :key="blow"
        :class="{ strike: blow > 0 }"
        :src="strike"
        alt=""
        :style="{ width: `${STRIKE_FRAMES * 100}%`, animationTimingFunction: `steps(${STRIKE_FRAMES})` }"
        @load="loaded = true"
      />
    </span>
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
  top: 0;
  left: 0;
  height: 100%;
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

/* Un élan vers l'adversaire, à droite, puis retour à sa place. */
.lunge {
  animation: lunge 0.5s ease-out 1;
}

@keyframes lunge {
  25% {
    transform: translateX(-6%) rotate(-4deg);
  }

  50% {
    transform: translateX(16%) rotate(7deg);
  }
}

@keyframes strike {
  to {
    transform: translateX(-100%);
  }
}
</style>
