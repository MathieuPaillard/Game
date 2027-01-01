import { expect, it } from 'vitest'
import { BUILDINGS } from '../game/config'
import { buildingPicture, WORK_STAGES, WORKER_FILMS, workStage } from './buildingPictures'

// Une image mal nommée ne se verrait qu'en jeu : le bâtiment disparaîtrait de la cité.
it('chaque bâtiment a son image, et une par étape de chantier', () => {
  const stages = [null, ...Array.from({ length: WORK_STAGES }, (_, i) => i)]
  const files = BUILDINGS.flatMap(({ id }) => stages.map((stage) => buildingPicture(id, stage).picture.href))
  files.push(WORKER_FILMS.hammer.href, WORKER_FILMS.carry.href)
  expect(files).not.toContain('')
  expect(new Set(files).size).toBe(files.length)
})

it('une construction monte par étapes ; une amélioration garde le bâtiment entier', () => {
  expect([0, 0.24, 0.25, 0.5, 0.75, 1].map((progress) => workStage(0, progress))).toEqual([0, 0, 1, 2, 3, 3])
  expect(workStage(4, 0)).toBe(3)
})
