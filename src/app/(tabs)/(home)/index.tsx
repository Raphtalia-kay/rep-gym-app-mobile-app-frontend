import { useState, useCallback, useMemo, useEffect, useRef } from 'react'
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import Svg, { Circle } from 'react-native-svg'
import { Dumbbell, Check, Beef, Footprints, Plus, Flame, Droplets } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useAuth } from '@/context/auth'
import { useTheme, ThemeColors, darkColors, lightColors } from '@/context/theme'
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withSequence } from 'react-native-reanimated'
import GymCat, { GymCatPose } from '@/components/DumbbellCharacter'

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

function ProgressRing({ progress, size, color, trackColor, children }: {
  progress: number; size: number; color: string; trackColor: string; children: React.ReactNode
}) {
  const sw = 8
  const r = (size - sw) / 2
  const circ = 2 * Math.PI * r
  const offset = circ - Math.min(1, Math.max(0, progress)) * circ
  const filled = progress > 0

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', pointerEvents: 'none' } as any}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {filled && (
            <Circle cx={size / 2} cy={size / 2} r={r - sw / 2} fill={color} opacity={0.1} />
          )}
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={trackColor} strokeWidth={sw} fill="none" />
          <Circle
            cx={size / 2} cy={size / 2} r={r}
            stroke={color} strokeWidth={sw} fill="none"
            strokeDasharray={`${circ} ${circ}`}
            strokeDashoffset={offset}
            strokeLinecap="round"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </Svg>
      </View>
      {children}
    </View>
  )
}

function ProgressBar({ progress, color, trackColor }: { progress: number; color: string; trackColor: string }) {
  return (
    <View style={{ height: 6, backgroundColor: trackColor, borderRadius: 3, width: '100%', overflow: 'hidden' }}>
      <View style={{ height: 6, borderRadius: 3, width: `${Math.min(100, progress * 100)}%` as any, backgroundColor: color }} />
    </View>
  )
}

