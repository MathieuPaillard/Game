import { expect, it } from 'vitest'
import { BUILDINGS, type BuildingId } from '../game/config'
import { buildingPicture, GARRISON, HEROES, RIVER, wallPicture, WORK_STAGES, WORKER_FILMS, workStage } from './buildingPictures'

/** Les bâtiments qui attendent leur dessin : leur émoji les remplace. */
const UNDRAWN: BuildingId[] = ['forge']

// Une image mal nommée ne se verrait qu'en jeu : le bâtiment disparaîtrait de la cité.
it('chaque image de la cité existe, et ne sert qu’une fois', () => {
  const stages = [null, ...Array.from({ length: WORK_STAGES }, (_, i) => i)]
  const files = BUILDINGS.filter(({ id }) => !UNDRAWN.includes(id)).flatMap(({ id }) =>
    stages.map((stage) => buildingPicture(id, stage).picture.href),
  )
  files.push(WORKER_FILMS.hammer.href, WORKER_FILMS.carry.href, RIVER.href)
  files.push(...[GARRISON.picture, HEROES.picture, wallPicture(0), wallPicture(1), wallPicture(10)].map(({ href }) => href))
  expect(files).not.toContain('')
  expect(new Set(files).size).toBe(files.length)
})

it('une construction monte par étapes ; une amélioration garde le bâtiment entier', () => {
  expect([0, 0.24, 0.25, 0.5, 0.75, 1].map((progress) => workStage(0, progress))).toEqual([0, 0, 1, 2, 3, 3])
  expect(workStage(4, 0)).toBe(3)
})

it('un bâtiment pas encore dessiné se montre par son émoji, à chaque étape', () => {
  for (const id of UNDRAWN) {
    for (const stage of [null, 0, WORK_STAGES - 1]) expect(buildingPicture(id, stage).picture.href).toMatch(/^data:image/)
  }
})
