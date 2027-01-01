import { expect, it } from 'vitest'
import { BUILDINGS, RACES } from '../game/config'
import { buildingPicture, GARRISON, HEROES, RIVER, wallPicture, WORK_STAGES, WORKER_FILMS, workStage } from './buildingPictures'
import { castlePicture } from './MapPicture'

// Une image mal nommée ne se verrait qu'en jeu : le bâtiment disparaîtrait de la cité.
it('chaque image de la cité existe, et ne sert qu’une fois', () => {
  const stages = [null, ...Array.from({ length: WORK_STAGES }, (_, i) => i)]
  const files = RACES.flatMap((race) =>
    BUILDINGS.flatMap(({ id }) => stages.map((stage) => buildingPicture(id, stage, race.id).picture.href)),
  )
  files.push(...RACES.map((race) => castlePicture(race.id).href))
  files.push(WORKER_FILMS.hammer.href, WORKER_FILMS.carry.href, RIVER.href)
  files.push(...[GARRISON.picture, HEROES.picture, wallPicture(0), wallPicture(1), wallPicture(10)].map(({ href }) => href))
  expect(files).not.toContain('')
  expect(new Set(files).size).toBe(files.length)
})

it('une construction monte par étapes ; une amélioration garde le bâtiment entier', () => {
  expect([0, 0.24, 0.25, 0.5, 0.75, 1].map((progress) => workStage(0, progress))).toEqual([0, 0, 1, 2, 3, 3])
  expect(workStage(4, 0)).toBe(3)
})
