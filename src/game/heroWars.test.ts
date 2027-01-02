// Les compétences des héros dans les batailles entre joueurs, chez l'assaillant comme dans la garnison qu'il attaque.
// Chaque test compare deux batailles identiques (mêmes troupes, mêmes héros, même hasard), à un effet de la compétence près.

import { describe, expect, it } from 'vitest'
import { HEROES, MORALE_MAX, WAR_CASTLE_LEVEL, type ActiveSkillDef, type Army, type HeroId } from './config.ts'
import {
  armyOf,
  armySize,
  assault,
  assaultPost,
  assaultTogether,
  distance,
  newGame,
  noAttributes,
  startPosting,
  startWar,
  type GameState,
  type GarrisonFighter,
  type GuildPost,
  type Hero,
} from './rules.ts'
import type { BattleRound } from './state.ts'
import { skillPower } from './heroes.ts'
import { GEOGRAPHY } from './geography.ts'

const T0 = Date.UTC(2027, 0, 2)
const HOUR = 3_600_000
/** La rage d'un héros part de zéro, et monte de 25 par manche : il lance sa compétence à la cinquième, puis à la neuvième. */
const CAST = 5

const veteran = (id: HeroId): Hero => ({
  id,
  level: 10,
  xp: 0,
  talents: {},
  attributes: noAttributes(),
  restUntil: null,
  equipment: {},
  formation: null,
  trophies: [],
})
const heroDef = (id: HeroId) => HEROES.find((hero) => hero.id === id)!
const powerOf = (id: HeroId) => skillPower(veteran(id))

/** Une armée : ses troupes, et le héros qui la mène. */
interface Force {
  troops: Partial<Army>
  hero?: HeroId
}

const HOME = newGame('humans', T0).city
const NEXT = GEOGRAPHY.starts.filter((start) => distance(start, HOME) > 1).sort((a, b) => distance(a, HOME) - distance(b, HOME))[0]
const LYS = { id: 4, name: 'Les Lys', tag: 'LYS' }
const TARGET: GuildPost = { post: { type: 'structure', id: 12, kind: 'tower' }, guild: LYS }
const MORGANE = { account: 2, name: 'Morgane', tag: 'LYS' }

/** Une partie prête pour la guerre, avec ce héros. Tous sont du même peuple : seuls les héros font la différence. */
function ready(hero: HeroId | undefined): GameState {
  const game = newGame('humans', T0)
  return {
    ...game,
    city: { ...HOME },
    levels: { ...game.levels, castle: WAR_CASTLE_LEVEL },
    resources: { food: 1e9, wood: 1e9, stone: 1e9, gold: 1e9, mana: 1e9 },
    troops: armyOf({ warrior: 10 }),
    heroes: hero ? [veteran(hero)] : [],
  }
}
/** L'armée partie, avec ces troupes-là (davantage qu'un héros n'en mène à ce niveau : le hasard y pèse moins). */
const leading = (game: GameState, troops: Partial<Army>): GameState => ({
  ...game,
  armies: [{ ...game.armies[0], troops: armyOf(troops) }],
})
const marching = ({ troops, hero }: Force, city = false): GameState =>
  leading(
    startWar(
      ready(hero),
      { id: 9, target: city ? MORGANE : null, post: city ? null : TARGET, place: NEXT },
      armyOf({ warrior: 10 }),
      T0,
      hero ?? null,
    ),
    troops,
  )
const posted = ({ troops, hero }: Force): GameState =>
  leading(startPosting(ready(hero), { ...TARGET, place: NEXT }, armyOf({ warrior: 10 }), T0, hero ?? null), troops)
const comrades = (states: GameState[]): GarrisonFighter[] =>
  states.map((state, i) => ({ state, army: state.armies[0].id, player: { account: 10 + i, name: `Gauvain ${i}`, tag: 'LYS' } }))

/** La bataille d'un assaillant contre la garnison d'un poste. */
function fight(attacker: Force, garrison: Force[]) {
  const state = marching(attacker)
  const { attack, defenses } = assaultPost(state, state.armies[0].id, comrades(garrison.map(posted)), T0 + HOUR)
  return { attack, defenses }
}

/** La même chose, jouée pendant que la compétence de ce héros est changée. */
function withSkill<R>(id: HeroId, change: Partial<ActiveSkillDef>, play: () => R): R {
  const def = heroDef(id)
  const own = def.active
  def.active = { ...own, ...change }
  try {
    return play()
  } finally {
    def.active = own
  }
}

const SIDES = ['l’assaillant', 'le défenseur'] as const
type Side = (typeof SIDES)[number]
const MIXED = { warrior4: 3000, archer4: 1500 }

