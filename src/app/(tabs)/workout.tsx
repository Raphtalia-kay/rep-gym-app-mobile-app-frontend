import { useState, useCallback, useMemo } from 'react'
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Dumbbell, LayoutTemplate, ChevronRight } from 'lucide-react-native'
import { useRouter, useFocusEffect } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import { WORKOUT_TEMPLATES } from '@/data/templates'

function getToday() {
  return new Date().toISOString().split('T')[0]
}

export default function WorkoutScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const today = getToday()
  const [exerciseCount, setExerciseCount] = useState(0)
  const [setCount, setSetCount] = useState(0)
  const [hasWorkout, setHasWorkout] = useState(false)
  const [loading, setLoading] = useState(true)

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
        } else {
          setHasWorkout(false)
          setExerciseCount(0)
          setSetCount(0)
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [today]))

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Workout</Text>
      </View>

      <View style={styles.content}>
        <Text style={styles.sectionLabel}>TODAY</Text>
        <TouchableOpacity
          style={styles.card}
          onPress={() => router.navigate('/(tabs)/workout-log')}
          activeOpacity={0.75}
        >
          <View style={[styles.iconBox, { backgroundColor: colors.accentBg }]}>
            <Dumbbell size={22} color={colors.accent} />
          </View>
          <View style={styles.cardBody}>
            <Text style={styles.cardTitle}>Log workout</Text>
            {loading ? (
              <ActivityIndicator size="small" color={colors.textMuted} style={{ alignSelf: 'flex-start', marginTop: 2 }} />
            ) : hasWorkout ? (
              <Text style={styles.cardSub}>
                {exerciseCount} exercise{exerciseCount !== 1 ? 's' : ''} · {setCount} sets logged
              </Text>
            ) : (
              <Text style={styles.cardSub}>No workout logged yet today</Text>
            )}
          </View>
          <ChevronRight size={16} color={colors.textMuted} />
        </TouchableOpacity>

        <Text style={[styles.sectionLabel, { marginTop: 24 }]}>QUICK START</Text>
        <TouchableOpacity
          style={styles.card}
          onPress={() => router.navigate('/(tabs)/templates')}
          activeOpacity={0.75}
        >
          <View style={[styles.iconBox, { backgroundColor: colors.elevated }]}>
            <LayoutTemplate size={22} color={colors.textSecondary} />
          </View>
          <View style={styles.cardBody}>
            <Text style={styles.cardTitle}>Templates</Text>
            <Text style={styles.cardSub}>{WORKOUT_TEMPLATES.length} plans ready to use</Text>
          </View>
          <ChevronRight size={16} color={colors.textMuted} />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    header: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20 },
    title: { fontSize: 28, fontWeight: '700', color: c.textPrimary },
    content: { paddingHorizontal: 20, gap: 8 },
    sectionLabel: {
      fontSize: 11, fontWeight: '700', color: c.textMuted,
      letterSpacing: 1.2, marginBottom: 8,
    },
    card: {
      flexDirection: 'row', alignItems: 'center', gap: 14,
      backgroundColor: c.surface, borderRadius: 16,
      borderWidth: 1, borderColor: c.border,
      padding: 16,
    },
    iconBox: {
      width: 48, height: 48, borderRadius: 12,
      alignItems: 'center', justifyContent: 'center',
    },
    cardBody: { flex: 1, gap: 3 },
    cardTitle: { fontSize: 16, fontWeight: '700', color: c.textPrimary },
    cardSub: { fontSize: 13, color: c.textMuted },
  })
}
