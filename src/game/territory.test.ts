import { describe, expect, it } from 'vitest'
import {
  FORT_HITS,
  FORT_HIT_GAP_SECONDS,
  FORT_REPAIR_SECONDS,
  GUILD_MAX_TOWERS,
  STRUCTURE_CAMP_CLEAR,
  STRUCTURE_NODE_CLEAR,
  STRUCTURE_SPACING,
  STRUCTURE_START_CLEAR,
  type Point,
  type Resources,
  type StructureKind,
} from './config.ts'
import { GEOGRAPHY, MOUNTAINS, campSpotsNear, nodeSpotsNear, placeKey, soloStart } from './geography.ts'
import {
  buildable,
  checkStructure,
  fortHits,
  fortSheltered,
  fortStrike,
  getStructure,
  holds,
  inTerritory,
  nearestBuildable,
  territoryPlace,
  type GuildStructure,
} from './territory.ts'
import { insideAny } from './terrain.ts'

const T0 = Date.UTC(2026, 0, 1)
const RICH: Resources = { food: 1e9, wood: 1e9, stone: 1e9, gold: 1e9, mana: 1e9 }
const FORT = getStructure('fort')
const TOWER = getStructure('tower')

function distance(a: Point, b: Point): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2)
}

/** Le premier endroit où l'on peut bâtir autour de `center`, entre ces distances (en cercles de plus en plus grands). */
function spotNear(center: Point, from: number, to: number, except: (point: Point) => boolean = () => false): Point {
  for (let radius = from; radius <= to; radius += 20) {
    for (let i = 0; i < 32; i++) {
      const angle = (i / 32) * 2 * Math.PI
      const point = { x: Math.round(center.x + radius * Math.cos(angle)), y: Math.round(center.y + radius * Math.sin(angle)) }
      if (buildable(point) && !except(point)) return point
    }
  }
  throw new Error('Aucun endroit où bâtir')
}

/** Un bâtiment d'une guilde, fini à T0 (ou à `endsAt`). */
function built(kind: StructureKind, point: Point, id = 1, guild = 1, endsAt = T0): GuildStructure {
  return { id, guild, kind, x: point.x, y: point.y, startedAt: endsAt - 1000, endsAt, hits: 0, hitAt: 0 }
}

const CITY = soloStart(7)
const FORT_SPOT = spotNear(CITY, 300, 1500)