/** Un duel d'une armée contre une autre : les manches de celle que mène ce héros (`own`), de ce côté, et de l'autre (`foe`). */
function duel(side: Side, id: HeroId, troops: Partial<Army> = MIXED, against: Force = { troops: MIXED }) {
  const led = { troops, hero: id }
  const { attack, defenses } = side === 'l’assaillant' ? fight(led, [against]) : fight(against, [led])
  const [own, foe] = side === 'l’assaillant' ? [attack, defenses[0]] : [defenses[0], attack]
  return { own, foe }
}
/** Le même duel, avec la compétence telle qu'elle est, puis sans cet effet (ou changée ainsi). */
function compare(side: Side, id: HeroId, change: Partial<ActiveSkillDef>, troops?: Partial<Army>, against?: Force) {
  const cast = duel(side, id, troops, against)
  const not = withSkill(id, change, () => duel(side, id, troops, against))
  // La comparaison n'a de sens que si rien ne les distingue avant la compétence, et que le héros la lance vraiment.
  for (const who of ['own', 'foe'] as const) expect(cast[who].rounds.slice(0, CAST - 1)).toEqual(not[who].rounds.slice(0, CAST - 1))
  expect(at(cast.own, CAST).skill).toBeDefined()
  expect(at(not.own, CAST).skill).toBeDefined()
  return { cast, not }
}
/** La n-ième manche d'un combattant. */
function at(fighter: { rounds: BattleRound[] }, round: number): BattleRound {
  const played = fighter.rounds[round - 1]
  expect(played, `la bataille s'arrête avant la manche ${round}`).toBeDefined()
  return played
}
const fallen = (round: BattleRound) => armySize(armyOf(round.lost))

/** La première manche où ces deux duels diffèrent. */
function parting(one: ReturnType<typeof duel>, other: ReturnType<typeof duel>): number {
  const text = (fight: ReturnType<typeof duel>, i: number) => JSON.stringify([fight.own.rounds[i], fight.foe.rounds[i]])
  for (let i = 0; i < Math.max(one.own.rounds.length, other.own.rounds.length); i++) if (text(one, i) !== text(other, i)) return i + 1
  return Infinity
}
/**
 * L'effet dure exactement tant de manches : une de moins, et la bataille change à la dernière ; une de plus, et elle change
 * juste après. (`change` : la compétence, avec cet effet pendant tant de manches.)
 */
function expectLasting(side: Side, id: HeroId, rounds: number, change: (rounds: number) => Partial<ActiveSkillDef>, against?: Force) {
  const during = (count: number) => withSkill(id, change(count), () => duel(side, id, MIXED, against))
  const real = duel(side, id, MIXED, against)
  expect(parting(real, during(rounds))).toBe(Infinity)
  expect(parting(real, during(rounds - 1))).toBe(CAST + rounds - 1)
  expect(parting(real, during(rounds + 1))).toBe(CAST + rounds)
}

