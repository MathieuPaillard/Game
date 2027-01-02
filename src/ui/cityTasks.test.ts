import { expect, it } from 'vitest'
import { BUILDINGS, RACES, type BuildingId, type RaceId } from '../game/config'
import { newGame, type GameState } from '../game/rules'
import { activitiesAt } from './activities'
import { cityTasks } from './cityTasks'

const NOW = 1_800_000_000_000
const from = (ago: number, left: number) => ({ startedAt: NOW - ago * 1000, endsAt: NOW + left * 1000 })

/** Une cité où tout travaille, sauf le Château et les Remparts. */
function busyCity(race: RaceId): GameState {
  const game = newGame(race, NOW, 1)
  const levels = Object.fromEntries(BUILDINGS.map(({ id }) => [id, 3])) as GameState['levels']
  return {
    ...game,
    levels,
    constructions: [{ building: 'farm', targetLevel: 4, ...from(30, 90) }],
    research: { tech: 'forge', targetLevel: 1, ...from(10, 10) },
    trainings: [
      { unit: 'archer', count: 1, ...from(10, 50) },
      { unit: 'warrior', count: 1, ...from(10, 20) },
    ],
    crafting: { family: 'warrior', piece: 'weapon', targetLevel: 1, ...from(0, 60) },
    healing: { startedAt: NOW - 75_000, healed: 0, groups: [{ unit: 'warrior', count: 20, ...from(75, 25) }] },
    spells: [{ spell: 'harvest', endsAt: NOW + 30 * 60_000 }],
    dragon: { stage: 'hatching', hatchAt: NOW + 60_000, xp: 0, restUntil: null, nature: null },
  }
}

it('chaque travail a sa barre, remplie de ce qui est déjà fait', () => {
  const tasks = cityTasks(busyCity('elves'), NOW)
  const of = (building: BuildingId) => tasks.filter((task) => task.building === building)
  expect(of('farm')[0]).toMatchObject({ kind: 'build', ratio: 0.25, left: 90_000 })
  expect(of('academy')[0].ratio).toBe(0.5)
  expect(of('hospital')[0].ratio).toBe(0.75)
  expect(of('forge')[0].ratio).toBe(0)
  expect(of('dragonRoost')).toHaveLength(1)
  // Le plus tôt fini d'abord.
  expect(of('barracks').map((task) => task.key)).toEqual(['train-warrior', 'train-archer'])
  // Un sort se vide : la Moisson dure 40 minutes, il en reste 30.
  expect(of('mageTower')[0].ratio).toBeCloseTo(0.75)
})

it('le chantier d’un bâtiment passe avant ce qui s’y fait, et rien ne dépasse sa barre', () => {
  const game = busyCity('orcs')
  const tasks = cityTasks({ ...game, constructions: [{ building: 'barracks', targetLevel: 4, ...from(1, 9999) }] }, NOW)
  expect(tasks.filter((task) => task.building === 'barracks').map((task) => task.kind)).toEqual(['build', 'train', 'train'])
  for (const task of cityTasks(game, NOW + 1e9)) expect([task.left, task.ratio === 0 || task.ratio === 1]).toEqual([0, true])
})

// Une image mal nommée ne se verrait qu'en jeu.
it('chaque peuple a ceux qui s’activent devant ses bâtiments', () => {
  const working: BuildingId[] = ['sawmill', 'quarry', 'goldMine', 'academy', 'barracks', 'forge', 'hospital', 'mageTower', 'dragonRoost']
  for (const { id: race } of RACES) {
    const game = busyCity(race)
    for (const id of working) {
      const activities = activitiesAt(game, id)
      expect(activities.length, `${race} ${id}`).toBeGreaterThan(0)
      for (const { film } of activities) expect(film.href, `${race} ${id}`).not.toBe('')
    }
    // Pendant ses travaux, la Ferme laisse la place aux ouvriers ; puis le paysan revient.
    expect(activitiesAt(game, 'farm')).toEqual([])
    expect(activitiesAt({ ...game, constructions: [] }, 'farm')[0].film.href).not.toBe('')
  }
})

it('personne ne s’active quand il n’y a rien à faire', () => {
  const idle = newGame('humans', NOW, 1)
  for (const id of ['academy', 'barracks', 'forge', 'hospital', 'mageTower', 'dragonRoost'] as const)
    expect(activitiesAt(idle, id)).toEqual([])
})
