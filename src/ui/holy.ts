// Les lieux saints, en mots : ce qu'ils rapportent à la guilde qui les tient, et où en est la course pour les prendre.

import { RESOURCES, type ResourceId } from '../game/config'
import type { Place } from '../game/geography'
import { placeEffects } from '../game/holy'
import type { HolyView } from './api'

const share = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

/** 0.1 → « 10 % ». */
export function formatShare(value: number): string {
  return `${share.format(value * 100)} %`
}

/** « de pierre », « d’or » : le nom d'une ressource après « de ». */
function ofResource(id: ResourceId): string {
  const name = RESOURCES[id].name.toLowerCase()
  return /^[aeiouh]/.test(name) ? `d’${name}` : `de ${name}`
}

/** Ce que rapporte un lieu saint à chaque cité de la guilde qui le tient : « +10 % de production de pierre ». */
export function placeBonusText(place: Place): string {
  return placeEffects(place)
    .flatMap((effect) => {
      switch (effect.kind) {
        case 'production':
          return effect.resources.map((id) => `+${formatShare(effect.perLevel)} de production ${ofResource(id)}`)
        case 'attack':
          return [`+${formatShare(effect.perLevel)} d’attaque`]
        case 'health':
          return [`+${formatShare(effect.perLevel)} de santé pour les troupes`]
        default:
          return []
      }
    })
    .join(' et ')
}

/** Ce que sait le serveur de ce lieu saint (rien : ses gardiens le tiennent, et personne ne les a encore vaincus). */
export function holyOf(holy: HolyView[], place: Place): HolyView | null {
  return holy.find((view) => view.id === place.id) ?? null
}

/** Les compagnies que la guilde du joueur y a vaincues pour le prendre (0 si elle n'a pas commencé). */
export function ownProgress(view: HolyView | null, guild: number | null): number {
  return (guild !== null && view?.progress.find((entry) => entry.guild.id === guild)?.victories) || 0
}
