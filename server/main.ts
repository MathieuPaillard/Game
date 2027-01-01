// Démarre le serveur du jeu : `npm start`, ou `npm run server` pendant le développement
// (il redémarre alors tout seul à chaque modification du code).
//
// Réglages, par variables d'environnement (l'hébergeur fournit souvent PORT lui-même) :
//   PORT           le port à écouter (3000 par défaut) ;
//   HOST           qui peut s'y connecter : cette machine seulement (127.0.0.1, par défaut), ou tout le réseau (0.0.0.0).
//                  En ligne, garder 127.0.0.1 derrière un serveur HTTPS (Caddy…) sur la même machine ; chez un hébergeur
//                  qui s'occupe lui-même du HTTPS, mettre 0.0.0.0 ;
//   TRUST_PROXY    1 derrière un tel serveur HTTPS (et seulement là) : l'adresse du visiteur est alors celle qu'il annonce
//                  (X-Forwarded-For). Sans ce réglage, tous les visiteurs auraient la même, et partageraient leurs limites ;
//   DATABASE_FILE  le fichier de la base de données (data/royaume.db par défaut) ;
//   BACKUP_DIR     le dossier des sauvegardes automatiques (backup.ts). Sans lui, il n'y en a pas ; compose.yaml le donne ;
//   STATIC_DIR     le dossier du jeu construit par `npm run build` (dist par défaut).

import { serve } from '@hono/node-server'
import { getConnInfo } from '@hono/node-server/conninfo'
import type { Context } from 'hono'
import { existsSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { createApp } from './app.ts'
import { startBackups } from './backup.ts'
import { openStore } from './db.ts'

const port = Number(process.env.PORT) || 3000
const hostname = process.env.HOST || '127.0.0.1'
const trustProxy = process.env.TRUST_PROXY === '1'
const databaseFile = process.env.DATABASE_FILE || 'data/royaume.db'
const backupDir = process.env.BACKUP_DIR
const staticDir = process.env.STATIC_DIR || 'dist'
const built = existsSync(staticDir)

mkdirSync(dirname(databaseFile), { recursive: true })
const store = openStore(databaseFile)
const backups = backupDir ? startBackups(databaseFile, backupDir) : null

/** L'adresse IP du visiteur. Le serveur HTTPS ajoute celle qu'il a vue à la fin de la liste : le début, n'importe qui peut l'inventer. */
function address(c: Context): string {
  const forwarded = trustProxy ? c.req.header('X-Forwarded-For')?.split(',').at(-1)?.trim() : undefined
  return forwarded || getConnInfo(c).remote.address || 'inconnue'
}

const { app, heart } = createApp({ store, address, staticDir: built ? staticDir : undefined })

serve({ fetch: app.fetch, port, hostname }, (info) => {
  console.log(`Le serveur du royaume écoute sur http://localhost:${info.port}`)
  console.log(`Base de données : ${databaseFile}`)
  console.log(backupDir ? `Sauvegardes automatiques : ${backupDir}` : 'Pas de sauvegarde automatique (BACKUP_DIR n’est pas réglé).')
  if (!built) console.log('Le jeu n’est pas encore construit (npm run build) : ouvre-le avec npm run dev.')
})

heart.start()

// Arrêt demandé (Ctrl+C, ou l'hébergeur qui redémarre le serveur) : une dernière sauvegarde, et on ferme proprement la
// base. Une seconde demande n'attend plus la sauvegarde.
let stopping = false
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, async () => {
    if (!stopping) {
      stopping = true
      heart.stop()
      await backups?.stop()
    }
    store.close()
    process.exit(0)
  })
}
