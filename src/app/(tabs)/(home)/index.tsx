import { useState, useCallback, useMemo, useEffect, useRef, type ComponentRef } from 'react'
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Dumbbell, Check, Beef, Footprints, Plus, Flame, Droplets, TrendingUp } from 'lucide-react-native'

import { useRouter, useFocusEffect, useIsFocused } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors, darkColors, lightColors } from '@/context/theme'
import { trackerColors } from '@/lib/trackerColors'
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withSequence } from 'react-native-reanimated'
import GymCat, { GymCatPose } from '@/components/DumbbellCharacter'
import TabHeader from '@/components/TabHeader'
import PawLoader from '@/components/PawLoader'
import HomeWalkthrough from '@/components/HomeWalkthrough'
import { useHomeWalkthrough } from '@/hooks/use-home-walkthrough'
import { useAuth } from '@/context/auth'
import { useDailyTargets } from '@/context/daily-targets'
import { useTranslation } from 'react-i18next'
import i18n, { localeCode } from '@/lib/i18n'

function getGreetingKey() {
  const h = new Date().getHours()
  if (h < 12) return 'home.greetingMorning'
  if (h < 18) return 'home.greetingAfternoon'
  return 'home.greetingEvening'
}

function getToday() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' })
}

function formatDate() {
  return new Date().toLocaleDateString(localeCode(i18n.language), { timeZone: 'Asia/Bangkok', weekday: 'long', month: 'short', day: 'numeric' })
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
  const tc = trackerColors(isDark)
  const { t } = useTranslation()
  const today = getToday()
  const { user } = useAuth()
  const walkthrough = useHomeWalkthrough(user?.emailVerified === false ? undefined : user?.id)
  const isFocused = useIsFocused()
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const scrollOffset = useRef(0)
  const workoutTarget = useRef<ComponentRef<typeof TouchableOpacity>>(null)
  const mealTarget = useRef<ComponentRef<typeof TouchableOpacity>>(null)
  const stepsTarget = useRef<ComponentRef<typeof TouchableOpacity>>(null)
  const walkthroughTargets = { workout: workoutTarget, meal: mealTarget, steps: stepsTarget }
  const repositionGuideTarget = useCallback((delta: number) => {
    const nextOffset = Math.max(0, scrollOffset.current + delta)
    if (!scrollRef.current || Math.abs(nextOffset - scrollOffset.current) < 1) return false
    scrollRef.current.scrollTo({ y: nextOffset, animated: false })
    return true
  }, [])

  const [steps, setSteps] = useState({ count: 0 })
  const [protein, setProtein] = useState({ total: 0 })
  const [calories, setCalories] = useState({ total: 0 })
  const [water, setWater] = useState({ total: 0 })
  const [workouts, setWorkouts] = useState<any[]>([])
  const { targets, refreshTargets } = useDailyTargets()
  const [consistency, setConsistency] = useState<{ sessionsThisWeek: number; avgPerWeek: number; daysSinceLast: number | null } | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [summaryDate, setSummaryDate] = useState<string | null>(null)
  const summaryReady = summaryDate === today
  const greeting = t(getGreetingKey())
  const [dateLabel] = useState(formatDate())

  const load = useCallback(async () => {
    setLoadError(false)
    try {
      const [summaryRes, statsRes] = await Promise.all([
        api.get(`/api/summary/${today}`),
        api.get('/api/workouts/stats'),
      ])
      const d = summaryRes.data
      setSteps(d.steps)
      setProtein({ total: d.proteinTotal })
      setCalories({ total: d.caloriesTotal })
      setWater({ total: d.waterTotal })
      setWorkouts(d.workouts)
      setConsistency(statsRes.data)
      setSummaryDate(today)
    } catch { setLoadError(true) }
  }, [today])

  useFocusEffect(useCallback(() => { load() }, [load]))

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await Promise.all([load(), refreshTargets()])
    setRefreshing(false)
  }, [load, refreshTargets])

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
      <TabHeader
        title={greeting}
        subtitle={dateLabel}
        right={
          <Animated.View style={catAnimStyle}>
            <GymCat size={72} pose={catPose} isDark={isDark} />
          </Animated.View>
        }
      />
      {loadError && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerTxt}>{t('common.loadError')}</Text>
          <TouchableOpacity onPress={load} hitSlop={8}>
            <Text style={styles.errorBannerRetry}>{t('common.retry')}</Text>
          </TouchableOpacity>
        </View>
      )}
      <ScrollView
        ref={scrollRef}
        onScroll={event => { scrollOffset.current = event.nativeEvent.contentOffset.y }}
        scrollEventThrottle={16}
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.quickActions}>
          <TouchableOpacity
            ref={workoutTarget}
            style={[styles.quickAction, styles.quickActionPrimary]}
            accessibilityRole="button"
            activeOpacity={0.8}
            onPress={() => router.navigate({ pathname: '/(tabs)/workout', params: { date: today, action: 'log-set' } })}
          >
            <Plus size={17} color={colors.btnPrimaryText} />
            <Text style={[styles.quickActionLabel, styles.quickActionPrimaryLabel]}>{t('home.logWorkout')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            ref={mealTarget}
            style={styles.quickAction}
            accessibilityRole="button"
            activeOpacity={0.8}
            onPress={() => router.navigate({ pathname: '/(tabs)/protein', params: { action: 'add-meal' } })}
          >
            <Plus size={17} color={colors.textPrimary} />
            <Text style={styles.quickActionLabel}>{t('nutrition.addMeal')}</Text>
          </TouchableOpacity>
        </View>

        {!summaryReady && !loadError && (
          <PawLoader color={colors.accent} label={t('common.loading')} labelColor={colors.textSecondary} style={styles.summaryLoader} />
        )}

        {/* ── ACTIVITY ── */}
        <Text style={styles.sectionLabel}>{t('home.activity')}</Text>
        <View style={styles.card}>
          {/* Workout row */}
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.navigate('/(tabs)/workout')}
            activeOpacity={0.7}
          >
            <View style={styles.rowLeft}>
              <Dumbbell size={20} color={colors.accent} />
              <View>
                <Text style={styles.rowTitle}>{t('home.workout')}</Text>
                <Text style={styles.rowSub}>
                  {summaryReady ? (workoutDone ? `${exerciseCount} ${t('home.exercises')} · ${totalSets} ${t('home.sets')}` : t('home.tapToLogWorkout')) : '—'}
                </Text>
              </View>
            </View>
            {summaryReady && workoutDone
              ? <View style={styles.checkBadge}><Check size={12} color="#000" strokeWidth={3} /></View>
              : <Plus size={18} color={colors.textMuted} />
            }
          </TouchableOpacity>

          <View style={styles.divider} />

          {/* Steps row */}
          <TouchableOpacity
            ref={stepsTarget}
            style={styles.rowWithBar}
            onPress={() => router.navigate('/(tabs)/steps')}
            activeOpacity={0.7}
          >
            <View style={styles.rowTop}>
              <View style={styles.rowLeft}>
                <Footprints size={20} color={tc.steps} />
                <View>
                  <Text style={styles.rowTitle}>{t('home.steps')}</Text>
                  <Text style={styles.rowSub}>{summaryReady ? `${steps.count.toLocaleString()} of ${targets.stepsGoal.toLocaleString()}` : '—'}</Text>
                </View>
              </View>
              <Text style={[styles.pct, { color: tc.steps }]}>{summaryReady ? `${Math.round(stepsProgress * 100)}%` : '—'}</Text>
            </View>
            <ProgressBar progress={summaryReady ? stepsProgress : 0} color={tc.steps} trackColor={colors.border} />
          </TouchableOpacity>
        </View>

        {/* ── NUTRITION ── */}
        <Text style={styles.sectionLabel}>{t('home.nutrition')}</Text>
        <View style={styles.card}>
          {/* Protein */}
          <TouchableOpacity
            style={styles.rowWithBar}
            onPress={() => router.navigate('/(tabs)/protein')}
            activeOpacity={0.7}
          >
            <View style={styles.rowTop}>
              <View style={styles.rowLeft}>
                <Beef size={20} color={tc.protein} />
                <View>
                  <Text style={styles.rowTitle}>{t('home.protein')}</Text>
                  <Text style={styles.rowSub}>{summaryReady ? `${protein.total}g of ${targets.proteinGoal}g` : '—'}</Text>
                </View>
              </View>
              <Text style={[styles.pct, { color: tc.protein }]}>{summaryReady ? `${Math.round(proteinProgress * 100)}%` : '—'}</Text>
            </View>
            <ProgressBar progress={summaryReady ? proteinProgress : 0} color={tc.protein} trackColor={colors.border} />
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
                <Flame size={20} color={tc.calories} />
                <View>
                  <Text style={styles.rowTitle}>{t('home.calories')}</Text>
                  <Text style={styles.rowSub}>{summaryReady ? `${calories.total.toLocaleString()} of ${targets.caloriesGoal.toLocaleString()} kcal` : '—'}</Text>
                </View>
              </View>
              <Text style={[styles.pct, { color: tc.calories }]}>{summaryReady ? `${Math.round(caloriesProgress * 100)}%` : '—'}</Text>
            </View>
            <ProgressBar progress={summaryReady ? caloriesProgress : 0} color={tc.calories} trackColor={colors.border} />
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
                <Droplets size={20} color={tc.water} />
                <View>
                  <Text style={styles.rowTitle}>{t('home.water')}</Text>
                  <Text style={styles.rowSub}>{summaryReady ? `${water.total.toLocaleString()} of ${targets.waterGoal.toLocaleString()} ml` : '—'}</Text>
                </View>
              </View>
              <Text style={[styles.pct, { color: tc.water }]}>{summaryReady ? `${Math.round(waterProgress * 100)}%` : '—'}</Text>
            </View>
            <ProgressBar progress={summaryReady ? waterProgress : 0} color={tc.water} trackColor={colors.border} />
          </TouchableOpacity>
        </View>

        {/* ── CONSISTENCY ── */}
        {summaryReady && consistency && (
          <>
            <Text style={styles.sectionLabel}>{t('home.consistency')}</Text>
            <View style={styles.card}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 }}>
                <TrendingUp size={20} color={colors.accent} />
                <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between' }}>
                  <View style={{ alignItems: 'center', flex: 1 }}>
                    <Text style={[styles.statVal, { color: colors.accent }]}>{consistency.sessionsThisWeek}</Text>
                    <Text style={styles.statLabel}>{t('home.thisWeek')}</Text>
                  </View>
                  <View style={{ width: 1, backgroundColor: colors.border }} />
                  <View style={{ alignItems: 'center', flex: 1 }}>
                    <Text style={[styles.statVal, { color: colors.accent }]}>{consistency.avgPerWeek}</Text>
                    <Text style={styles.statLabel}>{t('home.avgPerWeek')}</Text>
                  </View>
                  <View style={{ width: 1, backgroundColor: colors.border }} />
                  <View style={{ alignItems: 'center', flex: 1 }}>
                    <Text style={[styles.statVal, { color: consistency.daysSinceLast === 0 ? colors.accent : colors.textPrimary }]}>
                      {consistency.daysSinceLast === null ? '—' : consistency.daysSinceLast === 0 ? t('common.today') : `${consistency.daysSinceLast}d`}
                    </Text>
                    <Text style={styles.statLabel}>{t('home.lastSession')}</Text>
                  </View>
                </View>
              </View>
            </View>
          </>
        )}

      </ScrollView>
      {isFocused && walkthrough.step && walkthrough.index !== null && (
        <HomeWalkthrough
          index={walkthrough.index}
          target={walkthroughTargets[walkthrough.step]}
          layoutKey={`${summaryReady}:${loadError}:${i18n.language}`}
          onReposition={repositionGuideTarget}
          onMove={walkthrough.moveTo}
          onFinish={walkthrough.finish}
        />
      )}
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    scroll: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 120, gap: 6 },
    quickActions: { flexDirection: 'row', gap: 10 },
    summaryLoader: { alignSelf: 'flex-start', marginTop: 6 },
    quickAction: {
      flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
      paddingHorizontal: 10, paddingVertical: 10, borderRadius: 14, borderWidth: 1, borderColor: c.textMuted,
    },
    quickActionPrimary: { backgroundColor: c.btnPrimary, borderColor: c.btnPrimary },
    quickActionLabel: { flexShrink: 1, fontSize: 14, fontWeight: '700', textAlign: 'center', color: c.textPrimary },
    quickActionPrimaryLabel: { color: c.btnPrimaryText },
    errorBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 20, backgroundColor: c.surface, borderBottomWidth: 1, borderColor: c.border },
    errorBannerTxt: { fontSize: 13, color: c.textSecondary },
    errorBannerRetry: { fontSize: 13, fontWeight: '600', color: c.accent },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
    headerText: { gap: 2, flex: 1 },
    date: { fontSize: 13, color: c.textSecondary },
    greeting: { fontSize: 26, fontWeight: '700', color: c.textPrimary },
    sectionLabel: {
      fontSize: 11, fontWeight: '700', color: c.textMuted,
      letterSpacing: 1.2, marginTop: 10, marginBottom: 4,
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
      paddingHorizontal: 16, paddingVertical: 12,
    },
    rowWithBar: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
    rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    rowTitle: { fontSize: 14, fontWeight: '600', color: c.textPrimary },
    rowSub: { fontSize: 12, color: c.textSecondary, marginTop: 2 },
    pct: { fontSize: 13, fontWeight: '700' },
    checkBadge: {
      backgroundColor: c.accent, borderRadius: 11,
      width: 24, height: 24, alignItems: 'center', justifyContent: 'center',
    },
    divider: { height: 1, backgroundColor: c.border, marginHorizontal: 16 },
    statVal: { fontSize: 20, fontWeight: '700', color: c.textPrimary },
    statLabel: { fontSize: 11, color: c.textSecondary, marginTop: 2, fontWeight: '500' },
  })
}

const darkStyles = makeStyles(darkColors)
const lightStyles = makeStyles(lightColors)
