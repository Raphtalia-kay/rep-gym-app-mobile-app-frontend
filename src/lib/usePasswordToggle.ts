import { useCallback, useState } from 'react'
import { Platform } from 'react-native'

function keepInputFocus(e: Event) { e.preventDefault() }

/**
 * Show/hide state for a password field's eye button.
 *
 * Tapping the eye must not take focus from the field: that closes the
 * keyboard and fires the field's onBlur validation while the user is still
 * typing. On web, a mousedown moves focus before any press handler runs, so
 * cancel its default. On native, the screens' ScrollViews use
 * keyboardShouldPersistTaps="handled", so the field keeps focus.
 */
export function usePasswordToggle() {
  const [visible, setVisible] = useState(false)

  const ref = useCallback((node: unknown) => {
    if (Platform.OS === 'web' && node instanceof HTMLElement) {
      node.addEventListener('mousedown', keepInputFocus)
    }
  }, [])

  return {
    visible,
    buttonProps: { ref, onPress: () => setVisible(v => !v) },
  }
}
