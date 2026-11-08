import { useState, useMemo } from 'react'
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Dumbbell, Beef, Footprints } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import * as SecureStore from 'expo-secure-store'
import { useTheme, ThemeColors } from '@/context/theme'

async function markOnboardingSeen() {
  if (Platform.OS === 'web') {
    localStorage.setItem('onboarding_seen', '1')
  } else {
    await SecureStore.setItemAsync('onboarding_seen', '1')
  }
}

const SLIDES = [
  {
    iconBg: '#1A2E0A',
    icon: <Dumbbell size={36} color="#A3E635" />,
    title: 'Log your workouts',
    subtitle: 'Track every set, rep, and weight',
    body: 'Add exercises manually or paste your notes — our AI parses them instantly.',
    btn: 'Next',
  },
  {
    iconBg: '#2E2200',
    icon: <Beef size={36} color="#FBBF24" />,
    title: 'Track your protein',
    subtitle: 'Hit your daily target',
    body: 'Quick-add common amounts or log custom meals. See your progress in real time.',
    btn: 'Next',
  },
  {
    iconBg: '#1E1E21',
    icon: <Footprints size={36} color="#A1A1AA" />,
    title: 'Count your steps',
    subtitle: 'Stay active every day',
    body: 'Automatic step tracking from your phone. See morning, afternoon, and evening breakdown.',
    btn: "Let's go",
  },
]

export default function OnboardingScreen() {
  const [step, setStep] = useState(0)
  const router = useRouter()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const slide = SLIDES[step]

  async function advance() {
    if (step < SLIDES.length - 1) {
      setStep(step + 1)
    } else {
      await markOnboardingSeen()
      router.replace('/(auth)/sign-in')
    }
  }

  async function finish() {
    await markOnboardingSeen()
    router.replace('/(auth)/sign-in')
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.spacer} />
      <View style={[styles.iconCircle, { backgroundColor: slide.iconBg }]}>
        {slide.icon}
      </View>
      <View style={{ height: 28 }} />
      <View style={styles.textGroup}>
        <Text style={styles.title}>{slide.title}</Text>
        <Text style={styles.subtitle}>{slide.subtitle}</Text>
      </View>
      <View style={{ height: 16 }} />
      <Text style={styles.body}>{slide.body}</Text>
      <View style={styles.spacer} />

      {/* Dots */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border }} />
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
        <Text style={styles.btnTxt}>{slide.btn}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.skipBtn} onPress={finish} activeOpacity={0.7}>
        <Text style={styles.skipTxt}>Skip</Text>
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
