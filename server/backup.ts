// Les sauvegardes automatiques de la base : des copies datées, rangées dans un dossier à part (BACKUP_DIR). Sous Docker,
// c'est un dossier de l'ordinateur et non le volume : elles survivent donc à un volume effacé ou abîmé.
//
// Copier le fichier de la base pendant que le serveur écrit donnerait une copie incohérente. On passe donc par la
// sauvegarde de SQLite (`backup`), qui tient compte des écritures en cours et ne bloque pas le jeu. La copie se fait à
// côté de la base, y est vérifiée, et n'arrive qu'ensuite dans le dossier : SQLite n'écrit jamais lui-même dans un
// dossier partagé avec Windows, dont les verrous ne sont pas fiables, et une copie abîmée n'y entre jamais.
//
// Pour remettre une sauvegarde en place : restore.ts, et docs/docker.md.

import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, readdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync, backup } from 'node:sqlite'
import { pipeline } from 'node:stream/promises'
import { pathToFileURL } from 'node:url'

/** Une sauvegarde par heure, tant que le serveur tourne ; et une au démarrage, une à l'arrêt. */
export const BACKUP_INTERVAL_MS = 60 * 60 * 1000

/**
 * Ce qu'on garde : les dernières sauvegardes, puis la dernière de chaque jour, de chaque semaine et de chaque mois. On
 * compte les jours (semaines, mois) qui ont une sauvegarde, pas ceux du calendrier : après trois mois sans jouer, les
 * anciennes sont toujours là.
 */
const KEEP = { latest: 24, days: 14, weeks: 8, months: 12 }

