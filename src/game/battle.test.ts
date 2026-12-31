import { describe, expect, it } from 'vitest'
import { PLAIN_STATS, fight, fightRound, roundCap, shareRoom, startingHealth, strike, total, type Stack } from './battle.ts'
import { bell, chance, successes, withoutLuck } from './chance.ts'
import {
  ARMOR_SCALE,
  BATTLE_DAMAGE_SCALE,
  CRITICAL_POWER,
  FLYING_PRECISION,
  MAX_BATTLE_ROUNDS,
  MIN_BATTLE_ROUNDS,
  UNITS,
  type CombatStats,
  type Family,
} from './config.ts'

/** Un groupe aux caractéristiques fixes, pour tester le combat sans dépendre de l'équilibrage. */
function stack(family: Family, count: number, attack = 10, health = 50): Stack {
  return { family, count, attack, health }
}

describe('bataille', () => {
  it('à forces égales, le plus nombreux l’emporte', () => {
    const outcome = fight([stack('warrior', 30)], [stack('warrior', 20)])
    expect(outcome.winner).toBe('attacker')
    expect(outcome.defenders).toEqual([0])
    expect(outcome.attackers[0]).toBeGreaterThan(0)
  })

  it('les forces et faiblesses font la différence', () => {
    for (const unit of UNITS) {
      // Deux groupes identiques, sauf la famille : celui qui a l'avantage gagne.
      expect(fight([stack(unit.family, 20)], [stack(unit.strongAgainst, 20)]).winner).toBe('attacker')
      expect(fight([stack(unit.strongAgainst, 20)], [stack(unit.family, 20)]).winner).toBe('defender')
    }
  })

  it('tient un journal de chaque manche', () => {
    const outcome = fight([stack('warrior', 30)], [stack('rider', 20)])
    expect(outcome.log).toHaveLength(outcome.rounds)
    expect(outcome.log[0].damageByAttackers).toBeGreaterThan(0)
    expect(outcome.log[0].damageByDefenders).toBeGreaterThan(0)
    const last = outcome.log[outcome.log.length - 1]
    expect(last.attackers).toEqual(outcome.attackers)
    expect(last.defenders).toEqual(outcome.defenders)
  })

  it('donne toujours le même résultat', () => {
    const army = [stack('warrior', 12), stack('archer', 7, 14, 30)]
    const foes = [stack('rider', 9, 12, 40), stack('mage', 4, 18, 20)]
    expect(fight(army, foes)).toEqual(fight(army, foes))
  })

  it('dure au moins MIN_BATTLE_ROUNDS manches, même quand un camp écrase l’autre', () => {
    const outcome = fight([stack('warrior', 1000)], [stack('rider', 3)])
    expect(outcome.winner).toBe('attacker')
    expect(outcome.rounds).toBeGreaterThanOrEqual(MIN_BATTLE_ROUNDS)
  })

  it('un camp ne perd jamais plus d’une part de sa vie du début en une manche', () => {
    const army = [stack('warrior', 300)]
    const foes = [stack('rider', 20), stack('mage', 10, 18, 20)]
    const start = startingHealth(foes)
    const caps = { attackers: roundCap(total(startingHealth(army))), defenders: roundCap(total(start)) }
    const round = fightRound(army, foes, startingHealth(army), start, caps)
    expect(total(start) - total(round.defenderHealth)).toBeCloseTo(total(start) / MIN_BATTLE_ROUNDS)
    // Sans limite, la même manche aurait coûté bien plus cher aux monstres.
    const free = fightRound(army, foes, startingHealth(army), start)
    expect(total(start) - total(free.defenderHealth)).toBeGreaterThan(total(start) / MIN_BATTLE_ROUNDS)
  })

  it('s’arrête au bout du nombre maximum de manches', () => {
    const outcome = fight([stack('warrior', 5, 1, 1000)], [stack('warrior', 5, 1, 1000)])
    expect(outcome.winner).toBe('none')
    expect(outcome.rounds).toBe(MAX_BATTLE_ROUNDS)
  })
})

