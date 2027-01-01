// Fabrique les sons du jeu, sans aucun enregistrement : chaque son est une suite de nombres calculée ici.
// Usage : npm run sons (il faut ffmpeg, pour les MP3). Les fichiers vont dans src/ui/sons/, et le dossier peut se
// changer : npm run sons -- /tmp/essai. Le hasard est rejouable : sans rien changer ici, les sons ressortent identiques.

import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { faireMusiques } from './musiques.ts'
import {
  SR,
  TAU,
  vide,
  hasard,
  bruit,
  filtre,
  env,
  coup,
  poser,
  cloche,
  corde,
  cuivre,
  tenue,
  tambour,
  salle,
  bois,
  mat,
  choeur,
  db,
  pic,
  wav,
  lireMp3,
  type Son,
} from './synthese.ts'

// Les notes : tout le jeu reste en ré, pour que les sons s'accordent entre eux et avec la harpe.
const N = {
  re2: 73.42,
  la2: 110,
  re3: 146.83,
  fa3: 174.61,
  sol3: 196,
  la3: 220,
  si3: 246.94,
  do4: 261.63,
  re4: 293.66,
  mi4: 329.63,
  fa4: 349.23,
  fad4: 369.99,
  sol4: 392,
  la4: 440,
  si4: 493.88,
  do5: 523.25,
  re5: 587.33,
  mi5: 659.26,
  fad5: 739.99,
  la5: 880,
  re6: 1174.66,
}

const effets: Record<string, { fort: number; faire: () => Son }> = {
  niveau: {
    fort: -16,
    faire: () => {
      const y = vide(3)
      const note = (f: number, t: number, s: number, g: number, gr: number) =>
        poser(
          y,
          cuivre(() => f, s, tenue(0.05, s, 0.25), 900, gr),
          t,
          g,
        )
      note(N.re4, 0, 0.32, 0.3, 30)
      note(N.la3, 0, 0.32, 0.25, 31)
      note(N.fad4, 0.24, 0.32, 0.3, 32)
      note(N.la4, 0.48, 1.7, 0.3, 33)
      note(N.fad4, 0.5, 1.7, 0.2, 34)
      note(N.re4, 0.5, 1.7, 0.25, 35)
      note(N.re3, 0.48, 1.7, 0.3, 36)
      poser(y, tambour(62, 0.8, 37), 0, 0.7)
      poser(y, tambour(62, 1.1, 38), 0.48, 1)
      ;[N.re5, N.fad5, N.la5, N.re6].forEach((f, k) => poser(y, cloche(f, 1.6), 0.6 + k * 0.09, 0.28))
      return salle(y, 0.35, 0.82, 0.35, 1)
    },
  },
  cor: {
    fort: -15,
    faire: () => {
      const y = vide(3)
      const souffle = (s: number) => tenue(0.14, s, 0.35, 0.92)
      poser(
        y,
        cuivre((t) => N.re3 * (1 - 0.09 * Math.exp(-t * 16)), 1, souffle(1), 500, 40),
        0,
        0.5,
      )
      poser(
        y,
        cuivre((t) => N.la3 - (N.la3 - N.re3) * Math.exp(-t * 22), 1.8, souffle(1.8), 800, 41),
        0.95,
        0.55,
      )
      poser(
        y,
        cuivre((t) => (N.la3 - (N.la3 - N.re3) * Math.exp(-t * 20)) * 1.004, 1.8, souffle(1.8), 700, 42),
        0.97,
        0.3,
      ) // un second cor, presque juste
      return salle(y, 0.5, 0.86, 0.5, 1.3)
    },
  },
  feu: {
    fort: -15,
    faire: () => {
      const s = 2.1
      const forme = (t: number) => Math.min(1, t / 0.22) ** 2 * (t > 1 ? Math.max(0, 1 - (t - 1) / 1.05) ** 2 : 1)
      const lent = filtre(bruit(s, 90), 'bas', 14)
      let max = 0
      for (const v of lent) max = Math.max(max, Math.abs(v))
      const flotte = (t: number) => 0.75 + (0.5 * lent[Math.min(lent.length - 1, Math.round(t * SR))]) / max
      const y = env(
        filtre(bruit(s, 91), 'bas', (t) => 250 + 2300 * forme(t), 0.9),
        (t) => forme(t) * flotte(t),
      )
      poser(
        y,
        env(filtre(bruit(s, 92), 'bas', 160, 1.2), (t) => forme(t) * flotte(t) * 5),
        0,
      )
      const r = hasard(93)
      for (let k = 0; k < 55; k++) {
        // les crépitements
        const t = 0.15 + r() * 1.7
        poser(y, env(filtre(bruit(0.012, 100 + k), 'bande', 1800 + r() * 3500, 2), coup(0.0005, 0.01)), t, (0.4 + r()) * forme(t) ** 0.5)
      }
      return salle(y, 0.18, 0.75, 0.5, 0.5)
    },
  },
  victoire: {
    fort: -15,
    faire: () => {
      const y = vide(4)
      const accord = (fs: number[], t: number, s: number, g: number, gr: number) =>
        fs.forEach((f, k) =>
          poser(
            y,
            cuivre(() => f, s, tenue(0.045, s, 0.22), 1000, gr + k),
            t,
            g,
          ),
        )
      accord([N.re4, N.la3], 0, 0.2, 0.28, 200)
      accord([N.re4, N.la3], 0.22, 0.2, 0.28, 203)
      accord([N.re4, N.la3], 0.44, 0.34, 0.3, 206)
      accord([N.sol4, N.si3, N.sol3], 0.8, 0.5, 0.27, 210)
      accord([N.la4, N.mi4, N.la3], 1.28, 0.5, 0.27, 214)
      accord([N.re5, N.la4, N.fad4, N.re4, N.re3], 1.78, 1.8, 0.23, 220)
      ;[0, 0.22, 0.44, 0.8, 1.28, 1.54, 1.66].forEach((t, k) => poser(y, tambour(66, 0.6, 230 + k), t, k > 4 ? 0.5 : 0.75))
      poser(y, tambour(55, 1.4, 240), 1.78, 1.2)
      return salle(y, 0.35, 0.82, 0.4, 1)
    },
  },
  defaite: {
    fort: -17,
    faire: () => {
      const y = vide(3.6)
      ;[
        [N.la3, 0, 0.75],
        [N.sol3, 0.7, 0.75],
        [N.fa3, 1.4, 0.8],
        [N.re3, 2.1, 1.4],
      ].forEach(([f, t, s], k) => {
        poser(
          y,
          cuivre(() => f, s, tenue(0.12, s, 0.4), 260, 250 + k),
          t,
          0.4,
        )
        poser(
          y,
          cuivre(() => f / 2, s, tenue(0.14, s, 0.4), 220, 260 + k),
          t,
          0.35,
        )
      })
      poser(y, tambour(50, 1.2, 270), 0, 0.8)
      poser(y, tambour(46, 1.5, 271), 2.1, 1)
      return salle(y, 0.5, 0.87, 0.55, 1.4)
    },
  },
}

