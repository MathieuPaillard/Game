// La puissance : un score qui dit en un nombre où en est une cité. Il se calcule à partir de la partie, et n'y est jamais
// gardé : rien à mettre à jour, rien à rattraper dans les anciennes parties. Un Guerrier de rang I vaut 10 points.
//
// Ce n'est qu'un repère : elle n'entre dans aucun combat, et le jeu ne s'en sert pas pour en prédire l'issue.
// Chaque bâtiment, recherche, pièce, troupe ou héros compte pour un nombre entier de points : le gain montré sur une
// fiche est donc exactement celui que prendra le total.

import {
  BUILDINGS,
  DRAGON_GROWTH,
  FAMILIES,
  GEAR_PIECES,
  HERO_POWER_PER_POINT,
  POWER_LEVEL_GROWTH,
  POWER_POINTS,
  RANK_STRENGTH,
  TECHS,
  TROOP_POWER_DIVISOR,
  UNITS,
  type Army,
  type TechDef,
  type UnitDef,
} from './config.ts'
import type { FieldArmy, GameState, Hero, SpiedPower } from './state.ts'
import { allTroops, dragonLevel, levelScale, researchAcademyLevel } from './city.ts'
import { gearForgeLevel } from './forge.ts'
import { dragonAtHome, getHero, heroArmy, heroAttributes, heroGrowth } from './heroes.ts'

// --- Ce que vaut chaque chose ---

/** Un bâtiment de ce niveau (0 : pas encore construit, il ne vaut rien). */
export function buildingPower(level: number): number {
  return level > 0 ? Math.round(POWER_POINTS.building * levelScale(level, POWER_LEVEL_GROWTH)) : 0
}

/**
 * Une recherche à ce niveau : elle vaut le niveau d'Académie qu'il demande. C'est la valeur du niveau atteint, comme pour
 * un bâtiment, pas la somme des précédents. Deux niveaux qui demandent la même Académie valent donc autant.
 */
export function researchPower(tech: TechDef, level: number): number {
  return level > 0 ? Math.round(POWER_POINTS.research * levelScale(researchAcademyLevel(tech, level), POWER_LEVEL_GROWTH)) : 0
}

/** Une pièce de la Forge à ce niveau : elle vaut le niveau de Forge qu'il demande (la valeur du niveau atteint, là aussi). */
export function gearPower(level: number): number {
  return level > 0 ? Math.round(POWER_POINTS.gear * levelScale(gearForgeLevel(level), POWER_LEVEL_GROWTH)) : 0
}

/** Une troupe : ce qu'elle frappe et ce qu'elle encaisse, sans aucun bonus. Un soigneur, qui frappe peu, a sa propre valeur. */
export function unitPower(unit: UnitDef): number {
  if (unit.heal !== undefined) return POWER_POINTS.healer * RANK_STRENGTH ** (unit.rank - 1)
  return Math.round(Math.sqrt(unit.attack * unit.health) / TROOP_POWER_DIVISOR)
}

/** Des troupes ensemble. */
export function troopsPower(troops: Army): number {
  return UNITS.reduce((sum, unit) => sum + unitPower(unit) * troops[unit.id], 0)
}

/** Un héros : son niveau, puis chaque point d'attribut (naissance et équipement compris) et de talent placé. */
export function heroPower(hero: Hero): number {
  const attributes = Object.values(heroAttributes(hero)).reduce((sum, points) => sum + points, 0)
  const talents = Object.values(hero.talents).reduce((sum, rank) => sum + rank, 0)
  return Math.round(POWER_POINTS.hero * heroGrowth(hero.level) * (1 + HERO_POWER_PER_POINT * (attributes + talents)))
}

/** Un dragon éclos de ce niveau (0 : pas encore né). */
export function dragonPower(level: number): number {
  return level > 0 ? Math.round(POWER_POINTS.dragon * DRAGON_GROWTH ** (level - 1)) : 0
}

// --- La puissance du joueur ---

/** La puissance, composante par composante. */
export interface PowerDetail {
  buildings: number
  research: number
  /** Les troupes debout, dans la cité et dehors. Les blessés n'y comptent pas, jusqu'à leur guérison. */
  troops: number
  gear: number
  heroes: number
  dragon: number
}

export function powerDetail(state: GameState): PowerDetail {
  return {
    buildings: BUILDINGS.reduce((sum, { id }) => sum + buildingPower(state.levels[id]), 0),
    research: TECHS.reduce((sum, tech) => sum + researchPower(tech, state.techs[tech.id]), 0),
    troops: troopsPower(allTroops(state)),
    gear: FAMILIES.flatMap((family) => GEAR_PIECES.map((piece) => gearPower(state.gear[family][piece]))).reduce((a, b) => a + b, 0),
    heroes: state.heroes.reduce((sum, hero) => sum + heroPower(hero), 0),
    dragon: dragonPower(dragonLevel(state)),
  }
}

/** Toute la puissance du joueur : lui seul la voit. */
export function totalPower(state: GameState): number {
  return Object.values(powerDetail(state)).reduce((sum, points) => sum + points, 0)
}

/**
 * La puissance qu'un éclaireur voit dans une cité à l'instant `at` : les troupes, les héros et le dragon qui y sont. Une armée
 * dehors, son héros, un dragon blessé n'y comptent pas, et rien ne dit qu'ils manquent : le rapport compte les armées dehors.
 */
export function spiedPower(state: GameState, at: number): SpiedPower {
  const home = state.heroes.filter((hero) => !heroArmy(state, hero.id))
  return {
    city: cityPower(state),
    troops: troopsPower(state.troops),
    gear: powerDetail(state).gear,
    heroes: home.reduce((sum, hero) => sum + heroPower(hero), 0),
    dragon: dragonAtHome(state, at) ? dragonPower(dragonLevel(state)) : 0,
  }
}

/** La puissance d'une armée : ses troupes debout, son héros, et le dragon s'il l'accompagne. */
export function armyPower(state: GameState, army: Pick<FieldArmy, 'troops' | 'hero' | 'dragon'>): number {
  const hero = army.hero === null ? undefined : getHero(state, army.hero)
  return troopsPower(army.troops) + (hero ? heroPower(hero) : 0) + (army.dragon ? dragonPower(dragonLevel(state)) : 0)
}

/**
 * La puissance de la cité, la part que les autres joueurs pourront voir : ses bâtiments et ses recherches, et rien d'autre.
 * Les troupes, la Forge, les héros et le dragon n'y sont pas : elle ne trahit donc ni une armée partie, ni une armée perdue.
 */
export function cityPower(state: GameState): number {
  const { buildings, research } = powerDetail(state)
  return buildings + research
}