describe.each(SIDES)('les compétences des héros entre joueurs, chez %s', (side) => {
  it.each(['brunhild', 'hilda'] as const)('l’armure de %s protège son armée des coups et des sorts, pendant trois manches', (id) => {
    for (const troops of [MIXED, { mage4: 2000 }]) {
      const { cast, not } = compare(side, id, { shield: undefined }, MIXED, { troops })
      expect(at(cast.own, CAST).taken).toBeLessThan(at(not.own, CAST).taken * 0.95)
      expect(at(cast.own, CAST).taken).toBeGreaterThan(0)
    }
    const { armor } = heroDef(id).active.shield!
    expectLasting(side, id, 3, (rounds) => ({ shield: { armor, rounds } }))
  })

  it.each([
    ['sylvaine', 3],
    ['aerin', 1],
  ] as const)('avec %s, son armée esquive davantage (manches : %i)', (id, rounds) => {
    const { cast, not } = compare(side, id, { shield: undefined })
    expect(at(cast.own, CAST).evaded!).toBeGreaterThan(at(not.own, CAST).evaded! * 1.3)
    expect(at(cast.own, CAST).taken).toBeLessThan(at(not.own, CAST).taken)
    const { dodge } = heroDef(id).active.shield!
    expectLasting(side, id, rounds, (count) => ({ shield: { dodge, rounds: count } }))
  })

  it('Maëlle relève des tombés, d’une part de la vie perdue', () => {
    const { cast, not } = compare(side, 'maelle', { heal: undefined })
    const [healed, left] = [at(cast.own, CAST), at(not.own, CAST)]
    // Sans soigneurs dans l'armée, rien d'autre ne soigne ; les coups reçus, eux, sont les mêmes.
    expect(left.healed).toBeUndefined()
    expect(left.raised).toBeUndefined()
    expect(healed.lost).toEqual(left.lost)
    expect(healed.taken).toBe(left.taken)
    expect(healed.healed!).toBeGreaterThan(0)
    const raised = armySize(armyOf(healed.raised!))
    const dead = cast.own.rounds.slice(0, CAST).reduce((sum, round) => sum + fallen(round), 0)
    const share = heroDef('maelle').active.heal! * powerOf('maelle')
    expect(raised / dead).toBeGreaterThan(share * 0.9)
    expect(raised / dead).toBeLessThan(share * 1.1)
    // Seulement à la manche où elle la lance.
    expect(at(cast.own, CAST + 1).healed).toBeUndefined()
  })

  it('Elenwë rend du mana à ses mages : ils lancent plus de sorts', () => {
    const { cast, not } = compare(side, 'elenwe', { mana: undefined }, { warrior4: 3000, mage4: 1000 })
    const spells = (fighter: typeof cast.own) => fighter.rounds.slice(0, 12).filter((round) => round.spells?.includes('mage4')).length
    at(cast.own, 12)
    at(not.own, 12)
    expect(spells(cast.own)).toBeGreaterThan(spells(not.own))
    // Ceux d'en face n'y gagnent rien.
    const mages = { troops: { warrior4: 3000, mage4: 1000 } }
    const facing = compare(side, 'elenwe', { mana: undefined }, { warrior4: 4000 }, mages)
    expect(parting(facing.cast, facing.not)).toBe(Infinity)
  })

  it('les esprits de Zug’tar coûtent un peu de vie à ses troupes, et à elles seules', () => {
    const { cast, not } = compare(side, 'zugtar', { cost: undefined })
    const standing = armySize(armyOf(MIXED)) - cast.own.rounds.slice(0, CAST - 1).reduce((sum, round) => sum + fallen(round), 0)
    const paid = fallen(at(cast.own, CAST)) - fallen(at(not.own, CAST))
    const cost = heroDef('zugtar').active.cost! * standing
    expect(paid).toBeGreaterThan(cost * 0.8)
    expect(paid).toBeLessThan(cost * 1.2)
    // Ce n'est pas un coup de l'ennemi, et l'ennemi n'y perd rien.
    expect(at(cast.own, CAST).taken).toBeLessThanOrEqual(at(not.own, CAST).taken * 1.01)
    expect(fallen(at(cast.foe, CAST))).toBeLessThanOrEqual(fallen(at(not.foe, CAST)))
    // Son journal compte tous ceux qui manquent (il dit combien il en reste), mais il n'apprend que de ceux qu'il a abattus.
    expect(at(cast.foe, CAST).enemyTroops).toEqual(at(cast.own, CAST).lost)
    expect(at(cast.foe, CAST).xp! / at(not.foe, CAST).xp!).toBeCloseTo(1, 1)
  })

  it.each([
    ['ysolde', 2],
    ['zugtar', 3],
  ] as const)('inspirée par %s, son armée frappe plus fort, puis l’élan retombe (manches : %i)', (id, rounds) => {
    const { cast, not } = compare(side, id, { inspire: undefined })
    const { attack } = heroDef(id).active.inspire!
    const gain = at(cast.own, CAST).dealt / at(not.own, CAST).dealt
    // Le même hasard, et des coups plus forts d'autant (un peu moins : l'ennemi tombe plus vite sous les premiers).
    expect(gain).toBeGreaterThan(1 + attack * powerOf(id) * 0.8)
    expect(gain).toBeLessThan(1 + attack * powerOf(id) * 1.1)
    expectLasting(side, id, rounds, (count) => ({ inspire: { attack, rounds: count } }))
  })

  it('Ysolde rend du moral à son armée', () => {
    const { cast, not } = compare(side, 'ysolde', { rally: undefined })
    expect(at(not.own, CAST).morale!).toBeLessThan(MORALE_MAX)
    expect(at(cast.own, CAST).morale!).toBeGreaterThan(at(not.own, CAST).morale!)
  })

  it('Morgha frappe d’autant plus fort qu’elle est blessée', () => {
    // Le même coup, avec et sans sa colère : ce qu'elle y gagne, c'est la part de vie qu'elle a perdue.
    // Plus son escorte est petite, plus les coups de l'ennemi tombent sur elle.
    const gain = (escort: Partial<Army>) => {
      const { cast, not } = compare(side, 'morgha', { strike: { ...heroDef('morgha').active.strike!, wrath: undefined } }, escort)
      return at(cast.own, CAST).skill!.damage / at(not.own, CAST).skill!.damage
    }
    const [scratched, hurt] = [gain(MIXED), gain({ warrior4: 300, archer4: 150 })]
    expect(scratched).toBeGreaterThan(1)
    expect(hurt).toBeGreaterThan(scratched * 1.05)
    expect(hurt).toBeLessThanOrEqual(2)
  })

  it('la marque de Skarn fait plus mal à sa proie, pendant trois manches', () => {
    const { cast, not } = compare(side, 'skarn', { mark: undefined })
    const share = heroDef('skarn').active.mark!.share * powerOf('skarn')
    const gain = at(cast.own, CAST).dealt / at(not.own, CAST).dealt
    expect(gain).toBeGreaterThan(1 + share * 0.8)
    expect(gain).toBeLessThan(1 + share * 1.1)
    // Son propre coup, qui la pose, est le même ; et il ne prend pas lui-même plus de coups.
    expect(at(cast.own, CAST).skill).toEqual(at(not.own, CAST).skill)
    expect(at(cast.own, CAST).taken).toBeLessThanOrEqual(at(not.own, CAST).taken)
    const { share: own } = heroDef('skarn').active.mark!
    expectLasting(side, 'skarn', 3, (rounds) => ({ mark: { share: own, rounds } }))
  })

  it('étourdie par Durgan, l’armée d’en face ne frappe pas de la manche, puis reprend', () => {
    const against = { troops: { ...MIXED, mage4: 300 } }
    const { cast, not } = compare(side, 'durgan', { stun: undefined }, MIXED, against)
    expect(at(not.foe, CAST).dealt).toBeGreaterThan(0)
    expect(at(not.foe, CAST).spells).toContain('mage4')
    expect(at(cast.foe, CAST).dealt).toBe(0)
    expect(at(cast.own, CAST).taken).toBe(0)
    expect(fallen(at(cast.own, CAST))).toBe(0)
    // Ses mages n'ont rien lancé : ils gardent leur mana.
    expect(at(cast.foe, CAST).spells).toBeUndefined()
    expect(at(cast.own, CAST).dealt).toBeGreaterThan(0)
    expect(at(cast.foe, CAST + 1).dealt).toBeGreaterThan(0)
  })

  it.each(['garrok', 'morgha'] as const)('la peur de %s ôte du moral à l’armée d’en face', (id) => {
    const { cast, not } = compare(side, id, { fear: undefined })
    const fear = heroDef(id).active.fear! * powerOf(id)
    const less = at(not.foe, CAST).morale! - at(cast.foe, CAST).morale!
    // (À un point près : le journal arrondit, et un moral ébranlé frappe moins fort.)
    expect(Math.abs(less - fear)).toBeLessThanOrEqual(1)
    expect(at(cast.own, CAST).morale!).toBeGreaterThanOrEqual(at(not.own, CAST).morale!)
  })

  it('assez effrayée, elle s’enfuit', () => {
    const { foe, own } = withSkill('garrok', { fear: 1000 }, () => duel(side, 'garrok'))
    expect(foe.rounds).toHaveLength(CAST)
    expect(foe.outcome).toBe('retreat')
    expect(own.outcome).toBe('victory')
  })

  it('le canon de Thorin ne prend pas une armée pour un boss', () => {
    const { cast, not } = compare(side, 'thorin', { strike: { ...heroDef('thorin').active.strike!, boss: undefined } })
    expect(at(cast.own, CAST).skill!.damage).toBeGreaterThan(0)
    expect(parting(cast, not)).toBe(Infinity)
  })

  it('toutes se jouent, l’une contre l’autre, et laissent une issue saine', () => {
    HEROES.forEach(({ id }, i) => {
      const troops = { warrior4: 2000, archer4: 1000, mage4: 300, priest4: 100 }
      const { own, foe } = duel(side, id, troops, { troops, hero: HEROES[(i + 5) % HEROES.length].id })
      for (const fighter of [own, foe]) {
        expect(at(fighter, CAST).skill).toBeDefined()
        for (const round of fighter.rounds)
          for (const value of [round.dealt, round.taken, round.morale, round.skill?.damage, round.xp ?? 0])
            expect(value === undefined || (Number.isFinite(value) && value >= 0)).toBe(true)
        for (const unit of Object.keys(troops) as (keyof typeof troops)[]) {
          expect(Number.isInteger(fighter.survivors[unit])).toBe(true)
          expect(fighter.survivors[unit]).toBeGreaterThanOrEqual(0)
          expect(fighter.survivors[unit]).toBeLessThanOrEqual(troops[unit])
        }
      }
    })
  })
})

