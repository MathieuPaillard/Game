// La bataille, en manches successives : les deux camps frappent pendant la même manche.
// Dans le jeu, une manche se joue toutes les quelques secondes (voir BATTLE_ROUND_SECONDS) :
// une bataille dure donc un moment, et on peut battre en retraite avant la fin. À chaque manche,
// une troupe ne porte qu'une partie de ses coups (BATTLE_DAMAGE_SCALE), et un camp ne perd jamais
// plus d'une part de sa vie du début (MIN_BATTLE_ROUNDS) : une bataille dure au moins dix manches.
//
// Chaque coup suit les caractéristiques des combattants (CombatStats) : il porte selon la précision de
// l'assaillant, la cible l'esquive ou non, il peut être critique, puis l'armure (ou la résistance, contre
// un sort) en arrête une part. Avec une clef de hasard (chance.ts), ces tirages varient d'une manche à
// l'autre, toujours les mêmes pour la même clef ; sans clef, chaque coup compte pour sa moyenne.

import { successes, type ChanceKey } from './chance.ts'
import {
  ARMOR_SCALE,
  BATTLE_DAMAGE_SCALE,
  COUNTER_BONUS,
  CRITICAL_POWER,
  FAMILY_STATS,
  FLYING_PRECISION,
  MAX_BATTLE_ROUNDS,
  MIN_BATTLE_ROUNDS,
  UNITS,
  type CombatStats,
  type Family,
} from './config.ts'

/** Un groupe de combattants identiques. */
export interface Stack {
  /** Famille de troupe, pour les forces et faiblesses. */
  family: Family
  attack: number
  health: number
  count: number
  /** Ses caractéristiques de combat ; sans elles, un combattant simple : il touche toujours, sans armure. */
  stats?: CombatStats
  /**
   * Quand l'autre camp répartit ses coups, chacun de ce groupe compte comme autant de combattants
   * (1 sans précision ; un héros attire les coups : HERO_PRESENCE).
   */
  presence?: number
  /** Il se bat au corps à corps : seul le premier rang de chaque pan au contact frappe (voir FRONT_RANK). */
  front?: boolean
  /**
   * Il tient le premier rang (les soldats au corps à corps, et le héros qui se bat avec eux) : tant qu'il
   * tient, les coups du corps à corps ne tombent que sur lui, et épargnent ceux qui attendent derrière.
   */
  exposed?: boolean
  /** Ses armes frappent par-dessus le premier rang : quand il est plein, le deuxième se bat aussi, à cette part de sa force. */
  reach?: number
}

/** Un combattant simple : il touche toujours, n'esquive rien, sans armure ni coup critique. */
export const PLAIN_STATS: CombatStats = {
  defense: 0,
  resistance: 0,
  magic: false,
  speed: 2,
  precision: 1,
  dodge: 0,
  critical: 0,
}

/** Les caractéristiques d'une troupe ou d'un monstre : celles de sa famille, sauf celles qu'il change. */
export function statsOf(def: { family: Family; stats?: Partial<CombatStats> }): CombatStats {
  return { ...FAMILY_STATS[def.family], ...def.stats }
}

/** Ce qui s'est passé pendant une manche. */
export interface RoundLog {
  /** Dégâts infligés pendant la manche par chaque camp. */
  damageByAttackers: number
  damageByDefenders: number
  /** Combattants encore debout dans chaque groupe à la fin de la manche. */
  attackers: number[]
  defenders: number[]
}

export interface BattleOutcome {
  winner: 'attacker' | 'defender' | 'none'
  rounds: number
  /** Combattants encore debout dans chaque groupe, dans l'ordre des groupes reçus. */
  attackers: number[]
  defenders: number[]
  /** Le déroulé de la bataille, manche par manche. */
  log: RoundLog[]
}

/** Une famille domine-t-elle l'autre ? (Toutes les troupes d'une famille ont les mêmes forces.) */
export function isStrongAgainst(family: Family, target: Family): boolean {
  return UNITS.some((unit) => unit.family === family && unit.strongAgainst === target)
}

/** Les points de vie de départ de chaque groupe : un combattant blessé continue de se battre. */
export function startingHealth(stacks: Stack[]): number[] {
  return stacks.map((s) => s.count * s.health)
}

