// Pour les tests des textes de l'interface : des rapports de bataille et des manches, à compléter.

import { armyOf, type BattleReport, type BattleRound, type Foe } from '../game/rules'

/** Une meute de loups de niveau 2 : l'adversaire par défaut des rapports de test. */
export const WOLVES: Extract<Foe, { type: 'band' }> = { type: 'band', kind: 'wolves', level: 2 }

/** Morgane, de la guilde [LYS] : l'autre joueur des tests. */
export const MORGANE = { account: 2, name: 'Morgane', tag: 'LYS' }

/** Un rapport de bataille : dix guerriers de l'armée n°1 contre une meute de loups, sauf ce que le test y change. */
export function report(changes: Partial<BattleReport> = {}): BattleReport {
  return {
    at: 0,
    startedAt: 0,
    army: 1,
    foe: WOLVES,
    foes: [WOLVES],
    ambush: false,
    outcome: 'victory',
    sent: armyOf({ warrior: 10 }),
    lost: armyOf(),
    wounded: armyOf(),
    enemies: { wolf: 5 },
    enemyLost: {},
    loot: {},
    starving: false,
    rounds: [],
    hero: null,
    siege: null,
    dragon: null,
    ...changes,
  }
}

/** Une manche, sans coup ni perte, sauf ce que le test y met. */
export function round(changes: Partial<BattleRound> = {}): BattleRound {
  return { dealt: 0, taken: 0, lost: {}, enemyLost: {}, ...changes }
}

/** Un siège sans perte ni pillage, défendu par quarante gardes des Remparts. */
export const SIEGE = { guards: 40, guardsLost: 0, healed: armyOf(), plunder: {} }
