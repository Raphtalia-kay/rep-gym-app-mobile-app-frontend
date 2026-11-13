import { useMemo, useEffect, useState } from 'react'
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { useTheme, ThemeColors } from '@/context/theme'
import Animated, {
  useSharedValue, useAnimatedStyle,
  withSpring, withTiming, withDelay, withRepeat, withSequence,
} from 'react-native-reanimated'
import Svg, { Circle, Path } from 'react-native-svg'
import GymCat, { GymCatPose } from '@/components/DumbbellCharacter'

const POSE_CYCLE: GymCatPose[] = ['default', 'workout', 'protein', 'steps']

// ── Sparkle star shape ────────────────────────────────────────────────────────
function Sparkle({ size = 16, color = '#A3E635' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Path
        d="M8 0 L9.2 6.8 L16 8 L9.2 9.2 L8 16 L6.8 9.2 L0 8 L6.8 6.8 Z"
        fill={color}
      />
    </Svg>
  )
}

// ── Mini dumbbell ─────────────────────────────────────────────────────────────
function MiniDumbbell({ color = '#A3E635' }: { color?: string }) {
  return (
    <Svg width={22} height={10} viewBox="0 0 22 10">
      <Circle cx="5" cy="5" r="5" fill={color} />
      <Path d="M5 3.5 L17 3.5 L17 6.5 L5 6.5 Z" fill={color} />
      <Circle cx="17" cy="5" r="5" fill={color} />
    </Svg>
  )
}

// ── Single floating particle ──────────────────────────────────────────────────
function FloatParticle({
  x, y, delay, amplitude = 10, duration = 2400, opacity = 1, children,
}: {
  x: number; y: number; delay: number; amplitude?: number; duration?: number; opacity?: number; children: React.ReactNode
}) {
  const translateY = useSharedValue(0)
  const alpha = useSharedValue(0)

  useEffect(() => {
    alpha.value = withDelay(delay + 600, withTiming(opacity, { duration: 600 }))
    translateY.value = withDelay(delay + 600,
      withRepeat(
        withSequence(
          withTiming(-amplitude, { duration }),
          withTiming(0, { duration }),
        ),
        -1, false,
      )
    )
  }, [])

  const style = useAnimatedStyle(() => ({
    position: 'absolute',
    left: x,
    top: y,
    opacity: alpha.value,
    transform: [{ translateY: translateY.value }],
  }))

  return <Animated.View style={style}>{children}</Animated.View>
}

// ── Dots indicator ────────────────────────────────────────────────────────────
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

