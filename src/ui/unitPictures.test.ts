import { expect, it } from 'vitest'
import { FAMILIES, RACES, UNIT_IDS } from '../game/config'
import { STRIKE_FRAMES, STRIKE_WIDE, unitPicture, unitStrike } from './unitPictures'

// Une image mal nommée ne se verrait qu'en jeu : la troupe n'aurait plus de dessin.
it('chaque troupe a une image et une attaque à chacun de ses rangs, et aucune ne sert deux fois', () => {
  const files = [...UNIT_IDS.map((id) => unitPicture(id, 'humans')), ...UNIT_IDS.map((id) => unitStrike(id, 'humans'))]
  expect(files).not.toContain('')
  expect(new Set(files).size).toBe(files.length)
})

it('chaque peuple a ses propres images et ses propres attaques pour ses quatre troupes de base, et les mêmes que tous pour les autres', () => {
  // À tous leurs rangs : « warrior », puis « warrior2 » à « warrior5 ».
  const base = UNIT_IDS.filter((id) => FAMILIES.some((family) => id.replace(/\d$/, '') === family))
  const own = RACES.flatMap(({ id }) => base.flatMap((unit) => [unitPicture(unit, id), unitStrike(unit, id)]))
  expect(own).not.toContain('')
  expect(new Set(own).size).toBe(RACES.length * base.length * 2)
  expect(base).toHaveLength(20)
  for (const { id } of RACES) expect(unitPicture('paladin2', id)).toBe(unitPicture('paladin2', 'humans'))
})

// Une image d'une autre taille montrerait sa troupe à une autre échelle, ou déformée.
it('toutes les images ont le même cadre, et chaque film la largeur de ses cases', () => {
  const contents = import.meta.glob<string>('./images/troupes/*.webp', { eager: true, query: '?inline', import: 'default' })
  for (const [name, url] of Object.entries(contents)) {
    const head = atob(url.slice(url.indexOf(',') + 1)).slice(0, 30)
    const size = (at: number) => 1 + head.charCodeAt(at) + head.charCodeAt(at + 1) * 256
    const width = name.includes('-attaque') ? STRIKE_FRAMES * STRIKE_WIDE * 198 : 198
    expect([name, size(24), size(27)]).toEqual([name, width, 252])
  }
})