// Les boucles : tout y est périodique (le bruit se répète, les vagues font un nombre entier de tours). On calcule deux
// tours et on garde le second : la fin s'enchaîne donc exactement avec le début.
const TOUR = 32
const DEUX = TOUR * 2
const periodique = (graine: number): Son => {
  const b = bruit(TOUR, graine),
    y = vide(DEUX)
  y.set(b)
  y.set(b, b.length)
  return y
}
/** Pose un son dans les deux tours. */
const poser2 = (y: Son, son: Son, t: number, g: number) => {
  poser(y, son, t, g)
  poser(y, son, t + TOUR, g)
}
function oiseau(graine: number): Son {
  const r = hasard(graine),
    y = vide(1.1),
    base = 2300 + r() * 1100,
    notes = 2 + Math.floor(r() * 3)
  let t = 0
  for (let k = 0; k < notes; k++) {
    const d = 0.09 + r() * 0.12,
      de = base * (0.9 + r() * 0.3),
      vers = base * (0.9 + r() * 0.3)
    let ph = 0
    const n = vide(d).map((_, i) => {
      const u = i / SR / d
      ph += (de + (vers - de) * u + 90 * Math.sin(TAU * 28 * u * d)) / SR
      return Math.sin(TAU * ph) * Math.sin(Math.PI * u) ** 1.5
    })
    poser(y, n, t, 0.7 + r() * 0.3)
    t += d + 0.03 + r() * 0.06
  }
  return y
}
// La harpe : huit mesures de quatre secondes, ré dorien (le mode des vieilles ballades).
const harpe = (cote: number): Son => {
  const y = vide(DEUX),
    r = hasard(400)
  const mesures = [
    [N.re2, N.la2, N.re3, N.fa3, N.la3, N.re4],
    [N.do4 / 4, N.sol3 / 2, N.do4 / 2, N.mi4 / 2, N.sol3, N.do4],
    [N.re2, N.la2, N.re3, N.fa3, N.la3, N.mi4],
    [N.sol3 / 2, N.re3, N.sol3, N.si3, N.re4, N.sol4],
    [N.fa3 / 2, N.do4 / 2, N.fa3, N.la3, N.do4, N.fa4],
    [N.do4 / 4, N.sol3 / 2, N.do4 / 2, N.mi4 / 2, N.sol3, N.mi4],
    [N.sol3 / 2, N.re3, N.sol3, N.si3, N.re4, N.si3],
    [N.re2, N.la2, N.re3, N.la3, N.re4, N.la3],
  ]
  const chant: [number, number][] = [
    [2, N.la4],
    [3, N.do5],
    [5, N.sol4],
    [6.5, N.mi4],
    [9, N.fa4],
    [10, N.la4],
    [11, N.mi5],
    [13, N.re5],
    [14.5, N.si4],
    [17, N.do5],
    [18, N.la4],
    [19.5, N.fa4],
    [21, N.sol4],
    [22, N.mi4],
    [25, N.si3 * 2],
    [26, N.sol4],
    [28, N.la4],
    [30, N.re4],
  ]
  let graine = 410
  mesures.forEach((m, k) =>
    m.forEach((f, i) => {
      const pan = 0.35 + 0.3 * (i / 5),
        t = k * 4 + i * 0.5 + r() * 0.025
      poser2(y, corde(f, 3.6, graine++, 1300), t, (i === 0 ? 0.8 : 0.42 + r() * 0.12) * (cote ? pan : 1 - pan))
    }),
  )
  chant.forEach(([t, f]) => poser2(y, corde(f, 3.2, graine++, 2600), t + r() * 0.03, 0.62 * (cote ? 0.6 : 0.4)))
  return salle(y, 0.45, 0.86, 0.35, 0, cote * 23).slice(TOUR * SR)
}

