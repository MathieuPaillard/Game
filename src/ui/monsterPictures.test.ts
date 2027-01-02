import { expect, it } from 'vitest'
import { BOSSES } from '../game/config'
import { MONSTER_FILMS, MONSTER_PICTURES } from './monsterPictures'

// Un film mal nommé ne se verrait qu'en jeu : le monstre disparaîtrait le temps d'un geste.
it('chaque monstre a tous ses films', () => {
  expect(Object.keys(MONSTER_FILMS).sort()).toEqual(Object.keys(MONSTER_PICTURES).sort())
  for (const [id, { walk, walkBack, ...films }] of Object.entries(MONSTER_FILMS)) {
    // (Un boss garde sa place : au lieu de marcher, il se repose.)
    const walks = BOSSES.some((boss) => boss.id === id) ? [] : [walk, walkBack]
    const files = [...walks, ...Object.values(films)].map((film) => film.href)
    expect(files).not.toContain('')
    expect(new Set(files).size).toBe(files.length)
  }
})
