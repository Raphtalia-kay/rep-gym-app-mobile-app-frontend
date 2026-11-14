import { useState, useCallback, useMemo, useRef } from 'react'
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Dumbbell, LayoutTemplate } from 'lucide-react-native'
import { useRouter, useFocusEffect } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'

function getToday() {
  return new Date().toISOString().split('T')[0]
}

export default function WorkoutScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const today = getToday()
  const [loading, setLoading] = useState(true)
  const [exerciseCount, setExerciseCount] = useState(0)
  const [setCount, setSetCount] = useState(0)
  const [hasWorkout, setHasWorkout] = useState(false)
  const skippedRef = useRef('')

  useFocusEffect(useCallback(() => {
    setLoading(true)
    api.get(`/api/workouts?date=${today}`)
      .then(res => {
        const workouts = res.data ?? []
        if (workouts.length > 0) {
          const names = new Set(workouts.flatMap((w: any) => w.sets?.map((s: any) => s.exerciseName) ?? []))
          const sets = workouts.reduce((acc: number, w: any) =>
            acc + (w.sets?.reduce((a: number, s: any) => a + (s.sets ?? 1), 0) ?? 0), 0)
          setExerciseCount(names.size)
          setSetCount(sets)
          setHasWorkout(true)
          if (skippedRef.current !== today) {
            skippedRef.current = today
            router.navigate('/(tabs)/workout-log')
            return
          }
        } else {
          setHasWorkout(false)
          setExerciseCount(0)
          setSetCount(0)
        }
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [today]))

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Workout</Text>
        <Text style={styles.subtitle}>
          {hasWorkout ? "You've already trained today" : "What are we doing today?"}
        </Text>
      </View>

      {loading ? (
        <ActivityIndicator color={colors.accent} style={{ marginTop: 60 }} />
      ) : (
        <View style={styles.content}>
          <TouchableOpacity
            style={[styles.card, styles.cardPrimary, { borderColor: colors.accent + '55' }]}
            onPress={() => router.navigate('/(tabs)/workout-log')}
            activeOpacity={0.8}
          >
            <View style={[styles.iconBox, { backgroundColor: colors.accent + '33' }]}>
              <Dumbbell size={28} color={colors.accent} />
            </View>
            <View style={styles.cardBody}>
              <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
                {hasWorkout ? 'Continue workout' : 'Start fresh'}
              </Text>
              <Text style={styles.cardSub}>
                {hasWorkout
                  ? `${exerciseCount} exercise${exerciseCount !== 1 ? 's' : ''} · ${setCount} sets logged`
                  : 'Log exercises as you go'}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => router.navigate('/(tabs)/templates')}
            activeOpacity={0.8}
          >
            <View style={[styles.iconBox, { backgroundColor: colors.elevated }]}>
              <LayoutTemplate size={28} color={colors.textSecondary} />
            </View>
            <View style={styles.cardBody}>
              <Text style={styles.cardTitle}>Use a template</Text>
              <Text style={styles.cardSub}>Pick from a ready-made plan</Text>
            </View>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    header: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 32, gap: 4 },
    title: { fontSize: 28, fontWeight: '700', color: c.textPrimary },
    subtitle: { fontSize: 15, color: c.textSecondary },
    content: { paddingHorizontal: 20, gap: 14 },
    card: {
      flexDirection: 'row', alignItems: 'center', gap: 16,
      borderRadius: 18, borderWidth: 1, padding: 20,
    },
    cardPrimary: { backgroundColor: c.accentBg },
    iconBox: {
      width: 56, height: 56, borderRadius: 14,
      alignItems: 'center', justifyContent: 'center',
    },
    cardBody: { flex: 1, gap: 4 },
    cardTitle: { fontSize: 18, fontWeight: '700', color: c.textPrimary },
    cardSub: { fontSize: 13, color: c.textMuted },
  })
}
