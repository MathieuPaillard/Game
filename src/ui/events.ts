// Les événements, pour l'affichage : le nom d'un défi d'après son identifiant, les contrats en mots, et
// les récompenses reçues.

import {
  CHALLENGE_THEMES,
  CONTRACT_GOALS,
  FESTIVALS,
  RESOURCES,
  RESOURCE_IDS,
  TRAVEL_STONE,
  type ActivityId,
  type Resources,
} from '../game/config'
import type { EventReward } from '../game/rules'
import { formatAmount } from './format'

/** Le nom et l'icône d'un défi, d'après son identifiant (« defi-112 », « fete-pumpkins-2026 »). */
export function challengeName(id: string): { name: string; icon: string } {
  const regular = /^defi-(-?\d+)$/.exec(id)
  if (regular) {
    const n = CHALLENGE_THEMES.length
    const theme = CHALLENGE_THEMES[((Number(regular[1]) % n) + n) % n]
    return { name: theme.name, icon: theme.icon }
  }
  const festival = FESTIVALS.find((f) => id.startsWith(`fete-${f.id}-`))
  return festival ? { name: festival.name, icon: festival.icon } : { name: 'Défi', icon: '🏆' }
}

/** Ce que demande chaque sorte de contrat du jour. */
export const CONTRACT_TEXTS: Record<ActivityId, { icon: string; text: string }> = {
  hunt: { icon: '🏹', text: `Vaincs des monstres (${CONTRACT_GOALS.hunt} points de chasse : une bande en vaut 1, un raid 3)` },
  gather: { icon: '🧺', text: `Récolte l’équivalent de ${CONTRACT_GOALS.gather / 10} gisements entiers` },
  build: { icon: '🏗️', text: `Termine ${CONTRACT_GOALS.build} minutes de chantiers` },
  train: { icon: '⚔️', text: `Termine ${CONTRACT_GOALS.train} minutes d’entraînement` },
  research: { icon: '📜', text: `Termine ${CONTRACT_GOALS.research} minutes de recherche` },
}

/** Des ressources en quelques mots : « 🌾 1 200 · 🪵 900 ». */
export function resourcesText(resources: Partial<Resources>, stones = 0): string {
  return [
    ...RESOURCE_IDS.filter((id) => (resources[id] ?? 0) >= 1).map((id) => `${RESOURCES[id].icon} ${formatAmount(resources[id] ?? 0)}`),
    // Des pierres de passage, avec la récompense : « 🌀 1 ».
    ...(stones > 0 ? [`${TRAVEL_STONE.icon} ${stones}`] : []),
  ].join(' · ')
}

/** D'où vient une récompense d'événement : « Palier 2 de La Grande Chasse », un contrat, le grand assaut. */
export function rewardTitle(reward: EventReward): string {
  if (reward.kind === 'tier') {
    const { name, icon } = challengeName(reward.challenge)
    return `${icon} Palier ${reward.tier} de ${name}`
  }
  if (reward.kind === 'contract') return `${CONTRACT_TEXTS[reward.contract].icon} Contrat du jour rempli`
  return '⚔️ Un raid du grand assaut repoussé'
}

/** Une heure, en mots, dans le fuseau du joueur : « samedi 7 mars à 19:00 ». */
export function formatDate(time: number): string {
  const date = new Date(time)
  const day = date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  const hour = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  return `${day} à ${hour}`
}