/** Métal frappé plus réaliste : beaucoup de modes serrés, par paires presque justes qui « battent » entre elles. */
function metal(fmin: number, fmax: number, n: number, s: number, chute: number, graine: number): Son {
  const y = vide(s),
    r = hasard(graine)
  for (let k = 0; k < n; k++) {
    const f = fmin * (fmax / fmin) ** ((k + r() * 0.9) / n),
      d = chute * (0.4 + r() * 0.8) * (fmin / f) ** 0.35,
      g = (0.4 + r() * 0.6) / (1 + k * 0.08)
    for (const [ff, gg] of [
      [f, g],
      [f * (1.002 + r() * 0.006), g * 0.6],
    ]) {
      const w = (TAU * ff) / SR,
        ph = r() * TAU,
        e = coup(0.0004, d)
      for (let i = 0; i < y.length; i++) y[i] += gg * Math.sin(w * i + ph) * e(i / SR)
    }
  }
  return y
}
const souffle = (s: number, f1: number, f2: number, q: number, graine: number) =>
  env(
    filtre(bruit(s, graine), 'bande', (t) => f1 * (f2 / f1) ** (t / s), q),
    (t) => Math.sin(Math.PI * Math.min(1, t / s) ** 0.7) ** 2,
  )
const clou = (k: number) => {
  // un marteau sur du bois : surtout un choc, à peine de métal
  const y = mat(150 + k * 12, 0.25, 500 + k, 1500)
  poser(y, bois(420 + k * 45, 510 + k), 0, 0.8)
  poser(y, metal(1900, 6500, 9, 0.2, 0.09, 520 + k), 0, 0.1)
  return y
}
const lame2 = (graine: number, grave = 1) => {
  const y = metal(900 * grave, 9500, 26, 0.9, 0.42, graine)
  poser(y, env(filtre(bruit(0.05, graine + 1), 'haut', 2500), coup(0.0004, 0.03)), 0, 4)
  poser(y, mat(140, 0.15, graine + 2), 0, 2)
  return y
}
const glisse = (notes: number[], pas: number, s: number, graine: number, doux: number) => {
  const y = vide(notes.length * pas + s)
  notes.forEach((f, k) => poser(y, corde(f, s, graine + k, doux), k * pas, 0.6 + (0.4 * k) / notes.length))
  return y
}
const suite = (s: number, liste: [number, Son, number][]) => {
  const y = vide(s)
  liste.forEach(([t, x, g]) => poser(y, x, t, g))
  return y
}
Object.assign(effets, {
  toucher: { fort: -25, faire: () => filtre(bois(340, 530), 'bas', 1800) },
  refus: {
    fort: -21,
    faire: () =>
      salle(
        cuivre((t) => N.re3 * (1 - 0.06 * Math.min(1, t / 0.25)), 0.3, tenue(0.03, 0.3, 0.15), 120, 543),
        0.12,
        0.6,
        0.6,
        0.2,
      ),
  },
  chantier: {
    fort: -19,
    faire: () =>
      salle(
        suite(1.1, [
          [0, clou(0), 0.8],
          [0.24, clou(1), 0.9],
          [0.48, clou(2), 1.1],
          [0.64, mat(80, 0.35, 550, 900), 0.8],
        ]),
        0.15,
        0.6,
        0.5,
        0.3,
      ),
  },
  pieces: {
    fort: -21,
    faire: () => {
      // trois grosses pièces sur une table, qui rebondissent
      const y = vide(1)
      ;[0, 0.17, 0.31].forEach((t0, k) => {
        let t = t0,
          saut = 0.11,
          g = 1
        for (let j = 0; j < 5; j++) {
          poser(y, filtre(metal(2100 + k * 260, 9000, 8, 0.25, 0.14, 620 + k), 'bas', 7000), t, 0.5 * g)
          poser(y, bois(260, 630 + k * 5 + j), t, 0.9 * g)
          t += saut
          saut *= 0.6
          g *= 0.5
        }
      })
      return salle(y, 0.08, 0.5, 0.5, 0.15)
    },
  },
  epees: {
    fort: -16,
    faire: () => {
      // une mêlée : lames, boucliers, chocs sourds
      const y = vide(1.7),
        r = hasard(650)
      ;[0, 0.22, 0.36, 0.62, 0.81, 1.02].forEach((t, k) => {
        if (k % 3 === 1) {
          poser(y, mat(95 + r() * 30, 0.25, 651 + k, 1100), t, 6)
          poser(y, bois(230, 660 + k), t, 5)
        } else poser(y, lame2(670 + k * 4, 0.75 + r() * 0.6), t, 0.5 + r() * 0.5)
      })
      return salle(y, 0.18, 0.7, 0.5, 0.3)
    },
  },
  fleches: {
    fort: -18,
    faire: () => {
      // la volée passe au-dessus de la tête, puis tombe en pluie
      const y = vide(1.9),
        r = hasard(720)
      for (let k = 0; k < 14; k++) {
        const t = r() * 0.25,
          s = 0.6 + r() * 0.2
        poser(y, mat(110 + r() * 40, 0.06, 721 + k, 1200), t, 0.35)
        poser(y, souffle(s, 3000 + r() * 1800, 900 + r() * 600, 1.8, 740 + k), t, 0.7)
        poser(y, mat(90 + r() * 70, 0.12, 760 + k, 1100), t + s + r() * 0.25, 0.4 + r() * 0.3)
      }
      return salle(y, 0.12, 0.65, 0.5, 0.3)
    },
  },
  soins: {
    fort: -21,
    faire: () =>
      salle(
        suite(2.2, [
          [0, choeur(N.re4, 1.8, 820), 0.35],
          [0.1, choeur(N.la4, 1.7, 821), 0.25],
          [0.05, glisse([N.la4, N.re5, N.mi5, N.fad5], 0.13, 1.4, 822, 1700), 0.8],
        ]),
        0.45,
        0.84,
        0.4,
        1,
      ),
  },
})

