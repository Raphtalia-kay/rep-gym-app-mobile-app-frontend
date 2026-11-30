import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { getLocales } from 'expo-localization'
import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

import en from '../locales/en.json'
import th from '../locales/th.json'
import zh from '../locales/zh.json'

export type Language = 'en' | 'th' | 'zh'
export const SUPPORTED_LANGUAGES: Language[] = ['en', 'th', 'zh']
const LANG_KEY = 'app_language'

export async function getSavedLanguage(): Promise<Language | null> {
  try {
    const val = Platform.OS === 'web'
      ? localStorage.getItem(LANG_KEY)
      : await SecureStore.getItemAsync(LANG_KEY)
    return (val as Language) || null
  } catch { return null }
}

export async function saveLanguage(lang: Language): Promise<void> {
  try {
    Platform.OS === 'web'
      ? localStorage.setItem(LANG_KEY, lang)
      : await SecureStore.setItemAsync(LANG_KEY, lang)
  } catch (e) { console.error(e) }
}

function detectDeviceLanguage(): Language {
  const code = getLocales()[0]?.languageCode ?? 'en'
  if (code.startsWith('th')) return 'th'
  if (code.startsWith('zh')) return 'zh'
  return 'en'
}

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    th: { translation: th },
    zh: { translation: zh },
  },
  lng: detectDeviceLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
})

/** Maps app language code to BCP-47 locale for Intl / toLocaleDateString */
export function localeCode(lang?: string): string {
  if (lang === 'th') return 'th-TH'
  if (lang === 'zh') return 'zh-CN'
  return 'en-US'
}

/** Call once at startup — overrides device locale with user's saved preference */
export async function loadSavedLanguage(): Promise<void> {
  const saved = await getSavedLanguage()
  if (saved && saved !== i18n.language) {
    await i18n.changeLanguage(saved)
  }
}

export default i18n
