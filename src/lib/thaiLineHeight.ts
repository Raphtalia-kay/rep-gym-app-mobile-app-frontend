import { Platform } from 'react-native'
import i18n from 'i18next'

/**
 * Same line height for every language, so EN / TH / ZH screens line up exactly.
 * Without this each font uses its own default (16px text: EN 19px, ZH 19px, TH 22px),
 * so Thai screens came out taller. 1.25 keeps room for Thai tone marks (ตั้ง).
 * Styles that set their own lineHeight still win (inline style beats this rule).
 */
const CSS = `[dir="auto"] { line-height: 1.25; }`

export function setupThaiLineHeight() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return

  // Page title + description (screen readers, browser tab, search results)
  document.title = 'REP · Gym tracker'
  let desc = document.querySelector<HTMLMetaElement>('meta[name="description"]')
  if (!desc) {
    desc = document.createElement('meta')
    desc.name = 'description'
    document.head.appendChild(desc)
  }
  desc.content = 'REP tracks your workouts, protein, calories, water and steps in one place, with an AI coach and two cat mascots.'

  const style = document.createElement('style')
  style.setAttribute('data-line-height', '')
  style.textContent = CSS
  document.head.appendChild(style)

  const apply = (lng?: string) => { document.documentElement.lang = (lng || 'en').slice(0, 2) }
  apply(i18n.language)
  i18n.on('languageChanged', apply)
}
