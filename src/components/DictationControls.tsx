import { useEffect, useState } from 'react'
import { AccessibilityInfo, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { ChevronDown } from 'lucide-react-native'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/context/theme'
import type { useDictation } from '@/hooks/use-dictation'
import { dictationLanguages } from '@/lib/dictation/types'

type Dictation = ReturnType<typeof useDictation>

const languageNames = {
  'en-US': 'English',
  'th-TH': 'ไทย',
  'zh-CN': '简体中文',
}

export function DictationControls({ dictation, onStart }: {
  dictation: Dictation
  onStart: (accept?: boolean) => void
}) {
  const { t } = useTranslation()
  const { colors } = useTheme()
  const { capture, error, notice, language, level, cancel, finish, selectLanguage, dismissError } = dictation
  const status = capture?.status
  const [picker, setPicker] = useState(false)
  const [reduceMotion, setReduceMotion] = useState(true)
  const errorMessages: Record<string, string> = {
    'language-not-supported': 'languageUnavailable',
    'language-unavailable': 'languageUnavailable',
    'not-allowed': Platform.OS === 'web' ? 'browserPermission' : 'permission',
    'service-not-allowed': Platform.OS === 'web' ? 'browserPermission' : 'unavailable',
    'service-unavailable': 'unavailable',
    'no-speech': 'noSpeech',
    'speech-timeout': 'noSpeech',
    settings: 'permission',
    incomplete: 'incomplete',
    limit: 'limit',
  }
  const messageKey = status ?? (error && (errorMessages[error] ?? 'error'))
  const message = messageKey ? t('coach.dictation.' + messageKey) : undefined


  useEffect(() => {
    let live = true
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (live) setReduceMotion(value) }).catch(() => {})
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion)
    return () => {
      live = false
      listener.remove()
    }
  }, [])

  useEffect(() => {
    if (Platform.OS === 'ios' && message) AccessibilityInfo.announceForAccessibility(message)
  }, [message])

  function action(label: string, onPress: () => void, primary = false) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        style={({ pressed }) => [
          styles.action,
          primary && { backgroundColor: colors.accent },
          pressed && styles.pressed,
        ]}
      >
        <Text style={[styles.actionText, { color: primary ? colors.accentText : colors.textPrimary }]}>{label}</Text>
      </Pressable>
    )
  }

  return (
    <View style={[styles.panel, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
      {notice && (
        <Text style={[styles.message, { color: colors.textSecondary }]}>
          {t('coach.dictation.disclosure')}
        </Text>
      )}
      {error && !notice && (
        <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={[styles.message, { color: colors.textSecondary }]}>
          {message}
        </Text>
      )}
      <View style={styles.toolbar}>
        {status && (
          <View style={styles.status} accessibilityLiveRegion="polite">
            {status === 'listening' && (
              <View importantForAccessibility="no-hide-descendants" accessible={false} style={styles.meter}>
                {[5, 10, 7].map(height => (
                  <View key={height} style={{
                    width: 2, borderRadius: 2, backgroundColor: colors.accent,
                    height: reduceMotion ? height : height + Math.min(1, Math.max(0, level / 10)) * height,
                  }} />
                ))}
              </View>
            )}
            <Text style={[styles.statusText, { color: colors.textPrimary }]}>{message}</Text>
          </View>
        )}
        {(notice || status === 'listening' || (!!error && !status)) && (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: picker }}
            accessibilityLabel={t('coach.dictation.chooseLanguage', { language: languageNames[language] })}
            onPress={() => setPicker(!picker)}
            style={styles.action}
          >
            <Text style={[styles.actionText, { color: colors.textSecondary }]}>{languageNames[language]}</Text>
            <ChevronDown size={14} color={colors.textSecondary} />
          </Pressable>
        )}
        <View style={styles.actions}>
          {notice || status
            ? action(t('coach.cancel'), cancel)
            : action(t('coach.dictation.dismiss'), dismissError)}
          {notice ? action(t('coach.dictation.continue'), () => onStart(true), true)
            : status === 'listening' ? action(t('coach.dictation.done'), finish, true)
              : !notice && !status && error === 'settings' && Platform.OS !== 'web'
                ? action(t('coach.dictation.settings'), () => { void Linking.openSettings().catch(() => {}) }, true)
                : !notice && !status && error !== 'language-not-supported' && error !== 'language-unavailable'
                  ? action(t('coach.retry'), () => onStart(), true)
                  : null}
        </View>
      </View>
      {picker && (notice || status === 'listening' || (!!error && !status)) && (
        <View style={[styles.choices, { borderTopColor: colors.border }]}>
          {dictationLanguages.map(code => (
            <Pressable
              key={code}
              accessibilityRole="button"
              accessibilityState={{ selected: language === code }}
              onPress={() => { selectLanguage(code); setPicker(false) }}
              style={[styles.action, language === code && { backgroundColor: colors.elevated }]}
            >
              <Text style={[styles.actionText, { color: language === code ? colors.accent : colors.textPrimary }]}>
                {languageNames[code]}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  panel: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 4 },
  message: { fontSize: 13, lineHeight: 19, paddingTop: 8 },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', minHeight: 48, columnGap: 6 },
  actions: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 4 },
  action: {
    minHeight: 48, minWidth: 48, paddingHorizontal: 10, borderRadius: 14,
    flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center',
  },
  actionText: { fontSize: 13, fontWeight: '600' },
  pressed: { opacity: 0.7 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusText: { fontSize: 13, fontWeight: '600' },
  meter: { width: 12, height: 22, flexDirection: 'row', alignItems: 'center', gap: 2 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, borderTopWidth: 1, paddingVertical: 2 },
})
