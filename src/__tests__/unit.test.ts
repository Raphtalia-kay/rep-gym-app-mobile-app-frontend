import { toDisplay, toKg } from '../lib/unit'

describe('toDisplay', () => {
  it('returns kg unchanged when unit is kg', () => {
    expect(toDisplay(100, 'kg')).toBe(100)
    expect(toDisplay(0, 'kg')).toBe(0)
    expect(toDisplay(72.5, 'kg')).toBe(72.5)
  })

  it('converts kg to lb correctly', () => {
    expect(toDisplay(100, 'lb')).toBe(220.5)
    expect(toDisplay(50, 'lb')).toBe(110.2)
    expect(toDisplay(0, 'lb')).toBe(0)
  })
})

describe('toKg', () => {
  it('returns value unchanged when unit is kg', () => {
    expect(toKg(100, 'kg')).toBe(100)
    expect(toKg(0, 'kg')).toBe(0)
  })

  it('converts lb to kg correctly', () => {
    expect(toKg(220.5, 'lb')).toBeCloseTo(100, 1)
    expect(toKg(110, 'lb')).toBeCloseTo(49.9, 1)
    expect(toKg(0, 'lb')).toBe(0)
  })

  it('is the inverse of toDisplay within rounding', () => {
    const original = 85
    const roundtrip = toKg(toDisplay(original, 'lb'), 'lb')
    expect(roundtrip).toBeCloseTo(original, 0)
  })
})