describe('le territoire des guildes', () => {
  it('on ne bâtit que sur une terre libre des Marches : ni sur la place d’une cité, ni dans la montagne', () => {
    expect(checkStructure('fort', FORT_SPOT, [], [], RICH, T0)).toBeNull()
    // La place d'une cité, une montagne : non.
    expect(checkStructure('fort', CITY, [], [], RICH, T0)).toMatch(/terre libre/)
    const rock = MOUNTAINS[0][0]
    expect(insideAny(rock, MOUNTAINS) || !buildable(rock)).toBe(true)
    expect(checkStructure('fort', rock, [], [], RICH, T0)).toMatch(/terre libre/)
    // Un lieu saint non plus.
    const shrine = GEOGRAPHY.places[0].position
    expect(checkStructure('fort', shrine, [], [], RICH, T0)).toMatch(/terre libre/)
    // Touché sur la place d'une cité, on trouve l'endroit où bâtir le plus proche : à l'écart de la place, pas trop loin.
    const near = nearestBuildable(CITY)!
    expect(buildable(near)).toBe(true)
    expect(distance(near, CITY)).toBeGreaterThanOrEqual(STRUCTURE_START_CLEAR)
    expect(distance(near, CITY)).toBeLessThanOrEqual(200)
    expect(nearestBuildable(FORT_SPOT)).toEqual(FORT_SPOT)
    expect(nearestBuildable(CITY)).toEqual(near)
  })

  it('aucun camp ni gisement ne peut naître sous un fort ou une tour', () => {
    // Là où un gisement ou un camp peut naître, non ; on bâtit à l'écart, tout près.
    const nodeSpot = nodeSpotsNear(FORT_SPOT, 1500)[0]
    const campSpot = campSpotsNear(FORT_SPOT, 3000)[0]
    for (const [spot, clear] of [
      [nodeSpot, STRUCTURE_NODE_CLEAR],
      [campSpot, STRUCTURE_CAMP_CLEAR],
    ] as const) {
      expect(buildable(spot)).toBe(false)
      expect(checkStructure('fort', spot, [], [], RICH, T0)).toMatch(/camps et les gisements/)
      const aside = nearestBuildable(spot)
      if (aside) expect(distance(aside, spot)).toBeGreaterThanOrEqual(clear)
    }
    // Autour d'un endroit où l'on peut bâtir, aucun de ces endroits.
    expect(nodeSpotsNear(FORT_SPOT, STRUCTURE_NODE_CLEAR)).toEqual([])
    expect(campSpotsNear(FORT_SPOT, STRUCTURE_CAMP_CLEAR)).toEqual([])
  })

  it('le fort d’abord, une seule fois ; les tours sur la terre de ses bâtiments finis, à l’écart les unes des autres', () => {
    const fort = built('fort', FORT_SPOT)
    const inside = spotNear(FORT_SPOT, STRUCTURE_SPACING + 20, FORT.radius - 20)
    expect(checkStructure('tower', inside, [], [], RICH, T0)).toBe('Bâtis d’abord le fort de la guilde.')
    expect(checkStructure('fort', spotNear(FORT_SPOT, 2000, 4000), [fort], [], RICH, T0)).toBe('La guilde a déjà son fort.')
    expect(checkStructure('tower', inside, [fort], [], RICH, T0)).toBeNull()
    // Un fort encore en chantier ne tient pas sa terre.
    const unfinished = built('fort', FORT_SPOT, 1, 1, T0 + 1000)
    expect(holds(unfinished, inside, T0)).toBe(false)
    expect(checkStructure('tower', inside, [unfinished], [], RICH, T0)).toMatch(/territoire de la guilde/)
    // Hors de sa terre, ou trop près d'un autre de ses bâtiments : non.
    const outside = spotNear(FORT_SPOT, FORT.radius + 60, FORT.radius + 600)
    expect(checkStructure('tower', outside, [fort], [], RICH, T0)).toMatch(/territoire de la guilde/)
    const close = spotNear(FORT_SPOT, 60, STRUCTURE_SPACING - 20)
    expect(checkStructure('tower', close, [fort], [], RICH, T0)).toBe('Trop près d’un autre bâtiment de la guilde.')
    // Une tour finie, au bord de la terre du fort, l'agrandit : on peut bâtir sur la sienne, au-delà de celle du fort.
    const edge = spotNear(FORT_SPOT, FORT.radius - 150, FORT.radius - 20)
    const tower = built('tower', edge, 2)
    const farther = spotNear(edge, STRUCTURE_SPACING + 20, TOWER.radius - 10, (p) => distance(p, FORT_SPOT) <= FORT.radius + 10)
    expect(inTerritory(farther, [fort], T0)).toBe(false)
    expect(inTerritory(farther, [fort, tower], T0)).toBe(true)
    expect(checkStructure('tower', farther, [fort, tower], [], RICH, T0)).toBeNull()
    // Dix tours au plus.
    const towers = Array.from({ length: GUILD_MAX_TOWERS }, (_, i) => built('tower', { x: -5000 - i * 1000, y: -5000 }, 10 + i))
    expect(checkStructure('tower', inside, [fort, ...towers], [], RICH, T0)).toBe(`La guilde a déjà ${GUILD_MAX_TOWERS} tours.`)
  })

  it('deux territoires ne se chevauchent jamais, et le trésor paie', () => {
    const theirs = built('fort', FORT_SPOT, 7, 2, T0 + 5000)
    // Même en chantier, le fort d'une autre guilde garde sa terre libre de la nôtre.
    const near = spotNear(FORT_SPOT, FORT.radius + 100, FORT.radius * 2 - 50)
    expect(checkStructure('fort', near, [], [theirs], RICH, T0)).toBe('Trop près du territoire d’une autre guilde.')
    const far = spotNear(FORT_SPOT, FORT.radius * 2 + 10, FORT.radius * 2 + 1500)
    expect(checkStructure('fort', far, [], [theirs], RICH, T0)).toBeNull()
    // Sans de quoi payer, rien ne se bâtit.
    const poor = { ...RICH, stone: (FORT.cost.stone ?? 0) - 1 }
    expect(checkStructure('fort', far, [], [theirs], poor, T0)).toBe('Le trésor n’a pas de quoi le bâtir.')
  })

  it('une cité de la guilde s’installe à la place libre de son territoire la plus proche de l’endroit choisi', () => {
    const fort = built('fort', FORT_SPOT)
    const place = territoryPlace(FORT_SPOT, [fort], new Set(), T0)!
    expect(GEOGRAPHY.starts).toContainEqual(place)
    expect(distance(place, FORT_SPOT)).toBeLessThanOrEqual(FORT.radius)
    const inside = GEOGRAPHY.starts.filter((start) => distance(start, FORT_SPOT) <= FORT.radius)
    expect(inside.every((start) => distance(start, FORT_SPOT) >= distance(place, FORT_SPOT))).toBe(true)
    // Prise, la place suivante ; toutes prises, plus de place. Et sans bâtiment fini, aucune.
    const next = territoryPlace(FORT_SPOT, [fort], new Set([placeKey(place)]), T0)!
    expect(placeKey(next)).not.toBe(placeKey(place))
    expect(distance(next, FORT_SPOT)).toBeLessThanOrEqual(FORT.radius)
    expect(territoryPlace(FORT_SPOT, [fort], new Set(inside.map(placeKey)), T0)).toBeNull()
    expect(territoryPlace(FORT_SPOT, [built('fort', FORT_SPOT, 1, 1, T0 + 1)], new Set(), T0)).toBeNull()
  })
})

