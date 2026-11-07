import { useState, useCallback, useEffect } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, RefreshControl,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ChevronRight, ClipboardList } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { api } from '@/lib/api'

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
  dateLabel: string
  exerciseNames: string
  exerciseCount: number
  totalSets: number
}

function formatDayLabel(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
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
    return {
      date,
      dateLabel: formatDayLabel(date),
      exerciseNames: names.join(', '),
      exerciseCount: names.length,
      totalSets,
    }
  })
}

export default function HistoryScreen() {
  const router = useRouter()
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
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#A3E635" />}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>History</Text>
          <Text style={styles.subtitle}>Every session you've logged</Text>
        </View>

        {loading ? (
          <ActivityIndicator color="#A3E635" style={{ marginTop: 48 }} />
        ) : groups.length === 0 ? (
          <View style={styles.empty}>
            <ClipboardList size={40} color="#2A2A2E" />
            <Text style={styles.emptyTxt}>No workouts yet</Text>
            <Text style={styles.emptyHint}>Log your first workout to see it here</Text>
          </View>
        ) : (
          <View style={styles.card}>
            {groups.map((g, idx) => (
              <View key={g.date}>
                {idx > 0 && (
                  <View style={styles.dividerWrap}>
                    <View style={styles.divider} />
                  </View>
                )}
                <TouchableOpacity
                  style={styles.row}
                  activeOpacity={0.7}
                  onPress={() => router.push(`/(tabs)/(home)/workout?date=${g.date}`)}
                >
                  <View style={styles.rowLeft}>
                    <Text style={styles.rowDate}>{g.dateLabel}</Text>
                    <Text style={styles.rowExercises} numberOfLines={2}>{g.exerciseNames}</Text>
                    <Text style={styles.rowMeta}>
                      {g.exerciseCount} exercise{g.exerciseCount !== 1 ? 's' : ''} · {g.totalSets} sets
                    </Text>
                  </View>
                  <ChevronRight size={16} color="#5C5C66" />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0C0C0E' },
  scroll: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 120, gap: 16 },

  header: { gap: 2, paddingBottom: 4 },
  title: { fontSize: 22, fontWeight: '700', color: '#FAFAF9' },
  subtitle: { fontSize: 12, color: '#94949C' },

  card: {
    backgroundColor: '#161618',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2A2E',
    overflow: 'hidden',
  },
  dividerWrap: { paddingHorizontal: 16 },
  divider: { height: 1, backgroundColor: '#2A2A2E' },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 16,
    paddingRight: 12,
    paddingVertical: 14,
  },
  rowLeft: { flex: 1, gap: 3, marginRight: 8 },
  rowDate: { fontSize: 14, fontWeight: '600', color: '#FAFAF9' },
  rowExercises: { fontSize: 11, color: '#5C5C66', lineHeight: 15 },
  rowMeta: { fontSize: 11, fontWeight: '500', color: '#94949C' },

  empty: { alignItems: 'center', paddingTop: 72, gap: 10 },
  emptyTxt: { fontSize: 15, fontWeight: '600', color: '#5C5C66' },
  emptyHint: { fontSize: 13, color: '#3A3A3E', textAlign: 'center' },
})
