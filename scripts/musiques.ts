// Les deux musiques de fond, calculées elles aussi : « La brume du matin » (brume, la paix) et « La menace » (menace, le
// combat), choisies à l'écoute par le propriétaire le 1er janvier 2027. Elles partagent un thème, en ré comme la harpe : la
// flûte en joue des bribes dans la brume, et les cors le reprennent au loin dans la menace. npm run sons les fabrique.

import { execFileSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import {
  SR,
  TAU,
  bois,
  bruit,
  choeur,
  corde,
  cuivre,
  db,
  env,
  filtre,
  hasard,
  lireMp3,
  mat,
  pic,
  salle,
  tambour,
  tenue,
  vide,
  wav,
  type Son,
} from './synthese.ts'

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
type Notes = [number | null, number][] // note MIDI (null : silence), durée en temps
// Le thème du royaume : deux phrases de huit mesures à quatre temps.
const THEME_A: Notes = [
  [74, 1.5],
  [72, 0.5],
  [69, 2],
  [67, 1.5],
  [69, 0.5],
  [67, 2],
  [65, 1],
  [67, 1],
  [69, 1],
  [72, 1],
  [69, 3],
  [null, 1],
  [72, 1.5],
  [74, 0.5],
  [72, 1],
  [69, 1],
  [67, 1.5],
  [65, 0.5],
  [64, 2],
  [67, 1],
  [71, 1],
  [69, 1],
  [67, 1],
  [65, 0.5],
  [64, 0.5],
  [62, 3],
]
// Les accords : basse, puis notes du milieu.
const DM = [38, 50, 57, 62, 65],
  C = [36, 48, 55, 60, 64],
  AM = [45, 52, 57, 60, 64],
  F = [41, 53, 57, 60, 65],
  G = [43, 50, 55, 59, 62],
  GM = [43, 50, 55, 58, 62],
  BB = [46, 53, 58, 62, 65],
  EB = [39, 51, 55, 58, 63]
const sombre = (n: number) => (n % 12 === 11 ? n - 1 : n) // le si devient si bémol : ré mineur

/** Une boucle : ce qui dépasse la fin retombe au début, et chaque note a sa place entre la gauche et la droite. */
class Boucle {
  g: Son
  d: Son
  T: number
  memo = new Map<string, Son>()
  constructor(T: number) {
    this.T = T
    this.g = vide(T)
    this.d = vide(T)
  }
  mettre(x: Son, t: number, gain: number, pan = 0.5) {
    const n = this.g.length,
      o = Math.round(t * SR) + n
    const gg = gain * Math.cos((pan * Math.PI) / 2),
      gd = gain * Math.sin((pan * Math.PI) / 2)
    for (let i = 0; i < x.length; i++) {
      const p = (o + i) % n
      this.g[p] += x[i] * gg
      this.d[p] += x[i] * gd
    }
  }
  note(cle: string, faire: () => Son, t: number, gain: number, pan?: number) {
    let x = this.memo.get(cle)
    if (!x) {
      x = faire()
      const m = pic(x)
      x = x.map((v) => v / m)
      this.memo.set(cle, x)
    }
    this.mettre(x, t, gain, pan)
  }
  ajouter(b: Boucle, gain = 1) {
    for (let i = 0; i < this.g.length; i++) {
      this.g[i] += b.g[i] * gain
      this.d[i] += b.d[i] * gain
    }
  }
  /** La salle, sur deux tours dont on garde le second : l'écho de la fin s'entend au début. */
  echo(part: number, taille: number, clair = 0.4) {
    for (const [k, x] of [
      [0, this.g],
      [1, this.d],
    ] as const) {
      const deux = new Float32Array(x.length * 2)
      deux.set(x)
      deux.set(x, x.length)
      const y = salle(deux, part, taille, clair, 0, k * 23).slice(x.length, x.length * 2)
      if (k) this.d = y
      else this.g = y
    }
    return this
  }
}
/** Dents de scie adoucies aux angles, trois archets un peu désaccordés : des violes. */
const violes = (f: number, s: number, att: number, rel: number, clair: number, graine: number) => {
  const y = vide(s + rel),
    r = hasard(graine)
  for (let v = 0; v < 4; v++) {
    const e = 1 + (r() - 0.5) * 0.009,
      vib = 4.8 + r() * 1.2,
      p0 = r() * TAU
    let p = r()
    for (let i = 0; i < y.length; i++) {
      const t = i / SR,
        d = (f * e * (1 + 0.0035 * Math.min(1, t) * Math.sin(TAU * vib * t + p0))) / SR
      p += d
      if (p >= 1) p -= 1
      let x = 2 * p - 1
      if (p < d) {
        const u = p / d
        x -= u + u - u * u - 1
      } else if (p > 1 - d) {
        const u = (p - 1) / d
        x -= u * u + u + u + 1
      }
      y[i] += x
    }
  }
  const e = (t: number) => Math.min(1, t / att) ** 1.3 * (t > s ? Math.max(0, 1 - (t - s) / rel) ** 1.6 : 1)
  return env(filtre(filtre(y, 'bas', clair, 0.6), 'haut', 70), e)
}
const flute = (f: number, s: number, graine: number) => {
  const y = vide(s + 0.18),
    air = filtre(bruit(s + 0.18, graine), 'bande', f * 2, 1.2)
  let p = 0
  for (let i = 0; i < y.length; i++) {
    const t = i / SR,
      vib = Math.min(1, Math.max(0, t - 0.25) / 0.5)
    p += (f * (1 - 0.018 * Math.exp(-t * 28) + 0.0045 * vib * Math.sin(TAU * 4.9 * t))) / SR
    const a =
      Math.min(1, t / 0.07) *
      (t > s - 0.05 ? Math.max(0, 1 - (t - s + 0.05) / 0.23) ** 1.5 : 1) *
      (1 + 0.09 * vib * Math.sin(TAU * 4.9 * t))
    y[i] = a * (Math.sin(TAU * p) + 0.22 * Math.sin(2 * TAU * p) + 0.1 * Math.sin(3 * TAU * p) + (0.16 + 0.5 * Math.exp(-t * 30)) * air[i])
  }
  return y
}
const grosTambour = (f: number, s: number, graine: number) => filtre(tambour(f, s, graine), 'bas', 1500)
type B = Boucle
let r = hasard(77)
const vif = (b: number) => b * (0.9 + r() * 0.2) // personne ne joue deux notes exactement pareil
const jeu = (t: number) => t + r() * 0.016

const pince = (b: B, n: number, t: number, g: number, pan: number, doux = 1700, s = 3) =>
  b.note(`p${n}-${doux}-${s}`, () => corde(hz(n), s, 1000 + n, doux), jeu(t), vif(g), pan)
const souffleur = (b: B, n: number, s: number, t: number, g: number, pan = 0.58) =>
  b.note(`f${n}-${s}`, () => flute(hz(n), s, 2000 + n), jeu(t), vif(g), pan)
const archet = (b: B, n: number, s: number, t: number, g: number, pan: number, att = 0.5, clair = 1100) =>
  b.note(`v${n}-${s}-${att}-${clair}`, () => violes(hz(n), s, att, Math.min(0.9, att * 1.8 + 0.06), clair, 3000 + n), t, g, pan)
const cor = (b: B, n: number, s: number, t: number, g: number, pan: number, eclat = 600) =>
  b.note(`c${n}-${s}-${eclat}`, () => cuivre(() => hz(n), s, tenue(0.06, s, Math.min(0.25, s / 3)), eclat, 4000 + n), jeu(t), vif(g), pan)
const voix = (b: B, n: number, s: number, t: number, g: number, pan: number) =>
  b.note(`x${n}-${s}`, () => choeur(hz(n), s, 5000 + n), t, g, pan)
const frappe = (b: B, f: number, s: number, t: number, g: number, pan = 0.5) =>
  b.note(`t${f}-${s}`, () => grosTambour(f, s, 6000 + f), jeu(t), vif(g), pan)
const peau = (b: B, t: number, g: number, pan: number) => b.note('peau', () => mat(150, 0.16, 6100, 1600), jeu(t), vif(g), pan)
const baguette = (b: B, t: number, g: number, pan: number) => b.note('bois', () => bois(620, 6200), jeu(t), vif(g), pan)
function chanter(notes: Notes, t0: number, temps: number, jouer: (n: number, s: number, t: number) => void, change = (n: number) => n) {
  let t = t0
  for (const [n, d] of notes) {
    if (n !== null) jouer(change(n), d * temps, t)
    t += d * temps
  }
}

const MUSIQUES: Record<string, { lufs: number; faire: () => Boucle }> = {
  // Nappe de violes et de voix, 80 s : presque pas de mélodie, pour se faire oublier.
  brume: {
    lufs: -25,
    faire: () => {
      const b = new Boucle(80),
        p = 5,
        h = hasard(9)
      const suite = [DM, F, C, G, DM, AM, F, C, BB, F, GM, DM, BB, C, AM, DM]
      suite.forEach((a, m) => {
        const t = m * p
        archet(b, a[0] + (a[0] < 41 ? 12 : 0), p, t, 0.3, 0.5, 1.6, 500)
        for (const k of [1, 2, 3, 4]) archet(b, a[k], p, t, 0.17, 0.1 + k * 0.17, 1.8, 900)
        if (m % 4 > 1) {
          voix(b, a[3], p + 1.5, t - 0.5, 0.2, 0.35)
          voix(b, a[4], p + 1.5, t - 0.5, 0.15, 0.65)
        }
        for (const i of [0, 1, 2]) pince(b, a[2 + ((m + i) % 3)] + 12, t + 0.6 + i * 1.25 + h() * 0.3, 0.17, 0.25 + h() * 0.5, 1900, 3.5)
      })
      // De loin en loin, le début du thème à la flûte.
      chanter(
        [
          [74, 1.5],
          [72, 0.5],
          [69, 3],
        ],
        20,
        1,
        (n, s, t) => souffleur(b, n, s, t, 0.17),
      )
      chanter(
        [
          [72, 1.5],
          [74, 0.5],
          [72, 1],
          [69, 2],
        ],
        45,
        1,
        (n, s, t) => souffleur(b, n, s, t, 0.17, 0.4),
      )
      return b.echo(0.6, 0.88, 0.5)
    },
  },
  // La menace : un cœur grave, des voix, des cors au loin, 72 s. Plus d'inquiétude que de bravoure.
  menace: {
    lufs: -22,
    faire: () => {
      const q = 0.75,
        b = new Boucle(72),
        loin = new Boucle(72)
      const acc = [DM, DM, EB, DM, BB, GM, AM, DM]
      for (let m = 0; m < 24; m++) {
        const a = acc[m % 8],
          t = m * 4 * q,
          tour = Math.floor(m / 8)
        frappe(b, 46, 1.4, t, 0.9)
        frappe(b, 46, 1.2, t + 0.5 * q, 0.5)
        frappe(b, 46, 1.2, t + 2.5 * q, 0.55)
        if (tour)
          for (const [x, g] of [
            [1.5, 0.2],
            [3, 0.3],
            [3.5, 0.22],
            [3.75, 0.28],
          ])
            peau(b, t + x * q, g, 0.68)
        if (tour === 2) for (let i = 0; i < 8; i++) baguette(b, t + (i * q) / 2, i % 2 ? 0.05 : 0.1, 0.25)
        archet(b, a[0] + (a[0] < 41 ? 12 : 0), 4 * q, t, 0.34, 0.5, 0.4, 700)
        archet(b, 38 + 12, 4 * q, t, 0.16, 0.3, 0.4, 600) // le bourdon de ré
        // Un tremblement d'archets, de plus en plus serré à chaque tour.
        for (let i = 0; i < 16; i++)
          archet(b, a[3], (q / 4) * 0.5, t + (i * q) / 4, 0.05 + 0.05 * tour + 0.05 * (i / 16), i % 2 ? 0.7 : 0.8, 0.02, 1500)
        voix(loin, a[3], 4 * q + 1, t, 0.3, 0.3)
        voix(loin, a[1], 4 * q + 1, t, 0.26, 0.7)
        if (tour === 2) voix(loin, a[4], 4 * q + 1, t, 0.22, 0.5)
      }
      for (const [d, m0] of [
        [0, 2],
        [1, 8],
        [1, 16],
      ] as const) {
        const appel: Notes = d
          ? THEME_A.slice(0, 12)
          : [
              [50, 2],
              [57, 5],
            ]
        chanter(appel, m0 * 4 * q, d ? 2 * q : q, (n, s, t) => cor(loin, d ? n - 12 : n, s, t, 0.4, 0.62, 500), sombre)
      }
      b.echo(0.35, 0.85, 0.5)
      b.ajouter(loin.echo(0.6, 0.88, 0.5))
      return b
    },
  },
}

// Comme les autres boucles (sons.ts), le fichier déborde de 0,25 s de chaque côté.
const MARGE = 0.25
/** La sonie, le volume que l'oreille ressent sur toute la durée (norme EBU R128), mesurée par ffmpeg. */
function sonie(fichier: string): number {
  const args = ['-c', 'ffmpeg -hide_banner -nostats -i "$0" -af ebur128=framelog=quiet -f null - 2>&1', fichier]
  return Number(/I:\s+(-?[\d.]+) LUFS/.exec(execFileSync('sh', args).toString())![1])
}
/** Ôte ce qui est trop grave pour s'entendre, sur deux tours, pour que le raccord reste juste. */
function sansGrondement(x: Son): Son {
  const y = new Float32Array(x.length * 2)
  y.set(x)
  y.set(x, x.length)
  return filtre(y, 'haut', 35).slice(x.length)
}
/** Arrondit les crêtes au-dessus de 0,55, sans dépasser 0,8. */
const arrondi = (v: number) => {
  const u = Math.abs(v)
  return Math.sign(v) * (u < 0.55 ? u : 0.55 + 0.25 * Math.tanh((u - 0.55) / 0.25))
}
export function faireMusiques(sortie: string): void {
  for (const [nom, { lufs, faire }] of Object.entries(MUSIQUES)) {
    r = hasard(77)
    const b = faire()
    const brut = join(sortie, nom + '.wav')
    const mp3 = join(sortie, nom + '.mp3')
    let lr = [sansGrondement(b.g), sansGrondement(b.d)]
    const sommet = Math.max(...lr.map(pic))
    lr = lr.map((x) => x.map((v) => (v / sommet) * 0.9))
    wav(lr, brut)
    const g = 10 ** ((lufs - sonie(brut)) / 20)
    const n = lr[0].length
    const m = Math.round(MARGE * SR)
    wav(
      lr.map((x) => Float32Array.from({ length: n + 2 * m }, (_, i) => arrondi(x[(i - m + n) % n] * g))),
      brut,
    )
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', brut, '-c:a', 'libmp3lame', '-b:a', '80k', '-map_metadata', '-1', mp3])
    rmSync(brut)
    const relu = lireMp3(mp3, 2)
    const saut = Math.abs(relu[0][m] - relu[0][m + n - 1])
    console.log(
      nom.padEnd(11),
      `${n / SR} s  sonie ${sonie(mp3)} LUFS  crête ${db(Math.max(...relu.map(pic))).toFixed(1)}  saut au raccord ${saut.toFixed(4)}`,
    )
  }
}
