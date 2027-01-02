import { expect, it } from 'vitest'
import { HEROES } from '../game/config'
import { heroPicture } from './heroPictures'

// Une image mal nommée ne se verrait qu'en jeu.
it('chaque héros a sa figurine, et aucune ne sert deux fois', () => {
  const files = HEROES.map((hero) => heroPicture(hero.id))
  expect(files).not.toContain('')
  expect(new Set(files).size).toBe(files.length)
})
