import { expect, it } from 'vitest'
import { HOST_GROUPS, RACES, RALLY_MAX_TROOPS } from './config.ts'
import { hostGroups, hostOf } from './rules.ts'

it('une armée de ralliement grossit avec ses troupes', () => {
  const sizes = [50, 300, 1000, 2000, 5000, 9000, RALLY_MAX_TROOPS].map((troops) => hostGroups([{ race: 'orcs', troops }]).length)
  expect(sizes).toEqual(HOST_GROUPS.map(([, groups]) => groups))
})

it('ses groupes se partagent entre ses peuples selon leurs troupes, un au moins pour chacun, et se mêlent', () => {
  const groups = hostGroups([
    { race: 'elves', troops: 100 },
    { race: 'orcs', troops: 9000 },
    { race: 'dwarves', troops: 4500 },
    { race: 'orcs', troops: 2400 },
  ])
  expect(groups).toHaveLength(10)
  expect(groups.slice(0, 3)).toEqual(['orcs', 'dwarves', 'elves'])
  expect(groups.filter((race) => race === 'elves')).toHaveLength(1)
  expect(groups.filter((race) => race === 'orcs').length).toBeGreaterThan(groups.filter((race) => race === 'dwarves').length)
  // Même petite, elle montre chacun de ses peuples.
  expect(hostGroups(RACES.map(({ id }) => ({ race: id, troops: 10 }))).sort()).toEqual(RACES.map(({ id }) => id).sort())
})

it('les troupes d’un même peuple s’ajoutent ; sans troupes, pas de groupe', () => {
  expect(
    hostOf([
      { race: 'elves', troops: 5 },
      { race: 'orcs', troops: 9 },
      { race: 'elves', troops: 7 },
    ]),
  ).toEqual([
    { race: 'elves', troops: 12 },
    { race: 'orcs', troops: 9 },
  ])
  expect(hostGroups([])).toEqual([])
})