/** Combattants encore debout dans chaque groupe, d'après ses points de vie. */
export function counts(stacks: Stack[], health: number[]): number[] {
  return stacks.map((s, i) => Math.max(0, Math.ceil(health[i] / s.health - 1e-9)))
}

export function total(values: number[]): number {
  return values.reduce((sum, v) => sum + v, 0)
}

/** Les dégâts qu'un camp peut subir au plus en une manche : une part de sa vie au début de la bataille. */
export function roundCap(startHealth: number): number {
  return startHealth / MIN_BATTLE_ROUNDS
}

/**
 * Des coups qui portent tous ensemble sur la même cible, ramenés dans la limite `room` : chacun garde sa part.
 * (Leur somme en dessous de la limite, rien ne change.)
 */
export function shareRoom(results: StrikeResult[], room: number): StrikeResult[] {
  const sum = total(results.map((result) => total(result.damage)))
  // (La limite déjà atteinte, un arrondi peut la rendre un peu négative : sans coups non plus, 0 / 0 abîmerait la partie.)
  if (sum <= Math.max(0, room)) return results
  const kept = Math.max(0, room) / sum
  return results.map((result) => ({ ...result, damage: result.damage.map((d) => d * kept), poison: result.poison * kept }))
}

/** Ce que chaque camp peut perdre au plus pendant une manche (sans limite si rien n'est précisé). */
export interface RoundCaps {
  attackers: number
  defenders: number
}

/** Les coups d'un camp sur un autre pendant une manche. */
export interface StrikeResult {
  /** Les dégâts que reçoit chaque groupe adverse. */
  damage: number[]
  /** Les coups qui ont manqué leur cible, ceux qu'elle a esquivés, et les coups critiques. */
  missed: number
  dodged: number
  crits: number
  /** Les dégâts des coups empoisonnés, qui en préparent d'autres (voir CombatStats.poison). */
  poison: number
}

/**
 * Les coups d'un seul camp sur un autre pendant une manche (dans une mêlée, chaque troupe frappe sa
 * cible, et riposte contre ceux qui la frappent) : chaque groupe frappe tous les groupes adverses, au
 * prorata de leur nombre. `cap` limite le total de ces dégâts (voir roundCap). `luck` : la clef du
 * hasard de ces coups ; sans elle, chaque coup compte pour sa moyenne. `share` : la part de ses coups
 * que le camp porte à celui-ci, quand il en frappe plusieurs (tous, sans précision), la même pour tous
 * ses groupes ou une par groupe (au corps à corps, seul le premier rang se bat).
 */
