import { useState, useCallback, useMemo, useEffect, useRef } from 'react'
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Dumbbell, Check, Beef, Footprints, Plus, Flame, Droplets } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { api } from '@/lib/api'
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

function ProgressBar({ progress, color, trackColor }: { progress: number; color: string; trackColor: string }) {
  return (
    <View style={{ height: 5, backgroundColor: trackColor, borderRadius: 3, width: '100%', overflow: 'hidden' }}>
      <View style={{ height: 5, borderRadius: 3, width: `${Math.min(100, progress * 100)}%` as any, backgroundColor: color }} />
    </View>
  )
}

export default function HomeScreen() {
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
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.date}>{dateLabel}</Text>
            <Text style={styles.greeting}>{greeting}</Text>
          </View>
          <Animated.View style={catAnimStyle}>
            <GymCat size={80} pose={catPose} isDark={isDark} />
          </Animated.View>
        </View>

        {/* ── ACTIVITY ── */}
        <Text style={styles.sectionLabel}>ACTIVITY</Text>
        <View style={styles.card}>
          {/* Workout row */}
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push('/(tabs)/(home)/workout')}
            activeOpacity={0.7}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: colors.accentBg }]}>
                <Dumbbell size={16} color={colors.accent} />
              </View>
              <View>
                <Text style={styles.rowTitle}>Workout</Text>
                <Text style={styles.rowSub}>
                  {workoutDone ? `${exerciseCount} exercises · ${totalSets} sets` : 'Tap to log workout'}
                </Text>
              </View>
            </View>
            {workoutDone
              ? <View style={styles.checkBadge}><Check size={12} color="#000" strokeWidth={3} /></View>
              : <Plus size={18} color={colors.textMuted} />
            }
          </TouchableOpacity>

          <View style={styles.divider} />

          {/* Steps row */}
          <TouchableOpacity
            style={styles.rowWithBar}
            onPress={() => router.navigate('/(tabs)/steps')}
            activeOpacity={0.7}
          >
            <View style={styles.rowTop}>
              <View style={styles.rowLeft}>
                <View style={[styles.iconBox, { backgroundColor: colors.elevated }]}>
                  <Footprints size={16} color={colors.neutral} />
                </View>
                <View>
                  <Text style={styles.rowTitle}>Steps</Text>
                  <Text style={styles.rowSub}>{steps.count.toLocaleString()} of {targets.stepsGoal.toLocaleString()}</Text>
                </View>
              </View>
              <Text style={[styles.pct, { color: colors.neutral }]}>{Math.round(stepsProgress * 100)}%</Text>
            </View>
            <ProgressBar progress={stepsProgress} color={colors.neutral} trackColor={colors.border} />
          </TouchableOpacity>
        </View>

        {/* ── NUTRITION ── */}
        <Text style={styles.sectionLabel}>NUTRITION</Text>
        <View style={styles.card}>
          {/* Protein */}
          <TouchableOpacity
            style={styles.rowWithBar}
            onPress={() => router.navigate('/(tabs)/protein')}
            activeOpacity={0.7}
          >
            <View style={styles.rowTop}>
              <View style={styles.rowLeft}>
                <View style={[styles.iconBox, { backgroundColor: colors.warningBg }]}>
                  <Beef size={16} color={colors.warning} />
                </View>
                <View>
                  <Text style={styles.rowTitle}>Protein</Text>
                  <Text style={styles.rowSub}>{protein.total}g of {targets.proteinGoal}g</Text>
                </View>
              </View>
              <Text style={[styles.pct, { color: colors.warning }]}>{Math.round(proteinProgress * 100)}%</Text>
            </View>
            <ProgressBar progress={proteinProgress} color={colors.warning} trackColor={colors.border} />
          </TouchableOpacity>

          <View style={styles.divider} />

          {/* Calories */}
          <TouchableOpacity
            style={styles.rowWithBar}
            onPress={() => router.navigate('/(tabs)/calories')}
            activeOpacity={0.7}
          >
            <View style={styles.rowTop}>
              <View style={styles.rowLeft}>
                <View style={[styles.iconBox, { backgroundColor: '#431407' }]}>
                  <Flame size={16} color="#F97316" />
                </View>
                <View>
                  <Text style={styles.rowTitle}>Calories</Text>
                  <Text style={styles.rowSub}>{calories.total.toLocaleString()} of {targets.caloriesGoal.toLocaleString()} kcal</Text>
                </View>
              </View>
              <Text style={[styles.pct, { color: '#F97316' }]}>{Math.round(caloriesProgress * 100)}%</Text>
            </View>
            <ProgressBar progress={caloriesProgress} color="#F97316" trackColor={colors.border} />
          </TouchableOpacity>

          <View style={styles.divider} />

          {/* Water */}
          <TouchableOpacity
            style={styles.rowWithBar}
            onPress={() => router.navigate('/(tabs)/water')}
            activeOpacity={0.7}
          >
            <View style={styles.rowTop}>
              <View style={styles.rowLeft}>
                <View style={[styles.iconBox, { backgroundColor: '#172554' }]}>
                  <Droplets size={16} color="#60A5FA" />
                </View>
                <View>
                  <Text style={styles.rowTitle}>Water</Text>
                  <Text style={styles.rowSub}>{water.total} of {targets.waterGoal} ml</Text>
                </View>
              </View>
              <Text style={[styles.pct, { color: '#60A5FA' }]}>{Math.round(waterProgress * 100)}%</Text>
            </View>
            <ProgressBar progress={waterProgress} color="#60A5FA" trackColor={colors.border} />
          </TouchableOpacity>
        </View>

        {/* Quick actions */}
        <View style={styles.actions}>
          <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/(tabs)/(home)/workout')} activeOpacity={0.8}>
            <Plus size={16} color={colors.textPrimary} />
            <Text style={styles.actionText}>Log workout</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={() => router.navigate('/(tabs)/protein?quick=1')} activeOpacity={0.8}>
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
    scroll: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 120, gap: 12 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
    headerText: { gap: 4, flex: 1 },
    date: { fontSize: 13, color: c.textSecondary },
    greeting: { fontSize: 26, fontWeight: '700', color: c.textPrimary },
    sectionLabel: {
      fontSize: 11, fontWeight: '700', color: c.textMuted,
      letterSpacing: 1.2, marginTop: 8, marginBottom: 4,
    },
    card: {
      backgroundColor: c.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.border,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 16, paddingVertical: 14,
    },
    rowWithBar: { paddingHorizontal: 16, paddingVertical: 14, gap: 10 },
    rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    iconBox: {
      width: 36, height: 36, borderRadius: 10,
      alignItems: 'center', justifyContent: 'center',
    },
    rowTitle: { fontSize: 14, fontWeight: '600', color: c.textPrimary },
    rowSub: { fontSize: 12, color: c.textSecondary, marginTop: 2 },
    pct: { fontSize: 13, fontWeight: '700' },
    checkBadge: {
      backgroundColor: c.accent, borderRadius: 11,
      width: 24, height: 24, alignItems: 'center', justifyContent: 'center',
    },
    divider: { height: 1, backgroundColor: c.border, marginHorizontal: 16 },
    actions: { flexDirection: 'row', gap: 12, marginTop: 4 },
    actionBtn: {
      flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      gap: 6, backgroundColor: c.surface, borderRadius: 12,
      padding: 14, borderWidth: 1, borderColor: c.border,
    },
    actionText: { color: c.textPrimary, fontWeight: '500', fontSize: 13 },
  })
}

const darkStyles = makeStyles(darkColors)
const lightStyles = makeStyles(lightColors)