// La campagne : un souffle bas et presque constant (s'il montait et retombait, on croirait entendre des vagues), et des
// oiseaux tout autour.
const brise = (cote: number, g: number) => filtre(filtre(periodique(900 + cote), 'bas', 420), 'haut', 90).map((v) => v * g)
const cote2 = (cote: number, pan: number) => (cote ? pan : 1 - pan)
const lointain = (cote: number, liste: [Son, number, number, number][]) => {
  const y = vide(DEUX)
  liste.forEach(([x, t, g, pan]) => poser2(y, x, t, g * cote2(cote, pan)))
  return salle(y, 0.8, 0.86, 0.5, 0, cote * 23)
}
const campagne = (cote: number): Son => {
  const y = brise(cote, 0.05),
    r = hasard(930),
    liste: [Son, number, number, number][] = []
  for (let k = 0; k < 19; k++) liste.push([oiseau(940 + (k % 7)), k * 1.65 + r() * 0.9, 0.03 + r() * 0.05, 0.15 + r() * 0.7])
  poser(y, lointain(cote, liste), 0)
  return y.slice(TOUR * SR)
}
// ---- Finition et mesures ----
/** Volume ressenti, approché : graves atténués, aigus un peu relevés comme par l'oreille, sur les 0,2 s les plus fortes. */
function volume(x: Son): number {
  const h = filtre(x, 'haut', 1500),
    g = filtre(x, 'haut', 60),
    w = Math.min(x.length, Math.round(0.2 * SR))
  let s = 0,
    m = 0
  for (let i = 0; i < x.length; i++) {
    s += (g[i] + 0.55 * h[i]) ** 2
    if (i >= w) s -= (g[i - w] + 0.55 * h[i - w]) ** 2
    m = Math.max(m, s)
  }
  return db(Math.sqrt(m / Math.round(0.2 * SR)))
}
/** Coupe le silence, amène au volume voulu, arrondit les crêtes au-dessus de 0,6 (sans dépasser 0,8), et fond les bords. */
function finir(x: Son, cible: number): Son {
  let y = filtre(x, 'haut', 35)
  const seuil = pic(y) * 0.0015
  let a = 0,
    b = y.length - 1
  while (Math.abs(y[a]) < seuil) a++
  while (Math.abs(y[b]) < seuil) b--
  y = y.slice(Math.max(0, a - 60), b + 1)
  const g = 10 ** ((cible - volume(y)) / 20)
  y = y.map((v) => {
    const u = Math.abs(v * g)
    return Math.sign(v) * (u < 0.6 ? u : 0.6 + 0.2 * Math.tanh((u - 0.6) / 0.2))
  })
  const fin = Math.min(0.06, y.length / SR / 4)
  return env(y, (t) => Math.min(1, t / 0.001, (y.length / SR - t) / fin))
}
const sortie = process.argv[2] ?? join(import.meta.dirname, '../src/ui/sons')
mkdirSync(sortie, { recursive: true })
function encoder(nom: string, canaux: Son[], debit: string) {
  const w = join(sortie, nom + '.wav'),
    m = join(sortie, nom + '.mp3')
  wav(canaux, w)
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', w, '-c:a', 'libmp3lame', '-b:a', debit, '-map_metadata', '-1', m])
  rmSync(w)
  return lireMp3(m, canaux.length)
}
console.log('son          durée   volume   crête   début   fin   (dB, mesurés sur le MP3 relu)')
for (const [nom, { fort, faire }] of Object.entries(effets)) {
  const [x] = encoder(nom, [finir(faire(), fort)], '80k')
  const bord = Math.round(0.002 * SR)
  if (pic(x) >= 0.99 || x.some((v) => !Number.isFinite(v))) throw new Error('Son saturé : ' + nom)
  console.log(
    nom.padEnd(11),
    (x.length / SR).toFixed(2).padStart(5),
    volume(x).toFixed(1).padStart(8),
    db(pic(x)).toFixed(1).padStart(7),
    db(pic(x.slice(0, bord / 4)))
      .toFixed(0)
      .padStart(7),
    db(pic(x.slice(-bord)))
      .toFixed(0)
      .padStart(6),
  )
}
// Le MP3 ajoute un peu de vide aux bords. Le fichier porte donc 0,25 s de la boucle de plus de chaque côté ; le jeu
// tourne entre 0,25 s et 0,25 s + TOUR, où le son est déjà périodique.
const MARGE = 0.25
for (const [nom, faire, cible] of [
  ['campagne', campagne, -30],
  ['harpe', harpe, -23],
] as const) {
  let lr = [faire(0), faire(1)]
  const g = 10 ** ((cible - Math.max(volume(lr[0]), volume(lr[1]))) / 20)
  const m = Math.round(MARGE * SR),
    n = TOUR * SR
  lr = lr.map((x) => Float32Array.from({ length: n + 2 * m }, (_, i) => x[(i - m + n) % n] * g))
  const relu = encoder(nom, lr, '80k')
  const x = relu[0]
  let usuel = 0
  let ecart = 0
  for (let i = 1; i < n; i++) usuel = Math.max(usuel, Math.abs(x[m + i] - x[m + i - 1]))
  const saut = Math.abs(x[m] - x[m + n - 1])
  for (let i = 0; i < 2000; i++) ecart = Math.max(ecart, Math.abs(x[m + i] - x[m + n + i]))
  console.log(
    nom.padEnd(11),
    TOUR,
    's  volume',
    volume(x).toFixed(1),
    ' crête',
    db(Math.max(...relu.map(pic))).toFixed(1),
    ` saut au raccord ${saut.toFixed(4)} (plus grand pas ailleurs ${usuel.toFixed(4)}), écart entre les deux tours ${ecart.toFixed(4)}`,
  )
}
faireMusiques(sortie)