export default function HomeScreen() {
  const { user } = useAuth()
  const router = useRouter()
  const { colors, isDark } = useTheme()
  const styles = isDark ? darkStyles : lightStyles
  const today = getToday()

  const [steps, setSteps] = useState({ count: 0 })
  const [protein, setProtein] = useState({ total: 0 })
  const [calories, setCalories] = useState({ total: 0 })
  const [water, setWater] = useState({ total: 0 })
  const [workouts, setWorkouts] = useState<any[]>([])
  const [targets, setTargets] = useState({ proteinGoal: 120, stepsGoal: 10000, caloriesGoal: 2000, waterGoal: 2000 })
  const [refreshing, setRefreshing] = useState(false)
  const [greeting] = useState(getGreeting())
  const [dateLabel] = useState(formatDate())

  const load = useCallback(async () => {
    try {
      const [stepsRes, proteinRes, workoutsRes, profileRes, calRes, waterRes] = await Promise.all([
        api.get(`/api/steps/${today}`),
        api.get(`/api/protein/${today}`),
        api.get(`/api/workouts?date=${today}`),
        api.get('/api/profile'),
        api.get(`/api/calories/${today}`),
        api.get(`/api/water/${today}`),
      ])
      setSteps(stepsRes.data)
      setProtein(proteinRes.data)
      setWorkouts(workoutsRes.data)
      setCalories(calRes.data)
      setWater(waterRes.data)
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
  const caloriesProgress = calories.total / targets.caloriesGoal
  const waterProgress = water.total / targets.waterGoal
  const proteinPct = Math.round(proteinProgress * 100)
  const stepsPct = Math.round(stepsProgress * 100)
  const caloriesPct = Math.round(caloriesProgress * 100)
  const waterPct = Math.round(waterProgress * 100)

  // Cat pose reacts to daily progress
  const catPose = useMemo((): GymCatPose => {
    if (workoutDone) return 'workout'
    if (stepsProgress >= 1) return 'steps'
    if (proteinProgress >= 1) return 'protein'
    return 'default'
  }, [workoutDone, stepsProgress, proteinProgress])

  const catScale = useSharedValue(1)
  const prevPose = useRef<GymCatPose>('default')

  useEffect(() => {
    if (prevPose.current !== catPose) {
      prevPose.current = catPose
      catScale.value = withSequence(
        withSpring(1.25, { damping: 5, stiffness: 300 }),
        withSpring(1, { damping: 10, stiffness: 200 }),
      )
    }
  }, [catPose])

  const catAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: catScale.value }],
  }))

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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.date}>{dateLabel}</Text>
            <Text style={styles.greeting}>{greeting}</Text>
          </View>
          <Animated.View style={catAnimStyle}>
            <GymCat size={88} pose={catPose} isDark={isDark} />
          </Animated.View>
        </View>

        <View style={styles.ringsCard}>
          <TouchableOpacity style={styles.ringItem} onPress={() => router.push('/(tabs)/(home)/workout')} activeOpacity={0.7}>
            <ProgressRing progress={workoutDone ? 1 : 0} size={72} color={colors.accent} trackColor={colors.border}>
              {workoutDone
                ? <View style={styles.checkBadge}><Check size={14} color="#000" strokeWidth={3} /></View>
                : <Dumbbell size={20} color={colors.textMuted} />
              }
            </ProgressRing>
            <Text style={styles.ringLabel}>Workout</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.ringItem} onPress={() => router.navigate('/(tabs)/protein')} activeOpacity={0.7}>
            <ProgressRing progress={proteinProgress} size={72} color={colors.warning} trackColor={colors.border}>
              <Text style={styles.ringValue}>{protein.total}g</Text>
            </ProgressRing>
            <Text style={styles.ringLabel}>Protein</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.ringItem} onPress={() => router.navigate('/(tabs)/steps')} activeOpacity={0.7}>
            <ProgressRing progress={stepsProgress} size={72} color={colors.neutral} trackColor={colors.border}>
              <Text style={styles.ringValue}>{formatSteps(steps.count)}</Text>
            </ProgressRing>
            <Text style={styles.ringLabel}>Steps</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <View style={[styles.statRow, { paddingVertical: 14 }]}>
            <View style={styles.statLeft}>
              <Dumbbell size={18} color={colors.accent} />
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

          <TouchableOpacity style={styles.statRowCol} onPress={() => router.navigate('/(tabs)/protein')}>
            <View style={styles.statRow}>
              <View style={styles.statLeft}>
                <Beef size={18} color={colors.warning} />
                <View>
                  <Text style={styles.statTitle}>Protein</Text>
                  <Text style={styles.statSub}>{protein.total} of {targets.proteinGoal}g</Text>
                </View>
              </View>
              <Text style={[styles.pct, { color: colors.warning }]}>{proteinPct}%</Text>
            </View>
            <ProgressBar progress={proteinProgress} color={colors.warning} trackColor={colors.border} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.statRowCol} onPress={() => router.navigate('/(tabs)/steps')}>
            <View style={styles.statRow}>
              <View style={styles.statLeft}>
                <Footprints size={18} color={colors.neutral} />
                <View>
                  <Text style={styles.statTitle}>Steps</Text>
                  <Text style={styles.statSub}>{steps.count.toLocaleString()} of {targets.stepsGoal.toLocaleString()}</Text>
                </View>
              </View>
              <Text style={[styles.pct, { color: colors.textSecondary }]}>{stepsPct}%</Text>
            </View>
            <ProgressBar progress={stepsProgress} color={colors.neutral} trackColor={colors.border} />
          </TouchableOpacity>
        </View>

        {/* Calories + Water card */}
        <View style={styles.card}>
          <TouchableOpacity style={styles.statRowCol} onPress={() => router.navigate('/(tabs)/calories')}>
            <View style={styles.statRow}>
              <View style={styles.statLeft}>
                <Flame size={18} color="#F97316" />
                <View>
                  <Text style={styles.statTitle}>Calories</Text>
                  <Text style={styles.statSub}>{calories.total.toLocaleString()} of {targets.caloriesGoal.toLocaleString()} kcal</Text>
                </View>
              </View>
              <Text style={[styles.pct, { color: '#F97316' }]}>{caloriesPct}%</Text>
            </View>
            <ProgressBar progress={caloriesProgress} color="#F97316" trackColor={colors.border} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.statRowCol} onPress={() => router.navigate('/(tabs)/water')}>
            <View style={styles.statRow}>
              <View style={styles.statLeft}>
                <Droplets size={18} color="#60A5FA" />
                <View>
                  <Text style={styles.statTitle}>Water</Text>
                  <Text style={styles.statSub}>{water.total} of {targets.waterGoal} ml</Text>
                </View>
              </View>
              <Text style={[styles.pct, { color: '#60A5FA' }]}>{waterPct}%</Text>
            </View>
            <ProgressBar progress={waterProgress} color="#60A5FA" trackColor={colors.border} />
          </TouchableOpacity>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/(tabs)/(home)/workout')}>
            <Plus size={16} color={colors.textPrimary} />
            <Text style={styles.actionText}>Log workout</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={() => router.navigate('/(tabs)/protein?quick=1')}>
            <Plus size={16} color={colors.textPrimary} />
            <Text style={styles.actionText}>Quick +30g</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    scroll: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 120, gap: 20 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    headerText: { gap: 4, flex: 1 },
    date: { fontSize: 13, color: c.textSecondary },
    greeting: { fontSize: 28, fontWeight: '700', color: c.textPrimary },
    ringsCard: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      backgroundColor: c.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.border,
      padding: 20,
    },
    ringItem: { alignItems: 'center', gap: 8, flex: 1 },
    ringLabel: { fontSize: 12, color: c.textSecondary },
    ringValue: { fontSize: 16, fontWeight: '700', color: c.textPrimary },
    checkBadge: {
      backgroundColor: c.accent,
      borderRadius: 11,
      width: 22,
      height: 22,
      alignItems: 'center',
      justifyContent: 'center',
    },
    card: {
      backgroundColor: c.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.border,
      paddingHorizontal: 16,
    },
    statRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    statRowCol: { paddingVertical: 14, gap: 10 },
    statLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    statTitle: { fontSize: 14, fontWeight: '600', color: c.textPrimary },
    statSub: { fontSize: 12, color: c.textSecondary, marginTop: 2 },
    pct: { fontSize: 14, fontWeight: '600' },
    divider: { height: 1, backgroundColor: c.border },
    actions: { flexDirection: 'row', gap: 12 },
    actionBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: c.surface,
      borderRadius: 10,
      padding: 13,
      borderWidth: 1,
      borderColor: c.border,
    },
    actionText: { color: c.textPrimary, fontWeight: '500', fontSize: 13 },
  })
}

const darkStyles = makeStyles(darkColors)
const lightStyles = makeStyles(lightColors)
