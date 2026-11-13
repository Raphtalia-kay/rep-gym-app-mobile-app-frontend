import { useMemo, useEffect } from 'react'
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { useTheme, ThemeColors } from '@/context/theme'
import Animated, {
  useSharedValue, useAnimatedStyle,
  withSpring, withTiming, withDelay,
} from 'react-native-reanimated'
import GymCat from '@/components/DumbbellCharacter'

function Dots({ active }: { active: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
      {[0, 1, 2, 3].map(i => (
        <View
          key={i}
          style={[
            { height: 8, borderRadius: 4 },
            i === active
              ? { width: 24, backgroundColor: '#A3E635' }
              : { width: 8, backgroundColor: '#3A3A3E' },
          ]}
        />
      ))}
    </View>
  )
}

export default function SplashScreen() {
  const router = useRouter()
  const { colors, isDark } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])

  const charOpacity = useSharedValue(0)
  const charScale = useSharedValue(0.7)
  const textOpacity = useSharedValue(0)
  const textY = useSharedValue(20)
  const btnOpacity = useSharedValue(0)
  const btnY = useSharedValue(32)

  useEffect(() => {
    // Character pops in first
    charOpacity.value = withTiming(1, { duration: 400 })
    charScale.value = withSpring(1, { damping: 10, stiffness: 120 })
    // Text fades up after
    textOpacity.value = withDelay(500, withTiming(1, { duration: 500 }))
    textY.value = withDelay(500, withSpring(0, { damping: 20, stiffness: 150 }))
    // Button last
    btnOpacity.value = withDelay(800, withTiming(1, { duration: 400 }))
    btnY.value = withDelay(800, withSpring(0, { damping: 20, stiffness: 150 }))
  }, [])

  const charStyle = useAnimatedStyle(() => ({
    opacity: charOpacity.value,
    transform: [{ scale: charScale.value }],
  }))

  const textStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
    transform: [{ translateY: textY.value }],
  }))

  const btnStyle = useAnimatedStyle(() => ({
    opacity: btnOpacity.value,
    transform: [{ translateY: btnY.value }],
  }))

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.spacer} />

      <View style={styles.heroSection}>
        <Animated.View style={charStyle}>
          <GymCat size={140} isDark={isDark} />
        </Animated.View>
        <Animated.View style={[{ alignItems: 'center', gap: 10 }, textStyle]}>
          <Text style={styles.rep}>REP</Text>
          <Text style={styles.tagline}>Three things. Every day.</Text>
        </Animated.View>
      </View>

      <View style={styles.spacerSm} />
      <Animated.Text style={[styles.body, textStyle]}>
        Track your workouts, protein intake, and daily steps — all in one place.
      </Animated.Text>

      <View style={styles.spacer} />
      <Animated.View style={[{ width: '100%', alignItems: 'center', gap: 20 }, btnStyle]}>
        <Dots active={0} />
        <TouchableOpacity style={styles.btn} onPress={() => router.push('/(auth)/onboarding')} activeOpacity={0.9}>
          <Text style={styles.btnTxt}>Get started</Text>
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
    spacerSm: { height: 20 },
    heroSection: { alignItems: 'center', gap: 24 },
    rep: { fontSize: 40, fontWeight: '800', color: c.textPrimary },
    tagline: { fontSize: 16, fontWeight: '500', color: c.textSecondary },
    body: { fontSize: 14, color: c.textMuted, textAlign: 'center', width: 300, lineHeight: 20 },
    btn: {
      width: '100%', backgroundColor: c.textPrimary,
      borderRadius: 14, paddingVertical: 16, alignItems: 'center',
    },
    btnTxt: { fontSize: 16, fontWeight: '600', color: c.bg },
  })
}
