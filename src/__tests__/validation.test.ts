import {
  LIMITS, onlyInt, onlyDecimal, checkNumber, checkName, checkPersonName,
  limitLength, checkEmail, checkPassword, NAME_MAX, EMAIL_MAX, PASSWORD_MAX,
} from '../lib/validation'

// Fake translator: returns the key so tests can check WHICH error was chosen
const t = ((key: string) => key) as any

describe('onlyInt', () => {
  it('keeps digits only', () => {
    expect(onlyInt('12a3')).toBe('123')
    expect(onlyInt('-5.5')).toBe('55')
    expect(onlyInt('')).toBe('')
  })
})

describe('onlyDecimal', () => {
  it('keeps one decimal point and one decimal place', () => {
    expect(onlyDecimal('72.55')).toBe('72.5')
    expect(onlyDecimal('1.2.3')).toBe('1.2')
    expect(onlyDecimal('abc')).toBe('')
  })
  it('turns a comma into a decimal point', () => {
    expect(onlyDecimal('60,5')).toBe('60.5')
  })
  it('leaves whole numbers alone', () => {
    expect(onlyDecimal('80')).toBe('80')
  })
})

describe('checkNumber', () => {
  it('allows empty optional fields, rejects empty required ones', () => {
    expect(checkNumber(t, 'water', '')).toBeNull()
    expect(checkNumber(t, 'water', '  ', { required: true })).toBe('validation.required')
  })
  it('rejects non-numbers', () => {
    expect(checkNumber(t, 'water', 'abc')).toBe('validation.notNumber')
  })
  it('rejects decimals when integer is required', () => {
    expect(checkNumber(t, 'reps', '8.5', { integer: true })).toBe('validation.wholeNumber')
  })
  it('accepts the exact min and max (boundary values)', () => {
    expect(checkNumber(t, 'reps', String(LIMITS.reps.min))).toBeNull()
    expect(checkNumber(t, 'reps', String(LIMITS.reps.max))).toBeNull()
  })
  it('rejects one step outside the range', () => {
    expect(checkNumber(t, 'reps', String(LIMITS.reps.min - 1))).toBe('validation.range')
    expect(checkNumber(t, 'reps', String(LIMITS.reps.max + 1))).toBe('validation.range')
  })
  it('converts kg limits to lb', () => {
    // liftWeight max 500 kg ≈ 1102 lb
    expect(checkNumber(t, 'liftWeight', '1000', { unit: 'lb' })).toBeNull()
    expect(checkNumber(t, 'liftWeight', '1200', { unit: 'lb' })).toBe('validation.range')
    expect(checkNumber(t, 'liftWeight', '1000', { unit: 'kg' })).toBe('validation.range')
  })
})

describe('checkName', () => {
  it('handles empty, ok and too long', () => {
    expect(checkName(t, '')).toBeNull()
    expect(checkName(t, '', true)).toBe('validation.required')
    expect(checkName(t, 'Push day')).toBeNull()
    expect(checkName(t, 'x'.repeat(NAME_MAX + 1))).toBe('validation.tooLong')
  })
})

describe('checkPersonName', () => {
  it('accepts English, Thai and Chinese names', () => {
    expect(checkPersonName(t, 'Kay')).toBeNull()
    expect(checkPersonName(t, "Mary-Jane O'Neil")).toBeNull()
    expect(checkPersonName(t, 'สมชาย')).toBeNull()
    expect(checkPersonName(t, '小明')).toBeNull()
  })
  it('rejects short, symbols, digits and repeated letters', () => {
    expect(checkPersonName(t, 'K')).toBe('validation.tooShort')
    expect(checkPersonName(t, 'Kay123')).toBe('validation.nameChars')
    expect(checkPersonName(t, 'K@y')).toBe('validation.nameChars')
    expect(checkPersonName(t, 'Khhhhh')).toBe('validation.nameRepeat')
  })
  it('collapses extra spaces before checking', () => {
    expect(checkPersonName(t, '  Kay   Soe  ')).toBeNull()
  })
})

describe('limitLength', () => {
  it('blocks typing past max but always allows deleting', () => {
    expect(limitLength('abcd', 'abc', 3)).toBe('abc')
    expect(limitLength('ab', 'abc', 3)).toBe('ab')
    expect(limitLength('abcde', 'abcdef', 3)).toBe('abcde') // shrinking an over-long value
  })
})

describe('checkEmail', () => {
  it('validates email format', () => {
    expect(checkEmail(t, '')).toBe('auth.emailRequired')
    expect(checkEmail(t, 'user@example.com')).toBeNull()
    expect(checkEmail(t, ' user@example.com ')).toBeNull()
    expect(checkEmail(t, 'user@example')).toBe('auth.invalidEmail')
    expect(checkEmail(t, 'user example@x.com')).toBe('auth.invalidEmail')
    expect(checkEmail(t, 'a'.repeat(EMAIL_MAX) + '@x.com')).toBe('auth.invalidEmail')
  })
})

describe('checkPassword', () => {
  it('needs 8+ chars with upper, lower, number and symbol', () => {
    expect(checkPassword(t, '')).toBe('auth.passwordRequired')
    expect(checkPassword(t, 'Ab1!')).toBe('auth.passwordMinLength')
    expect(checkPassword(t, 'abcdefg1!')).toBe('validation.passwordRules')
    expect(checkPassword(t, 'ABCDEFG1!')).toBe('validation.passwordRules')
    expect(checkPassword(t, 'Abcdefgh!')).toBe('validation.passwordRules')
    expect(checkPassword(t, 'Abcdefg12')).toBe('validation.passwordRules')
    expect(checkPassword(t, 'Abcdef1!')).toBeNull()
    expect(checkPassword(t, 'Aa1!' + 'x'.repeat(PASSWORD_MAX))).toBe('validation.tooLong')
  })
})
