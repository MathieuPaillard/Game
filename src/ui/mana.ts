// Le mana des lanceurs de sorts, pour l'affichage : ce qu'il en reste à chacun, et quand il aura retrouvé le plein.

import { MANA_MAX, MANA_PER_ROUND, MANA_REFILL_SECONDS, type Army, type MonsterId, type UnitId } from '../game/config'
import { CASTER_IDS, getMonster, getUnit, manaAt, type ManaPool, type Monsters } from '../game/rules'

/** Le mana d'une sorte de lanceurs de sorts : son nom, ses points (sur MANA_MAX), et le temps qu'il lui faut pour retrouver le plein. */
export interface CasterMana {
  key: string
  icon: string
  name: string
  points: number
  /** En millisecondes, hors combat ; 0 au plein, et null en pleine bataille (il ne remonte qu'à chaque manche). */
  refill: number | null
}

/** Le temps qu'il faut à un lanceur de sorts pour retrouver le plein, au repos. */
function refillTime(points: number): number {
  return (Math.max(0, MANA_MAX - points) / MANA_MAX) * MANA_REFILL_SECONDS * 1000
}

/** Le mana des lanceurs de sorts de ces troupes au repos (la garnison, une armée hors combat), à l'instant `now`. */
export function restingMana(troops: Army, pool: ManaPool, now: number): CasterMana[] {
  return CASTER_IDS.filter((id) => troops[id] > 0).map((id) => {
    const points = manaAt(pool, id, now)
    return { key: id, icon: getUnit(id).icon, name: getUnit(id).name, points, refill: refillTime(points) }
  })
}

/** Le mana des lanceurs de sorts de ces troupes en pleine bataille. */
export function fightingMana(troops: Army, mana: Partial<Record<UnitId, number>>): CasterMana[] {
  return CASTER_IDS.filter((id) => troops[id] > 0).map((id) => ({
    key: id,
    icon: getUnit(id).icon,
    name: getUnit(id).name,
    points: mana[id] ?? MANA_MAX,
    refill: null,
  }))
}

/** Le mana des monstres lanceurs de sorts d'une bande, à l'instant `now` ; `mana` : en pleine bataille. */
export function monsterMana(
  monsters: Monsters,
  pool: ManaPool<MonsterId>,
  now: number,
  mana?: Partial<Record<MonsterId, number>>,
): CasterMana[] {
  return (Object.keys(monsters) as MonsterId[])
    .filter((id) => (monsters[id] ?? 0) > 0 && getMonster(id).spellCost !== undefined)
    .map((id) => {
      const points = mana ? (mana[id] ?? MANA_MAX) : manaAt(pool, id, now)
      return { key: id, icon: getMonster(id).icon, name: getMonster(id).name, points, refill: mana ? null : refillTime(points) }
    })
}

/** Des lanceurs de sorts qui ne sont pas au plein. */
export function tired(casters: CasterMana[]): CasterMana[] {
  return casters.filter((caster) => caster.points < MANA_MAX - 1e-6)
}

/**
 * Le rythme d'un lanceur de sorts frais, s'il peut lancer son sort à chaque manche : combien il en lance
 * de suite, puis tous les combien de manches il en lance un, une fois sa réserve vide.
 */
export function castRhythm(cost: number): { inARow: number; every: number } {
  let mana = MANA_MAX
  let inARow = 0
  while (mana >= cost && inARow < 100) {
    mana = Math.min(MANA_MAX, mana - cost + MANA_PER_ROUND)
    inARow++
  }
  return { inARow, every: Math.ceil(cost / MANA_PER_ROUND) }
}
