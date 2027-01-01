// Les outils qui fabriquent des sons par le calcul : bruits, filtres, cordes, cuivres, tambours, voix, échos, et l'écriture
// des fichiers. sons.ts et musiques.ts s'en servent. Le hasard est rejouable : les mêmes appels redonnent le même son.

import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

export const SR = 44100 // nombres par seconde de son
export const TAU = Math.PI * 2
export type Son = Float32Array
export const vide = (s: number): Son => new Float32Array(Math.round(s * SR))

// Hasard rejouable : la même graine redonne exactement le même son.
export function hasard(graine: number) {
  let a = graine >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const bruit = (s: number, graine: number): Son => {
  const r = hasard(graine)
  return vide(s).map(() => r() * 2 - 1)
}

// Filtre du second ordre (formules RBJ). La fréquence peut varier au fil du temps.
export type Genre = 'bas' | 'haut' | 'bande'
export function filtre(x: Son, genre: Genre, f: number | ((t: number) => number), q = 0.707): Son {
  const y = new Float32Array(x.length)
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0,
    b0 = 0,
    b1 = 0,
    b2 = 0,
    a1 = 0,
    a2 = 0
  for (let i = 0; i < x.length; i++) {
    if (i % 32 === 0 && (i === 0 || typeof f === 'function')) {
      const w = (TAU * Math.min(typeof f === 'function' ? f(i / SR) : f, SR * 0.45)) / SR
      const c = Math.cos(w),
        al = Math.sin(w) / (2 * q),
        a0 = 1 + al
      if (genre === 'bas') {
        b0 = b2 = (1 - c) / 2
        b1 = 1 - c
      } else if (genre === 'haut') {
        b0 = b2 = (1 + c) / 2
        b1 = -(1 + c)
      } else {
        b0 = al
        b1 = 0
        b2 = -al
      }
      b0 /= a0
      b1 /= a0
      b2 /= a0
      a1 = (-2 * c) / a0
      a2 = (1 - al) / a0
    }
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
    x2 = x1
    x1 = x[i]
    y2 = y1
    y1 = v
    y[i] = v
  }
  return y
}
export const env = (x: Son, e: (t: number) => number): Son => x.map((v, i) => v * e(i / SR))
/** Attaque douce puis chute exponentielle (`chute` : temps pour perdre 60 dB). */
export const coup = (attaque: number, chute: number) => (t: number) => Math.min(1, t / attaque) * Math.exp((-6.91 * t) / chute)
export function poser(sur: Son, son: Son, t: number, gain = 1) {
  const o = Math.round(t * SR)
  for (let i = 0; i < son.length && o + i < sur.length; i++) sur[o + i] += son[i] * gain
}
/** Un corps frappé (métal, bois, cloche) : des sinus de fréquences propres, qui s'éteignent chacun à son rythme. */
export function corps(s: number, f: number, modes: [number, number, number][], attaque = 0.001): Son {
  const y = vide(s)
  modes.forEach(([r, g, d], n) => {
    const w = (TAU * f * r) / SR
    if (f * r > 18000) return
    for (let i = 0; i < y.length; i++) y[i] += g * Math.sin(w * i + n * 1.7) * coup(attaque, d)(i / SR)
  })
  return y
}
export const CLOCHE: [number, number, number][] = [
  [0.5, 0.35, 2.6],
  [1, 1, 2],
  [1.19, 0.45, 1.5],
  [1.5, 0.3, 1.2],
  [2, 0.6, 1],
  [2.51, 0.22, 0.6],
  [2.66, 0.18, 0.5],
  [3.01, 0.2, 0.4],
  [4.1, 0.12, 0.25],
]
export const cloche = (f: number, s = 2) => corps(s, f, CLOCHE, 0.002)

/** Corde pincée (Karplus-Strong) : un grain de bruit qui tourne dans une boucle de la longueur de la note. */
export function corde(f: number, s: number, graine: number, doux = 2200): Son {
  const y = vide(s)
  const periode = SR / f - 0.5
  const n = Math.floor(periode),
    frac = periode - n
  const grain = filtre(bruit((n + 2) / SR, graine), 'bas', doux)
  let moyenne = 0
  for (const v of grain) moyenne += v / grain.length
  const perte = Math.pow(0.001, 1 / (f * Math.min(4.5, 700 / f + 1.2)))
  const lire = (i: number) => (i < 0 ? 0 : y[i])
  for (let i = 0; i < y.length; i++) {
    const e = i < grain.length ? grain[i] - moyenne : 0
    const a = lire(i - n) * (1 - frac) + lire(i - n - 1) * frac
    const b = lire(i - n - 1) * (1 - frac) + lire(i - n - 2) * frac
    y[i] = e + perte * 0.5 * (a + b)
  }
  return env(y, (t) => Math.min(1, (s - t) / 0.08))
}
/** Cuivre : plus on souffle fort, plus les harmoniques aigus sortent. C'est ce qui fait « cor » plutôt que « orgue ». */
export function cuivre(f0: (t: number) => number, s: number, souffle: (t: number) => number, eclat: number, graine: number): Son {
  const y = vide(s)
  const r = hasard(graine)
  let ph = 0,
    derive = 0
  for (let i = 0; i < y.length; i++) {
    const t = i / SR,
      a = Math.max(0, souffle(t))
    derive = derive * 0.9995 + (r() - 0.5) * 0.0005
    const f = f0(t) * (1 + derive + 0.004 * Math.min(1, t / 0.6) * Math.sin(TAU * 5.1 * t))
    ph += f / SR
    let v = 0
    for (let k = 1; k <= 18 && k * f < 9000; k++) {
      const fk = k * f
      const formant = 1 + 1.3 * Math.exp(-(((fk - 520) / 320) ** 2)) // la couleur du pavillon
      v += Math.sin(TAU * k * ph + k * k * 0.3) * formant * Math.exp((-(k - 1) * f) / (120 + eclat * a * a))
    }
    y[i] = v * a
  }
  const air = env(filtre(bruit(s, graine + 1), 'bande', 900, 0.8), (t) => Math.max(0, souffle(t)) * 0.12)
  return y.map((v, i) => v + air[i])
}
export const tenue =
  (att: number, s: number, rel: number, creux = 0.8) =>
  (t: number) =>
    t < att
      ? Math.sin((t / att) * (Math.PI / 2))
      : t > s - rel
        ? creux * Math.max(0, (s - t) / rel) ** 1.5
        : creux + (1 - creux) * Math.exp(-(t - att) * 6)
export function tambour(f: number, s: number, graine: number): Son {
  const y = vide(s)
  let ph = 0
  for (let i = 0; i < y.length; i++) {
    const t = i / SR
    ph += (f * (1 + 1.1 * Math.exp(-t * 32))) / SR
    y[i] = (Math.sin(TAU * ph) + 0.35 * Math.sin(TAU * 1.59 * ph) * Math.exp(-t * 9)) * coup(0.002, s * 0.9)(t)
  }
  poser(y, env(filtre(bruit(0.12, graine), 'bas', 1400), coup(0.001, 0.09)), 0, 0.8)
  return y
}
/** Réverbération de Schroeder : huit échos en boucle, puis quatre filtres qui les brouillent. Donne la pièce ou la vallée. */
export function salle(x: Son, part: number, taille = 0.8, clair = 0.35, queue = 0.8, decalage = 0): Son {
  const sec = new Float32Array(x.length + Math.round(queue * SR))
  sec.set(x)
  let mouille: Son = new Float32Array(sec.length)
  for (const base of [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617]) {
    const buf = new Float32Array(base + decalage)
    let p = 0,
      lp = 0
    for (let i = 0; i < sec.length; i++) {
      const o = buf[p]
      lp = o * (1 - clair) + lp * clair
      buf[p] = sec[i] + lp * taille
      p = (p + 1) % buf.length
      mouille[i] += o * 0.12
    }
  }
  for (const base of [556, 441, 341, 225]) {
    const buf = new Float32Array(base + decalage)
    let p = 0
    mouille = mouille.map((v) => {
      const o = buf[p]
      buf[p] = v + o * 0.5
      p = (p + 1) % buf.length
      return o - v
    })
  }
  return sec.map((v, i) => v + mouille[i] * part)
}
export const bois = (f: number, graine: number) => {
  const y = corps(
    0.16,
    f,
    [
      [1, 1, 0.09],
      [2.57, 0.5, 0.05],
      [4.9, 0.25, 0.03],
    ],
    0.0008,
  )
  poser(y, env(filtre(bruit(0.03, graine), 'bande', 2600, 0.9), coup(0.0005, 0.02)), 0, 0.7)
  return y
}
/** Choc mat : un grave très court et une bouffée de bruit étouffé (terre, cuir, bouclier). */
export const mat = (f: number, s: number, graine: number, clair = 700) => {
  const y = env(tambour(f, s, graine), coup(0.002, s * 0.7))
  poser(y, env(filtre(bruit(s, graine + 1), 'bas', clair), coup(0.001, s * 0.5)), 0, 0.9)
  return y
}
/** Voix douces, sans paroles : des harmoniques colorées par les formants d'un « a » fermé. */
export const choeur = (f: number, s: number, graine: number) => {
  const y = vide(s),
    r = hasard(graine)
  for (let v = 0; v < 4; v++) {
    const ecart = 1 + (r() - 0.5) * 0.012,
      vib = 4.6 + r(),
      p0 = r() * TAU
    let ph = r()
    for (let i = 0; i < y.length; i++) {
      const t = i / SR,
        ff = f * ecart * (1 + 0.005 * Math.sin(TAU * vib * t + p0))
      ph += ff / SR
      for (let k = 1; k * ff < 3200; k++)
        y[i] +=
          (Math.sin(TAU * k * ph) / k) * (Math.exp(-(((k * ff - 600) / 260) ** 2)) + 0.5 * Math.exp(-(((k * ff - 1050) / 220) ** 2)) + 0.08)
    }
  }
  return env(y, (t) => Math.sin(Math.PI * Math.min(1, t / s) ** 0.6) ** 1.5)
}
export const db = (v: number) => 20 * Math.log10(Math.max(v, 1e-9))
export const pic = (x: Son) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
export function wav(canaux: Son[], chemin: string) {
  const n = canaux[0].length,
    c = canaux.length,
    b = Buffer.alloc(44 + n * c * 2)
  b.write('RIFF')
  b.writeUInt32LE(b.length - 8, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(c, 22)
  b.writeUInt32LE(SR, 24)
  b.writeUInt32LE(SR * c * 2, 28)
  b.writeUInt16LE(c * 2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(n * c * 2, 40)
  for (let i = 0; i < n; i++)
    for (let k = 0; k < c; k++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, canaux[k][i])) * 32767), 44 + (i * c + k) * 2)
  writeFileSync(chemin, b)
}
export const lireMp3 = (f: string, c: number): Son[] => {
  const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-f', 'f32le', '-ac', String(c), '-ar', String(SR), '-'], {
    maxBuffer: 1 << 28,
  })
  const t = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))
  return Array.from({ length: c }, (_, k) => t.filter((_, i) => i % c === k))
}
