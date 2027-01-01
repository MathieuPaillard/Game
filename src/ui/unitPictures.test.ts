import { expect, it } from 'vitest'
import { UNIT_IDS } from '../game/config'
import { UNIT_STRIKES, unitPicture } from './unitPictures'

// Une image mal nommée ne se verrait qu'en jeu : la troupe n'aurait plus de dessin.
it('chaque troupe a une image à chacun de ses rangs, et aucune ne sert deux fois', () => {
  const files = [...UNIT_IDS.map(unitPicture), ...Object.values(UNIT_STRIKES).map(({ href }) => href)]
  expect(files).not.toContain('')
  expect(new Set(files).size).toBe(files.length)
})
