import { createElement } from 'react'
import { View, Text, Modal, TouchableOpacity, TouchableWithoutFeedback, Platform } from 'react-native'
import DateTimePicker from '@react-native-community/datetimepicker'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/context/theme'

/** 'YYYY-MM-DD' → local Date */
function toDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
/** local Date → 'YYYY-MM-DD' */
function toStr(d: Date): string {
  return d.toLocaleDateString('en-CA')
}

/**
 * Pick a single date. Works on iOS (inline calendar), Android (system dialog)
 * and web (browser's native date input).
 */
export default function DatePickerModal({
  visible, value, min, max, onPick, onClose, showToday = false,
}: {
  visible: boolean
  value: string            // YYYY-MM-DD
  min?: string
  max?: string
  onPick: (date: string) => void
  onClose: () => void
  showToday?: boolean
}) {
  const { colors, isDark } = useTheme()
  const { t } = useTranslation()
  if (!visible) return null

  const pick = (s: string) => {
    if ((min && s < min) || (max && s > max)) return
    onPick(s)
    onClose()
  }

  // Android: system dialog, no wrapper needed
  if (Platform.OS === 'android') {
    return (
      <DateTimePicker
        value={toDate(value)}
        mode="date"
        display="calendar"
        minimumDate={min ? toDate(min) : undefined}
        maximumDate={max ? toDate(max) : undefined}
        onChange={(e, d) => { onClose(); if (e.type === 'set' && d) pick(toStr(d)) }}
      />
    )
  }

  const picker = Platform.OS === 'web'
    ? createElement('input', {
        type: 'date',
        defaultValue: value,
        min, max,
        autoFocus: false,
        onChange: (e: any) => { if (e.target.value) pick(e.target.value) },
        style: {
          width: '100%', boxSizing: 'border-box', padding: 14, fontSize: 18,
          borderRadius: 12, border: `1px solid ${colors.border}`,
          backgroundColor: colors.elevated, color: colors.textPrimary,
          colorScheme: isDark ? 'dark' : 'light', fontWeight: 600,
          fontFamily: '-apple-system, BlinkMacSystemFont, system-ui, sans-serif',
        },
      })
    : (
      <DateTimePicker
        value={toDate(value)}
        mode="date"
        display="inline"
        minimumDate={min ? toDate(min) : undefined}
        maximumDate={max ? toDate(max) : undefined}
        accentColor={colors.accent}
        themeVariant={isDark ? 'dark' : 'light'}
        onChange={(_, d) => { if (d) pick(toStr(d)) }}
      />
    )

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 }}>
          <TouchableWithoutFeedback>
            <View style={{ backgroundColor: colors.surface, borderRadius: 20, padding: 16, gap: 8 }}>
              {picker}
              <View style={{ flexDirection: 'row', justifyContent: showToday ? 'space-between' : 'flex-end' }}>
                {showToday && (
                  <TouchableOpacity onPress={() => pick(toStr(new Date()))} style={{ paddingVertical: 10, paddingHorizontal: 8 }}>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: colors.accent }}>{t('common.today')}</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={onClose} style={{ paddingVertical: 10, paddingHorizontal: 8 }}>
                  <Text style={{ fontSize: 15, fontWeight: '600', color: colors.textMuted }}>{t('common.cancel')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  )
}