export function strike(
  from: Stack[],
  fromHealth: number[],
  to: Stack[],
  toHealth: number[],
  cap = Infinity,
  luck?: ChanceKey,
  share: number | number[] = 1,
): StrikeResult {
  const fromCounts = counts(from, fromHealth)
  const toCounts = counts(to, toHealth)
  // Chaque groupe adverse reçoit des coups selon son nombre (et ce qu'il attire : un héros compte pour plusieurs).
  const weights = to.map((target, j) => toCounts[j] * (target.presence ?? 1))
  const targets = total(weights)
  // Au corps à corps, on frappe le premier rang adverse, tant qu'il tient (des soldats au corps à corps encore
  // debout) : ceux qui attendent derrière lui (archers, mages, dragon, gardes) ne sont touchés que par les tirs.
  const holds = to.some((target, j) => target.front && toCounts[j] > 0)
  const close = to.map((target, j) => (!holds || target.exposed ? weights[j] : 0))
  const closeTargets = total(close)
  const damage = to.map(() => 0)
  const result: StrikeResult = { damage, missed: 0, dodged: 0, crits: 0, poison: 0 }
  if (targets === 0) return result
  from.forEach((attacker, i) => {
    if (fromCounts[i] === 0 || attacker.attack <= 0) return
    const a = attacker.stats ?? PLAIN_STATS
    const reach = attacker.front ? close : weights
    const reachable = attacker.front ? closeTargets : targets
    to.forEach((target, j) => {
      if (toCounts[j] === 0 || reach[j] === 0) return
      const t = target.stats ?? PLAIN_STATS
      const aimed = (fromCounts[i] * (typeof share === 'number' ? share : share[i]) * reach[j]) / reachable
      const melee = attacker.family === 'warrior' || attacker.family === 'rider'
      const precision = a.sure ? 1 : a.precision * (t.flying && melee ? FLYING_PRECISION : 1)
      const key = (what: string) => luck && [...luck, i, j, what]
      // Le coup porte, ou manque ; la cible l'esquive, ou non ; il est critique, ou non.
      const landed = successes(aimed, precision, key('porte'))
      const hits = a.sure ? landed : successes(landed, 1 - t.dodge, key('esquive'))
      const crits = successes(hits, a.critical, key('critique'))
      // L'armure arrête une part des coups physiques (moins contre ceux qui la percent), la résistance des sorts.
      const armor = a.magic ? t.resistance : t.defense * (1 - (a.pierce ?? 0))
      const kept = ARMOR_SCALE / (ARMOR_SCALE + Math.max(0, armor))
      const bonus = isStrongAgainst(attacker.family, target.family) ? COUNTER_BONUS : 1
      const dealt = (hits + crits * ((a.criticalPower ?? CRITICAL_POWER) - 1)) * attacker.attack * bonus * kept * BATTLE_DAMAGE_SCALE
      damage[j] += dealt
      result.missed += aimed - landed
      result.dodged += landed - hits
      result.crits += crits
      if (a.poison) result.poison += dealt * a.poison
    })
  })
  // Au-delà de la limite de la manche, tous les coups sont ramenés d'autant.
  const sum = total(damage)
  if (sum > cap) {
    const ratio = cap / sum
    for (let j = 0; j < damage.length; j++) damage[j] *= ratio
    result.poison *= ratio
  }
  return result
}

/**
 * Une manche : les deux camps frappent en même temps. Reçoit les points de vie de chaque groupe
 * au début de la manche, et renvoie ceux de la fin, avec le journal de la manche. `caps` limite
 * les pertes de chaque camp pendant la manche (voir roundCap).
 */
export function fightRound(
  attackers: Stack[],
  defenders: Stack[],
  attackerHealth: number[],
  defenderHealth: number[],
  caps: RoundCaps = { attackers: Infinity, defenders: Infinity },
): { attackerHealth: number[]; defenderHealth: number[]; log: RoundLog } {
  const toDefenders = strike(attackers, attackerHealth, defenders, defenderHealth, caps.defenders).damage
  const toAttackers = strike(defenders, defenderHealth, attackers, attackerHealth, caps.attackers).damage
  const nextDefenders = defenderHealth.map((hp, i) => Math.max(0, hp - toDefenders[i]))
  const nextAttackers = attackerHealth.map((hp, i) => Math.max(0, hp - toAttackers[i]))
  return {
    attackerHealth: nextAttackers,
    defenderHealth: nextDefenders,
    log: {
      damageByAttackers: total(toDefenders),
      damageByDefenders: total(toAttackers),
      attackers: counts(attackers, nextAttackers),
      defenders: counts(defenders, nextDefenders),
    },
  }
}

/** Une bataille entière, d'un coup : les manches s'enchaînent jusqu'à ce qu'un camp tombe. */
export function fight(attackers: Stack[], defenders: Stack[], maxRounds = MAX_BATTLE_ROUNDS): BattleOutcome {
  let attackerHealth = startingHealth(attackers)
  let defenderHealth = startingHealth(defenders)
  const caps = { attackers: roundCap(total(attackerHealth)), defenders: roundCap(total(defenderHealth)) }
  const log: RoundLog[] = []

  while (log.length < maxRounds && total(counts(attackers, attackerHealth)) > 0 && total(counts(defenders, defenderHealth)) > 0) {
    const round = fightRound(attackers, defenders, attackerHealth, defenderHealth, caps)
    attackerHealth = round.attackerHealth
    defenderHealth = round.defenderHealth
    log.push(round.log)
  }

  const attackersLeft = counts(attackers, attackerHealth)
  const defendersLeft = counts(defenders, defenderHealth)
  const winner = total(attackersLeft) === 0 ? 'defender' : total(defendersLeft) === 0 ? 'attacker' : 'none'
  return { winner, rounds: log.length, attackers: attackersLeft, defenders: defendersLeft, log }
}
