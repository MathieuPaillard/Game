// Remet une sauvegarde en place, serveur arrêté. Dans Docker (docs/docker.md) :
//
//   docker compose down
//   docker compose run --rm jeu node server/restore.ts                 la liste des sauvegardes
//   docker compose run --rm jeu node server/restore.ts royaume-….db    restaurer celle-ci
//   docker compose up -d
//
// La base actuelle est d'abord sauvegardée elle aussi : une restauration se défait en restaurant cette dernière copie.

import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { DatabaseSync, backup } from 'node:sqlite'
import { backupName, backupTime, backupTo, copyDurably, inspect, inspectFile, listBackups, type Content } from './backup.ts'

export type RestoreResult = {
  content: Content
  /** Ce qu'est devenue la base remplacée : sauvegardée, mise de côté car illisible, ou rien (absente ou sans compte). */
  previous: { type: 'saved'; name: string } | { type: 'damaged'; file: string } | null
}

/** Remplace la base `databaseFile` par la sauvegarde `name` du dossier `dir`. Lève une erreur, sans rien changer, si c'est impossible. */
export async function restore(databaseFile: string, dir: string, name: string, now: number): Promise<RestoreResult> {
  if (basename(name) !== name || backupTime(name) === null || !existsSync(join(dir, name))) {
    throw new Error(`il n’y a pas de sauvegarde « ${name} »`)
  }
  mkdirSync(dirname(databaseFile), { recursive: true })
  const incoming = `${databaseFile}.restauration`
  try {
    // La sauvegarde est copiée et vérifiée avant de toucher à la base actuelle.
    await copyDurably(join(dir, name), incoming)
    const content = inspectFile(incoming)
    const previous = existsSync(databaseFile) ? await setAside(databaseFile, dir, now) : null
    // Le journal de l'ancienne base ne doit surtout pas s'appliquer à la nouvelle.
    for (const suffix of ['-wal', '-shm']) rmSync(databaseFile + suffix, { force: true })
    renameSync(incoming, databaseFile)
    return { content, previous }
  } finally {
    rmSync(incoming, { force: true })
  }
}

/** Met la base actuelle à l'abri. */
async function setAside(databaseFile: string, dir: string, now: number): Promise<RestoreResult['previous']> {
  let readable = false
  const db = new DatabaseSync(databaseFile)
  try {
    // Sortir du mode WAL demande d'être seul sur la base : c'est refusé tant qu'un serveur l'a ouverte.
    db.exec('PRAGMA journal_mode = DELETE')
    inspect(db)
    readable = true
  } catch (error) {
    if (isLocked(error)) throw new Error('le serveur du jeu tourne encore : arrête-le d’abord', { cause: error })
  } finally {
    db.close()
  }
  if (!readable) {
    const file = `${databaseFile}.abimee-${backupName(now)}`
    // Son journal la suit : il contient peut-être de quoi la réparer.
    for (const suffix of ['', '-wal', '-shm']) {
      if (existsSync(databaseFile + suffix)) renameSync(databaseFile + suffix, file + suffix)
    }
    return { type: 'damaged', file }
  }

  const current = new DatabaseSync(databaseFile)
  try {
    const result = await backupTo({ copyTo: (file) => backup(current, file) }, databaseFile, dir, now)
    return result.type === 'empty' ? null : { type: 'saved', name: result.name }
  } finally {
    current.close()
  }
}

/** SQLITE_BUSY (5) : quelqu'un d'autre utilise la base. */
function isLocked(error: unknown): boolean {
  return error instanceof Error && 'errcode' in error && (Number(error.errcode) & 0xff) === 5
}

function describe(name: string, dir: string): string {
  const date = new Date(backupTime(name) ?? 0).toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' })
  try {
    const { accounts, games } = inspectFile(join(dir, name))
    return `${name}   ${date}, comptes : ${accounts}, parties : ${games}`
  } catch {
    return `${name}   ${date}, ILLISIBLE`
  }
}

async function main() {
  const databaseFile = process.env.DATABASE_FILE || 'data/royaume.db'
  const dir = process.env.BACKUP_DIR
  if (!dir) throw new Error('BACKUP_DIR doit donner le dossier des sauvegardes')

  const name = process.argv[2]
  if (!name) {
    const names = listBackups(dir)
    if (names.length === 0) return console.log(`Aucune sauvegarde dans ${dir}.`)
    console.log('Les sauvegardes, de la plus récente à la plus ancienne :\n')
    for (const each of names) console.log(describe(each, dir))
    console.log('\nPour en restaurer une, relance la même commande en ajoutant son nom à la fin.')
    return
  }

  const { content, previous } = await restore(databaseFile, dir, name, Date.now())
  console.log(`Sauvegarde restaurée : ${name} (comptes : ${content.accounts}, parties : ${content.games}).`)
  if (previous?.type === 'saved') console.log(`La base remplacée est gardée dans ${previous.name}, si tu changes d’avis.`)
  if (previous?.type === 'damaged') console.log(`La base remplacée était abîmée : elle est mise de côté dans ${previous.file}.`)
}

if (import.meta.main) {
  main().catch((error) => {
    console.error(`Rien n’a été restauré : ${error instanceof Error ? error.message : error}`)
    process.exitCode = 1
  })
}
