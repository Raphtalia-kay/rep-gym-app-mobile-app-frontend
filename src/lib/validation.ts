import type { TFunction } from 'i18next'

/**
 * Realistic ranges for every numeric input in the app.
 * Keep in sync with the server zod schemas (rep_gym_app/src/routes/*).
 */
export const LIMITS = {
  // Body info (kg / cm / years)
  bodyWeight:   { min: 20,   max: 300,    unit: 'kg' },
  height:       { min: 50,   max: 250,    unit: 'cm' },
  age:          { min: 13,   max: 100,    unit: '' },
  // Daily targets
  proteinGoal:  { min: 20,   max: 400,    unit: 'g' },
  stepsGoal:    { min: 1000, max: 100000, unit: '' },
  caloriesGoal: { min: 1000, max: 6000,   unit: 'kcal' },
  waterGoal:    { min: 500,  max: 6000,   unit: 'ml' },
  // Daily logs
  water:        { min: 1,    max: 3000,   unit: 'ml' },
  steps:        { min: 0,    max: 100000, unit: '' },
  mealCalories: { min: 0,    max: 5000,   unit: 'kcal' },
  mealProtein:  { min: 0,    max: 300,    unit: 'g' },
  // Workout sets
  setNumber:    { min: 1,    max: 50,     unit: '' },
  liftWeight:   { min: 0,    max: 500,    unit: 'kg' },
  reps:         { min: 1,    max: 100,    unit: '' },
  partialReps:  { min: 0,    max: 100,    unit: '' },
} as const

export type LimitKey = keyof typeof LIMITS

export const NAME_MAX = 50

const KG_PER_LB = 2.20462

/** Keep digits only. */
export function onlyInt(v: string): string {
  return v.replace(/[^0-9]/g, '')
}

/** Keep digits and a single decimal point (max 1 decimal place). */
export function onlyDecimal(v: string): string {
  const clean = v.replace(/,/g, '.').replace(/[^0-9.]/g, '')
  const [whole, ...rest] = clean.split('.')
  if (rest.length === 0) return whole
  return `${whole}.${rest.join('').slice(0, 1)}`
}

/**
 * Validate one numeric field. Returns a translated error message, or null if valid.
 * - empty + optional → valid
 * - unit 'lb' converts kg limits for display/comparison
 */
export function checkNumber(
  t: TFunction,
  key: LimitKey,
  raw: string,
  opts: { required?: boolean; integer?: boolean; unit?: 'kg' | 'lb' } = {},
): string | null {
  const label = t(`validation.fields.${key}`)
  const value = raw.trim()

  if (!value) return opts.required ? t('validation.required', { field: label }) : null

  const n = Number(value)
  if (!Number.isFinite(n)) return t('validation.notNumber', { field: label })
  if (opts.integer && !Number.isInteger(n)) return t('validation.wholeNumber', { field: label })

  let { min, max, unit } = LIMITS[key] as { min: number; max: number; unit: string }
  if (opts.unit === 'lb' && unit === 'kg') {
    min = Math.round(min * KG_PER_LB)
    max = Math.round(max * KG_PER_LB)
    unit = 'lb'
  }

  if (n < min || n > max) {
    return t('validation.range', { field: label, min, max, unit: unit ? ` ${unit}` : '' })
  }
  return null
}

/** Validate a name/text field. */
export function checkName(t: TFunction, raw: string, required = false): string | null {
  const value = raw.trim()
  if (!value) return required ? t('validation.required', { field: t('validation.fields.name') }) : null
  if (value.length > NAME_MAX) return t('validation.tooLong', { field: t('validation.fields.name'), max: NAME_MAX })
  return null
}

// Letters (English, accented Latin, Thai, Chinese), spaces, apostrophe, hyphen, dot
const NAME_CHARS = /^[A-Za-zÀ-ɏ฀-๿一-鿿 .'-]+$/
const NAME_MIN = 2

/** Validate a person's name: 2–50 chars, letters only, no "Khhhhh"-style repeats. */
export function checkPersonName(t: TFunction, raw: string, required = false): string | null {
  const value = raw.trim().replace(/\s+/g, ' ')
  const field = t('validation.fields.name')
  if (!value) return required ? t('validation.required', { field }) : null
  if (value.length < NAME_MIN) return t('validation.tooShort', { field, min: NAME_MIN })
  if (value.length > NAME_MAX) return t('validation.tooLong', { field, max: NAME_MAX })
  if (!NAME_CHARS.test(value)) return t('validation.nameChars')
  if (/(.)\1{2,}/i.test(value)) return t('validation.nameRepeat')
  return null
}

/**
 * Length limit that always allows deleting.
 * (TextInput's maxLength blocks backspace on iOS when a saved value is already too long.)
 */
export function limitLength(next: string, prev: string, max: number): string {
  if (next.length <= max || next.length < prev.length) return next
  return prev
}

export const EMAIL_MAX = 100
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 128
export const NOTE_MAX = 200

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Validate an email address (required). */
export function checkEmail(t: TFunction, raw: string): string | null {
  const value = raw.trim()
  if (!value) return t('auth.emailRequired')
  if (value.length > EMAIL_MAX || !EMAIL_RE.test(value)) return t('auth.invalidEmail')
  return null
}

/** Validate a new password: 8–128 chars with upper, lower, number and symbol. */
export function checkPassword(t: TFunction, raw: string): string | null {
  if (!raw) return t('auth.passwordRequired')
  if (raw.length < PASSWORD_MIN) return t('auth.passwordMinLength')
  if (raw.length > PASSWORD_MAX) return t('validation.tooLong', { field: t('auth.password'), max: PASSWORD_MAX })
  // Same rules as the server (rep_gym_app/src/index.ts passwordSchema)
  if (!/[A-Z]/.test(raw) || !/[a-z]/.test(raw) || !/[0-9]/.test(raw) || !/[^A-Za-z0-9]/.test(raw)) {
    return t('validation.passwordRules')
  }
  return null
}
