// Le tempérament d'un peuple en mots : ce qu'il change, en chiffres, et ce qu'il donne à cet instant.

import { TEMPERS, type Army, type RaceId } from '../game/config'
import { lostShare, temperOf, weightyFamilies, type AllyFighter, type GameState } from '../game/rules'
import { plural } from '../game/words'

const percent = (share: number) => `${Math.round(Math.abs(share) * 100)}\u00a0%`
const signed = (share: number) => `${share < 0 ? '−' : '+'}${percent(share)}`

/** Tout ce que change le tempérament d'un peuple, avec ses chiffres. */
export function temperRule(race: RaceId): string {
  const { effect } = TEMPERS[race]
  switch (effect.kind) {
    case 'mixed': {
      const [one, two, three, four] = effect.bonus.map((bonus) => (bonus === 0 ? 'aucun effet' : signed(bonus)))
      return `Attaque selon le nombre de familles qui pèsent au moins ${percent(effect.share)} de tes combattants : une, ${one} ; deux, ${two} ; trois, ${three} ; quatre, ${four}.`
    }
    case 'volley':
      return `Tes archers et tes mages : ${signed(effect.bonus)} d’attaque pendant les ${effect.rounds} premières manches, puis ${signed(-effect.malus)}.`
    case 'bulwark':
      return `+${effect.perRound} d’armure à chaque manche, jusqu’à +${effect.most}, mais ${signed(-effect.malus)} d’attaque.`
    case 'fury':
      return `${signed(-effect.malus)} d’attaque au début, puis +${Math.round(effect.bonus * 10)}\u00a0% chaque fois que tes troupes perdent un dixième de leur vie.`
  }
}

/** « 🤝 Toutes armes : … » : le nom du tempérament d'un peuple, avec son icône. */
export const temperName = (race: RaceId) => `${TEMPERS[race].icon} ${TEMPERS[race].name}`

/** Ce que donne à des Humains le mélange de ces troupes, avant de partir ; null pour les autres peuples, ou sans combattant. */
export function mixText(race: RaceId, troops: Army): string | null {
  const { effect } = TEMPERS[race]
  if (effect.kind !== 'mixed') return null
  const count = weightyFamilies(troops, effect.share)
  if (count === 0) return null
  const bonus = effect.bonus[count - 1]
  return `${plural(count, 'famille')} : ${bonus === 0 ? 'aucun effet' : `${signed(bonus)} d’attaque`}`
}

/** Ce que le tempérament donne à ce combattant, à la manche qui vient. */
export function temperNow(state: GameState, ally: AllyFighter): string {
  const { effect } = TEMPERS[state.race]
  const temper = temperOf(state, ally)
  switch (effect.kind) {
    case 'mixed':
      return mixText(state.race, ally.sent) ?? 'aucun effet'
    case 'volley': {
      const left = effect.rounds - ally.rounds.length
      const now = `tes archers et tes mages ${signed(temper.attack.archer - 1)} d’attaque`
      return left > 0 ? `${now}, encore ${plural(left, 'manche')}` : now
    }
    case 'bulwark':
      return `+${temper.defense} d’armure, ${signed(temper.attack.warrior - 1)} d’attaque`
    case 'fury':
      return `${signed(temper.attack.warrior - 1)} d’attaque, ${percent(lostShare(ally))} de la vie perdue`
  }
}
