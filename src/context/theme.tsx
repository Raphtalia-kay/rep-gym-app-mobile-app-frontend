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
  bg: '#0A0A0A',
  surface: '#111111',
  elevated: '#1A1A1A',
  border: '#222222',
  borderMuted: '#2E2E2E',
  textPrimary: '#FAFAF9',
  textSecondary: '#94949C',
  textMuted: '#85858F', // 5.4:1 on bg (was #5C5C66, 3.0:1)
  accent: '#C8893E',   // Cat Amber (body fur)
  accentBg: '#1A0E00',
  accentText: '#0A0A0A', // dark text on amber: 6.7:1 (white was 3.0:1)
  warning: '#E4C26A',  // Cat Cream (belly)
  warningBg: '#1E1500',
  error: '#EF4444',
  neutral: '#A1A1AA',
  btnPrimary: '#C8893E', // Cat Amber
  btnPrimaryText: '#0A0A0A',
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
  accent: '#94601F',   // Deep Cat Amber: 5.1:1 on light bg, white text on it 5.3:1 (WCAG AA)
  accentBg: '#FDF4E8', // Cat Cream tint
  accentText: '#FFFFFF',
  warning: '#B8832A',
  warningBg: '#FDF4E8',
  error: '#DC2626',
  neutral: '#71717A',
  btnPrimary: '#94601F', // Deep Cat Amber (AA contrast with white text)
  btnPrimaryText: '#FFFFFF',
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
  } catch (e) { console.error(e) }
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
  } catch (e) { console.error(e) }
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
