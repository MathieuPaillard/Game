import { ref, watch } from 'vue'

/**
 * De quel côté se tourne ce qui marche sur la grande carte, d'après son dernier bout de chemin : à gauche ou à droite,
 * de face ou de dos. En miroir, deux films suffisent donc à quatre directions.
 */
export function useHeading(position: () => { x: number; y: number }, startsLeft = false) {
  const leftward = ref(startsLeft)
  const away = ref(false)
  let turnedAt = { x: position().x, y: position().y }
  watch(
    () => [position().x, position().y],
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
  return { leftward, away }
}
