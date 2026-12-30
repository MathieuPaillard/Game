import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { backupName, backupTime, backupTo, inspectFile, listBackups, outdated, type BackupResult } from './backup.ts'
import { openStore } from './db.ts'
import { restore } from './restore.ts'
import { HOUR, T0 } from './testServer.ts'

const DAY = 24 * HOUR

let root: string
let base: string
let dir: string

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'royaume-'))
  base = join(root, 'donnees', 'royaume.db')
  dir = join(root, 'sauvegardes')
  mkdirSync(join(root, 'donnees'))
  mkdirSync(dir)
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

/** Une base avec ces comptes, serveur en marche. */
function storeWith(...names: string[]) {
  const store = openStore(base)
  for (const name of names) store.createAccount(name, name.toLowerCase(), 'empreinte', T0)
  return store
}

/** Ces joueurs ont-ils un compte dans la base, une fois le serveur redémarré ? */
function accountsIn(file: string, ...names: string[]): boolean[] {
  const store = openStore(file)
  const found = names.map((name) => store.findAccount(name.toLowerCase()) !== null)
  store.close()
  return found
}

describe('sauvegarder', () => {
  it('copie la base en service dans un seul fichier, que seul son propriétaire peut lire', async () => {
    const store = storeWith('Arthur', 'Morgane')
    const result = await backupTo(base, dir, T0)
    store.close()

    expect(result).toEqual({ type: 'saved', name: backupName(T0), content: { accounts: 2, games: 0 } })
    expect(readdirSync(dir)).toEqual([backupName(T0)])
    expect(statSync(join(dir, backupName(T0))).mode & 0o777).toBe(0o600)
    // Aucune copie de travail ne reste à côté de la base.
    expect(readdirSync(join(root, 'donnees')).filter((name) => name.includes('copie'))).toEqual([])
  })

  it('reste cohérente pendant que le serveur écrit', async () => {
    const store = storeWith('Arthur')
    // Assez de données pour que la copie prenne plusieurs étapes.
    const filler = 'x'.repeat(20_000)
    for (let i = 0; i < 200; i++) store.createAccount(`Bourrage ${i}`, `bourrage ${i}`, filler, T0)
    let done = false
    const copying = backupTo(base, dir, T0).finally(() => (done = true))
    let pairs = 0
    while (!done) {
      // Les deux comptes d'une paire sont créés ensemble : une copie ne doit jamais contenir l'un sans l'autre.
      store.transaction(() => {
        store.createAccount(`Gauche ${pairs}`, `gauche ${pairs}`, filler, T0)
        store.createAccount(`Droite ${pairs}`, `droite ${pairs}`, filler, T0)
      })
      pairs++
      await new Promise((resolve) => setImmediate(resolve))
    }
    await copying
    store.close()

    expect(pairs).toBeGreaterThan(1)
    const copy = new DatabaseSync(join(dir, backupName(T0)), { readOnly: true })
    const count = (side: string) => copy.prepare('SELECT count(*) AS n FROM accounts WHERE name_key LIKE ?').get(`${side} %`)?.n
    expect(count('gauche')).toBe(count('droite'))
    copy.close()
  })

  it('réussit même quand le serveur est en train d’écrire à cet instant', async () => {
    const store = storeWith('Arthur')
    let copying: Promise<BackupResult> | undefined
    store.transaction(() => {
      store.createAccount('Morgane', 'morgane', 'empreinte', T0)
      copying = backupTo(base, dir, T0)
      // On reste dans la transaction le temps que la copie, sur un autre fil, ait commencé.
      const end = performance.now() + 200
      while (performance.now() < end);
    })
    // La copie a vu la base d'avant la transaction, qui n'était pas finie.
    expect(await copying).toMatchObject({ type: 'saved', content: { accounts: 1 } })
    store.close()
  })

  it('ne refait pas une sauvegarde identique à la dernière', async () => {
    const store = storeWith('Arthur')
    await backupTo(base, dir, T0)
    expect(await backupTo(base, dir, T0 + HOUR)).toEqual({ type: 'unchanged', name: backupName(T0) })
    store.createAccount('Morgane', 'morgane', 'empreinte', T0)
    expect((await backupTo(base, dir, T0 + 2 * HOUR)).type).toBe('saved')
    store.close()
    expect(listBackups(dir)).toEqual([backupName(T0 + 2 * HOUR), backupName(T0)])
  })

  it('n’ajoute pas de base vide aux sauvegardes, après un volume effacé', async () => {
    writeFileSync(join(dir, backupName(T0)), 'une ancienne sauvegarde')
    const store = storeWith()
    expect(await backupTo(base, dir, T0 + HOUR)).toEqual({ type: 'empty', existing: 1 })
    store.close()
    expect(listBackups(dir)).toEqual([backupName(T0)])
  })

  it('refuse une base abîmée, et garde les sauvegardes d’avant', async () => {
    const store = storeWith('Arthur')
    await backupTo(base, dir, T0)
    store.close()
    writeFileSync(base, 'ceci n’est plus une base')
    await expect(backupTo(base, dir, T0 + HOUR)).rejects.toThrow()
    expect(readdirSync(dir)).toEqual([backupName(T0)])
  })
})

