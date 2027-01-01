import { expect, it } from 'vitest'
import { nameLines } from './maps'

it('un nom long passe sur deux lignes, coupé avant un petit mot', () => {
  expect(nameLines('Tour des mages')).toEqual(['Tour des mages'])
  expect(nameLines('Bastion de la montagne')).toEqual(['Bastion', 'de la montagne'])
  expect(nameLines('Enclos à sangliers')).toEqual(['Enclos', 'à sangliers'])
  expect(nameLines('Ronces gardiennes')).toEqual(['Ronces', 'gardiennes'])
  expect(nameLines('Celliers-racines')).toEqual(['Celliers-racines'])
})
