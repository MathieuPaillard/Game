import { expect, it } from 'vitest'
import { RACES } from '../game/config'
import { scoutFilm, scoutPicture } from './MapPicture'

// Une image mal nommée ne se verrait qu'en jeu.
it('l’éclaireur de chaque peuple a son image et sa course, de face et de dos', () => {
  const files = RACES.flatMap(({ id }) => [scoutPicture(id).href, scoutFilm(id, false).href, scoutFilm(id, true).href])
  expect(files).not.toContain('')
  expect(new Set(files).size).toBe(files.length)
})
