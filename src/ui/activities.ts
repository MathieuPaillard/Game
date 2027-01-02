import { UNITS, type BuildingId, type RaceId, type UnitId } from '../game/config'
import type { GameState } from '../game/rules'
import type { Film } from './MapPicture'
import { STRIKE_FRAMES, unitStrike } from './unitPictures'

// Ceux qui travaillent devant les bâtiments de la cité, chez chaque peuple (graphismes/scripts/activites.py). Le paysan, le
// bûcheron et les mineurs sont toujours à l'ouvrage ; les autres, seulement quand leur bâtiment fait quelque chose.
const FILES = import.meta.glob<string>('./images/activites/*.webp', { eager: true, import: 'default' })
const NAMES: Record<RaceId, string> = { humans: 'humain', elves: 'elfe', dwarves: 'nain', orcs: 'orc' }

const film = (name: string, seconds: number, ground: number): Film => ({
  href: FILES[`./images/activites/${name}.webp`] ?? '',
  frames: 8,
  seconds,
  ground,
})

/** Un film devant un bâtiment : sa place autour du pied du bâtiment, et son côté, en unités de la carte. */
export interface Activity {
  key: string
  film: Film
  x: number
  y: number
  size: number
  mirrored?: boolean
  /** Le côté de la case en largeur, en part de sa hauteur (les troupes : une case plus large que haute). */
  wide?: number
}

const WORKER_GROUND = 0.766
/** Les bâtiments qui produisent, leur métier, et où se tient celui qui l'exerce. */
const TRADES: Partial<Record<BuildingId, { trade: string; x: number; y: number; mirrored?: boolean }>> = {
  farm: { trade: 'paysan', x: 46, y: 34 },
  sawmill: { trade: 'bucheron', x: -48, y: 34 },
  quarry: { trade: 'mineur', x: 44, y: 34 },
  goldMine: { trade: 'mineur', x: -48, y: 34 },
}

/** Ce qui s'active devant ce bâtiment à cet instant ; rien pendant ses propres travaux : les ouvriers occupent la place. */
export function activitiesAt(state: GameState, id: BuildingId): Activity[] {
  if (state.race === null || state.levels[id] === 0 || state.constructions.some((works) => works.building === id)) return []
  const race = state.race
  const worker = (trade: string, seconds: number, place: Omit<Activity, 'key' | 'film' | 'size'>, size = 62): Activity => ({
    key: trade,
    film: film(`${trade}-${NAMES[race]}`, seconds, WORKER_GROUND),
    size,
    ...place,
  })
  const trade = TRADES[id]
  if (trade) return [worker(trade.trade, trade.trade === 'paysan' ? 1.8 : 1.3, trade)]
  switch (id) {
    case 'forge':
      return state.crafting ? [worker('forgeron', 1, { x: 42, y: 36 })] : []
    case 'academy':
      return state.research ? [worker('savant', 2.2, { x: -46, y: 36 })] : []
    case 'barracks': {
      // Une recrue de la troupe qu'on entraîne frappe le mannequin : même durée, et le coup porte à la même case.
      const unit = state.trainings[0]?.unit
      return unit ? [{ key: 'mannequin', film: film('mannequin', 1.2, 0.794), x: 62, y: 34, size: 42 }, soldier(unit, race, 26, 36)] : []
    }
    case 'hospital': {
      if (!state.healing) return []
      const healer = UNITS.find((unit) => unit.heal !== undefined && unit.race === race && unit.rank === 1)
      return healer ? [soldier(healer.id, race, -50, 36)] : []
    }
    case 'mageTower':
      return state.spells.length > 0 ? [{ key: 'orbe', film: film(`orbe-${NAMES[race]}`, 1.6, 0.868), x: 0, y: -128, size: 84 }] : []
    case 'dragonRoost':
      // L'œuf, qu'il attende d'être couvé ou qu'il éclose.
      return state.dragon && state.dragon.stage !== 'grown'
        ? [{ key: 'oeuf', film: film('oeuf', state.dragon.stage === 'egg' ? 3.2 : 1.4, 0.794), x: 4, y: -28, size: 62 }]
        : []
    default:
      return []
  }
}

/** Une troupe à l'exercice, d'après le film de son attaque. */
function soldier(unit: UnitId, race: RaceId, x: number, y: number): Activity {
  return {
    key: unit,
    film: { href: unitStrike(unit, race), frames: STRIKE_FRAMES, seconds: 1.2, ground: 0.91 },
    x,
    y,
    size: 48,
    wide: 297 / 252,
  }
}
