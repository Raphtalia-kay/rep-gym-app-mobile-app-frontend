import { View, Text, StyleSheet, TouchableOpacity } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'

function AppIcon() {
  return (
    <View style={icon.wrap}>
      <View style={icon.bars}>
        <View style={[icon.bar, { backgroundColor: '#65A30D', height: 36 }]} />
        <View style={[icon.bar, { backgroundColor: '#84CC16', height: 28 }]} />
        <View style={[icon.bar, { backgroundColor: '#A3E635', height: 41.6 }]} />
      </View>
    </View>
  )
}

const icon = StyleSheet.create({
  wrap: {
    width: 80, height: 80, borderRadius: 20,
    backgroundColor: '#1C1C1E',
    alignItems: 'center', justifyContent: 'center',
  },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3.2 },
  bar: { width: 10.4, borderRadius: 2.6 },
})

function Dots({ active }: { active: number }) {
  return (
    <View style={dots.row}>
      {[0, 1, 2, 3].map(i => (
        <View
          key={i}
          style={[
            dots.dot,
            i === active ? dots.dotActive : dots.dotInactive,
          ]}
        />
      ))}
    </View>
  )
}

const dots = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  dot: { height: 8, borderRadius: 4 },
  dotActive: { width: 24, backgroundColor: '#A3E635' },
  dotInactive: { width: 8, backgroundColor: '#3A3A3E' },
})

export default function SplashScreen() {
  const router = useRouter()

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.spacer} />

      <View style={styles.logoSection}>
        <AppIcon />
        <Text style={styles.rep}>REP</Text>
        <Text style={styles.tagline}>Three things. Every day.</Text>
      </View>

      <View style={styles.spacerSm} />
      <Text style={styles.body}>
        Track your workouts, protein intake, and daily steps — all in one place.
      </Text>

      <View style={styles.spacer} />

      <Dots active={0} />
      <View style={{ height: 20 }} />
      <TouchableOpacity
        style={styles.btn}
        onPress={() => router.push('/(auth)/onboarding')}
        activeOpacity={0.9}
      >
        <Text style={styles.btnTxt}>Get started</Text>
      </TouchableOpacity>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1, backgroundColor: '#0C0C0E',
    paddingHorizontal: 32, paddingBottom: 40,
    alignItems: 'center',
  },
  spacer: { flex: 1 },
  spacerSm: { height: 24 },

  logoSection: { alignItems: 'center', gap: 16 },
  rep: { fontSize: 40, fontWeight: '800', color: '#FAFAF9' },
  tagline: { fontSize: 16, fontWeight: '500', color: '#94949C' },
  body: {
    fontSize: 14, color: '#5C5C66', textAlign: 'center',
    width: 300, lineHeight: 20,
  },

  btn: {
    width: '100%', backgroundColor: '#FAFAF9',
    borderRadius: 14, paddingVertical: 16,
    alignItems: 'center',
  },
  btnTxt: { fontSize: 16, fontWeight: '600', color: '#0C0C0E' },
})
