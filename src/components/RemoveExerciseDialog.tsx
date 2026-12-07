import { useRef, useState } from 'react'
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import PawLoader from '@/components/PawLoader'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/context/theme'

type Props = {
  name: string
  onClose: () => void
  onRemove: (name: string) => Promise<void>
}

export default function RemoveExerciseDialog({ name, onClose, onRemove }: Props) {
  const { colors } = useTheme()
  const { t } = useTranslation()
  const [removing, setRemoving] = useState(false)
  const [failed, setFailed] = useState(false)
  const inFlight = useRef(false)

  function close() {
    if (!inFlight.current) onClose()
  }

  async function confirm() {
    if (inFlight.current) return
    inFlight.current = true
    setRemoving(true)
    setFailed(false)
    try {
      await onRemove(name)
      onClose()
    } catch {
      inFlight.current = false
      setRemoving(false)
      setFailed(true)
    }
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <View style={[styles.dialog, { backgroundColor: colors.surface, borderColor: colors.border }]} accessibilityViewIsModal>
          <Text style={[styles.title, { color: colors.textPrimary }]}>{t('settings.removeExercise')}</Text>
          <Text style={[styles.name, { color: colors.textPrimary }]}>{name}</Text>
          <Text style={[styles.message, { color: colors.textSecondary }]}>{t('settings.removeExerciseMessage')}</Text>
          {failed && (
            <Text style={[styles.message, { color: colors.error }]} accessibilityLiveRegion="polite">
              {t('settings.failedToRemoveExercise')}
            </Text>
          )}
          <TouchableOpacity
            style={[styles.button, styles.remove]}
            accessibilityRole="button"
            accessibilityLabel={t('common.remove')}
            accessibilityState={{ disabled: removing, busy: removing }}
            disabled={removing}
            onPress={confirm}
          >
            {removing ? <PawLoader color="#fff" label={t('common.removing')} /> : <Text style={styles.removeText}>{t('common.remove')}</Text>}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.button, { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.elevated }]}
            accessibilityRole="button"
            disabled={removing}
            onPress={close}
          >
            <Text style={[styles.cancelText, { color: colors.textPrimary }]}>{t('common.cancel')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  dialog: { width: '100%', maxWidth: 400, padding: 24, gap: 8, borderWidth: 1, borderRadius: 20 },
  title: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  name: { fontSize: 15, fontWeight: '600', textAlign: 'center' },
  message: { fontSize: 14, textAlign: 'center', marginBottom: 4 },
  button: { minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  remove: { backgroundColor: '#B91C1C' },
  removeText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  cancelText: { fontSize: 15, fontWeight: '600' },
})
