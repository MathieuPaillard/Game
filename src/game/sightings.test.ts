import { describe, expect, it } from 'vitest'
import { ARMY_SIZES, FOG_CELL, SIGHT_HORIZON_SECONDS, TRACE_SECONDS } from './config.ts'
import { emptyFog, isExplored, reveal } from './fog.ts'
import { distance } from './rules.ts'
import { sightArmy, type ArmyTrace } from './sightings.ts'

const NOW = 1_000_000
const SECOND = 1000
/** Dix unités par seconde, droit vers l'est, pendant deux minutes ; puis au combat. */
const TRACE: ArmyTrace = {
  army: 3,
  troops: 120,
  route: [
    { x: 2050, y: 2050 },
    { x: 3250, y: 2050 },
  ],
  departAt: NOW,
  arriveAt: NOW + 120 * SECOND,
  halt: 'fighting',
  until: NOW + (120 + TRACE_SECONDS) * SECOND,
  againstPlayer: null,
  againstGuild: null,
}
const CLEAR = reveal(emptyFog(), { x: 2600, y: 2050 }, 2000)

describe('les armées des autres joueurs', () => {
  it('ne montre que le bout de chemin à venir, sans dire où elle va ni combien elle compte', () => {
    const seen = sightArmy(TRACE, CLEAR, NOW + 10 * SECOND)!
    expect(seen.route).toEqual([
      { x: 2150, y: 2050 },
      { x: 2150 + 10 * SIGHT_HORIZON_SECONDS, y: 2050 },
    ])
    expect(seen.then).toBe('marching')
    expect(seen.arriveAt).toBe(NOW + (10 + SIGHT_HORIZON_SECONDS) * SECOND)
    expect(ARMY_SIZES.map((size) => size.id)).toContain(seen.size)
    expect(Object.keys(seen).sort()).toEqual(['arriveAt', 'departAt', 'race', 'route', 'size', 'then'])
  })

  it('dit ce qu’elle fait une fois arrivée, puis l’oublie sans nouvelles de son joueur', () => {
    expect(sightArmy(TRACE, CLEAR, NOW + 110 * SECOND)).toMatchObject({ then: 'fighting', arriveAt: TRACE.arriveAt })
    expect(sightArmy(TRACE, CLEAR, NOW + 130 * SECOND)).toMatchObject({ then: 'fighting', route: [{ x: 3250, y: 2050 }] })
    expect(sightArmy(TRACE, CLEAR, TRACE.until!)).toBeNull()
  })

  it('suit les détours du chemin', () => {
    const corner = { x: 2250, y: 2050 }
    const bent = { ...TRACE, route: [TRACE.route[0], corner, { x: 2250, y: 3050 }] }
    expect(sightArmy(bent, CLEAR, NOW)!.route).toEqual([TRACE.route[0], corner, { x: 2250, y: 2250 }])
  })

  it('la perd de vue au bord de la brume, et ne la montre pas dessous', () => {
    const edge = reveal(emptyFog(), { x: 2050, y: 2050 }, 200)
    const seen = sightArmy(TRACE, edge, NOW)!
    expect(seen.then).toBe('gone')
    const last = seen.route[1]
    expect(isExplored(edge, last)).toBe(true)
    expect(distance(last, TRACE.route[0])).toBeGreaterThan(FOG_CELL)
    expect(seen.arriveAt).toBeLessThan(NOW + SIGHT_HORIZON_SECONDS * SECOND)
    expect(sightArmy(TRACE, edge, NOW + 60 * SECOND)).toBeNull()
  })
})