// ── Main screen ───────────────────────────────────────────────────────────────
export default function SplashScreen() {
  const router = useRouter()
  const { colors, isDark } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])

  const [poseIndex, setPoseIndex] = useState(0)
  const poseScale = useSharedValue(1)

  const charOpacity = useSharedValue(0)
  const charScale = useSharedValue(0.7)
  const textOpacity = useSharedValue(0)
  const textY = useSharedValue(20)
  const btnOpacity = useSharedValue(0)
  const btnY = useSharedValue(32)

  useEffect(() => {
    charOpacity.value = withTiming(1, { duration: 400 })
    charScale.value = withSpring(1, { damping: 10, stiffness: 120 })
    textOpacity.value = withDelay(500, withTiming(1, { duration: 500 }))
    textY.value = withDelay(500, withSpring(0, { damping: 20, stiffness: 150 }))
    btnOpacity.value = withDelay(800, withTiming(1, { duration: 400 }))
    btnY.value = withDelay(800, withSpring(0, { damping: 20, stiffness: 150 }))

    // Start cycling poses after entrance finishes
    const timer = setInterval(() => {
      setPoseIndex(i => (i + 1) % POSE_CYCLE.length)
      poseScale.value = withSequence(
        withSpring(1.18, { damping: 4, stiffness: 320 }),
        withSpring(1, { damping: 12, stiffness: 200 }),
      )
    }, 2800)

    return () => clearInterval(timer)
  }, [])

  const charStyle = useAnimatedStyle(() => ({
    opacity: charOpacity.value,
    transform: [
      { scale: charScale.value * poseScale.value },
    ],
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

      {/* ── Hero: cat + floating particles ── */}
      <View style={styles.catStage}>
        {/* Left column */}
        <FloatParticle x={18} y={22} delay={0} amplitude={9} duration={2400}>
          <Svg width={14} height={14} viewBox="0 0 14 14">
            <Circle cx="7" cy="7" r="7" fill="#A3E635" />
          </Svg>
        </FloatParticle>
        <FloatParticle x={28} y={110} delay={700} amplitude={7} duration={2800}>
          <Svg width={9} height={9} viewBox="0 0 9 9">
            <Circle cx="4.5" cy="4.5" r="4.5" fill="#A3E635" opacity="0.6" />
          </Svg>
        </FloatParticle>
        <FloatParticle x={40} y={195} delay={300} amplitude={11} duration={2600}>
          <Sparkle size={14} color="#FBBF24" />
        </FloatParticle>

        {/* Top center */}
        <FloatParticle x={155} y={4} delay={500} amplitude={6} duration={2200}>
          <Svg width={10} height={10} viewBox="0 0 10 10">
            <Circle cx="5" cy="5" r="5" fill="#FB923C" />
          </Svg>
        </FloatParticle>

        {/* Right column */}
        <FloatParticle x={270} y={18} delay={200} amplitude={10} duration={2500}>
          <Sparkle size={16} color="#FBBF24" />
        </FloatParticle>
        <FloatParticle x={285} y={95} delay={900} amplitude={8} duration={3000}>
          <Svg width={11} height={11} viewBox="0 0 11 11">
            <Circle cx="5.5" cy="5.5" r="5.5" fill="#60A5FA" />
          </Svg>
        </FloatParticle>
        <FloatParticle x={260} y={185} delay={450} amplitude={9} duration={2700}>
          <MiniDumbbell color={isDark ? '#A3E635' : '#65A30D'} />
        </FloatParticle>

        {/* Bottom center */}
        <FloatParticle x={130} y={230} delay={650} amplitude={7} duration={2300}>
          <Sparkle size={12} color="#A3E635" />
        </FloatParticle>

        {/* Cat centered */}
        <View style={styles.catCenter}>
          <Animated.View style={charStyle}>
            <GymCat size={140} pose={POSE_CYCLE[poseIndex]} isDark={isDark} />
          </Animated.View>
        </View>
      </View>

      {/* ── Text ── */}
      <Animated.View style={[{ alignItems: 'center', gap: 10 }, textStyle]}>
        <Text style={styles.rep}>REP</Text>
        <Text style={styles.tagline}>Three things. Every day.</Text>
      </Animated.View>

      <View style={styles.spacerSm} />
      <Animated.Text style={[styles.body, textStyle]}>
        Track your workouts, protein intake, and daily steps — all in one place.
      </Animated.Text>

      <View style={styles.spacer} />

      {/* ── Buttons ── */}
      <Animated.View style={[{ width: '100%', alignItems: 'center', gap: 16 }, btnStyle]}>
        <Dots active={0} />
        <TouchableOpacity
          style={styles.btn}
          onPress={() => router.push('/(auth)/onboarding')}
          activeOpacity={0.9}
        >
          <Text style={styles.btnTxt}>Get started</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.btnSecondary}
          onPress={() => router.replace('/(auth)/sign-in')}
          activeOpacity={0.8}
        >
          <Text style={styles.btnSecondaryTxt}>I already have an account</Text>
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
    spacerSm: { height: 16 },
    catStage: {
      width: '100%',
      height: 260,
      position: 'relative',
    },
    catCenter: {
      position: 'absolute',
      left: 0, right: 0, top: 0, bottom: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rep: { fontSize: 40, fontWeight: '800', color: c.textPrimary },
    tagline: { fontSize: 16, fontWeight: '500', color: c.textSecondary },
    body: { fontSize: 14, color: c.textMuted, textAlign: 'center', width: 300, lineHeight: 20 },
    btn: {
      width: '100%', backgroundColor: c.textPrimary,
      borderRadius: 14, paddingVertical: 16, alignItems: 'center',
    },
    btnTxt: { fontSize: 16, fontWeight: '600', color: c.bg },
    btnSecondary: {
      width: '100%',
      borderRadius: 14, paddingVertical: 15, alignItems: 'center',
      borderWidth: 1, borderColor: c.border,
    },
    btnSecondaryTxt: { fontSize: 16, fontWeight: '500', color: c.textSecondary },
  })
}
