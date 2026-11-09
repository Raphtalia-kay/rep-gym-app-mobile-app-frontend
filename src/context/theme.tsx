import { createContext, useCallback, useContext, useMemo, useEffect, useRef, useState } from 'react'
import { Platform, Appearance } from 'react-native'
import * as SecureStore from 'expo-secure-store'

export type ThemeColors = {
  bg: string
  surface: string
  elevated: string
  border: string
  borderMuted: string
  textPrimary: string
  textSecondary: string
  textMuted: string
  accent: string
  accentBg: string
  accentText: string
  warning: string
  warningBg: string
  error: string
  neutral: string
  btnPrimary: string
  btnPrimaryText: string
}

export const darkColors: ThemeColors = {
  bg: '#0C0C0E',
  surface: '#161618',
  elevated: '#1E1E21',
  border: '#2A2A2E',
  borderMuted: '#3A3A3E',
  textPrimary: '#FAFAF9',
  textSecondary: '#94949C',
  textMuted: '#5C5C66',
  accent: '#A3E635',
  accentBg: '#1A2E0A',
  accentText: '#000000',
  warning: '#FBBF24',
  warningBg: '#2E2200',
  error: '#EF4444',
  neutral: '#A1A1AA',
  btnPrimary: '#E4E4E7',
  btnPrimaryText: '#18181B',
}

export const lightColors: ThemeColors = {
  bg: '#FAFAFA',
  surface: '#F4F4F5',
  elevated: '#E4E4E7',
  border: '#D4D4D8',
  borderMuted: '#A1A1AA',
  textPrimary: '#09090B',
  textSecondary: '#52525B',
  textMuted: '#71717A',
  accent: '#65A30D',
  accentBg: '#ECFCCB',
  accentText: '#FFFFFF',
  warning: '#D97706',
  warningBg: '#FFFBEB',
  error: '#DC2626',
  neutral: '#71717A',
  btnPrimary: '#09090B',
  btnPrimaryText: '#FAFAFA',
}

type ThemeContextType = {
  isDark: boolean
  colors: ThemeColors
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextType>({
  isDark: true,
  colors: darkColors,
  toggleTheme: () => {},
})

const STORAGE_KEY = 'theme_mode'

async function getSavedMode(): Promise<boolean | null> {
  try {
    const v = Platform.OS === 'web'
      ? localStorage.getItem(STORAGE_KEY)
      : await SecureStore.getItemAsync(STORAGE_KEY)
    if (v === 'dark') return true
    if (v === 'light') return false
  } catch {}
  return null
}

async function saveMode(isDark: boolean) {
  try {
    const v = isDark ? 'dark' : 'light'
    if (Platform.OS === 'web') {
      localStorage.setItem(STORAGE_KEY, v)
    } else {
      await SecureStore.setItemAsync(STORAGE_KEY, v)
    }
  } catch {}
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Start with true (dark) as a consistent SSR/CSR default to avoid hydration mismatch.
  // The actual preference (saved or system) is applied in useEffect after mount.
  const [isDark, setIsDark] = useState(true)
  // tracks whether the user has manually toggled — if so, ignore the async loaded value
  const userToggled = useRef(false)

  useEffect(() => {
    getSavedMode().then(saved => {
      if (!userToggled.current) {
        if (saved !== null) {
          setIsDark(saved)
        } else {
          setIsDark(Appearance.getColorScheme() !== 'light')
        }
      }
    })
  }, [])

  const toggleTheme = useCallback(() => {
    userToggled.current = true
    setIsDark(prev => {
      const next = !prev
      saveMode(next)
      return next
    })
  }, [])

  const value = useMemo(
    () => ({ isDark, colors: isDark ? darkColors : lightColors, toggleTheme }),
    [isDark, toggleTheme]
  )

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  return useContext(ThemeContext)
}
