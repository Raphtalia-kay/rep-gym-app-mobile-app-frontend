import { useState, useCallback, useEffect, useMemo } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl,
} from 'react-native'
import PawLoader from '@/components/PawLoader'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ChevronLeft, Pencil, Dumbbell } from 'lucide-react-native'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import i18n, { localeCode } from '@/lib/i18n'

type WorkoutSet = {
  id: string
  exerciseName: string
  setNumber: number
  reps: number
  partialReps: number
  weight: number
  notes: string | null
}

type Workout = {
  id: string
  sets: WorkoutSet[]
}

type ExerciseGroup = {
  name: string
  rows: { id: string; setNum: number; reps: number; weight: number }[]
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString(localeCode(i18n.language), { weekday: 'long', month: 'long', day: 'numeric' })
}

function groupExercises(sets: WorkoutSet[]): ExerciseGroup[] {
  const map = new Map<string, ExerciseGroup>()
  const sorted = [...sets].sort((a, b) => a.setNumber - b.setNumber)
  for (const s of sorted) {
    if (!map.has(s.exerciseName)) {
      map.set(s.exerciseName, { name: s.exerciseName, rows: [] })
    }
    const group = map.get(s.exerciseName)!
    group.rows.push({ id: s.id, setNum: s.setNumber, reps: s.reps, weight: s.weight })
  }
  return [...map.values()]
}

