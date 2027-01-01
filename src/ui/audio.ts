// Joue les sons du jeu, avec l'API Web Audio du navigateur : les effets, les cris, la campagne et la musique en fond.
// Les réglages (Menu) vivent dans ce navigateur, comme celui des animations.
//
// Un navigateur n'autorise le son qu'après un premier geste du joueur : rien n'est chargé ni créé avant (`unlock`).
// Une panne de son ne doit jamais gêner le jeu : elle se tait, et le jeu continue.

import { reactive, watch } from 'vue'
import { CRIES, nextCalm, type CalmId, type Cry, type SoundId, type Voice } from './sounds'

type TrackId = 'campagne' | 'menace' | CalmId
export type Channel = 'effects' | 'voices' | 'nature' | 'music'

/** Les volumes du Menu, de 0 à 100. */
export const CHANNELS: { id: Channel; label: string }[] = [
  { id: 'effects', label: 'Effets' },
  { id: 'voices', label: 'Cris' },
  { id: 'nature', label: 'Campagne' },
  { id: 'music', label: 'Musique' },
]

export interface SoundSettings extends Record<Channel, number> {
  on: boolean
}
const DEFAULTS: SoundSettings = { on: true, effects: 70, voices: 60, nature: 60, music: 60 }
const KEY = 'royaume-sons'

/** Les réglages gardés, champ par champ : ce qui manque ou n'a pas de sens prend sa valeur d'origine. */
export function readSettings(text: string | null): SoundSettings {
  let saved: Partial<Record<keyof SoundSettings, unknown>> = {}
  try {
    saved = (JSON.parse(text ?? '{}') as typeof saved | null) ?? {}
  } catch {
    // Un réglage abîmé : on repart de ceux d'origine.
  }
  const volume = (id: Channel) => {
    const value = saved[id]
    return typeof value === 'number' && value >= 0 && value <= 100 ? value : DEFAULTS[id]
  }
  return {
    on: typeof saved.on === 'boolean' ? saved.on : DEFAULTS.on,
    effects: volume('effects'),
    voices: volume('voices'),
    nature: volume('nature'),
    music: volume('music'),
  }
}

function stored(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

/** Les réglages du moment, que le Menu change. */
export const sound = reactive<SoundSettings>(readSettings(stored()))

// `no-inline` : Vite glisserait les plus petits fichiers dans le code, en « data: », que la politique de sécurité de la
// page (server/app.ts) interdit de lire.
const FILES = import.meta.glob<string>('./sons/**/*.mp3', { query: '?url&no-inline', import: 'default', eager: true })

/** Ce qu'il faut attendre avant de rejouer un même effet, en secondes (les autres : 0,08). */
const REST: Partial<Record<SoundId, number>> = { epees: 5, fleches: 5, feu: 5, soins: 9, cor: 6, pieces: 0.6 }
/** Les effets qu'on entend souvent changent un peu de vitesse à chaque fois, pour ne pas lasser. */
const VARIES: Partial<Record<SoundId, number>> = { toucher: 0.06, pieces: 0.05, epees: 0.08, fleches: 0.07, feu: 0.05, soins: 0.03 }

let context: AudioContext | null = null
const outputs = {} as Record<Channel, GainNode>
const buffers = new Map<string, Promise<AudioBuffer>>()
const playedAt = new Map<SoundId, number>()

/** L'oreille entend les volumes en rapports, pas en différences : au carré, la réglette paraît régulière. */
const gainOf = (channel: Channel) => (sound.on ? (sound[channel] / 100) ** 2 : 0)

function load(id: string): Promise<AudioBuffer> {
  let buffer = buffers.get(id)
  if (!buffer) {
    buffer = fetch(FILES[`./sons/${id}.mp3`])
      .then((answer) => {
        if (!answer.ok) throw new Error(`Son introuvable : ${id}`)
        return answer.arrayBuffer()
      })
      .then((data) => context!.decodeAudioData(data))
    buffers.set(id, buffer)
    // Un chargement raté sera retenté la prochaine fois.
    buffer.catch(() => buffers.delete(id))
  }
  return buffer
}

/** Joue un fichier une fois, à une vitesse qui change un peu à chaque fois (`varies`). */
function playOnce(ctx: AudioContext, file: string, channel: Channel, speed: number, varies: number) {
  load(file)
    .then((buffer) => {
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.playbackRate.value = speed * (1 + (Math.random() * 2 - 1) * varies)
      source.connect(outputs[channel])
      source.start()
    })
    .catch(() => undefined)
}

/** La sortie audio, si ce qu'on y jouerait s'entend : ouverte, l'onglet visible, et ce volume pas à zéro. */
const audible = (channel: Channel) => (context?.state === 'running' && gainOf(channel) > 0 ? context : null)

/** Joue un effet, à moins qu'il vienne de jouer ou qu'on ne puisse pas l'entendre ; dit s'il l'a joué. */
export function playSound(id: SoundId): boolean {
  const ctx = audible('effects')
  if (!ctx || ctx.currentTime - (playedAt.get(id) ?? -Infinity) < (REST[id] ?? 0.08)) return false
  playedAt.set(id, ctx.currentTime)
  playOnce(ctx, id, 'effects', 1, VARIES[id] ?? 0)
  return true
}

/** Entre deux cris, en secondes : de quoi laisser les coups s'entendre une manche sur deux. */
const CRY_REST = 5
const CRY_VARIES = 0.05
/** Deux cris sur trois viennent des monstres (ou du dragon), les autres des soldats, présents à toutes les batailles. */
const BEAST_SHARE = 2 / 3
const isSoldier = (voice: Voice) => voice === 'soldats' || voice === 'tombes'
const pick = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)]
let criedAt = -Infinity
let lastCry: Cry | null = null

