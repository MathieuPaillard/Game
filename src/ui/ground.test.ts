import { describe, expect, it } from 'vitest'
import { MAP_SIZE } from '../game/config'
import { GROUND_PIXELS, groundPixels } from './ground'
import { REGION_SHAPES } from './maps'

describe('le sol de la grande carte', () => {
  const pixels = groundPixels()

  it('couvre toute la carte, sans trou', () => {
    expect(pixels.length).toBe(GROUND_PIXELS * GROUND_PIXELS * 4)
    for (let at = 3; at < pixels.length; at += 4) if (pixels[at] !== 255) throw new Error(`trou au pixel ${at}`)
  })

  it('donne à chaque région la couleur de son terrain', () => {
    const colourAt = (x: number, y: number) => {
      const at = (Math.floor((y / MAP_SIZE) * GROUND_PIXELS) * GROUND_PIXELS + Math.floor((x / MAP_SIZE) * GROUND_PIXELS)) * 4
      return { red: pixels[at], green: pixels[at + 1], blue: pixels[at + 2] }
    }
    for (const region of REGION_SHAPES) {
      const { red, green, blue } = colourAt(region.label.x, region.label.y)
      if (region.terrain === 'hills' || region.terrain === 'ancient') expect(red, region.name).toBeGreaterThan(green)
      else expect(green, region.name).toBeGreaterThan(red)
      if (region.terrain === 'marsh') expect(blue, region.name).toBeGreaterThan(red)
    }
  })
})
