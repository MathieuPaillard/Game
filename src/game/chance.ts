// Le hasard des combats, rejouable : chaque tirage est calculé à partir de ce qui le désigne (la graine
// de la partie, la bataille, la manche, le combattant, le groupe…), jamais d'un générateur qui avance.
// Les mêmes questions donnent donc toujours les mêmes réponses : le serveur et le navigateur trouvent
// le même résultat, et une partie avancée d'un bond ou seconde par seconde aussi, quel que soit l'ordre
// des calculs. Seules des opérations exactes sur les entiers servent (pas de logarithme ni de cosinus,
// dont les derniers chiffres changent d'un moteur JavaScript à l'autre).

/** Ce qui désigne un tirage : une suite de nombres et de mots. */
export type ChanceKey = (string | number)[]

// Pour les tests qui mesurent une règle exacte (un bonus, un malus), le hasard peut être retiré le temps
// d'un calcul : chaque coup compte alors pour sa moyenne.
let luckless = false

/** Fait `run` sans hasard (pour les tests), puis remet le hasard. */
export function withoutLuck<T>(run: () => T): T {
  const before = luckless
  luckless = true
  try {
    return run()
  } finally {
    luckless = before
  }
}

/** Mélange les bits d'un entier sur 32 bits (la finition de MurmurHash3). */
function mix(h: number): number {
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return h >>> 0
}

/** Un entier sur 32 bits tiré de la clef (FNV-1a sur ses parties, puis mélangé). */
function hashOf(key: ChanceKey): number {
  let h = 0x811c9dc5
  for (const part of key) {
    const text = typeof part === 'number' ? String(part) : part
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i)
      h = Math.imul(h, 0x01000193)
    }
    // Un séparateur, pour que ['ab', 'c'] et ['a', 'bc'] ne donnent pas le même tirage.
    h ^= 0xff
    h = Math.imul(h, 0x01000193)
  }
  return mix(h)
}

/** Un nombre de 0 (compris) à 1 (exclu), le même pour la même clef. */
export function chance(...key: ChanceKey): number {
  return hashOf(key) / 4294967296
}

/**
 * Un tirage autour de 0, d'écart type 1, en forme de cloche : la somme de quatre tirages de 0 à 1,
 * recentrée (il ne dépasse jamais ±3,5).
 */
export function bell(...key: ChanceKey): number {
  const sum = chance(...key, 'a') + chance(...key, 'b') + chance(...key, 'c') + chance(...key, 'd')
  return (sum - 2) * Math.sqrt(3)
}

/**
 * Sur `tries` essais (pas forcément entier : une part d'un groupe), combien réussissent, chacun avec la
 * chance `p` ? Environ `tries × p`, plus ou moins le hasard : beaucoup pour quelques essais, peu pour des
 * milliers. Sans clef, la moyenne exacte (sans hasard).
 */
export function successes(tries: number, p: number, key?: ChanceKey): number {
  if (!(tries > 0) || !(p > 0)) return 0
  if (p >= 1) return tries
  if (!key || luckless) return tries * p
  // Peu d'essais : un tirage pour chacun (et pour la part d'essai qui reste).
  if (tries < 12) {
    const whole = Math.floor(tries)
    let won = 0
    for (let i = 0; i < whole; i++) if (chance(...key, i) < p) won++
    const part = tries - whole
    if (part > 0 && chance(...key, 'part') < p) won += part
    return won
  }
  // Beaucoup : la moyenne, écartée selon la loi des grands nombres.
  const spread = Math.sqrt(tries * p * (1 - p))
  return Math.min(tries, Math.max(0, tries * p + bell(...key) * spread))
}