describe('les sauvegardes gardées', () => {
  /** Des sauvegardes toutes les heures pendant tant de jours, effacées au fur et à mesure. */
  function hourly(days: number, start = T0): string[] {
    let names: string[] = []
    for (let at = start; at < start + days * DAY; at += HOUR) {
      names = [backupName(at), ...names]
      const old = new Set(outdated(names))
      names = names.filter((name) => !old.has(name))
    }
    return names
  }

  it('ne s’accumulent pas, même après deux ans', () => {
    const names = hourly(730)
    expect(names.length).toBeLessThanOrEqual(24 + 14 + 8 + 12)
    const ages = names.map((name) => (T0 + 730 * DAY - (backupTime(name) ?? 0)) / DAY)
    expect(ages[0]).toBeLessThan(1)
    expect(ages.at(-1)).toBeGreaterThan(300)
  })

  it('survivent à une longue absence', () => {
    const before = hourly(3)
    const names = [backupName(T0 + 200 * DAY), ...before]
    expect(outdated(names).length).toBeLessThanOrEqual(1)
  })

  it('ignorent les autres fichiers du dossier', () => {
    writeFileSync(join(dir, 'ma-copie.db'), '')
    writeFileSync(join(dir, `${backupName(T0)}.en-cours`), '')
    expect(listBackups(dir)).toEqual([])
    expect(backupTime(backupName(T0))).toBe(T0)
  })
})

describe('restaurer', () => {
  it('retrouve les comptes après un volume effacé', async () => {
    const store = storeWith('Arthur')
    await backupTo(base, dir, T0)
    store.close()
    rmSync(join(root, 'donnees'), { recursive: true })

    expect(await restore(base, dir, backupName(T0), T0 + HOUR)).toEqual({ content: { accounts: 1, games: 0 }, previous: null })
    expect(accountsIn(base, 'Arthur')).toEqual([true])
  })

  it('sauvegarde d’abord la base remplacée, pour pouvoir revenir en arrière', async () => {
    const store = storeWith('Arthur')
    await backupTo(base, dir, T0)
    store.createAccount('Morgane', 'morgane', 'empreinte', T0)
    store.close()

    const { previous } = await restore(base, dir, backupName(T0), T0 + HOUR)
    expect(previous).toEqual({ type: 'saved', name: backupName(T0 + HOUR) })
    expect(accountsIn(base, 'Arthur', 'Morgane')).toEqual([true, false])
    await restore(base, dir, backupName(T0 + HOUR), T0 + 2 * HOUR)
    expect(accountsIn(base, 'Arthur', 'Morgane')).toEqual([true, true])
  })

  it('met de côté une base abîmée', async () => {
    const store = storeWith('Arthur')
    await backupTo(base, dir, T0)
    store.close()
    writeFileSync(base, 'ceci n’est plus une base')

    const { previous } = await restore(base, dir, backupName(T0), T0 + HOUR)
    if (previous?.type !== 'damaged') throw new Error('la base abîmée devait être mise de côté')
    expect(readFileSync(previous.file, 'utf8')).toBe('ceci n’est plus une base')
    expect(accountsIn(base, 'Arthur')).toEqual([true])
  })

  it('refuse tant que le serveur tourne, sans rien changer', async () => {
    const store = storeWith('Arthur')
    await backupTo(base, dir, T0)
    store.createAccount('Morgane', 'morgane', 'empreinte', T0)
    await expect(restore(base, dir, backupName(T0), T0 + HOUR)).rejects.toThrow('tourne encore')
    expect(store.findAccount('morgane')).not.toBeNull()
    store.close()
    expect(accountsIn(base, 'Arthur', 'Morgane')).toEqual([true, true])
  })

  it('refuse une sauvegarde abîmée ou inconnue, sans toucher à la base', async () => {
    storeWith('Arthur').close()
    writeFileSync(join(dir, backupName(T0)), 'abîmée')
    await expect(restore(base, dir, backupName(T0), T0)).rejects.toThrow()
    await expect(restore(base, dir, '../donnees/royaume.db', T0)).rejects.toThrow('pas de sauvegarde')
    expect(existsSync(`${base}.restauration`)).toBe(false)
    expect(accountsIn(base, 'Arthur')).toEqual([true])
    expect(() => inspectFile(join(dir, backupName(T0)))).toThrow()
  })
})
