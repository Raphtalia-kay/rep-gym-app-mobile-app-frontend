import { Platform } from 'react-native'

/**
 * Focus an input from code (e.g. after a sheet opens).
 * Skipped on web: iOS Safari focuses the box without opening the keyboard,
 * and then a tap can't open it either — the input looks stuck.
 */
export function autoFocus(ref: { current: { focus: () => void } | null }) {
  if (Platform.OS === 'web') return
  ref.current?.focus()
}