/** Fait crier un des combattants, tiré au sort ; jamais deux fois de suite le même cri. */
export function playCry(voices: Voice[]): void {
  const ctx = audible('voices')
  if (!ctx || voices.length === 0 || ctx.currentTime - criedAt < CRY_REST) return
  const soldiers = Math.random() >= BEAST_SHARE
  const side = voices.filter((voice) => isSoldier(voice) === soldiers)
  lastCry = pick(CRIES[pick(side.length > 0 ? side : voices)].filter((cry) => cry !== lastCry))
  criedAt = ctx.currentTime
  playOnce(ctx, `cris/${lastCry.file}`, 'voices', lastCry.speed, CRY_VARIES)
}

// --- Les fonds sonores ---

// Les fonds sont périodiques : leur fichier déborde de 0,25 s de chaque côté, parce que le MP3 ajoute du vide aux bords.
const LOOP_START = 0.25
/** Chaque fond : son volume dans le Menu, la durée d'un tour en secondes, et combien de tours il joue de suite. */
const TRACKS: Record<TrackId, { channel: Channel; seconds: number; laps: number }> = {
  campagne: { channel: 'nature', seconds: 32, laps: Infinity },
  harpe: { channel: 'music', seconds: 32, laps: 2 },
  brume: { channel: 'music', seconds: 80, laps: 1 },
  menace: { channel: 'music', seconds: 72, laps: Infinity },
}
/** Entre deux musiques de paix, un silence : sans pause, elles lasseraient. Plus court si on a quitté la harpe en route. */
const CALM_REST_MS = 60_000
const CALM_CUT_REST_MS = 15_000

/** Comment une musique entre et sort, en secondes : son retard, et la douceur de sa montée ou de sa descente. */
const SOFT = { delay: 0, rise: 0.4 }
const FIGHT_STARTS = { delay: 0.45, rise: 0.05 }
const CALM_RETURNS = { delay: 2.5, rise: 1.5 }

let scene: 'city' | 'world' | null = null
let fighting = false
const playing: Partial<Record<TrackId, { source: AudioBufferSourceNode; gain: GainNode; startsAt: number }>> = {}
/** La musique de paix en cours, même coupée par un combat : elle reprendra où elle en était (`calmPlayed`, en secondes). */
let calm: CalmId | null = null
let calmPlayed = 0
let lastCalm: CalmId | null = null
let calmRestsUntil = 0
let calmTimer: ReturnType<typeof setTimeout> | undefined
/** Comment entrera la prochaine musique. */
let entrance = SOFT

/** La musique de paix est finie, ou on l'abandonne : la suivante attend un peu. */
function endCalm(restMs: number) {
  lastCalm = calm
  calm = null
  calmPlayed = 0
  calmRestsUntil = Date.now() + restMs
}

/** La musique qu'on veut entendre en ce moment, ou aucune pendant un silence. */
function wantedMusic(): TrackId | null {
  if (!scene || gainOf('music') === 0) return null
  if (fighting) return 'menace'
  if (calm === 'harpe' && scene !== 'city') endCalm(CALM_CUT_REST_MS)
  if (!calm && Date.now() >= calmRestsUntil) calm = nextCalm(scene, lastCalm)
  if (!calm) {
    clearTimeout(calmTimer)
    calmTimer = setTimeout(settle, calmRestsUntil - Date.now() + 50)
  }
  return calm
}

const wants = (id: TrackId) => (id === 'campagne' ? scene !== null && gainOf('nature') > 0 : wantedMusic() === id)

/** Une musique décodée pèse une trentaine de Mo en mémoire : on ne garde que la campagne, qui joue toujours. */
function release(id: TrackId) {
  if (id !== 'campagne') buffers.delete(id)
}