describe('le hasard des combats', () => {
  it('la même clef donne toujours le même tirage, une autre clef un autre', () => {
    expect(chance(7, 'bataille', 3)).toBe(chance(7, 'bataille', 3))
    expect(chance(7, 'bataille', 3)).not.toBe(chance(7, 'bataille', 4))
    // Les parties d'une clef ne se confondent pas : ['ab', 'c'] n'est pas ['a', 'bc'].
    expect(chance('ab', 'c')).not.toBe(chance('a', 'bc'))
    for (let i = 0; i < 200; i++) {
      const u = chance('tirage', i)
      expect(u).toBeGreaterThanOrEqual(0)
      expect(u).toBeLessThan(1)
      expect(Math.abs(bell('cloche', i))).toBeLessThanOrEqual(3.5)
    }
  })

  it('les tirages se répartissent bien : leur moyenne est celle qu’on attend', () => {
    const draws = Array.from({ length: 4000 }, (_, i) => chance('répartition', i))
    expect(total(draws) / draws.length).toBeCloseTo(0.5, 1)
    const bells = Array.from({ length: 4000 }, (_, i) => bell('cloche', i))
    expect(total(bells) / bells.length).toBeCloseTo(0, 1)
    expect(Math.sqrt(total(bells.map((b) => b * b)) / bells.length)).toBeCloseTo(1, 1)
  })

  it('sur beaucoup d’essais, les réussites suivent la moyenne ; sans clef ou sans hasard, c’est la moyenne exacte', () => {
    expect(successes(1000, 0.3)).toBe(300)
    expect(withoutLuck(() => successes(1000, 0.3, ['essai']))).toBe(300)
    expect(successes(1000, 0.3, ['essai'])).toBe(successes(1000, 0.3, ['essai']))
    const tries = Array.from({ length: 300 }, (_, i) => successes(1000, 0.3, ['essai', i]))
    expect(total(tries) / tries.length).toBeCloseTo(300, -1)
    expect(tries.every((won) => won >= 0 && won <= 1000)).toBe(true)
    // Peu d'essais : chacun réussit ou non, jamais plus qu'il n'y a d'essais.
    for (let i = 0; i < 50; i++) {
      const won = successes(3, 0.5, ['peu', i])
      expect([0, 1, 2, 3]).toContain(won)
    }
    expect(successes(5, 0)).toBe(0)
    expect(successes(5, 1, ['tous'])).toBe(5)
  })
})

describe('les caractéristiques de combat', () => {
  /** Un groupe aux caractéristiques choisies. */
  function fighter(family: Family, stats: Partial<CombatStats>, count = 100): Stack {
    return { family, count, attack: 10, health: 50, stats: { ...PLAIN_STATS, ...stats } }
  }
  /** Les dégâts d'un groupe sur un autre, sans le hasard. */
  const dealt = (from: Stack, to: Stack) => total(strike([from], startingHealth([from]), [to], startingHealth([to])).damage)
  const plain = 100 * 10 * BATTLE_DAMAGE_SCALE

  it('l’armure arrête une part des coups physiques ; la résistance, une part des sorts', () => {
    const target = fighter('archer', { defense: 50, resistance: 25 })
    expect(dealt(fighter('archer', {}), target)).toBeCloseTo((plain * ARMOR_SCALE) / (ARMOR_SCALE + 50))
    expect(dealt(fighter('archer', { magic: true }), target)).toBeCloseTo((plain * ARMOR_SCALE) / (ARMOR_SCALE + 25))
    // Les arbalètes percent la moitié de l'armure.
    expect(dealt(fighter('archer', { pierce: 0.5 }), target)).toBeCloseTo((plain * ARMOR_SCALE) / (ARMOR_SCALE + 25))
  })

  it('les coups manquent, s’esquivent, ou frappent fort', () => {
    const target = fighter('archer', { dodge: 0.2 })
    expect(dealt(fighter('archer', { precision: 0.8 }), target)).toBeCloseTo(plain * 0.8 * 0.8)
    expect(dealt(fighter('archer', { critical: 0.1 }), fighter('archer', {}))).toBeCloseTo(plain * (1 + 0.1 * (CRITICAL_POWER - 1)))
    const result = strike([fighter('archer', { precision: 0.8, critical: 0.1 })], [5000], [target], [5000])
    expect(result.missed).toBeCloseTo(100 * 0.2)
    expect(result.dodged).toBeCloseTo(100 * 0.8 * 0.2)
    expect(result.crits).toBeCloseTo(100 * 0.8 * 0.8 * 0.1)
  })

  it('les guerriers et les cavaliers atteignent mal ce qui vole ; les archers et les mages, si', () => {
    const wyvern = fighter('mage', { flying: true })
    expect(dealt(fighter('warrior', {}), wyvern) / dealt(fighter('warrior', {}), fighter('mage', {}))).toBeCloseTo(FLYING_PRECISION)
    expect(dealt(fighter('archer', {}), wyvern)).toBeCloseTo(dealt(fighter('archer', {}), fighter('mage', {})))
  })

  it('un coup empoisonné en prépare d’autres', () => {
    const spider = fighter('archer', { poison: 0.4 })
    const result = strike([spider], [5000], [fighter('archer', {})], [5000])
    expect(result.poison).toBeCloseTo(total(result.damage) * 0.4)
  })

  it('avec le hasard, les mêmes coups donnent le même résultat, et tournent autour de la moyenne', () => {
    const from = fighter('archer', { precision: 0.9, critical: 0.1 })
    const to = fighter('archer', { dodge: 0.1 })
    const lucky = (i: number) => total(strike([from], [5000], [to], [5000], Infinity, ['essai', i]).damage)
    expect(lucky(1)).toBe(lucky(1))
    const mean = dealt(from, to)
    const rolls = Array.from({ length: 200 }, (_, i) => lucky(i))
    expect(total(rolls) / rolls.length).toBeCloseTo(mean, -1)
    expect(new Set(rolls.map((roll) => Math.round(roll))).size).toBeGreaterThan(1)
  })
})

