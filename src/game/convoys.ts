// Les convois : des ressources qu'un membre d'une guilde envoie à un autre (en ligne seulement). Le serveur les retire de
// la cité qui donne et écrit le convoi dans la partie de celle qui reçoit, où il arrive à son heure, même en l'absence de
// son joueur. Personne ne peut les arrêter en chemin.

import { CONVOY_CASTLE_LEVEL, CONVOY_HOURS, CONVOY_LOSS, CONVOYS_MAX, RESOURCE_IDS, type Point, type Resources } from './config.ts'
import type { Check, Convoy, GameState } from './state.ts'
import { HOUR } from './basics.ts'
import { addResources, checkPay, productionPerHour } from './city.ts'
import { marchDuration } from './armies.ts'

/** On compte ce qu'une cité a reçu sur une journée glissante. */
const DAY = 24 * HOUR

const total = (resources: Partial<Resources>) => RESOURCE_IDS.reduce((sum, id) => sum + (resources[id] ?? 0), 0)

/** Ce qui arrive d'un envoi : une part se perd en route (chaque ressource est arrondie en dessous). */
export function convoyLoad(sent: Partial<Resources>): Partial<Resources> {
  const load: Partial<Resources> = {}
  for (const id of RESOURCE_IDS) {
    const amount = Math.floor((sent[id] ?? 0) * (1 - CONVOY_LOSS))
    if (amount > 0) load[id] = amount
  }
  return load
}

/** Cette cité peut-elle envoyer ces ressources à un membre de sa guilde ? */
export function checkConvoy(state: GameState, sent: Partial<Resources>): Check {
  if (state.levels.castle < CONVOY_CASTLE_LEVEL) {
    return { ok: false, reason: `Il faut le Château niveau ${CONVOY_CASTLE_LEVEL} pour envoyer un convoi` }
  }
  if (total(convoyLoad(sent)) === 0) return { ok: false, reason: 'Choisis ce que tu envoies' }
  return checkPay(state, sent)
}

/** Les convois partis vers cette cité depuis moins d'un jour. */
const recent = (state: GameState, now: number) => state.convoys.filter((convoy) => convoy.sentAt > now - DAY)

/**
 * Ce que cette cité peut encore recevoir aujourd'hui, toutes ressources confondues : CONVOY_HOURS heures de sa production,
 * moins ce qui lui a été envoyé depuis un jour.
 */
export function convoyRoom(state: GameState, now: number): number {
  const received = recent(state, now).reduce((sum, convoy) => sum + total(convoy.resources), 0)
  return Math.max(0, Math.floor(total(productionPerHour(state)) * CONVOY_HOURS) - received)
}

/** Cette cité peut-elle recevoir ce chargement ? */
export function checkReceive(state: GameState, load: Partial<Resources>, now: number): Check {
  if (recent(state, now).length >= CONVOYS_MAX) {
    return { ok: false, reason: `Sa cité a déjà reçu ${CONVOYS_MAX} convois depuis un jour` }
  }
  const room = convoyRoom(state, now)
  if (room === 0) return { ok: false, reason: 'Sa cité a reçu tout ce qu’elle peut pour aujourd’hui' }
  if (total(load) > room) {
    const left = String(room).replace(/\B(?=(\d{3})+$)/g, '\u202f')
    return { ok: false, reason: `Sa cité ne peut plus recevoir que ${left} ressources aujourd’hui` }
  }
  return { ok: true }
}

/** Le temps de route d'un convoi, depuis sa cité : celui d'une armée, montagnes contournées. */
export const convoyDuration = (state: GameState, to: Point): number => marchDuration(state, state.city, to)

/** Un convoi est en route vers cette cité. Ceux d'il y a plus d'un jour sont oubliés, une fois arrivés. */
export function withConvoy(state: GameState, convoy: Convoy): GameState {
  const kept = state.convoys.filter((one) => !one.arrived || one.sentAt > convoy.sentAt - DAY)
  return { ...state, convoys: [...kept, convoy] }
}

/** Un convoi arrive : ses ressources rejoignent les réserves. */
export function convoyArrives(state: GameState, convoy: Convoy): GameState {
  return {
    ...state,
    resources: addResources(state.resources, convoy.resources),
    convoys: state.convoys.map((one) => (one.id === convoy.id ? { ...one, arrived: true } : one)),
  }
}
