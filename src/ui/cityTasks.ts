import { DRAGON_HATCH_SECONDS, type BuildingId } from '../game/config'
import { getSpell, getTech, getUnit, workInProgress, type GameState } from '../game/rules'

// Ce qui avance dans chaque bâtiment de la cité : un chantier, une recherche, un entraînement, des soins… La carte le montre
// par des barres, sous le nom du bâtiment.

/** Un travail en cours : sa barre se remplit ; ou un sort qui agit, dont la barre se vide. */
export interface CityTask {
  key: string
  building: BuildingId
  /** Sa sorte, qui donne sa couleur à la barre. */
  kind: 'build' | 'research' | 'train' | 'craft' | 'heal' | 'hatch' | 'spell' | 'scout'
  icon: string
  /** Ce qu'en dit un lecteur d'écran, avant le temps qui reste. */
  words: string
  /** Ce que remplit la barre, de 0 à 1. */
  ratio: number
  /** Ce qui reste, en millisecondes. */
  left: number
}

/** Tous les travaux de la cité à cet instant. Dans un même bâtiment : son chantier d'abord, puis ce qui finit le plus tôt. */
export function cityTasks(state: GameState, now: number): CityTask[] {
  const tasks: CityTask[] = []
  const add = (task: Omit<CityTask, 'ratio' | 'left'>, startedAt: number, endsAt: number) => {
    const ratio = Math.min(1, Math.max(0, (now - startedAt) / Math.max(1, endsAt - startedAt)))
    tasks.push({ ...task, ratio: task.kind === 'spell' ? 1 - ratio : ratio, left: Math.max(0, endsAt - now) })
  }

  for (const { building, startedAt, endsAt } of state.constructions)
    add({ key: `build-${building}`, building, kind: 'build', icon: '🔨', words: 'en construction' }, startedAt, endsAt)
  if (state.research) {
    const { tech, startedAt, endsAt } = state.research
    add({ key: 'research', building: 'academy', kind: 'research', icon: getTech(tech).icon, words: 'recherche' }, startedAt, endsAt)
  }
  for (const { unit, startedAt, endsAt } of state.trainings)
    add({ key: `train-${unit}`, building: 'barracks', kind: 'train', icon: getUnit(unit).icon, words: 'entraînement' }, startedAt, endsAt)
  if (state.crafting)
    add(
      { key: 'craft', building: 'forge', kind: 'craft', icon: '⚒️', words: 'fabrication' },
      state.crafting.startedAt,
      state.crafting.endsAt,
    )
  // Une seule barre pour tout l'hôpital : du premier blessé entré dans un lit jusqu'au dernier guéri.
  const care = workInProgress(state, { kind: 'healing' }, now)
  if (care) add({ key: 'heal', building: 'hospital', kind: 'heal', icon: '🩹', words: 'soins' }, care.startedAt, care.endsAt)
  const hatchAt = state.dragon?.stage === 'hatching' ? state.dragon.hatchAt : null
  if (hatchAt !== null)
    add(
      { key: 'hatch', building: 'dragonRoost', kind: 'hatch', icon: '🥚', words: 'éclosion' },
      hatchAt - DRAGON_HATCH_SECONDS * 1000,
      hatchAt,
    )
  for (const { spell, endsAt } of state.spells) {
    const { icon, durationSeconds } = getSpell(spell)
    add(
      { key: `spell-${spell}`, building: 'mageTower', kind: 'spell', icon, words: 'sort en cours' },
      endsAt - durationSeconds * 1000,
      endsAt,
    )
  }
  for (const { id, departAt, returnAt } of state.scouts)
    add({ key: `scout-${id}`, building: 'scoutRelay', kind: 'scout', icon: '🔭', words: 'éclaireur dehors' }, departAt, returnAt)

  return tasks.sort((a, b) => Number(b.kind === 'build') - Number(a.kind === 'build') || a.left - b.left)
}
