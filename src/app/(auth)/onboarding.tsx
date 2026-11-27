import { useState, useMemo, useEffect, useRef } from 'react'
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import Animated, {
  useSharedValue, useAnimatedStyle,
  withSpring, withTiming,
} from 'react-native-reanimated'
import GymCat, { GymCatPose } from '@/components/DumbbellCharacter'

const SLIDES: { pose: GymCatPose; titleKey: string; subtitleKey: string; bodyKey: string }[] = [
  { pose: 'workout', titleKey: 'onboarding.slide1Title', subtitleKey: 'onboarding.slide1Sub', bodyKey: 'onboarding.slide1Body' },
  { pose: 'protein', titleKey: 'onboarding.slide2Title', subtitleKey: 'onboarding.slide2Sub', bodyKey: 'onboarding.slide2Body' },
  { pose: 'steps',   titleKey: 'onboarding.slide3Title', subtitleKey: 'onboarding.slide3Sub', bodyKey: 'onboarding.slide3Body' },
]

export default function OnboardingScreen() {
  const [step, setStep] = useState(0)
  const router = useRouter()
  const { colors, isDark } = useTheme()
  const { t } = useTranslation()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const slide = SLIDES[step]
  const isFirstRender = useRef(true)

  const slideOpacity = useSharedValue(1)
  const slideX = useSharedValue(0)
  const iconScale = useSharedValue(1)

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }

    // Fade out current slide
    slideOpacity.value = withTiming(0, { duration: 160 }, (finished) => {
      'worklet'
      if (finished) {
        // Reset to entry position (slightly right), then spring to center
        slideX.value = 60
        iconScale.value = 0.65
        slideOpacity.value = withTiming(1, { duration: 280 })
        slideX.value = withSpring(0, { damping: 18, stiffness: 200 })
        iconScale.value = withSpring(1, { damping: 8, stiffness: 250 })
      }
    })
  }, [step])

  const slideStyle = useAnimatedStyle(() => ({
    opacity: slideOpacity.value,
    transform: [{ translateX: slideX.value }],
  }))

  const iconAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: iconScale.value }],
  }))

  function advance() {
    if (step < SLIDES.length - 1) {
      setStep(step + 1)
    } else {
      router.replace('/(auth)/get-started')
    }
  }

  function finish() {
    router.replace('/(auth)/get-started')
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.spacer} />

      <Animated.View style={[{ alignItems: 'center', width: '100%' }, slideStyle]}>
        <Animated.View style={iconAnimStyle}>
          <GymCat size={150} pose={slide.pose} isDark={isDark} />
        </Animated.View>
        <View style={{ height: 20 }} />
        <View style={styles.textGroup}>
          <Text style={styles.title}>{t(slide.titleKey)}</Text>
          <Text style={styles.subtitle}>{t(slide.subtitleKey)}</Text>
        </View>
        <View style={{ height: 16 }} />
        <Text style={styles.body}>{t(slide.bodyKey)}</Text>
      </Animated.View>

      <View style={styles.spacer} />

      {/* Dots */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        {[0, 1, 2].map(i => (
          <View
            key={i}
            style={[
              { height: 8, borderRadius: 4 },
              i === step
                ? { width: 24, backgroundColor: colors.accent }
                : { width: 8, backgroundColor: colors.border },
            ]}
          />
        ))}
      </View>

      <View style={{ height: 20 }} />
      <TouchableOpacity style={styles.btn} onPress={advance} activeOpacity={0.9}>
        <Text style={styles.btnTxt}>{t('onboarding.next')}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.skipBtn} onPress={finish} activeOpacity={0.7}>
        <Text style={styles.skipTxt}>{t('onboarding.skip')}</Text>
      </TouchableOpacity>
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
    iconCircle: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
    textGroup: { alignItems: 'center', gap: 8 },
    title: { fontSize: 26, fontWeight: '700', color: c.textPrimary },
    subtitle: { fontSize: 15, fontWeight: '500', color: c.textSecondary },
    body: { fontSize: 14, color: c.textMuted, textAlign: 'center', width: 300, lineHeight: 20 },
    btn: {
      width: '100%', backgroundColor: c.textPrimary,
      borderRadius: 14, paddingVertical: 16, alignItems: 'center',
    },
    btnTxt: { fontSize: 16, fontWeight: '600', color: c.bg },
    skipBtn: { paddingTop: 12, alignItems: 'center' },
    skipTxt: { fontSize: 14, fontWeight: '500', color: c.textMuted },
  })
}