describe('le premier rang', () => {
  /** `warriors` guerriers qui tiennent le premier rang, et cent archers derrière eux. */
  const line = (warriors: number): Stack[] => [
    { family: 'warrior', count: warriors, attack: 10, health: 50, front: true, exposed: true },
    { family: 'archer', count: 100, attack: 10, health: 50 },
  ]
  /** Les coups de cent combattants d'une famille sur cette ligne : au corps à corps (`front`), ou en tirant. */
  const blows = (family: Family, front: boolean, to: Stack[]) =>
    strike([{ family, count: 100, attack: 10, health: 50, front }], [5000], to, startingHealth(to)).damage
  const all = 100 * 10 * BATTLE_DAMAGE_SCALE

  it('tant qu’il tient, le corps à corps ne frappe que lui ; les tirs frappent tout le monde', () => {
    const melee = blows('warrior', true, line(50))
    expect(melee[0]).toBeCloseTo(all)
    expect(melee[1]).toBe(0)
    // Les tirs se partagent par le nombre : deux fois plus d'archers que de guerriers.
    const shots = blows('archer', false, line(50))
    expect(shots[0] + shots[1]).toBeCloseTo(all)
    expect(shots[1]).toBeCloseTo(2 * shots[0])
  })

  it('une fois le premier rang tombé, le corps à corps atteint ceux qu’il abritait', () => {
    expect(blows('warrior', true, line(0))[1]).toBeCloseTo(all)
  })
})

describe('la limite d’une manche, partagée entre ceux qui frappent', () => {
  const blow = (...damage: number[]) => ({ damage, missed: 0, dodged: 0, crits: 0, poison: 4 })

  it('sous la limite, rien ne change ; au-delà, chacun garde sa part', () => {
    expect(shareRoom([blow(10, 5), blow(5)], 20)).toEqual([blow(10, 5), blow(5)])
    expect(shareRoom([blow(10, 20), blow(10)], 20)).toEqual([
      { ...blow(5, 10), poison: 2 },
      { ...blow(5), poison: 2 },
    ])
  })

  it('la limite déjà atteinte, plus aucun dégât, et jamais un nombre abîmé', () => {
    expect(shareRoom([blow(10)], -1e-12)[0].damage).toEqual([0])
    expect(shareRoom([blow(0)], -1e-12)[0].damage).toEqual([0])
  })
})
