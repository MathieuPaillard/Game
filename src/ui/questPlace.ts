// Où aller pour l'objectif du moment : ce qu'ouvre le bouton « Y aller » de sa page.

import { CITY_ACTIVITY_RADIUS, FOG_CELL, type QuestGoal } from '../game/config'
import { isExplored } from '../game/fog'
import {
  bandPosition,
  checkScout,
  distance,
  dragonLevel,
  exploredAt,
  foeLevel,
  freeScouts,
  getCampKind,
  nodeGatherer,
  type GameState,
  type Target,
} from '../game/rules'
import type { Point } from './maps'
import type { Panel } from './screen'
import { incomingRaids } from './world'

/** Un panneau à ouvrir ; ou, quand il n'y a rien à viser pour l'instant, un mot sur la carte des alentours. */
export type QuestPlace = { panel: Panel } | { nothing: string }

/**
 * Le bon bâtiment, la bonne page ou la bonne cible pour cet objectif, à l'heure `now`. Une cible est toujours une de celles
 * que montre la carte (jamais sous la brume). Le jeu ne prédit pas les combats : la plus faible est proposée, sans rien
 * promettre de l'issue.
 */
export function questPlace(state: GameState, goal: QuestGoal, now: number): QuestPlace {
  switch (goal.kind) {
    case 'building':
      return { panel: { kind: 'building', id: goal.building, upgrade: true } }
    case 'troops':
    case 'families':
    case 'raceTroops':
      return { panel: { kind: 'building', id: 'barracks' } }
    case 'research':
    case 'tech':
      return { panel: { kind: 'building', id: 'academy' } }
    case 'spells':
      return { panel: { kind: 'building', id: 'mageTower' } }
    case 'heroes':
    case 'equipped':
      return { panel: { kind: 'heroes' } }
    case 'contracts':
      return { panel: { kind: 'events' } }
    // Un héros grandit en combattant : il faut d'abord en avoir un.
    case 'heroLevel':
      return state.heroes.length === 0 ? { panel: { kind: 'heroes' } } : bandPlace(state, now)
    case 'victories':
    case 'bands':
      return bandPlace(state, now)
    case 'camps':
      return campPlace(state, goal.level, now)
    case 'gathered':
      return nodePlace(state, now)
    // Un raid en marche se voit sur la carte ; sinon, les Remparts disent quand vient le prochain.
    case 'raids': {
      const raid = incomingRaids(state)[0]
      return { panel: raid ? targetPanel({ type: 'band', band: raid.band.id }) : { kind: 'building', id: 'walls' } }
    }
    // Le dragon grandit en combattant, jamais au-delà du niveau de son aire : c'est parfois elle qu'il faut agrandir.
    case 'dragonLevel': {
      const level = dragonLevel(state)
      if (level === 0) return { panel: { kind: 'building', id: 'dragonRoost' } }
      if (level >= state.levels.dragonRoost) return { panel: { kind: 'building', id: 'dragonRoost', upgrade: true } }
      return bandPlace(state, now)
    }
    // Un endroit sous la brume, prêt pour l'éclaireur ; sans éclaireur libre, le Relais (qui dit où ils sont).
    case 'scouted': {
      const place = freeScouts(state) > 0 ? mistyPlace(state, now) : null
      return { panel: place ? { kind: 'place', ...place } : { kind: 'building', id: 'scoutRelay' } }
    }
  }
}

function targetPanel(target: Target): Panel {
  return { kind: 'target', target }
}

/** Le premier de la liste : au plus bas niveau, et parmi ceux-là, au plus près de la cité. */
function easiest<T extends { level: number; position: Point }>(state: GameState, list: T[]): T | undefined {
  return [...list].sort((a, b) => a.level - b.level || distance(state.city, a.position) - distance(state.city, b.position))[0]
}

/** La bande la plus faible en vue. Les raids et les grands campements, bien plus dangereux, n'en sont pas. */
function bandPlace(state: GameState, now: number): QuestPlace {
  const fog = exploredAt(state, now)
  const bands = state.bands
    .filter((band) => !band.raid && !band.taken && band.encampment === null)
    .map((band) => ({ id: band.id, level: foeLevel(band.kind, band.level), position: bandPosition(band, now) }))
    .filter((band) => isExplored(fog, band.position))
  const band = easiest(state, bands)
  return band
    ? { panel: targetPanel({ type: 'band', band: band.id }) }
    : { nothing: 'Aucune bande en vue pour l’instant : d’autres viendront bientôt.' }
}

/** Le camp le plus faible en vue, de ce niveau ou plus. */
function campPlace(state: GameState, level: number, now: number): QuestPlace {
  const fog = exploredAt(state, now)
  const camps = state.camps
    .map((camp) => ({ id: camp.id, level: getCampKind(camp.kind).level, position: camp.position }))
    .filter((camp) => camp.level >= level && isExplored(fog, camp.position))
  const camp = easiest(state, camps)
  if (camp) return { panel: targetPanel({ type: 'camp', camp: camp.id }) }
  return {
    nothing:
      level > 1
        ? `Aucun camp de niveau ${level} en vue : poste une armée au loin, vers le cœur des Marches.`
        : 'Aucun camp en vue pour l’instant : d’autres viendront s’installer.',
  }
}

/** Le gisement le plus proche en vue, qu'aucune de tes armées ne vise ni ne récolte déjà. */
function nodePlace(state: GameState, now: number): QuestPlace {
  const fog = exploredAt(state, now)
  const nodes = state.nodes
    .filter((node) => isExplored(fog, node.position) && !node.takenBy && !nodeGatherer(state, node.id))
    .map((node) => ({ id: node.id, level: 0, position: node.position }))
  const node = easiest(state, nodes)
  return node
    ? { panel: targetPanel({ type: 'node', node: node.id }) }
    : { nothing: 'Aucun gisement libre en vue pour l’instant : d’autres apparaîtront bientôt.' }
}

/** Un endroit encore sous la brume où peut aller un éclaireur, au plus près de la cité (null : aucun assez près). */
function mistyPlace(state: GameState, now: number): Point | null {
  const fog = exploredAt(state, now)
  const turns = 16
  for (let radius = FOG_CELL; radius <= 4 * CITY_ACTIVITY_RADIUS; radius += FOG_CELL) {
    for (let i = 0; i < turns; i++) {
      const angle = (i / turns) * 2 * Math.PI
      const place = {
        x: Math.round(state.city.x + radius * Math.cos(angle)),
        y: Math.round(state.city.y + radius * Math.sin(angle)),
      }
      if (!isExplored(fog, place) && checkScout(state, place).ok) return place
    }
  }
  return null
}
