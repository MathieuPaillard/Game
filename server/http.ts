// Ce que partagent les adresses du serveur : ce que sait une requête d'un joueur connecté, et la lecture
// de son corps JSON.

import type { Context } from 'hono'
import type { Account } from './db.ts'

/** Ce que retient une requête d'un joueur connecté : son compte, et l'empreinte de son jeton. */
export type Env = { Variables: { account: Account; tokenHash: string } }

/** Le corps JSON de la requête, ou undefined s'il est absent ou mal formé. */
export async function readJson(c: Context): Promise<unknown> {
  try {
    return await c.req.json()
  } catch {
    return undefined
  }
}

/** Un champ de ce corps, ou undefined s'il manque. */
export function field(body: unknown, key: string): unknown {
  return typeof body === 'object' && body !== null ? (body as Record<string, unknown>)[key] : undefined
}

/** Un champ texte de ce corps, ou '' s'il manque ou n'est pas du texte. */
export function textField(body: unknown, key: string): string {
  const value = field(body, key)
  return typeof value === 'string' ? value : ''
}

/** Un endroit de la carte dans ce corps (`x` et `y` entiers, sur la carte), ou null. */
export function pointField(body: unknown, size: number): { x: number; y: number } | null {
  const x = field(body, 'x')
  const y = field(body, 'y')
  const inside = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= size
  return inside(x) && inside(y) ? { x, y } : null
}

/** Un identifiant dans l'adresse (« /api/guilds/12 ») : un entier positif, ou null. */
export function idParam(value: string | undefined): number | null {
  if (!value || !/^[1-9]\d{0,15}$/.test(value)) return null
  const id = Number(value)
  return Number.isSafeInteger(id) ? id : null
}
