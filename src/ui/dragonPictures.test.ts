import { expect, it } from 'vitest'
import { DRAGON_MAX_LEVEL, DRAGON_NATURES } from '../game/config'
import { dragonAge, dragonFilm, dragonPicture, dragonSize, type DragonMove } from './dragonPictures'

const MOVES: DragonMove[] = ['idle', 'walk', 'walkBack', 'bite', 'breath', 'fallen', 'victory']

// Une image mal nommée ne se verrait qu'en jeu.
it('chaque nature a ses cinq âges, et chaque âge tous ses gestes', () => {
  const files = DRAGON_NATURES.flatMap(({ id }) =>
    [1, 3, 5, 7, 9].flatMap((level) => [dragonPicture(id, level).href, ...MOVES.map((move) => dragonFilm(id, level, move).href)]),
  )
  expect(files).not.toContain('')
  expect(new Set(files).size).toBe(4 * 5 * 8)
})

it('il grandit à chaque niveau, et change d’âge tous les deux niveaux', () => {
  const levels = Array.from({ length: DRAGON_MAX_LEVEL }, (_, i) => i + 1)
  expect(levels.map(dragonAge)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5])
  for (const level of levels.slice(1)) expect(dragonSize(level)).toBeGreaterThan(dragonSize(level - 1))
})
