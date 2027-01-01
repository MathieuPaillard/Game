import { expect, it } from 'vitest'
import { MONSTER_FILMS, MONSTER_PICTURES } from './monsterPictures'

// Un film mal nommé ne se verrait qu'en jeu : le monstre disparaîtrait le temps d'un geste.
it('chaque monstre a tous ses films', () => {
  expect(Object.keys(MONSTER_FILMS).sort()).toEqual(Object.keys(MONSTER_PICTURES).sort())
  for (const films of Object.values(MONSTER_FILMS)) {
    const files = Object.values(films).map((film) => film.href)
    expect(files).not.toContain('')
    expect(new Set(files).size).toBe(files.length)
  }
})
