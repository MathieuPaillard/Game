import { describe, expect, it } from 'vitest'
import { FOG_CELL, MAP_SIZE } from './config.ts'
import {
  FOG_CELLS,
  FOG_COLUMNS,
  FOG_LENGTH,
  cellExplored,
  cellsAround,
  emptyFog,
  exploredCount,
  fogCell,
  fogCellsOf,
  isExplored,
  isFog,
  reveal,
  revealCells,
  revealRoute,
} from './fog.ts'

describe('la brume de guerre', () => {
  it('commence toute sous la brume, et se relit seulement si elle a la bonne forme', () => {
    const fog = emptyFog()
    expect(fog).toHaveLength(FOG_LENGTH)
    expect(exploredCount(fog)).toBe(0)
    expect(isFog(fog)).toBe(true)
    expect(isFog(fog.slice(1))).toBe(false)
    expect(isFog(`${fog.slice(1)}!`)).toBe(false)
    expect(isFog(42)).toBe(false)
  })

  it('range chaque point de la carte dans sa case, et rien au-delà', () => {
    expect(fogCell({ x: 0, y: 0 })).toBe(0)
    expect(fogCell({ x: FOG_CELL + 1, y: 0 })).toBe(1)
    expect(fogCell({ x: 0, y: FOG_CELL })).toBe(FOG_COLUMNS)
    // Le bord de la carte compte encore, pas au-delà.
    expect(fogCell({ x: MAP_SIZE, y: MAP_SIZE })).toBe(FOG_CELLS - 1)
    expect(fogCell({ x: -1, y: 10 })).toBeNull()
    expect(fogCell({ x: 10, y: MAP_SIZE + 1 })).toBeNull()
    expect(fogCell({ x: Number.NaN, y: 10 })).toBeNull()
  })

  it('se lève autour d’un point : les cases dont le milieu est à portée, et toujours celle où il se trouve', () => {
    const center = { x: 5050, y: 5050 }
    const fog = reveal(emptyFog(), center, 300)
    expect(isExplored(fog, center)).toBe(true)
    expect(isExplored(fog, { x: 5050 + 290, y: 5050 })).toBe(true)
    expect(isExplored(fog, { x: 5050 + 420, y: 5050 })).toBe(false)
    expect(isExplored(fog, { x: 5050 + 250, y: 5050 + 250 })).toBe(false)
    // À peu près l'aire du disque, en cases.
    expect(exploredCount(fog)).toBe(cellsAround(center, 300).length)
    expect(exploredCount(fog)).toBeCloseTo((Math.PI * 300 * 300) / (FOG_CELL * FOG_CELL), -1)
    // Un tout petit rayon voit au moins sa propre case.
    expect(exploredCount(reveal(emptyFog(), { x: 5001, y: 5001 }, 1))).toBe(1)
  })

  it('garde la même chaîne quand rien de nouveau n’est exploré', () => {
    const fog = reveal(emptyFog(), { x: 3000, y: 3000 }, 500)
    expect(reveal(fog, { x: 3000, y: 3000 }, 400)).toBe(fog)
    expect(revealCells(fog, [])).toBe(fog)
    expect(revealCells(fog, [-1, FOG_CELLS])).toBe(fog)
    expect(reveal(fog, { x: 3000, y: 3600 }, 400)).not.toBe(fog)
  })

  it('se lève le long d’un chemin, et seulement sur la part déjà parcourue', () => {
    const route = [
      { x: 1000, y: 1000 },
      { x: 3000, y: 1000 },
      { x: 3000, y: 3000 },
    ]
    const all = revealRoute(emptyFog(), route, 150)
    for (const point of [route[0], { x: 2000, y: 1000 }, route[1], { x: 3000, y: 2000 }, route[2]]) {
      expect(isExplored(all, point)).toBe(true)
    }
    expect(isExplored(all, { x: 2000, y: 2000 })).toBe(false)
    // Les 2 500 premières unités : le premier côté, et la moitié du second.
    const half = revealRoute(emptyFog(), route, 150, 2500)
    expect(isExplored(half, { x: 3000, y: 1450 })).toBe(true)
    expect(isExplored(half, { x: 3000, y: 1800 })).toBe(false)
    expect(isExplored(half, route[2])).toBe(false)
  })

  it('donne ses cases une par une, pour la dessiner', () => {
    const fog = reveal(emptyFog(), { x: 50, y: 50 }, 10)
    const cells = fogCellsOf(fog)
    expect(cells).toHaveLength(FOG_CELLS)
    expect(cells[0]).toBe(1)
    expect(cells.reduce((sum, cell) => sum + cell, 0)).toBe(1)
    expect(cellExplored(fog, 0)).toBe(true)
    expect(cellExplored(fog, 1)).toBe(false)
  })
})
