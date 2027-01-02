// Le dragon envoyé seul, à l'écran : le choix dans une nouvelle armée, et les textes qui parlent de lui.

import { describe, expect, it } from 'vitest'
import { DRAGON_SOLO_LEVEL, type Army } from '../game/config'
import { armyOf, checkMarch, dragonXpForLevel, emptyArmy, newGame, startMarch, type GameState } from '../game/rules'
import type { ForeignArmy } from './api'
import { makeAwayReport } from './away'
import { describeBattle, wipedOut } from './battleLog'
import { doingText, sizeName } from './foreignArmies'
import { armyName } from './group'
import { useNewArmy } from './newArmy'
import { MORGANE, SIEGE, report, round } from './testReports'
import { armyCount } from './world'

const T0 = Date.UTC(2027, 0, 2)
const ALONE = { sent: emptyArmy(), dragon: { xp: 10, level: 8, levelsGained: 0, wounded: false } }
const FELL = { sent: emptyArmy(), dragon: { xp: 10, level: 8, levelsGained: 0, wounded: true } }

function game(level: number, troops: Partial<Army> = { warrior: 20 }): GameState {
  const base = newGame('humans', T0, 7)
  return {
    ...base,
    levels: { ...base.levels, castle: 10, dragonRoost: 10 },
    troops: armyOf(troops),
    dragon: { stage: 'grown', hatchAt: null, xp: dragonXpForLevel(level), restUntil: null, nature: 'storm' },
  }
}
const choose = (state: GameState, gathering = false, canSolo?: boolean) => useNewArmy({ state, now: T0 }, gathering, canSolo)
const near = (state: GameState) => ({ type: 'point' as const, x: state.city.x + 60, y: state.city.y })

describe('le choix « Envoyer le dragon seul »', () => {
  it('grisé avant le niveau 8, avec sa raison', () => {
    const army = choose(game(DRAGON_SOLO_LEVEL - 1))
    expect(army.soloChoice).toEqual({ ok: false, reason: 'À partir du niveau 8' })
    army.toggleSolo()
    expect(army.solo).toBe(false)
    expect(army.sent).toMatchObject({ troops: armyOf({ warrior: 20 }), dragon: true })
  })

  it('choisi, rien ne part que lui ; emmené, il rejoint de nouveau l’armée', () => {
    const state = game(DRAGON_SOLO_LEVEL)
    const army = choose(state)
    expect(army).toMatchObject({ solo: false, takeDragon: true })
    army.chooseKit(1)
    army.toggleSolo()
    expect(army.sent).toEqual({ troops: emptyArmy(), hero: null, dragon: true, supplies: { bandages: 0, rations: 0 } })
    expect(army.summary).toBe('🐉 Le dragon, seul')
    expect(checkMarch(state, near(state), army.sent.troops, army.sent.hero, army.sent.dragon)).toEqual({ ok: true })
    army.toggleDragon()
    expect(army).toMatchObject({ solo: false, takeDragon: true, summary: '20 troupes' })
    expect(army.sent.troops).toEqual(armyOf({ warrior: 20 }))
  })

  it('pas proposé pour une récolte, une garnison ou un ralliement ; d’office quand la cité n’a plus de troupes', () => {
    expect(choose(game(8), true).soloChoice).toBeNull()
    expect(choose(game(8), false, false).soloChoice).toBeNull()
    expect(choose({ ...game(8), dragon: null }).soloChoice).toBeNull()
    expect(choose(game(8, {}))).toMatchObject({ ready: true, solo: true })
    expect(choose(game(7, {}))).toMatchObject({ ready: false, solo: false })
  })
})

describe('les textes du dragon parti seul', () => {
  const out = (state: GameState) => startMarch(state, near(state), emptyArmy(), T0, null, true)

  it('son étiquette dit « Dragon », pas « 0 »', () => {
    const [army] = out(game(8)).armies
    expect(armyCount(army)).toBe('Dragon')
    expect(armyName(army)).toBe('Dragon')
    expect(armyCount({ ...army, troops: armyOf({ warrior: 12 }) })).toBe('12')
  })

  it('ses rapports parlent de lui, et non d’une armée', () => {
    const rounds = [round({ dealt: 50, taken: 20, crits: 1, encircled: true, attackers: 3 })]
    const won = describeBattle(report({ ...ALONE, rounds }))
    expect(won.rounds[0].text).toMatch(/^Ton dragon inflige 50 dégâts/)
    expect(won.rounds[0].text).toMatch(/Encerclé, ton dragon frappe moins fort/)
    expect(won.rounds[0].text).not.toMatch(/armée|tes troupes/)
    expect(won.ending).toBe('Victoire en 1 manche.')
    expect(wipedOut(report(ALONE))).toBe(false)
    expect(wipedOut(report(FELL))).toBe(true)
    expect(describeBattle(report({ ...FELL, rounds, outcome: 'defeat' })).ending).toBe(
      'Défaite en 1 manche : ton dragon est tombé, et regagne son aire.',
    )
    const field = report({ ...FELL, rounds, outcome: 'defeat', foe: { type: 'player', ...MORGANE }, field: 'defense' })
    expect(describeBattle(field).ending).toBe('Défaite en 1 manche : ton dragon est tombé face à l’armée de Morgane.')
  })

  it('celui d’un autre joueur est un dragon, sur la carte comme dans les rapports', () => {
    const army = { size: 'small', dragon: true, route: [{ x: 0, y: 0 }], departAt: 0, arriveAt: 0, then: 'idle' } as unknown as ForeignArmy
    expect(sizeName(army)).toBe('Un dragon')
    expect(sizeName({ ...army, dragon: undefined })).toBe('Petite troupe')
    expect(
      doingText(
        {
          ...army,
          route: [
            { x: 0, y: 0 },
            { x: 9, y: 0 },
          ],
          arriveAt: 9000,
          then: 'marching',
        },
        0,
      ),
    ).toBe('Vole vers l’est')
    const war = { troops: emptyArmy(), lost: emptyArmy(), hero: null, dragon: true }
    const attacked = { army: null, siege: SIEGE, foe: { type: 'player' as const, ...MORGANE }, rounds: [round()], war }
    expect(describeBattle(report({ ...attacked, outcome: 'victory' })).ending).toBe(
      'Attaque repoussée en 1 manche : le dragon de Morgane est tombé.',
    )
    expect(describeBattle(report({ ...attacked, outcome: 'defeat' })).ending).toBe(
      'Après 1 manche, tes défenseurs sont tombés : le dragon de Morgane a pillé la cité.',
    )
  })

  it('« Bon retour » dit qu’il est rentré, même après une bataille', () => {
    const before = out(game(8))
    const back = { ...before, armies: [], updatedAt: T0 + 3_600_000 }
    const won = report({ ...ALONE, army: before.armies[0].id, at: T0 + 60_000 })
    const told = (after: GameState) => JSON.stringify(makeAwayReport(before, after))
    expect(told({ ...back, reports: [won] })).toContain('Ton dragon est rentré à la cité')
    expect(told({ ...back, reports: [{ ...won, ...FELL, outcome: 'defeat' }] })).not.toContain('est rentré')
  })
})
