// Joue les sons du jeu, avec l'API Web Audio du navigateur : les effets, les cris, la campagne en fond, et la harpe dans la cité.
// Les réglages (Menu) vivent dans ce navigateur, comme celui des animations.
//
// Un navigateur n'autorise le son qu'après un premier geste du joueur : rien n'est chargé ni créé avant (`unlock`).
// Une panne de son ne doit jamais gêner le jeu : elle se tait, et le jeu continue.

import { reactive, watch } from 'vue'
import { CRIES, type Cry, type SoundId, type Voice } from './sounds'

type TrackId = 'campagne' | 'harpe'
export type Channel = 'effects' | 'voices' | 'nature' | 'music'

/** Les volumes du Menu, de 0 à 100. */
export const CHANNELS: { id: Channel; label: string }[] = [
  { id: 'effects', label: 'Effets' },
  { id: 'voices', label: 'Cris' },
  { id: 'nature', label: 'Campagne' },
  { id: 'music', label: 'Harpe' },
]

export interface SoundSettings extends Record<Channel, number> {
  on: boolean
}
const DEFAULTS: SoundSettings = { on: true, effects: 70, voices: 60, nature: 60, music: 50 }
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

// Les deux fonds sont périodiques : leur fichier déborde de 0,25 s de chaque côté, parce que le MP3 ajoute du vide aux bords.
const LOOP_START = 0.25
const LOOP_SECONDS = 32
/** La harpe joue deux tours, puis se tait un moment : sans pause, elle lasserait. */
const HARP_LAPS = 2
const HARP_REST_MS = 90_000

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

/** Ce qu'on veut entendre en fond : la campagne dans tout le jeu, la harpe quand on regarde la cité. */
let wanted: Record<TrackId, boolean> = { campagne: false, harpe: false }
const playing: Partial<Record<TrackId, { source: AudioBufferSourceNode; gain: GainNode }>> = {}
let harpRestsUntil = 0
let harpTimer: ReturnType<typeof setTimeout> | undefined

const channelOf = (id: TrackId): Channel => (id === 'harpe' ? 'music' : 'nature')

function fadeOut(id: TrackId) {
  const track = playing[id]
  if (!track || !context) return
  delete playing[id]
  track.gain.gain.cancelScheduledValues(context.currentTime)
  track.gain.gain.setTargetAtTime(0, context.currentTime, 0.4)
  track.source.stop(context.currentTime + 2.5)
}

function startTrack(id: TrackId, buffer: AudioBuffer, ctx: AudioContext) {
  const source = ctx.createBufferSource()
  const gain = ctx.createGain()
  source.buffer = buffer
  source.loop = true
  source.loopStart = LOOP_START
  source.loopEnd = LOOP_START + LOOP_SECONDS
  gain.gain.value = 0
  gain.gain.setTargetAtTime(1, ctx.currentTime, 0.4)
  source.connect(gain).connect(outputs[channelOf(id)])
  source.start(0, LOOP_START)
  playing[id] = { source, gain }
  if (id !== 'harpe') return
  const end = ctx.currentTime + HARP_LAPS * LOOP_SECONDS
  gain.gain.setTargetAtTime(0, end - 1.5, 0.4)
  source.stop(end)
  source.onended = () => {
    // Arrêtée avant la fin (on a quitté la cité), elle reprendra dès qu'on y revient.
    if (playing.harpe?.source !== source) return
    delete playing.harpe
    harpRestsUntil = Date.now() + HARP_REST_MS
    settle()
  }
}

/** Accorde ce qui joue à ce qu'on veut entendre. */
function settle() {
  const ctx = context
  if (!ctx) return
  for (const id of ['campagne', 'harpe'] as const) {
    const heard = () => wanted[id] && gainOf(channelOf(id)) > 0
    if (!heard()) fadeOut(id)
    else if (playing[id]) continue
    else if (id === 'harpe' && Date.now() < harpRestsUntil) {
      clearTimeout(harpTimer)
      harpTimer = setTimeout(settle, harpRestsUntil - Date.now() + 50)
    } else {
      // Pendant le chargement, on a pu changer d'écran, ou couper le son.
      load(id)
        .then((buffer) => {
          if (heard() && !playing[id]) startTrack(id, buffer, ctx)
        })
        .catch(() => undefined)
    }
  }
}

/** Le fond sonore de l'écran : celui de la cité, celui des alentours, ou aucun (hors du jeu). */
export function setScene(scene: 'city' | 'world' | null): void {
  wanted = { campagne: scene !== null, harpe: scene === 'city' }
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
