import { describe, expect, it } from 'vitest'
import { BARRIERS, GREAT_TEMPLES, MAP_SIZE, START_CLEAR, START_INNER, ZONES } from './config.ts'
import { GEOGRAPHY, MAP_CENTER, radiusOf, regionAt, zoneAt } from './geography.ts'
import { findRoute, insideAny } from './terrain.ts'

const BOUNDS = { width: MAP_SIZE, height: MAP_SIZE }
const { mountains, passes, starts, places } = GEOGRAPHY
const gates = passes.map((pass) => pass.gate)
/** Les montagnes et toutes les portes, fermées. */
const closed = [...mountains, ...gates]

function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2)
}

/** Un point à cette distance du centre, dans cette direction (en tours). */
function at(radius: number, turns: number) {
  const angle = turns * 2 * Math.PI
  return { x: MAP_CENTER.x + radius * Math.cos(angle), y: MAP_CENTER.y + radius * Math.sin(angle) }
}

describe('la carte commune', () => {
  it('ses montagnes ont des coins entiers, sur la carte : tout le monde a la même carte', () => {
    for (const polygon of closed) {
      for (const point of polygon) {
        expect(Number.isInteger(point.x) && Number.isInteger(point.y)).toBe(true)
        expect(point.x >= 0 && point.x <= MAP_SIZE && point.y >= 0 && point.y <= MAP_SIZE).toBe(true)
      }
    }
  })

  it('ses zones forment des anneaux autour du centre, chacune partagée en régions', () => {
    expect(zoneAt(MAP_CENTER)).toBe(ZONES[ZONES.length - 1].id)
    expect(zoneAt({ x: 10, y: 10 })).toBe(ZONES[0].id)
    // L'anneau d'une barrière n'appartient à aucune zone.
    expect(zoneAt(at((BARRIERS[0].inner + BARRIERS[0].outer) / 2, 0.3))).toBeNull()
    // Chaque région de chaque zone se trouve à sa place, dans l'ordre (dans le sens des aiguilles d'une montre).
    const middles: Record<number, number> = { 1: 6500, 2: 3500, 3: 1000 }
    for (const zone of ZONES) {
      zone.regions.forEach((region, k) => {
        expect(regionAt(at(middles[zone.id], (k + 0.5) / zone.regions.length))).toEqual({ zone: zone.id, index: k, region })
      })
    }
  })

  it('les cités naissent par milliers dans la zone extérieure, loin des montagnes et chacune à sa place', () => {
    expect(starts.length).toBeGreaterThan(1500)
    for (const start of starts) {
      expect(zoneAt(start)).toBe(ZONES[0].id)
      expect(radiusOf(start)).toBeGreaterThanOrEqual(START_INNER)
      expect(Number.isInteger(start.x) && Number.isInteger(start.y)).toBe(true)
      expect(start.x > 0 && start.x < MAP_SIZE && start.y > 0 && start.y < MAP_SIZE).toBe(true)
    }
    expect(starts.some((start) => insideAny(start, closed))).toBe(false)
    // Deux cités ne sont jamais l'une sur l'autre.
    let closest = Infinity
    for (let i = 0; i < starts.length; i++) {
      for (let j = i + 1; j < starts.length; j++) closest = Math.min(closest, distance(starts[i], starts[j]))
    }
    expect(closest).toBeGreaterThan(100)
    // Chaque région des Marches en accueille beaucoup.
    for (let k = 0; k < ZONES[0].regions.length; k++) {
      expect(starts.filter((start) => regionAt(start)?.index === k).length).toBeGreaterThan(50)
    }
  })

  it('chaque passage a son cirque : une entrée du côté extérieur, une porte du côté du centre', () => {
    expect(passes).toHaveLength(BARRIERS.reduce((sum, barrier) => sum + barrier.passes, 0))
    for (const pass of passes) {
      expect(insideAny(pass.entrance, closed)).toBe(false)
      expect(insideAny(pass.gateFront, closed)).toBe(false)
      expect(insideAny(pass.center, closed)).toBe(false)
      expect(radiusOf(pass.entrance)).toBeGreaterThan(radiusOf(pass.center))
      expect(radiusOf(pass.gateFront)).toBeLessThan(radiusOf(pass.center))
      // De l'entrée, on gagne le cirque ; aucune cité ne bouche l'entrée.
      expect(findRoute(pass.entrance, pass.gateFront, closed, BOUNDS)).not.toBeNull()
      expect(starts.every((start) => distance(start, pass.entrance) >= START_CLEAR)).toBe(true)
    }
  })

  it('les barrières sont fermées, sauf par les portes des grands campements', () => {
    const sample = starts.filter((_, i) => i % 97 === 0)
    // Portes fermées, aucune cité n'atteint le centre, ni les Terres sauvages.
    const wilds = at(3500, 0.3)
    for (const start of sample.slice(0, 3)) {
      expect(findRoute(start, MAP_CENTER, closed, BOUNDS)).toBeNull()
      expect(findRoute(start, wilds, closed, BOUNDS)).toBeNull()
    }
    // Portes ouvertes, chaque cité peut aller jusqu'au centre.
    for (const start of sample) expect(findRoute(start, MAP_CENTER, mountains, BOUNDS)).not.toBeNull()
  })

  it('les lieux saints : un par région, des Marches aux Terres sauvages, et au Cœur les grands temples et l’autel', () => {
    expect(places).toHaveLength(ZONES[0].regions.length + ZONES[1].regions.length + GREAT_TEMPLES + 1)
    expect(new Set(places.map((place) => place.id)).size).toBe(places.length)
    for (const place of places) {
      expect(insideAny(place.position, closed)).toBe(false)
      expect(regionAt(place.position)).toMatchObject({ zone: place.zone, index: place.region })
      expect(starts.every((start) => distance(start, place.position) >= START_CLEAR)).toBe(true)
    }
    expect(places.find((place) => place.kind === 'altar')?.position).toEqual(MAP_CENTER)
  })
})
