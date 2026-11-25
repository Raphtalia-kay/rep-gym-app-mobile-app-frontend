import { useState, useCallback, useEffect, useMemo } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, RefreshControl,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ChevronLeft, ChevronRight, Dumbbell, ClipboardList } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'

type WorkoutSet = {
  id: string
  exerciseName: string
  sets: number
  reps: number
  weight: number
}

type Workout = {
  id: string
  date: string
  sets: WorkoutSet[]
}

type DayGroup = {
  date: string
  dayNum: string
  dayName: string
  monthName: string
  exerciseNames: string[]
  exerciseCount: number
  totalSets: number
}

function parseDateParts(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00')
  return {
    dayNum: d.getDate().toString(),
    dayName: d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
    monthName: d.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
  }
}

function groupByDate(workouts: Workout[]): DayGroup[] {
  const map = new Map<string, Workout[]>()
  for (const w of workouts) {
    const existing = map.get(w.date) ?? []
    existing.push(w)
    map.set(w.date, existing)
  }
  const sorted = [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  return sorted.map(([date, ws]) => {
    const names = [...new Set(ws.flatMap(w => w.sets?.map(s => s.exerciseName) ?? []))]
    const totalSets = ws.reduce((acc, w) =>
      acc + (w.sets?.reduce((a, s) => a + (s.sets ?? 1), 0) ?? 0), 0)
    const { dayNum, dayName, monthName } = parseDateParts(date)
    return { date, dayNum, dayName, monthName, exerciseNames: names, exerciseCount: names.length, totalSets }
  })
}

function isToday(dateStr: string) {
  return dateStr === new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' })
}

export default function HistoryScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const [groups, setGroups] = useState<DayGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await api.get('/api/workouts')
      setGroups(groupByDate(res.data))
    } catch {}
  }, [])

  useEffect(() => {
    setLoading(true)
    load().finally(() => setLoading(false))
  }, [load])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await load()
    setRefreshing(false)
  }, [load])

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.replace('/(tabs)/profile')} hitSlop={8}>
          <ChevronLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.title}>Workout History</Text>
          {!loading && (
            <Text style={styles.headerSub}>{groups.length} session{groups.length !== 1 ? 's' : ''}</Text>
          )}
        </View>
        <View style={{ width: 22 }} />
      </View>

      {loading ? (
        <ActivityIndicator color={colors.accent} style={{ marginTop: 48 }} />
      ) : groups.length === 0 ? (
        <View style={styles.empty}>
          <ClipboardList size={44} color={colors.border} />
          <Text style={styles.emptyTxt}>No workouts yet</Text>
          <Text style={styles.emptyHint}>Add your first workout to see it here</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
        >
          {groups.map(g => {
            const today = isToday(g.date)
            return (
              <TouchableOpacity
                key={g.date}
                style={[styles.card, today && styles.cardToday]}
                activeOpacity={0.75}
                onPress={() => router.push(`/(tabs)/(home)/workout-detail?date=${g.date}`)}
              >
                {/* Date badge */}
                <View style={[styles.dateBadge, today && { backgroundColor: colors.accent + '22' }]}>
                  <Text style={[styles.badgeDayName, today && { color: colors.accent }]}>{g.dayName}</Text>
                  <Text style={[styles.badgeDayNum, today && { color: colors.accent }]}>{g.dayNum}</Text>
                  <Text style={[styles.badgeMonth, today && { color: colors.accent }]}>{g.monthName}</Text>
                </View>

                {/* Content */}
                <View style={styles.cardContent}>
                  {today && <Text style={styles.todayBadge}>Today</Text>}
                  <Text style={styles.exerciseList} numberOfLines={2}>
                    {g.exerciseNames.join(' · ')}
                  </Text>
                  <View style={styles.metaRow}>
                    <Dumbbell size={11} color={colors.textMuted} />
                    <Text style={styles.metaTxt}>
                      {g.exerciseCount} exercise{g.exerciseCount !== 1 ? 's' : ''} · {g.totalSets} sets
                    </Text>
                  </View>
                </View>

                <ChevronRight size={16} color={colors.borderMuted} />
              </TouchableOpacity>
            )
          })}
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
      paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16,
    },
    headerCenter: { alignItems: 'center', gap: 2 },
    title: { fontSize: 17, fontWeight: '700', color: c.textPrimary },
    headerSub: { fontSize: 11, color: c.textMuted },
    scroll: { paddingHorizontal: 20, paddingBottom: 120, gap: 10 },
    card: {
      flexDirection: 'row', alignItems: 'center', gap: 14,
      backgroundColor: c.surface,
      borderRadius: 16, borderWidth: 1, borderColor: c.border,
      paddingVertical: 14, paddingHorizontal: 14,
    },
    cardToday: {
      borderColor: c.accent + '55',
    },
    dateBadge: {
      width: 48, alignItems: 'center', gap: 1,
      backgroundColor: c.elevated, borderRadius: 10, paddingVertical: 8,
    },
    badgeDayName: { fontSize: 9, fontWeight: '600', color: c.textMuted, letterSpacing: 0.5 },
    badgeDayNum: { fontSize: 20, fontWeight: '800', color: c.textPrimary, lineHeight: 24 },
    badgeMonth: { fontSize: 9, fontWeight: '600', color: c.textMuted, letterSpacing: 0.5 },
    cardContent: { flex: 1, gap: 4 },
    todayBadge: {
      fontSize: 10, fontWeight: '700', color: c.accent,
      alignSelf: 'flex-start',
    },
    exerciseList: { fontSize: 13, fontWeight: '500', color: c.textPrimary, lineHeight: 18 },
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    metaTxt: { fontSize: 11, color: c.textMuted },
    empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingTop: 100 },
    emptyTxt: { fontSize: 15, fontWeight: '600', color: c.textMuted },
    emptyHint: { fontSize: 13, color: c.borderMuted, textAlign: 'center' },
  })
}
