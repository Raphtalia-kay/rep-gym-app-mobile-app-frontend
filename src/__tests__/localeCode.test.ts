// Test localeCode in isolation — no i18n initialisation needed
import { localeCode } from '../lib/i18n'

describe('localeCode', () => {
  it('returns th-TH for Thai', () => {
    expect(localeCode('th')).toBe('th-TH')
  })

  it('returns zh-CN for Chinese Simplified', () => {
    expect(localeCode('zh')).toBe('zh-CN')
  })

  it('returns en-US for English', () => {
    expect(localeCode('en')).toBe('en-US')
  })

  it('returns en-US when lang is undefined', () => {
    expect(localeCode(undefined)).toBe('en-US')
  })

  it('returns en-US for unknown language codes', () => {
    expect(localeCode('fr')).toBe('en-US')
    expect(localeCode('')).toBe('en-US')
  })
})