function fadeOut(id: TrackId, softness: number) {
  const track = playing[id]
  if (!track || !context) return
  delete playing[id]
  release(id)
  if (id === calm) calmPlayed += Math.max(0, context.currentTime - track.startsAt)
  track.gain.gain.cancelScheduledValues(context.currentTime)
  track.gain.gain.setTargetAtTime(0, context.currentTime, softness)
  track.source.stop(context.currentTime + softness * 6)
}

function startTrack(id: TrackId, buffer: AudioBuffer, ctx: AudioContext) {
  const { channel, seconds, laps } = TRACKS[id]
  const { delay, rise } = id === 'campagne' ? SOFT : entrance
  if (id !== 'campagne') entrance = SOFT
  const played = id === calm ? calmPlayed : 0
  const startsAt = ctx.currentTime + delay
  const source = ctx.createBufferSource()
  const gain = ctx.createGain()
  source.buffer = buffer
  source.loop = true
  source.loopStart = LOOP_START
  source.loopEnd = LOOP_START + seconds
  gain.gain.value = 0
  gain.gain.setTargetAtTime(1, startsAt, rise)
  source.connect(gain).connect(outputs[channel])
  source.start(startsAt, LOOP_START + (played % seconds))
  playing[id] = { source, gain, startsAt }
  if (laps === Infinity) return
  const end = startsAt + Math.max(1, laps * seconds - played)
  gain.gain.setTargetAtTime(0, Math.max(startsAt, end - 1.5), 0.4)
  source.stop(end)
  source.onended = () => {
    // Coupée avant la fin (un combat, un autre écran), c'est `fadeOut` qui s'en est occupé.
    if (playing[id]?.source !== source) return
    delete playing[id]
    release(id)
    endCalm(CALM_REST_MS)
    settle()
  }
}

/** Accorde ce qui joue à ce qu'on veut entendre. */
function settle() {
  const ctx = context
  if (!ctx) return
  for (const id of Object.keys(TRACKS) as TrackId[]) {
    if (!wants(id)) {
      // La paix s'efface vite quand le combat éclate ; le combat, lui, s'éteint doucement.
      fadeOut(id, id === 'menace' ? 1 : fighting && id !== 'campagne' ? 0.25 : 0.4)
    } else if (!playing[id]) {
      // Pendant le chargement, on a pu changer d'écran, ou couper le son.
      load(id)
        .then((buffer) => {
          if (wants(id) && !playing[id]) startTrack(id, buffer, ctx)
        })
        .catch(() => undefined)
    }
  }
}

/** L'écran qu'on regarde : la cité, ses alentours, ou aucun (hors du jeu). La campagne joue partout dans le jeu. */
export function setScene(next: 'city' | 'world' | null): void {
  scene = next
  if (!next) fighting = false
  settle()
}

/** Passe à la musique de combat, ou revient à la paix. */
export function setFight(next: boolean): void {
  if (next === fighting) return
  fighting = next
  entrance = next ? FIGHT_STARTS : CALM_RETURNS
  // Après un combat, la musique de paix revient toujours, même si elle se reposait.
  if (!next) calmRestsUntil = 0
  settle()
}

// --- La mise en route ---

/** Ouvre la sortie audio au premier geste, et la rouvre si le système l'a coupée (un appel, un onglet caché). */
function unlock() {
  if (document.visibilityState === 'hidden' || !sound.on) return
  if (!context) {
    if (typeof AudioContext === 'undefined') return
    context = new AudioContext()
    for (const { id } of CHANNELS) {
      outputs[id] = context.createGain()
      outputs[id].gain.value = gainOf(id)
      outputs[id].connect(context.destination)
    }
    settle()
  }
  if (context.state !== 'running') void context.resume().catch(() => undefined)
}

/** Ce qui se touche et fait « toc » : les boutons du jeu et les repères des cartes, pas ce qui est éteint. */
function onClick(event: MouseEvent) {
  const pressed = event.target instanceof Element ? event.target.closest('button, [role="button"], summary') : null
  if (pressed && !pressed.matches(':disabled')) playSound('toucher')
}

/** Branche les sons sur la page, une fois pour toutes. */
export function startAudio(): void {
  window.addEventListener('pointerup', unlock, true)
  window.addEventListener('keydown', unlock, true)
  // Avant tout le monde (`true`) : les repères des cartes arrêtent leur clic en chemin.
  window.addEventListener('click', onClick, true)
  // Un onglet caché se tait, et ne fait plus travailler l'appareil.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void context?.suspend().catch(() => undefined)
    else unlock()
  })
  watch(sound, () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(sound))
    } catch {
      // Un navigateur qui refuse de garder le choix : il vaut pour cette visite.
    }
    unlock()
    // Tout couper libère aussi la sortie audio de l'appareil.
    if (!sound.on) void context?.suspend().catch(() => undefined)
    if (context) for (const { id } of CHANNELS) outputs[id].gain.setTargetAtTime(gainOf(id), context.currentTime, 0.05)
    settle()
  })
}
