import { useEffect, useState, useCallback, useMemo } from 'react'
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import Svg, { Circle } from 'react-native-svg'
import { Dumbbell, Check, Beef, Footprints, Plus } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useAuth } from '@/context/auth'

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

function getToday() {
  return new Date().toISOString().split('T')[0]
}

function formatDate() {
  return new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
}

function formatSteps(n: number) {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return `${n}`
}

function ProgressRing({ progress, size, color, children }: {
  progress: number; size: number; color: string; children: React.ReactNode
}) {
  const sw = 7
  const r = (size - sw) / 2
  const circ = 2 * Math.PI * r
  const offset = circ - Math.min(1, Math.max(0, progress)) * circ

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="#2A2A2E" strokeWidth={sw} fill="none" />
        <Circle
          cx={size / 2} cy={size / 2} r={r}
          stroke={color} strokeWidth={sw} fill="none"
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  )
}

function ProgressBar({ progress, color }: { progress: number; color: string }) {
  return (
    <View style={bar.track}>
      <View style={[bar.fill, { width: `${Math.min(100, progress * 100)}%` as any, backgroundColor: color }]} />
    </View>
  )
}

const bar = StyleSheet.create({
  track: { height: 4, backgroundColor: '#2A2A2E', borderRadius: 2, width: '100%', overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2 },
})