const DAY_MS = 24 * 60 * 60 * 1000
const NAME = /^royaume-(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z\.db$/

/** Le nom d'une sauvegarde : sa date en temps universel, pour que l'ordre des noms soit toujours celui du temps. */
export function backupName(at: number): string {
  return `royaume-${new Date(at).toISOString().replace(/[:.]/g, '-')}.db`
}

/** La date d'une sauvegarde, lue dans son nom (null si ce fichier n'en est pas une). */
export function backupTime(name: string): number | null {
  const match = NAME.exec(name)
  if (!match) return null
  const time = Date.parse(`${match[1]}T${match[2]}:${match[3]}:${match[4]}.${match[5]}Z`)
  return Number.isNaN(time) ? null : time
}

/** Les sauvegardes d'un dossier, de la plus récente à la plus ancienne. Les autres fichiers sont ignorés. */
export function listBackups(dir: string): string[] {
  return readdirSync(dir)
    .filter((name) => backupTime(name) !== null)
    .sort()
    .reverse()
}

/** Les sauvegardes à effacer, parmi celles-ci (de la plus récente à la plus ancienne). */
export function outdated(names: string[]): string[] {
  const kept = new Set(names.slice(0, KEEP.latest))
  const keepLastOfEach = (periodOf: (time: number) => string | number, max: number) => {
    const periods = new Set<string | number>()
    for (const name of names) {
      const period = periodOf(backupTime(name) ?? 0)
      if (periods.has(period)) continue
      if (periods.size === max) return
      periods.add(period)
      kept.add(name)
    }
  }
  keepLastOfEach((time) => Math.floor(time / DAY_MS), KEEP.days)
  // Le 1er janvier 1970 était un jeudi : trois jours de décalage font commencer les semaines le lundi.
  keepLastOfEach((time) => Math.floor((time / DAY_MS + 3) / 7), KEEP.weeks)
  keepLastOfEach((time) => new Date(time).toISOString().slice(0, 7), KEEP.months)
  return names.filter((name) => !kept.has(name))
}

/** Plus de pages qu'aucune base n'en aura ici : toute la copie en une étape. */
const ALL_PAGES = 2 ** 31 - 1

export interface Content {
  accounts: number
  games: number
}

/** Ce que contient une base du jeu, après l'avoir vérifiée en entier. Lève une erreur si elle est abîmée. */
export function inspect(db: DatabaseSync): Content {
  const problem = db.prepare('PRAGMA integrity_check').get()?.integrity_check
  if (problem !== 'ok') throw new Error(`base abîmée (${problem})`)
  const count = (table: 'accounts' | 'games') => Number(db.prepare(`SELECT count(*) AS total FROM ${table}`).get()?.total)
  return { accounts: count('accounts'), games: count('games') }
}

/** Ce que contient un fichier de sauvegarde, sans y toucher : `immutable` le lit sans verrou, même sur un dossier partagé. */
export function inspectFile(file: string): Content {
  const url = pathToFileURL(file)
  url.searchParams.set('immutable', '1')
  const db = new DatabaseSync(url, { readOnly: true })
  try {
    return inspect(db)
  } finally {
    db.close()
  }
}

/** Vérifie une copie toute fraîche, et la fait tenir dans un seul fichier (sans le journal `-wal` de la base en service). */
function sealCopy(file: string): Content {
  const db = new DatabaseSync(file)
  try {
    db.exec('PRAGMA journal_mode = DELETE')
    return inspect(db)
  } finally {
    db.close()
  }
}

/** Copie un fichier, en s'assurant qu'il est bien écrit sur le disque. Il contient des comptes : lui seul peut le lire. */
export async function copyDurably(from: string, to: string) {
  await pipeline(createReadStream(from), createWriteStream(to, { mode: 0o600, flush: true }))
}

async function fingerprint(file: string): Promise<string> {
  const hash = createHash('sha256')
  await pipeline(createReadStream(file), hash)
  return hash.digest('hex')
}

async function sameFile(a: string, b: string): Promise<boolean> {
  return statSync(a).size === statSync(b).size && (await fingerprint(a)) === (await fingerprint(b))
}

/**
 * Copie une base en service. La copie a sa propre connexion : par celle du serveur, elle échouait quand elle tombait
 * pendant une de ses transactions. Et elle se fait d'un seul trait, sur un autre fil : elle voit la base telle qu'elle
 * était à son début, sans devoir recommencer à chaque écriture du serveur, ni le faire attendre.
 */
async function copyDatabase(from: string, to: string) {
  const source = new DatabaseSync(from, { readOnly: true, timeout: 5000 })
  try {
    await backup(source, to, { rate: ALL_PAGES })
  } finally {
    source.close()
  }
}

export type BackupResult =
  /** Une nouvelle sauvegarde. */
  | { type: 'saved'; name: string; content: Content }
  /** Rien n'a changé depuis la dernière. */
  | { type: 'unchanged'; name: string }
  /** Une base sans aucun compte : rien à sauver. `existing` compte les sauvegardes d'avant, s'il y en a. */
  | { type: 'empty'; existing: number }

/** Sauvegarde la base dans `dir`, puis efface les sauvegardes devenues inutiles. `databaseFile` est le fichier de la base. */
export async function backupTo(databaseFile: string, dir: string, now: number): Promise<BackupResult> {
  const copy = `${databaseFile}.copie`
  const names = listBackups(dir)
  const clean = () => {
    for (const suffix of ['', '-journal', '-wal', '-shm']) rmSync(copy + suffix, { force: true })
  }
  // Une copie interrompue a pu rester là.
  clean()
  try {
    await copyDatabase(databaseFile, copy)
    const content = sealCopy(copy)
    if (content.accounts === 0) return { type: 'empty', existing: names.length }
    if (names.length > 0 && (await sameFile(copy, join(dir, names[0])))) return { type: 'unchanged', name: names[0] }

    // Un autre nom le temps de l'écrire : une copie interrompue ne passera jamais pour une sauvegarde.
    const name = backupName(now)
    const partial = join(dir, `${name}.en-cours`)
    try {
      await copyDurably(copy, partial)
      renameSync(partial, join(dir, name))
    } catch (error) {
      rmSync(partial, { force: true })
      throw error
    }
    for (const old of outdated(listBackups(dir))) rmSync(join(dir, old), { force: true })
    return { type: 'saved', name, content }
  } finally {
    clean()
  }
}

/** Lance les sauvegardes automatiques : une tout de suite, puis une par heure. Un échec est signalé, et n'arrête jamais le jeu. */
export function startBackups(databaseFile: string, dir: string) {
  async function run() {
    try {
      const result = await backupTo(databaseFile, dir, Date.now())
      if (result.type === 'saved') console.log(`Sauvegarde faite : ${result.name} (comptes : ${result.content.accounts})`)
      if (result.type === 'empty' && result.existing > 0) {
        console.warn(
          `ATTENTION : la base ne contient aucun compte, alors qu’il existe des sauvegardes (${result.existing}). ` +
            'Si elle a été effacée, restaure une sauvegarde avant de rejouer : voir docs/docker.md.',
        )
      }
    } catch (error) {
      console.error(`ATTENTION : la sauvegarde automatique dans ${dir} a échoué. Les parties ne sont plus copiées.`, error)
    }
  }

  // Une seule à la fois : la suivante attend la précédente.
  let last = run()
  const backupNow = () => (last = last.then(run))
  const timer = setInterval(backupNow, BACKUP_INTERVAL_MS)
  return {
    /** La dernière sauvegarde, avant de fermer la base. */
    async stop() {
      clearInterval(timer)
      await backupNow()
    },
  }
}
