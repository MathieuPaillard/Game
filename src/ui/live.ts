// La connexion en direct avec le serveur (GET /api/live) : elle reste ouverte, et le serveur y écrit ce qui change au moment
// où cela change. C'est du SSE (« server-sent events »), lu avec fetch plutôt qu'avec l'EventSource du navigateur, qui ne
// sait pas envoyer l'en-tête Authorization : le jeton se retrouverait dans l'adresse, donc dans les journaux du serveur.
// Quand elle tombe, elle se rouvre toute seule ; en attendant, le jeu redemande au serveur à son rythme (useGame.ts).

import type { LiveMessage } from '../game/views'

/** Le serveur écrit au moins toutes les 20 secondes : au-delà de ce silence, la connexion est morte. */
const SILENCE_MS = 30 * 1000
/** Le temps d'attente avant de se reconnecter, de plus en plus long tant que cela échoue. */
const RETRY_MS = [2, 5, 15, 30, 60].map((seconds) => seconds * 1000)

/**
 * Lit un flux SSE arrivé par morceaux, coupés n'importe où : rend les données de chaque message complet, et garde le
 * reste pour le morceau suivant.
 */
export function sseReader(): (chunk: string) => string[] {
  let rest = ''
  return (chunk) => {
    const blocks = (rest + chunk).split('\n\n')
    rest = blocks.pop()!
    return blocks.flatMap((block) => {
      const data = block.split('\n').flatMap((line) => (line.startsWith('data:') ? [line.slice(5).replace(/^ /, '')] : []))
      return data.length > 0 ? [data.join('\n')] : []
    })
  }
}

export interface LiveOptions {
  /** Ouvre la connexion (voir `openLive`, dans api.ts). */
  open: (signal: AbortSignal) => Promise<ReadableStream<Uint8Array>>
  onMessage: (message: LiveMessage) => void
}

export interface Live {
  /** Ouvre la connexion, et la garde ouverte (sans effet si elle l'est déjà). */
  start: () => void
  /** La ferme, sans se reconnecter. */
  stop: () => void
  /** Le serveur parle : inutile de lui redemander ce qu'il enverra de lui-même. */
  connected: () => boolean
}

export function createLive({ open, onMessage }: LiveOptions): Live {
  let current: AbortController | null = null
  let talking = false
  let failures = 0

  /** Une connexion, du début à la fin ; elle se termine par une erreur, ou quand le serveur la ferme. */
  async function listen(control: AbortController) {
    let silence = setTimeout(() => control.abort(), SILENCE_MS)
    try {
      const reader = (await open(control.signal)).getReader()
      const decoder = new TextDecoder()
      const read = sseReader()
      for (;;) {
        const { done, value } = await reader.read()
        if (done || control.signal.aborted) return
        clearTimeout(silence)
        silence = setTimeout(() => control.abort(), SILENCE_MS)
        for (const data of read(decoder.decode(value, { stream: true }))) {
          if (current === null) return
          talking = true
          failures = 0
          onMessage(JSON.parse(data) as LiveMessage)
        }
      }
    } finally {
      clearTimeout(silence)
    }
  }

  async function run() {
    const own = new AbortController()
    current = own
    // `own` change à chaque connexion ; `stop` arrête celle du moment.
    await listen(own).catch(() => undefined)
    own.abort()
    if (current !== own) return
    talking = false
    const wait = RETRY_MS[Math.min(failures++, RETRY_MS.length - 1)]
    setTimeout(() => {
      if (current === own) void run()
    }, wait)
  }

  return {
    start() {
      if (!current) void run()
    },
    stop() {
      const closing = current
      current = null
      talking = false
      failures = 0
      closing?.abort()
    },
    connected: () => talking,
  }
}
