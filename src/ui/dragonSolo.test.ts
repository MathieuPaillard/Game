// Le dragon envoyé seul, à l'écran : le choix dans une nouvelle armée, et les textes qui parlent de lui.

import { describe, expect, it } from 'vitest'
import { createSSRApp, effectScope, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { DRAGON_SOLO_LEVEL, type Army } from '../game/config'
import {
  armyOf,
  checkMarch,
  dragonXpForLevel,
  emptyArmy,
  newGame,
  startMarch,
  type Duel,
  type FieldArmy,
  type GameState,
} from '../game/rules'
import type { ForeignArmy } from './api'
import { makeAwayReport } from './away'
import { armyFatesBetween } from './armyFates'
import ArmySpot, { type ArmyMark } from './ArmySpot.vue'
import { dragonAge, seenDragon } from './dragonPictures'
import { duelFoes, duelFx, duelView } from './duels'
import ForeignArmySpot, { type ForeignArmyMark } from './ForeignArmySpot.vue'
import { describeBattle, wipedOut } from './battleLog'
import { doingText, sizeName } from './foreignArmies'
import { armyName } from './group'
import { soloPreview, useNewArmy } from './newArmy'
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

const out = (state: GameState) => startMarch(state, near(state), emptyArmy(), T0, null, true)

describe('les textes du dragon parti seul', () => {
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
    const army = {
      size: 'small',
      dragon: { nature: 'storm', age: 4 },
      route: [{ x: 0, y: 0 }],
      departAt: 0,
      arriveAt: 0,
      then: 'idle',
    } as unknown as ForeignArmy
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

describe('le dragon seul sur la carte', () => {
  it('l’aperçu du trajet suit le choix du formulaire, tant qu’il est ouvert', () => {
    const scope = effectScope()
    const army = scope.run(() => choose(game(8)))!
    expect(soloPreview.value).toBe(false)
    army.toggleSolo()
    expect(soloPreview.value).toBe(true)
    scope.stop()
    expect(soloPreview.value).toBe(false)
  })

  const MARK = {
    key: 1,
    x: 0,
    y: 0,
    icon: '🚩',
    hero: null,
    size: 0,
    selected: false,
    dragged: false,
    race: 'humans',
    status: 'marching',
    walking: true,
    fight: null,
    surrounded: false,
    dragon: { nature: 'storm', level: 8 },
    solo: true,
    hasKey: false,
    foeOnLeft: null,
    hurry: false,
    mood: null,
    camp: null,
  } as ArmyMark
  const html = (mark: ArmyMark) => renderToString(createSSRApp({ render: () => h(ArmySpot, { army: mark, lod: 'near' }) }))

  it('sa marque montre un dragon, sans soldats ni « 0 »', async () => {
    const alone = await html(MARK)
    expect(alone).toContain('aria-label="Ton dragon, seul"')
    expect(alone).not.toContain('walker')
    expect(alone).not.toMatch(/map-label/)
    const escorted = await html({ ...MARK, size: 12, solo: false })
    expect(escorted).toContain('Ton armée de 12 troupes, avec le dragon')
    expect(escorted).toContain('walker')
    expect(escorted).toMatch(/map-label[^>]*>12</)
  })

  it('celui d’un autre joueur aussi, dessiné d’après son âge', async () => {
    for (const level of [1, 2, 7, 8, 10]) {
      const seen = seenDragon({ nature: 'frost', age: dragonAge(level) })
      expect(dragonAge(seen.level)).toBe(dragonAge(level))
      expect(seen.level).toBeLessThanOrEqual(level)
    }
    const army = {
      key: '2-1',
      x: 0,
      y: 0,
      race: 'humans',
      dragon: seenDragon({ nature: 'frost', age: 4 }),
      name: 'Morgane',
      icon: '🚩',
      label: 'Dragon de Morgane',
      walking: true,
      camp: null,
      startsLeft: false,
      allied: false,
      selected: false,
      duel: null,
    } as ForeignArmyMark
    const spot = await renderToString(createSSRApp({ render: () => h(ForeignArmySpot, { army, lod: 'near' }) }))
    expect(spot).not.toContain('walker')
    expect(spot).toContain('Morgane')
  })

  it('dans une rencontre, sa vie baisse manche après manche, et il mord, crache ou tombe', () => {
    const rounds = [
      round({ taken: 9 }),
      round({ taken: 9 }),
      round({ taken: 9, breath: { foes: 1, damage: 5 } }),
      round({ dragonFell: true }),
    ]
    const life = [0.8, 0.5, 0.2, 0]
    const nobody = rounds.map(() => ({}))
    const duel = {
      id: 1,
      foe: MORGANE,
      foeArmy: 2,
      attacking: true,
      started: true,
      startAt: 0,
      endAt: 12_000,
      place: { x: 0, y: 0 },
      foePlace: { x: 50, y: 0 },
      result: { rounds },
      foes: { troops: emptyArmy(), lost: emptyArmy(), hero: null, dragon: true },
      ours: nobody,
      theirs: nobody,
      foeDragon: { nature: 'frost', age: 5 },
      ourLife: life,
      theirLife: life,
    } as unknown as Duel
    const army = { id: 1, troops: emptyArmy(), dragon: true, hero: null, duel } as unknown as FieldArmy
    const at = (played: number) => duelView(army, played * 3000)!
    expect([0, 1, 2, 3, 4].map((n) => at(n).ours.ratio)).toEqual([1, ...life])
    for (const side of ['ours', 'theirs'] as const) {
      expect([1, 3, 4].map((n) => duelFx(army, at(n), side).dragon)).toEqual(['bite', 'breath', 'fallen'])
    }
    expect(duelFoes({ ...game(8), armies: [army] }, 3000)[0].dragon).toEqual({ nature: 'frost', age: 5 })
  })

  it('tombé en abattant son dernier adversaire, il ne « rentre » pas : il tombe', () => {
    const before = out(game(8))
    const after = { ...before, armies: [], updatedAt: T0 + 1000, reports: [report({ ...FELL, army: before.armies[0].id, at: T0 + 500 })] }
    expect(armyFatesBetween(before, after)).toEqual([{ army: before.armies[0].id, fate: 'fallen' }])
  })
})