describe('le fort attaqué', () => {
  const MINUTE = 60 * 1000

  it('il ne tombe qu’à la dernière victoire, une seule comptant par intervalle, et il se répare quand on le laisse en paix', () => {
    let fort = { hits: 0, hitAt: 0 }
    let at = T0
    for (let i = 1; i < FORT_HITS; i++) {
      const strike = fortStrike(fort, at)
      expect(strike).toEqual({ hits: i, counted: true, fell: false })
      fort = { hits: strike.hits, hitAt: at }
      // Une autre victoire trop tôt ne l'entame pas davantage.
      expect(fortStrike(fort, at + MINUTE)).toEqual({ hits: i, counted: false, fell: false })
      at += FORT_HIT_GAP_SECONDS * 1000
    }
    expect(fortStrike(fort, at)).toEqual({ hits: FORT_HITS, counted: true, fell: true })
    // Laissé en paix, il répare une victoire à chaque intervalle de réparation.
    expect(fortHits(fort, fort.hitAt + FORT_REPAIR_SECONDS * 1000 - 1)).toBe(FORT_HITS - 1)
    expect(fortHits(fort, fort.hitAt + FORT_REPAIR_SECONDS * 1000)).toBe(FORT_HITS - 2)
    expect(fortHits(fort, fort.hitAt + 100 * FORT_REPAIR_SECONDS * 1000)).toBe(0)
  })

  it('tant qu’une de ses tours tient, même en chantier, le fort est à l’abri', () => {
    const fort = built('fort', FORT_SPOT)
    const tower = built('tower', spotNear(FORT_SPOT, STRUCTURE_SPACING, FORT.radius), 2, 1, T0 + 1000)
    expect(fortSheltered([fort])).toBe(false)
    expect(fortSheltered([fort, tower])).toBe(true)
  })
})
