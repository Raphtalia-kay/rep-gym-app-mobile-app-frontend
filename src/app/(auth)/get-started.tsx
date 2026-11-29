import { useMemo, useEffect, useState } from 'react'
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import * as SecureStore from 'expo-secure-store'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import i18n from '@/lib/i18n'
import { saveLanguage, Language } from '@/lib/i18n'
import Animated, {
  useSharedValue, useAnimatedStyle,
  withSpring, withTiming, withDelay,
} from 'react-native-reanimated'
import GymCat from '@/components/DumbbellCharacter'

async function markOnboardingSeen() {
  try {
    if (Platform.OS === 'web') {
      localStorage.setItem('onboarding_seen', '1')
    } else {
      await SecureStore.setItemAsync('onboarding_seen', '1')
    }
  } catch {}
}

function RepLogo({ colors }: { colors: ThemeColors }) {
  return (
    <View style={{ alignItems: 'center', gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
        <View style={{ width: 12, borderRadius: 3, backgroundColor: '#7A4D1D', height: 30 }} />
        <View style={{ width: 12, borderRadius: 3, backgroundColor: '#C8893E', height: 22 }} />
        <View style={{ width: 12, borderRadius: 3, backgroundColor: '#E4C26A', height: 36 }} />
      </View>
      <Text style={{ fontSize: 44, fontWeight: '800', color: colors.textPrimary, letterSpacing: 3 }}>REP</Text>
    </View>
  )
}

const LANGUAGES: { code: Language; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'th', label: 'TH' },
  { code: 'zh', label: '中' },
]

export default function GetStartedScreen() {
  const router = useRouter()
  const { colors, isDark } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const { t } = useTranslation()
  const [currentLang, setCurrentLang] = useState<Language>(i18n.language as Language)

  const catOpacity = useSharedValue(0)
  const catScale = useSharedValue(0.8)
  const contentOpacity = useSharedValue(0)
  const contentY = useSharedValue(16)
  const btnOpacity = useSharedValue(0)
  const btnY = useSharedValue(24)

  useEffect(() => {
    markOnboardingSeen()
    catOpacity.value = withTiming(1, { duration: 400 })
    catScale.value = withSpring(1, { damping: 10, stiffness: 120 })
    contentOpacity.value = withDelay(300, withTiming(1, { duration: 400 }))
    contentY.value = withDelay(300, withSpring(0, { damping: 20, stiffness: 150 }))
    btnOpacity.value = withDelay(600, withTiming(1, { duration: 400 }))
    btnY.value = withDelay(600, withSpring(0, { damping: 20, stiffness: 150 }))
  }, [])

  const catStyle = useAnimatedStyle(() => ({
    opacity: catOpacity.value,
    transform: [{ scale: catScale.value }],
  }))

  const contentStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [{ translateY: contentY.value }],
  }))

  const btnStyle = useAnimatedStyle(() => ({
    opacity: btnOpacity.value,
    transform: [{ translateY: btnY.value }],
  }))

  async function handleLangChange(lang: Language) {
    setCurrentLang(lang)
    await i18n.changeLanguage(lang)
    await saveLanguage(lang)
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Language selector */}
      <View style={styles.langRow}>
        {LANGUAGES.map(l => (
          <TouchableOpacity
            key={l.code}
            style={[styles.langPill, currentLang === l.code && styles.langPillActive]}
            onPress={() => handleLangChange(l.code)}
            activeOpacity={0.7}
          >
            <Text style={[styles.langTxt, currentLang === l.code && styles.langTxtActive]}>{l.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.spacer} />

      <Animated.View style={[{ alignItems: 'center' }, catStyle]}>
        <GymCat size={170} pose="default" isDark={isDark} />
        <Animated.View style={[{ alignItems: 'center' }, contentStyle]}>
          <RepLogo colors={colors} />
        </Animated.View>
        <View style={{ height: 20 }} />
        <Animated.View style={[{ alignItems: 'center', gap: 8 }, contentStyle]}>
          <Text style={styles.tagline}>{t('getStarted.tagline')}</Text>
          <Text style={styles.body}>{t('getStarted.body')}</Text>
        </Animated.View>
      </Animated.View>

      <View style={styles.spacer} />

      <Animated.View style={[{ width: '100%', gap: 12 }, btnStyle]}>
        <TouchableOpacity
          style={styles.btn}
          onPress={() => router.replace('/(auth)/sign-up')}
          activeOpacity={0.9}
        >
          <Text style={styles.btnTxt}>{t('getStarted.cta')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.btnSecondary}
          onPress={() => router.replace('/(auth)/sign-in')}
          activeOpacity={0.8}
        >
          <Text style={styles.btnSecondaryTxt}>{t('getStarted.alreadyHaveAccount')}</Text>
        </TouchableOpacity>
      </Animated.View>
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1, backgroundColor: c.bg,
      paddingHorizontal: 32, paddingBottom: 40,
      alignItems: 'center',
    },
    spacer: { flex: 1 },
    langRow: {
      flexDirection: 'row', gap: 8, alignSelf: 'flex-end', paddingTop: 8,
    },
    langPill: {
      paddingHorizontal: 12, paddingVertical: 5,
      borderRadius: 20, borderWidth: 1, borderColor: c.borderMuted,
      backgroundColor: c.elevated,
    },
    langPillActive: {
      backgroundColor: c.accent + '18', borderColor: c.accent + '55',
    },
    langTxt: { fontSize: 12, fontWeight: '600', color: c.textMuted },
    langTxtActive: { color: c.accent },
    tagline: { fontSize: 16, fontWeight: '600', color: c.textSecondary },
    body: { fontSize: 14, color: c.textMuted, textAlign: 'center', lineHeight: 20, maxWidth: 280 },
    btn: {
      width: '100%', backgroundColor: c.accent,
      borderRadius: 14, paddingVertical: 16, alignItems: 'center',
    },
    btnTxt: { fontSize: 16, fontWeight: '700', color: c.accentText },
    btnSecondary: {
      width: '100%', borderRadius: 14, paddingVertical: 15, alignItems: 'center',
      borderWidth: 1, borderColor: c.border,
    },
    btnSecondaryTxt: { fontSize: 16, fontWeight: '500', color: c.textSecondary },
  })
}
