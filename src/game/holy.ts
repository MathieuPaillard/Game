// Les lieux saints : les sanctuaires des Marches, les temples des Terres sauvages, les grands temples et l'Autel
// des Anciens au Cœur. Des compagnies de gardiens les tiennent ; la guilde dont les membres en vainquent assez
// prend le lieu, et toutes ses cités en profitent. Leur place est sur la carte commune (geography.ts), leurs
// nombres dans config.ts (SHRINE_KINDS). Les règles, le serveur (qui décide quelle guilde les tient) et le
// navigateur partagent ces fonctions.

import {
  PLACE_REINFORCE_MAX,
  SHRINE_KINDS,
  TERRAINS,
  ZONES,
  type CampKindId,
  type ResourceId,
  type ShrineKindDef,
  type TechEffect,
} from './config.ts'
import { GEOGRAPHY, type Place } from './geography.ts'

/** Le nom d'un lieu saint : `shrine-1-3` (le sanctuaire de la quatrième région des Marches), `altar`… */
export type PlaceId = string

const PLACES = new Map(GEOGRAPHY.places.map((place) => [place.id, place]))

/** Le lieu saint qui porte ce nom, s'il existe. */
export function getPlace(id: PlaceId): Place | undefined {
  return PLACES.get(id)
}

export function isPlaceId(value: unknown): value is PlaceId {
  return typeof value === 'string' && PLACES.has(value)
}

/** La sorte d'un lieu saint : sanctuaire, temple, grand temple ou Autel. */
export function placeKind(place: Place): ShrineKindDef {
  return SHRINE_KINDS.find((kind) => kind.id === place.kind)!
}

/** La sorte de camp dont une compagnie de gardiens a les défenseurs : la même pour tous les lieux d'une sorte. */
export function guardianCamp(place: Place): CampKindId {
  return placeKind(place).guardians
}

/** La ressource de la région du lieu : celle que favorise son terrain. */
export function placeResource(place: Place): ResourceId {
  const terrain = ZONES.find((zone) => zone.id === place.zone)?.regions[place.region]?.terrain
  return TERRAINS.find((def) => def.id === terrain)?.resource ?? 'gold'
}

/**
 * Ce que rapporte un lieu saint à chaque cité de la guilde qui le tient, sous la forme des effets des recherches
 * (`perLevel` : ce qu'il donne) : la production de la ressource de sa région pour un sanctuaire ou un temple, la
 * force des troupes pour un grand temple ou l'Autel.
 */
export function placeEffects(place: Place): TechEffect[] {
  const kind = placeKind(place)
  const regional: TechEffect[] =
    kind.regional > 0 ? [{ kind: 'production', resources: [placeResource(place)], perLevel: kind.regional }] : []
  return [...regional, ...kind.effects]
}

/**
 * Combien de compagnies une guilde doit vaincre pour prendre ce lieu : toutes ses compagnies, plus le renfort de
 * la guilde qui le tient (une compagnie par victoire de ses membres depuis qu'elle l'a pris), jusqu'à
 * PLACE_REINFORCE_MAX fois ses compagnies.
 */
export function companiesToTake(place: Place, reinforcement: number): number {
  const companies = placeKind(place).companies
  return Math.min(companies * PLACE_REINFORCE_MAX, companies + Math.max(0, Math.floor(reinforcement)))
}

/** Les lieux saints de cette liste qui existent, sans doublon, dans l'ordre de la carte. */
export function knownPlaces(ids: readonly unknown[]): PlaceId[] {
  return GEOGRAPHY.places.filter((place) => ids.includes(place.id)).map((place) => place.id)
}