describe('les compétences des héros, à plusieurs', () => {
  const HALF = { warrior4: 1500, archer4: 1500 }
  /** L'assaillant contre deux armées (ou plus) ; avec la compétence de ce héros, puis sans cet effet. */
  const both = (id: HeroId, change: Partial<ActiveSkillDef>, attacker: Force, garrison: Force[]) => [
    fight(attacker, garrison),
    withSkill(id, change, () => fight(attacker, garrison)),
  ]

  it('l’assaillant marque l’armée qu’il frappe, et elle seule', () => {
    const [cast, not] = both('skarn', { mark: undefined }, { troops: MIXED, hero: 'skarn' }, [{ troops: HALF }, { troops: HALF }])
    expect(at(cast.defenses[0], CAST).taken).toBeGreaterThan(at(not.defenses[0], CAST).taken * 1.1)
    // (L'autre reçoit un rien de plus : la première, qui tombe plus vite, attire un peu moins de coups.)
    expect(at(not.defenses[1], CAST).taken).toBeGreaterThan(0)
    expect(at(cast.defenses[1], CAST).taken / at(not.defenses[1], CAST).taken).toBeCloseTo(1, 1)
  })

  it('l’assaillant que marque un défenseur prend plus de coups de tous les autres', () => {
    const [cast, not] = both('skarn', { mark: undefined }, { troops: MIXED }, [{ troops: HALF, hero: 'skarn' }, { troops: HALF }])
    for (const i of [0, 1]) expect(at(cast.defenses[i], CAST).dealt).toBeGreaterThan(at(not.defenses[i], CAST).dealt * 1.1)
    // Lui n'en frappe pas plus fort.
    expect(at(cast.attack, CAST).dealt).toBeLessThanOrEqual(at(not.attack, CAST).dealt)
  })

  it('Aldric étourdit deux armées d’une garnison : la troisième frappe encore', () => {
    const garrison = [{ troops: HALF }, { troops: HALF }, { troops: HALF }]
    const [cast, not] = both('aldric', { stun: undefined }, { troops: { warrior4: 9000, archer4: 4000 }, hero: 'aldric' }, garrison)
    expect(at(cast.attack, CAST).skill!.foes).toBe(2)
    expect(cast.defenses.map((defense) => at(defense, CAST).dealt > 0)).toEqual([false, false, true])
    expect(not.defenses.map((defense) => at(defense, CAST).dealt > 0)).toEqual([true, true, true])
  })

  it('protéger son armée ne protège pas celle d’à côté', () => {
    const [cast, not] = both('brunhild', { shield: undefined }, { troops: MIXED }, [{ troops: HALF, hero: 'brunhild' }, { troops: HALF }])
    expect(at(cast.defenses[0], CAST).taken).toBeLessThan(at(not.defenses[0], CAST).taken * 0.95)
    expect(at(cast.defenses[1], CAST).taken / at(not.defenses[1], CAST).taken).toBeCloseTo(1, 1)
  })

  /** La cité de Morgane, que ses troupes défendent. */
  const city = (): GameState => ({ ...ready(undefined), city: { ...NEXT }, troops: armyOf({ warrior4: 5000, archer4: 3000 }) })

  it('la cité ne connaît pas la peur, mais un héros l’étourdit', () => {
    const storm = () => {
      const state = marching({ troops: MIXED, hero: 'garrok' }, true)
      return assault(state, state.armies[0].id, city(), T0 + HOUR)
    }
    // Une peur qui ferait fuir n'importe quelle armée.
    const scared = withSkill('garrok', { fear: 1000 }, storm)
    expect(at(scared.attack, CAST).skill).toBeDefined()
    expect(withSkill('garrok', { fear: undefined }, storm)).toEqual(scared)
    expect(at(scared.defense, CAST).dealt).toBeGreaterThan(0)
    expect(at(withSkill('garrok', { stun: true }, storm).defense, CAST).dealt).toBe(0)
  })

  it('dans un ralliement, la cité que marque Skarn prend plus de coups de toutes les armées', () => {
    const rally = () =>
      assaultTogether(comrades([marching({ troops: HALF, hero: 'skarn' }, true), marching({ troops: HALF }, true)]), city(), 9, T0 + HOUR)
    const cast = rally()
    const not = withSkill('skarn', { mark: undefined }, rally)
    for (const i of [0, 1]) expect(at(cast.attacks[i], CAST).dealt).toBeGreaterThan(at(not.attacks[i], CAST).dealt * 1.1)
    expect(at(cast.defense, CAST).dealt).toBeLessThanOrEqual(at(not.defense, CAST).dealt)
  })
})
