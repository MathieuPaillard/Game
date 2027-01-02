import { describe, expect, it } from 'vitest'
import type { ForeignArmy } from './api'
import { doing, doingText, foreignPosition } from './foreignArmies'

const ARMY: ForeignArmy = {
  key: '2-1',
  account: 2,
  army: 1,
  race: 'elves',
  name: 'Morgane',
  guild: null,
  size: 'medium',
  route: [
    { x: 100, y: 100 },
    { x: 200, y: 0 },
  ],
  departAt: 0,
  arriveAt: 10_000,
  then: 'gone',
}

describe('une armée d’un autre joueur, entre deux lectures du serveur', () => {
  it('avance sur son bout de chemin, puis sort de la vue', () => {
    expect(foreignPosition(ARMY, 5000).x).toBeCloseTo(150)
    expect(doingText(ARMY, 5000)).toBe('En marche vers le nord-est')
    expect(doing(ARMY, 10_000)).toBe('gone')
  })

  it('attend la prochaine lecture au bout du chemin connu', () => {
    const waiting = { ...ARMY, then: 'marching' as const }
    expect(foreignPosition(waiting, 20_000)).toEqual({ x: 200, y: 0 })
    expect(doingText(waiting, 20_000)).toBe('En marche')
  })

  it('dit vers où elle marche, dans les huit directions', () => {
    const toward = (x: number, y: number) => doingText({ ...ARMY, route: [ARMY.route[0], { x: 100 + x, y: 100 + y }] }, 0)
    expect(toward(50, 0)).toBe('En marche vers l’est')
    expect(toward(-50, 0)).toBe('En marche vers l’ouest')
    expect(toward(0, 50)).toBe('En marche vers le sud')
    expect(toward(-50, -50)).toBe('En marche vers le nord-ouest')
  })
})
