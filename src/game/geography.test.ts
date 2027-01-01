import { describe, expect, it } from 'vitest'
import {
  BARRIERS,
  CAMP_KINDS,
  COL_WIDTH,
  ENCAMPMENT_LEVELS,
  GREAT_TEMPLES,
  MAP_SIZE,
  START_CAMP_CLEAR,
  START_CLEAR,
  START_SPOT_CLEAR,
  START_INNER,
  RIDGE_COLS,
  START_SPACING,
  LEVEL_SPREAD,
  ZONES,
  ZONE_LEVELS,
  type Point,
} from './config.ts'
import {
  GEOGRAPHY,
  MAP_CENTER,
  bandSpotsNear,
  campKindAt,
  campSpotsNear,
  freeStart,
  levelAround,
  levelOf,
  levelRange,
  nodeSpotsNear,
  placeKey,
  radiusOf,
  raidGatesAround,
  regionAt,
  sideOf,
  soloStart,
  zoneAt,
} from './geography.ts'
import { clear, findRoute, insideAny, routeLength } from './terrain.ts'

const BOUNDS = { width: MAP_SIZE, height: MAP_SIZE }
const { mountains, passes, starts, places, encampments } = GEOGRAPHY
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
        // Les crêtes des Marches dépassent un peu du bord : on ne peut pas en faire le tour par là.
        expect(point.x >= -600 && point.x <= MAP_SIZE + 600 && point.y >= -600 && point.y <= MAP_SIZE + 600).toBe(true)
      }
    }
  })

  it('ses zones forment des anneaux autour du centre, chacune partagée en régions', () => {
    expect(zoneAt(MAP_CENTER)).toBe(ZONES[ZONES.length - 1].id)
    expect(zoneAt({ x: 10, y: 10 })).toBe(ZONES[0].id)
    // La chaîne d'une barrière couvre toujours le milieu de son anneau : on est d'un côté ou de l'autre.
    const middle = (BARRIERS[0].inner + BARRIERS[0].outer) / 2
    expect(zoneAt(at(middle + 1, 0.3))).toBe(ZONES[0].id)
    expect(zoneAt(at(middle - 1, 0.3))).toBe(ZONES[1].id)
    for (let turns = 0; turns < 1; turns += 1 / 720) {
      for (const [b, barrier] of BARRIERS.entries()) {
        const point = at((barrier.inner + barrier.outer) / 2, turns)
        const inCirque = GEOGRAPHY.passes.some(
          (pass) => pass.barrier === b && Math.hypot(point.x - pass.center.x, point.y - pass.center.y) < pass.radius + 150,
        )
        if (!inCirque) expect(insideAny(point, mountains)).toBe(true)
      }
    }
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

  it('entre deux régions voisines, une crête de montagnes, que l’on franchit par ses cols', () => {
    // Une crête par limite, dans chaque zone qui compte plusieurs régions.
    const limits = ZONES.slice(0, BARRIERS.length).reduce((sum, zone) => sum + (zone.regions.length > 1 ? zone.regions.length : 0), 0)
    expect(GEOGRAPHY.ridges).toHaveLength(limits)
    for (const ridge of GEOGRAPHY.ridges) {
      const count = ZONES[ridge.zone].regions.length
      expect(ridge.cols).toHaveLength(RIDGE_COLS[ridge.zone])
      // Ses cols sont libres.
      for (const col of ridge.cols) expect(insideAny(col, closed)).toBe(false)
      // Ailleurs, sa crête barre le chemin : un trait droit d'une région à la voisine la heurte, et le
      // chemin passe par un col.
      const onMap = (p: { x: number; y: number }) => p.x > 300 && p.y > 300 && p.x < MAP_SIZE - 300 && p.y < MAP_SIZE - 300
      // De part et d'autre d'un point de la crête : dans le sens des aiguilles d'une montre (vers la région
      // `limit`), et à l'opposé, sur des terres libres, loin des cols.
      const across = (crest: { x: number; y: number }) => {
        const r = radiusOf(crest)
        const along = { x: -(crest.y - MAP_CENTER.y) / r, y: (crest.x - MAP_CENTER.x) / r }
        return {
          after: { x: Math.round(crest.x + 400 * along.x), y: Math.round(crest.y + 400 * along.y) },
          before: { x: Math.round(crest.x - 400 * along.x), y: Math.round(crest.y - 400 * along.y) },
        }
      }
      const crest = ridge.line.find((point) => {
        const { before, after } = across(point)
        return (
          ridge.cols.every((col) => distance(point, col) > COL_WIDTH / 2 + 250) &&
          insideAny(point, mountains) &&
          [before, after].every((p) => onMap(p) && !insideAny(p, closed))
        )
      })!
      expect(crest).toBeDefined()
      const { before, after } = across(crest)
      expect(regionAt(after).index).toBe(ridge.limit)
      expect(regionAt(before).index).toBe((ridge.limit - 1 + count) % count)
      expect(clear(before, after, closed)).toBe(false)
      const route = findRoute(before, after, mountains, BOUNDS, gates)
      expect(route).not.toBeNull()
      expect(routeLength(route!)).toBeGreaterThan(distance(before, after) + 50)
      // Il passe par l'un de ses cols.
      expect(ridge.cols.some((col) => route!.some((point) => distance(point, col) < COL_WIDTH))).toBe(true)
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

  it('la force des monstres monte zone par zone, du bord extérieur de chacune jusqu’à sa barrière', () => {
    // Le long de rayons, vers le centre : jamais plus faible en avançant, du niveau 1 au bord de la carte au 21 au centre.
    for (const turns of [0, 0.125, 0.3, 0.625]) {
      const edge = Math.min(MAP_SIZE / 2 / Math.abs(Math.cos(turns * 2 * Math.PI)), MAP_SIZE / 2 / Math.abs(Math.sin(turns * 2 * Math.PI)))
      let last = 0
      for (let radius = edge - 20; radius >= 0; radius -= 25) {
        const level = levelOf(at(radius, turns))
        expect(level).toBeGreaterThanOrEqual(last)
        last = level
      }
      expect(levelOf(at(edge - 20, turns))).toBe(1)
    }
    expect(levelOf(MAP_CENTER)).toBe(ZONE_LEVELS[2][1])
    // Chaque zone a ses niveaux : le plus fort près de sa barrière, le plus faible de la suivante juste derrière.
    expect(levelOf(at(BARRIERS[0].outer + 10, 0.3))).toBe(ZONE_LEVELS[0][1])
    expect(levelOf(at(BARRIERS[0].inner - 10, 0.3))).toBe(ZONE_LEVELS[1][0])
    expect(levelOf(at(BARRIERS[1].outer + 10, 0.3))).toBe(ZONE_LEVELS[1][1])
    expect(levelOf(at(BARRIERS[1].inner - 10, 0.3))).toBe(ZONE_LEVELS[2][0])
  })

  it('les places des camps : dans les Marches, sur des terres libres, loin des places de départ ; la sorte du niveau de l’endroit', () => {
    // Autour de chaque place de départ du bord, assez de places pour quelques camps.
    for (const city of [soloStart(1), soloStart(7), soloStart(42)]) {
      const spots = campSpotsNear(city, 1000)
      expect(spots.length).toBeGreaterThan(4)
      expect(campSpotsNear(city, 1000)).toEqual(spots)
      for (const spot of spots) {
        expect(distance(spot, city)).toBeLessThanOrEqual(1000)
        expect(zoneAt(spot)).toBe(ZONES[0].id)
        expect(insideAny(spot, closed)).toBe(false)
        expect(starts.every((start) => distance(start, spot) >= START_CAMP_CLEAR)).toBe(true)
        expect(places.every((place) => distance(place.position, spot) > 250)).toBe(true)
      }
    }
    // Au-delà de la première barrière, aucune place (les camps des zones profondes viendront plus tard).
    const deeper = at(BARRIERS[0].inner - 600, 0.3)
    expect(campSpotsNear(deeper, 400)).toEqual([])
    // La sorte d'un camp : d'un niveau proche de celui de l'endroit, jusqu'au Nid de la vouivre.
    for (const point of [soloStart(1), at(BARRIERS[0].outer + 10, 0.3), at(BARRIERS[0].outer + 1500, 0.6)]) {
      for (const draw of [0, 0.3, 0.6, 0.99]) {
        const kind = CAMP_KINDS.find((def) => def.id === campKindAt(point, draw))!
        expect(kind.level).toBe(Math.min(5, levelAround(point, draw)))
      }
    }
  })

  it('autour d’un même endroit vivent des monstres faibles et des forts, sans sortir des niveaux de sa zone', () => {
    expect(LEVEL_SPREAD.reduce((sum, [, share]) => sum + share, 0)).toBeCloseTo(1)
    const edge = soloStart(1)
    const steps = LEVEL_SPREAD.map(([step]) => step)
    for (const point of [edge, at(BARRIERS[0].outer + 1500, 0.6), at(BARRIERS[0].inner - 600, 0.3)]) {
      const [min, max] = levelRange(point)
      const levels = Array.from({ length: 100 }, (_, k) => levelAround(point, k / 100))
      expect(Math.min(...levels)).toBe(Math.max(min, levelOf(point) + Math.min(...steps)))
      expect(Math.max(...levels)).toBe(Math.min(max, levelOf(point) + Math.max(...steps)))
    }
    // Au bord de la carte, où naissent les cités, le niveau 1 est le plus courant.
    const around = Array.from({ length: 100 }, (_, k) => levelAround(edge, k / 100))
    expect(around.filter((level) => level === 1).length).toBeGreaterThan(40)
  })

  it('chaque passage a son grand campement : ses bandes et ses pièges dans son cirque, et au-delà de sa porte, la zone suivante', () => {
    expect(encampments.map((def) => def.id)).toEqual(passes.map((pass) => pass.id))
    expect(new Set(encampments.map((def) => def.name)).size).toBe(encampments.length)
    passes.forEach((pass, i) => {
      const def = encampments[i]
      expect(def).toMatchObject({
        barrier: pass.barrier,
        center: pass.center,
        radius: pass.radius,
        gate: pass.gate,
        gateFront: pass.gateFront,
      })
      for (const band of def.bands) {
        // Une patrouille fait sa ronde sans sortir du cirque.
        expect(distance(band.home, pass.center)).toBeLessThan(pass.radius - (band.still ? 0 : 60))
        expect(band.level).toBe(ENCAMPMENT_LEVELS[pass.barrier] + (band.kind === 'warlord' ? 1 : 0))
      }
      expect(def.bands.filter((band) => band.kind === 'keeper')).toHaveLength(1)
      for (const trap of def.traps) expect(distance(trap, pass.center)).toBeLessThan(pass.radius)
      // L'entrée et le cirque sont de ce côté-ci de la porte ; la zone suivante, au-delà.
      expect(def.beyond(pass.entrance)).toBe(false)
      expect(def.beyond(pass.center)).toBe(false)
      expect(def.beyond(pass.gateFront)).toBe(false)
      const past = at(radiusOf(pass.center) - pass.radius - 120, pass.angle)
      expect(def.beyond(past)).toBe(true)
      expect(sideOf(past)).toBe(pass.barrier + 1)
      expect(sideOf(pass.center)).toBe(pass.barrier)
      expect(sideOf(pass.entrance)).toBe(pass.barrier)
    })
  })

  it('les repaires des bandes et les places des gisements : sur des terres libres, loin des places des cités, toujours les mêmes', () => {
    const city = soloStart(7)
    const bands = bandSpotsNear(city, 1000)
    const nodes = nodeSpotsNear(city, 1000)
    // Assez pour remplir la zone d'une cité (8 bandes, 10 gisements au plus), même autour de ses voisines.
    expect(bands.length).toBeGreaterThan(14)
    expect(nodes.length).toBeGreaterThan(14)
    expect(bandSpotsNear(city, 1000)).toEqual(bands)
    for (const spot of [...bands, ...nodes]) {
      expect(distance(spot, city)).toBeLessThanOrEqual(1000)
      expect(insideAny(spot, closed)).toBe(false)
      // Chaque place de départ peut accueillir la cité d'un joueur : ni bande ni gisement ne s'y installe.
      expect(starts.every((start) => distance(start, spot) >= START_SPOT_CLEAR)).toBe(true)
    }
    // Près d'un cirque, aucun repaire dedans : il n'appartient qu'à son grand campement.
    const pass = passes[5]
    expect(bandSpotsNear(pass.center, 600).every((spot) => distance(spot, pass.center) > pass.radius)).toBe(true)
  })

  it('les raids partent autour de la cité, sans montagne ni porte entre eux et elle', () => {
    for (const start of starts.filter((_, i) => i % 41 === 0)) {
      const gates = raidGatesAround(start)
      expect(gates.length).toBeGreaterThan(0)
      for (const gate of gates) {
        expect(insideAny(gate, closed)).toBe(false)
        expect(clear(gate, start, closed)).toBe(true)
      }
    }
  })

  it('une cité qui joue seule naît au bord des Marches, à une place tirée de sa graine', () => {
    const city = soloStart(42)
    expect(soloStart(42)).toEqual(city)
    expect(starts).toContainEqual(city)
    expect(levelOf(city)).toBe(1)
    const seen = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => JSON.stringify(soloStart(seed))))
    expect(seen.size).toBeGreaterThan(4)
  })

  it('une cité du monde partagé prend une place libre, au bord des Marches tant qu’il en reste', () => {
    const first = freeStart(new Set(), 42)!
    expect(freeStart(new Set(), 42)).toEqual(first)
    expect(starts).toContainEqual(first)
    expect(levelOf(first)).toBe(1)
    // Une place prise ne se donne plus.
    expect(placeKey(freeStart(new Set([placeKey(first)]), 42)!)).not.toBe(placeKey(first))
    // Quand le bord est plein, la place suivante est un peu plus loin dans les Marches.
    const edge = new Set(starts.filter((start) => levelOf(start) === 1).map(placeKey))
    const next = freeStart(edge, 42)!
    expect(starts).toContainEqual(next)
    expect(levelOf(next)).toBe(Math.min(...starts.filter((start) => !edge.has(placeKey(start))).map(levelOf)))
    expect(levelOf(next)).toBeGreaterThan(1)
    // Plus aucune place : pas de place.
    expect(freeStart(new Set(starts.map(placeKey)), 42)).toBeNull()
  })

  it('le bord se remplit de proche en proche : la place libre la plus proche du dernier arrivé', () => {
    const gap = (a: Point, b: Point) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2)
    const taken = new Set<string>()
    let last = freeStart(taken, 42)!
    taken.add(placeKey(last))
    for (let i = 0; i < 6; i++) {
      const next = freeStart(taken, 42, last)!
      expect(levelOf(next)).toBe(1)
      // Aucune place libre du bord n'est plus près du dernier arrivé.
      const edge = starts.filter((start) => levelOf(start) === 1 && !taken.has(placeKey(start)))
      expect(Math.min(...edge.map((start) => gap(start, last)))).toBe(gap(next, last))
      // Une voisine : à quelques places de lui au plus (le bord a ses trous, près des montagnes).
      expect(gap(next, last)).toBeLessThan(START_SPACING * 4)
      taken.add(placeKey(next))
      last = next
    }
  })
})
