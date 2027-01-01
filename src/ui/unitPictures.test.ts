import { expect, it } from 'vitest'
import { UNIT_IDS } from '../game/config'
import { UNIT_STRIKES, unitPicture } from './unitPictures'

// Une image mal nommée ne se verrait qu'en jeu : la troupe n'aurait plus de dessin.
it('chaque troupe a une image à chacun de ses rangs, et aucune ne sert deux fois', () => {
  const files = [...UNIT_IDS.map(unitPicture), ...Object.values(UNIT_STRIKES).map(({ href }) => href)]
  expect(files).not.toContain('')
  expect(new Set(files).size).toBe(files.length)
})

// Une image d'une autre taille montrerait sa troupe à une autre échelle, ou déformée.
it('toutes les images ont le même cadre, et chaque film la largeur de ses cases', () => {
  const contents = import.meta.glob<string>('./images/troupes/*.webp', { eager: true, query: '?inline', import: 'default' })
  for (const [name, url] of Object.entries(contents)) {
    const head = atob(url.slice(url.indexOf(',') + 1)).slice(0, 30)
    const size = (at: number) => 1 + head.charCodeAt(at) + head.charCodeAt(at + 1) * 256
    const width = name.includes('-attaque') ? 6 * 1.5 * 198 : 198 // six cases, chacune large d'une image et demie
    expect([name, size(24), size(27)]).toEqual([name, width, 252])
  }
})
