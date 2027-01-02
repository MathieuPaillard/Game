// Les mises à jour de la base : une vieille base passe à la version du jour sans rien perdre.

import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { cityPower, newGame } from '../src/game/rules.ts'
import { openStore } from './db.ts'

it('chaque partie passe aux gisements et aux monstres communs à l’heure de la mise à jour, après une copie de la base', () => {
  const folder = mkdtempSync(join(tmpdir(), 'royaume-'))
  try {
    const file = join(folder, 'royaume.db')
    const now = Date.now()
    const store = openStore(file)
    const { id } = store.createAccount('Arthur', 'arthur', 'x', now)!
    store.saveGame(id, newGame('orcs', now), now)
    store.close()
    expect(existsSync(`${file}.avant-v19`)).toBe(false)

    // La base telle qu'elle était avant les gisements et les monstres communs.
    const old = new DatabaseSync(file)
    old.exec(
      'DROP TABLE guild_bosses; DROP TABLE rally_armies; DROP TABLE rallies; DROP TABLE common_nodes; DROP TABLE common_harvests; DROP TABLE common_monsters; DROP TABLE common_gates; ALTER TABLE wars DROP COLUMN army; ALTER TABLE wars DROP COLUMN rally; ALTER TABLE games DROP COLUMN race; ALTER TABLE games DROP COLUMN power; PRAGMA user_version = 11;',
    )
    old.close()

    const updated = openStore(file)
    const game = updated.loadGame(id)!
    // Son peuple et sa puissance sont tirés de sa partie, pour que les autres voient le bon Château et le bon chiffre.
    expect(updated.neighbours(game.city, 0, 10, 5)).toMatchObject([{ id, race: 'orcs', power: cityPower(game) }])
    expect(cityPower(game)).toBeGreaterThan(0)
    updated.close()
    expect(game).toMatchObject({ commonNodes: false, nodes: expect.any(Array) })
    expect(game.nodes.length).toBeGreaterThan(0)
    expect(Math.abs(game.commonNodesAt! - now)).toBeLessThan(60_000)
    // De même pour les monstres communs.
    expect(game).toMatchObject({ commonMonsters: false })
    expect(Math.abs(game.commonMonstersAt! - now)).toBeLessThan(60_000)

    const copy = new DatabaseSync(`${file}.avant-v19`, { readOnly: true })
    expect(copy.prepare('PRAGMA user_version').get()).toMatchObject({ user_version: 11 })
    expect(copy.prepare('SELECT count(*) AS games FROM games').get()).toMatchObject({ games: 1 })
    copy.close()
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})
