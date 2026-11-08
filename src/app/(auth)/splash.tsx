import { useMemo } from 'react'
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { useTheme, ThemeColors } from '@/context/theme'

function AppIcon() {
  return (
    <View style={{ width: 80, height: 80, borderRadius: 20, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3.2 }}>
        <View style={{ width: 10.4, borderRadius: 2.6, backgroundColor: '#65A30D', height: 36 }} />
        <View style={{ width: 10.4, borderRadius: 2.6, backgroundColor: '#84CC16', height: 28 }} />
        <View style={{ width: 10.4, borderRadius: 2.6, backgroundColor: '#A3E635', height: 41.6 }} />
      </View>
    </View>
  )
}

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
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])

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
      <TouchableOpacity style={styles.btn} onPress={() => router.push('/(auth)/onboarding')} activeOpacity={0.9}>
        <Text style={styles.btnTxt}>Get started</Text>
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
    spacerSm: { height: 24 },
    logoSection: { alignItems: 'center', gap: 16 },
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