export default function HomeScreen() {
  const { user } = useAuth()
  const router = useRouter()
  const today = getToday()

  const [steps, setSteps] = useState({ count: 0 })
  const [protein, setProtein] = useState({ total: 0 })
  const [workouts, setWorkouts] = useState<any[]>([])
  const [targets, setTargets] = useState({ proteinGoal: 120, stepsGoal: 10000 })
  const [refreshing, setRefreshing] = useState(false)
  const [greeting, setGreeting] = useState('')
  const [dateLabel, setDateLabel] = useState('')

  useEffect(() => {
    setGreeting(getGreeting())
    setDateLabel(formatDate())
  }, [])

  const load = useCallback(async () => {
    try {
      const [stepsRes, proteinRes, workoutsRes, profileRes] = await Promise.all([
        api.get(`/api/steps/${today}`),
        api.get(`/api/protein/${today}`),
        api.get(`/api/workouts?date=${today}`),
        api.get('/api/profile'),
      ])
      setSteps(stepsRes.data)
      setProtein(proteinRes.data)
      setWorkouts(workoutsRes.data)
      if (profileRes.data.targets) setTargets(profileRes.data.targets)
    } catch {}
  }, [today])

  useEffect(() => { load() }, [load])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await load()
    setRefreshing(false)
  }, [load])

  const workoutDone = workouts.length > 0
  const proteinProgress = protein.total / targets.proteinGoal
  const stepsProgress = steps.count / targets.stepsGoal
  const proteinPct = Math.round(proteinProgress * 100)
  const stepsPct = Math.round(stepsProgress * 100)

  const exerciseCount = useMemo(() => {
    const names = new Set(workouts.flatMap((w: any) => w.sets?.map((s: any) => s.exerciseName) ?? []))
    return names.size
  }, [workouts])

  const totalSets = useMemo(() => {
    return workouts.reduce((acc: number, w: any) =>
      acc + (w.sets?.reduce((a: number, s: any) => a + (s.sets ?? 1), 0) ?? 0), 0)
  }, [workouts])

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#A3E635" />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.date}>{dateLabel}</Text>
          <Text style={styles.greeting}>{greeting}</Text>
        </View>

        {/* Progress Rings */}
        <View style={styles.ringsCard}>
          {/* Workout Ring */}
          <View style={styles.ringItem}>
            <ProgressRing progress={workoutDone ? 1 : 0} size={72} color="#A3E635">
              {workoutDone
                ? <View style={styles.checkBadge}><Check size={14} color="#000" strokeWidth={3} /></View>
                : <Dumbbell size={20} color="#5C5C66" />
              }
            </ProgressRing>
            <Text style={styles.ringLabel}>Workout</Text>
          </View>

          {/* Protein Ring */}
          <View style={styles.ringItem}>
            <ProgressRing progress={proteinProgress} size={72} color="#FBBF24">
              <Text style={styles.ringValue}>{protein.total}g</Text>
            </ProgressRing>
            <Text style={styles.ringLabel}>Protein</Text>
          </View>

          {/* Steps Ring */}
          <View style={styles.ringItem}>
            <ProgressRing progress={stepsProgress} size={72} color="#A1A1AA">
              <Text style={styles.ringValue}>{formatSteps(steps.count)}</Text>
            </ProgressRing>
            <Text style={styles.ringLabel}>Steps</Text>
          </View>
        </View>

        {/* Stats Card */}
        <View style={styles.card}>
          {/* Workout Row */}
          <View style={[styles.statRow, { paddingVertical: 14 }]}>
            <View style={styles.statLeft}>
              <Dumbbell size={18} color="#A3E635" />
              <View>
                <Text style={styles.statTitle}>Workout</Text>
                <Text style={styles.statSub}>
                  {workoutDone ? `${exerciseCount} exercises · ${totalSets} sets` : 'No workout today'}
                </Text>
              </View>
            </View>
            {workoutDone && (
              <View style={styles.checkBadge}>
                <Check size={12} color="#000" strokeWidth={3} />
              </View>
            )}
          </View>

          <View style={styles.divider} />

          {/* Protein Row */}
          <TouchableOpacity style={styles.statRowCol} onPress={() => router.push('/(tabs)/protein')}>
            <View style={styles.statRow}>
              <View style={styles.statLeft}>
                <Beef size={18} color="#FBBF24" />
                <View>
                  <Text style={styles.statTitle}>Protein</Text>
                  <Text style={styles.statSub}>{protein.total} of {targets.proteinGoal}g</Text>
                </View>
              </View>
              <Text style={[styles.pct, { color: '#FBBF24' }]}>{proteinPct}%</Text>
            </View>
            <ProgressBar progress={proteinProgress} color="#FBBF24" />
          </TouchableOpacity>

          <View style={styles.divider} />

          {/* Steps Row */}
          <TouchableOpacity style={styles.statRowCol} onPress={() => router.push('/(tabs)/steps')}>
            <View style={styles.statRow}>
              <View style={styles.statLeft}>
                <Footprints size={18} color="#A1A1AA" />
                <View>
                  <Text style={styles.statTitle}>Steps</Text>
                  <Text style={styles.statSub}>{steps.count.toLocaleString()} of {targets.stepsGoal.toLocaleString()}</Text>
                </View>
              </View>
              <Text style={[styles.pct, { color: '#94949C' }]}>{stepsPct}%</Text>
            </View>
            <ProgressBar progress={stepsProgress} color="#A1A1AA" />
          </TouchableOpacity>
        </View>

        {/* Quick Actions */}
        <View style={styles.actions}>
          <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/(tabs)/(home)/workout')}>
            <Plus size={16} color="#FAFAF9" />
            <Text style={styles.actionText}>Log workout</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/(tabs)/protein?quick=1')}>
            <Plus size={16} color="#FAFAF9" />
            <Text style={styles.actionText}>Quick +30g</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0C0C0E' },
  scroll: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 120, gap: 20 },
  header: { gap: 4 },
  date: { fontSize: 13, color: '#94949C' },
  greeting: { fontSize: 28, fontWeight: '700', color: '#FAFAF9' },
  ringsCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#161618',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2A2A2E',
    padding: 20,
  },
  ringItem: { alignItems: 'center', gap: 8, flex: 1 },
  ringLabel: { fontSize: 12, color: '#94949C' },
  ringValue: { fontSize: 16, fontWeight: '700', color: '#FAFAF9' },
  checkBadge: {
    backgroundColor: '#A3E635',
    borderRadius: 11,
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: '#161618',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2A2E',
    paddingHorizontal: 16,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statRowCol: {
    paddingVertical: 14,
    gap: 10,
  },
  statLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statTitle: { fontSize: 14, fontWeight: '600', color: '#FAFAF9' },
  statSub: { fontSize: 12, color: '#94949C', marginTop: 2 },
  pct: { fontSize: 14, fontWeight: '600' },
  divider: { height: 1, backgroundColor: '#2A2A2E' },
  actions: { flexDirection: 'row', gap: 12 },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#161618',
    borderRadius: 10,
    padding: 13,
    borderWidth: 1,
    borderColor: '#2A2A2E',
  },
  actionText: { color: '#FAFAF9', fontWeight: '500', fontSize: 13 },
})