export default function WorkoutDetailScreen() {
  const router = useRouter()
  const { date } = useLocalSearchParams<{ date: string }>()
  const { colors } = useTheme()
  const { t } = useTranslation()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const [loaded, setLoaded] = useState<{ date: string; workouts: Workout[]; error?: boolean } | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await api.get<Workout[]>(`/api/workouts?date=${date}`, { signal })
      return { date, workouts: res.data ?? [] }
    } catch {
      return { date, workouts: [], error: true }
    }
  }, [date])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal).then(result => {
      if (!controller.signal.aborted) setLoaded(result)
    })
    return () => controller.abort()
  }, [load])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    const result = await load()
    setLoaded(previous => previous?.date === result.date ? result : previous)
    setRefreshing(false)
  }, [load])

  const loading = loaded?.date !== date
  const workouts = loading ? undefined : loaded?.workouts
  const sessions = useMemo(() => (workouts ?? []).map(workout => ({
    id: workout.id,
    groups: groupExercises(workout.sets),
  })), [workouts])
  const sets = (workouts ?? []).flatMap(workout => workout.sets)
  const exerciseCount = new Set(sets.map(set => set.exerciseName)).size

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/history')}
          hitSlop={8}
        >
          <ChevronLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title} numberOfLines={1}>{date ? formatDate(date) : t('workout.title')}</Text>
        <TouchableOpacity
          hitSlop={8}
          onPress={() => router.navigate(`/(tabs)/workout?date=${date}`)}
        >
          <Pencil size={18} color={colors.textMuted} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <PawLoader color={colors.accent} style={{ marginTop: 48 }} />
      ) : loaded?.error ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTxt}>{t('common.loadError')}</Text>
          <TouchableOpacity onPress={onRefresh} disabled={refreshing}>
            <Text style={styles.retryTxt}>{t('common.retry')}</Text>
          </TouchableOpacity>
        </View>
      ) : !sessions.length ? (
        <View style={styles.empty}>
          <Dumbbell size={40} color={colors.border} />
          <Text style={styles.emptyTxt}>{t('workoutDetail.noWorkout')}</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
        >
          {/* Summary */}
          <View style={styles.summaryRow}>
            <View style={styles.summaryChip}>
              <Text style={styles.summaryVal}>{exerciseCount}</Text>
              <Text style={styles.summaryLbl}>{t('templates.exercises')}</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryChip}>
              <Text style={styles.summaryVal}>{sets.length}</Text>
              <Text style={styles.summaryLbl}>{t('workoutDetail.totalSets')}</Text>
            </View>
          </View>

          {/* Exercise groups */}
          {sessions.map(({ id, groups }, index) => (
            <View key={id} style={styles.session}>
              {sessions.length > 1 && (
                <Text accessibilityRole="header" style={styles.sessionTitle}>{t('workoutDetail.session', { number: index + 1 })}</Text>
              )}
              {groups.map(group => (
                <View key={group.name} style={styles.exCard}>
                  {/* Exercise name */}
                  <View style={styles.exHeader}>
                    <View style={styles.exIconWrap}>
                      <Dumbbell size={14} color={colors.accent} />
                    </View>
                    <Text style={styles.exName}>{group.name}</Text>
                    <Text style={styles.exSetCount}>{group.rows.length} {t('workout.sets')}</Text>
                  </View>

                  {/* Set rows */}
                  <View style={styles.tableHead}>
                    <Text style={[styles.colLbl, styles.colSet]}>{t('workout.set')}</Text>
                    <Text style={[styles.colLbl, styles.colReps]}>{t('workout.reps')}</Text>
                    <Text style={[styles.colLbl, styles.colWeight]}>{t('workout.weight')}</Text>
                  </View>

                  {group.rows.map(row => (
                    <View key={row.id}>
                      <View style={styles.rowDivider} />
                      <View style={styles.tableRow}>
                        <Text style={[styles.setNum, styles.colSet]}>{row.setNum}</Text>
                        <Text style={[styles.repsVal, styles.colReps]}>{row.reps}</Text>
                        <Text style={[styles.weightVal, styles.colWeight]}>
                          {row.weight > 0 ? `${row.weight} kg` : '—'}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              ))}
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    header: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12,
    },
    title: { flex: 1, fontSize: 16, fontWeight: '700', color: c.textPrimary, textAlign: 'center', marginHorizontal: 8 },
    scroll: { paddingHorizontal: 20, paddingBottom: 120, gap: 14 },
    empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
    emptyTxt: { fontSize: 15, color: c.textMuted, fontWeight: '500' },
    retryTxt: { fontSize: 14, color: c.accent, fontWeight: '600' },
    summaryRow: {
      flexDirection: 'row', backgroundColor: c.surface,
      borderRadius: 14, borderWidth: 1, borderColor: c.border,
      overflow: 'hidden',
    },
    summaryChip: { flex: 1, alignItems: 'center', paddingVertical: 16, gap: 2 },
    summaryDivider: { width: 1, backgroundColor: c.border },
    summaryVal: { fontSize: 24, fontWeight: '700', color: c.textPrimary },
    summaryLbl: { fontSize: 12, color: c.textMuted },
    session: { gap: 10 },
    sessionTitle: { fontSize: 13, fontWeight: '600', color: c.textSecondary },
    exCard: {
      backgroundColor: c.surface, borderRadius: 14,
      borderWidth: 1, borderColor: c.border, overflow: 'hidden',
    },
    exHeader: {
      flexDirection: 'row', alignItems: 'center', gap: 10,
      paddingHorizontal: 14, paddingVertical: 12,
      backgroundColor: c.elevated,
    },
    exIconWrap: {
      width: 28, height: 28, borderRadius: 8,
      backgroundColor: c.accent + '22', alignItems: 'center', justifyContent: 'center',
    },
    exName: { flex: 1, fontSize: 14, fontWeight: '700', color: c.textPrimary },
    exSetCount: { fontSize: 12, color: c.textMuted },
    tableHead: {
      flexDirection: 'row', paddingHorizontal: 14, paddingVertical: 8,
      backgroundColor: c.bg,
    },
    colLbl: { fontSize: 11, fontWeight: '600', color: c.textMuted, textAlign: 'center' },
    colSet: { width: 40, textAlign: 'center' },
    colReps: { flex: 1, textAlign: 'center' },
    colWeight: { width: 80, textAlign: 'center' },
    rowDivider: { height: 1, backgroundColor: c.border, marginHorizontal: 14 },
    tableRow: {
      flexDirection: 'row', alignItems: 'center',
      paddingHorizontal: 14, paddingVertical: 12,
    },
    setNum: { fontSize: 13, color: c.textMuted, fontWeight: '500', textAlign: 'center' },
    repsVal: { fontSize: 15, fontWeight: '700', color: c.textPrimary, textAlign: 'center' },
    weightVal: { fontSize: 14, color: c.textMuted, textAlign: 'center' },
  })
}
