// De quoi garder le serveur disponible pour tous : combien de fois on peut faire une même chose pendant un temps
// donné (créer des comptes, essayer des mots de passe, envoyer des demandes), et combien de calculs lourds vont
// ensemble. Tout reste en mémoire : un serveur qui redémarre recommence à compter.

/** Compte ce que fait chacun (une adresse, un compte…) : `max` fois au plus pendant `windowMs`. */
export function rateLimit(max: number, windowMs: number) {
  const seen = new Map<string, { count: number; since: number }>()

  function current(key: string, now: number) {
    const entry = seen.get(key)
    return entry && now - entry.since < windowMs ? entry : null
  }

  return {
    /** A-t-il déjà atteint la limite ? */
    reached: (key: string, now: number) => (current(key, now)?.count ?? 0) >= max,

    /** Compte une fois de plus. */
    count(key: string, now: number) {
      const entry = current(key, now)
      if (entry) entry.count++
      else seen.set(key, { count: 1, since: now })
      // On oublie ce qui est trop ancien, pour ne pas remplir la mémoire.
      if (seen.size > 10_000) for (const [other, { since }] of seen) if (now - since >= windowMs) seen.delete(other)
    },

    forget(key: string) {
      seen.delete(key)
    },
  }
}

/** Trop de calculs lourds attendent déjà : mieux vaut refuser que faire attendre tout le monde. */
export class TooBusy extends Error {}

/** Laisse passer `max` calculs à la fois ; `waiting` autres attendent leur tour, et les suivants sont refusés. */
export function workQueue(max: number, waiting: number) {
  let running = 0
  const queue: (() => void)[] = []

  return async function run<T>(work: () => Promise<T>): Promise<T> {
    if (running < max) running++
    else if (queue.length >= waiting) throw new TooBusy()
    // Celui qui finit laisse sa place au suivant : `running` ne change pas.
    else await new Promise<void>((resolve) => queue.push(resolve))
    try {
      return await work()
    } finally {
      const next = queue.shift()
      if (next) next()
      else running--
    }
  }
}

/**
 * Ce qui désigne un visiteur à partir de son adresse IP. En IPv6, un même abonné dispose de tout un bloc d'adresses
 * (les quatre premiers groupes) : on les compte ensemble, sinon il lui suffirait d'en changer.
 */
export function visitorKey(address: string): string {
  const ip = address.toLowerCase().replace(/^::ffff:(?=\d+\.)/, '')
  if (!ip.includes(':')) return ip
  const [head, tail] = ip.split('::')
  const groups = head ? head.split(':') : []
  if (tail !== undefined) {
    const end = tail ? tail.split(':') : []
    while (groups.length + end.length < 8) groups.push('0')
    groups.push(...end)
  }
  return groups
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, ''))
    .join(':')
}
