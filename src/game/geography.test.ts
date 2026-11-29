import { describe, expect, it } from 'vitest'
import { BARRIERS, MAP_SIZE, PLACES, ZONES } from './config.ts'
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

describe('la carte commune', () => {
  it('ses montagnes ont des coins entiers, sur la carte : tout le monde a la même carte', () => {
    for (const polygon of [...mountains, ...gates]) {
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
    expect(zoneAt({ x: MAP_CENTER.x + (BARRIERS[0].inner + BARRIERS[0].outer) / 2, y: MAP_CENTER.y })).toBeNull()
    // Chaque région de chaque zone se trouve à sa place, dans l'ordre (dans le sens des aiguilles d'une montre).
    for (const zone of ZONES) {
      const middle = zone.id === 1 ? 3200 : zone.id === 2 ? 1750 : 500
      zone.regions.forEach((region, k) => {
        const turn = ((k + 0.5) / zone.regions.length) * 2 * Math.PI
        const point = { x: MAP_CENTER.x + middle * Math.cos(turn), y: MAP_CENTER.y + middle * Math.sin(turn) }
        expect(regionAt(point)).toEqual({ zone: zone.id, index: k, region })
      })
    }
  })

  it('les cités naissent dans la zone extérieure, loin des montagnes et assez loin les unes des autres', () => {
    expect(starts).toHaveLength(ZONES[0].regions.length * 2 + 4)
    for (const start of starts) {
      expect(zoneAt(start)).toBe(ZONES[0].id)
      expect(insideAny(start, closed)).toBe(false)
      expect(start.x > 0 && start.x < MAP_SIZE && start.y > 0 && start.y < MAP_SIZE).toBe(true)
    }
    for (let i = 0; i < starts.length; i++) {
      for (let j = i + 1; j < starts.length; j++) expect(distance(starts[i], starts[j])).toBeGreaterThan(1000)
    }
    // Chaque région de la zone extérieure accueille deux cités sur l'anneau.
    for (let k = 0; k < ZONES[0].regions.length; k++) {
      expect(starts.slice(0, -4).filter((start) => regionAt(start)?.index === k)).toHaveLength(2)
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
      // De l'entrée, on gagne le cirque ; mais sa porte fermée barre le chemin vers le centre.
      expect(findRoute(pass.entrance, pass.gateFront, closed, BOUNDS)).not.toBeNull()
    }
  })

  it('les barrières sont fermées, sauf par les portes des grands campements', () => {
    const route = (from: { x: number; y: number }, obstacles: typeof mountains) => findRoute(from, MAP_CENTER, obstacles, BOUNDS)
    // Portes fermées, aucune cité n'atteint le centre, ni les Terres sauvages.
    const wilds = { x: MAP_CENTER.x + 1750, y: MAP_CENTER.y }
    for (const start of starts.slice(0, 3)) {
      expect(route(start, closed)).toBeNull()
      expect(findRoute(start, wilds, closed, BOUNDS)).toBeNull()
    }
    // Portes ouvertes, chaque cité peut aller jusqu'au centre.
    for (const start of starts) expect(route(start, mountains)).not.toBeNull()
  })

  it('les lieux à tenir sont dans leur zone et leur région, à l’écart des montagnes', () => {
    expect(places).toHaveLength(PLACES.length)
    for (const place of places) {
      expect(insideAny(place.position, closed)).toBe(false)
      expect(regionAt(place.position)).toMatchObject({ zone: place.zone, index: place.region })
    }
  })
})
