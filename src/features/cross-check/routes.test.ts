import { describe, expect, it } from 'vitest'
import brandsRaw from '../../../public/data/brands.json?raw'
import type { BrandsJson } from '../../shared/data'
import { FORM_ROUTE, isSystemic } from './routes'

describe('form routes', () => {
  const brands = JSON.parse(brandsRaw) as BrandsJson

  it('matches the mapping in brands.json', () => {
    expect(FORM_ROUTE).toEqual(brands.form_route)
  })

  it('counts every systemic route of brands.json, and unknown forms, as systemic', () => {
    for (const [form, route] of Object.entries(brands.form_route)) {
      if (brands.systemic_routes.includes(route)) expect(isSystemic(form)).toBe(true)
    }
    expect(isSystemic(undefined)).toBe(true)
    for (const form of ['gel', 'cream', 'eye_drops', 'ear_drops', 'nasal_spray', 'vaginal']) expect(isSystemic(form)).toBe(false)
  })
})
