import { useState, useCallback, useEffect, useRef } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Platform, AppState, TextInput,
} from 'react-native'
import { Image } from 'expo-image'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Footprints, ChevronLeft, ChevronRight, Smartphone, Settings2, PencilLine, Calendar } from 'lucide-react-native'
import DatePickerModal from '@/components/DatePickerModal'
import StepsTrend from '@/components/StepsTrend'
import { ViewSwitch, TrendCard, type TrackerView } from '@/components/TrackerTrends'
import { useRouter } from 'expo-router'
import { Pedometer } from 'expo-sensors'
import { api } from '@/lib/api'
import { useTheme, ThemeColors, darkColors, lightColors } from '@/context/theme'
import { trackerColors } from '@/lib/trackerColors'
import { useTranslation } from 'react-i18next'
import { checkNumber, onlyInt } from '@/lib/validation'
import i18n, { localeCode } from '@/lib/i18n'

function getToday() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' })
}

function formatCount(n: number) {
  return n.toLocaleString()
}

function formatDisplayDate(dateStr: string, today: string) {
  if (dateStr === today) return null // caller will use t('common.today')
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString(localeCode(i18n.language), { weekday: 'short', month: 'short', day: 'numeric' })
}

function addDays(dateStr: string, n: number) {
  const d = new Date(dateStr + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' })
}


export default function StepsScreen() {
  const router = useRouter()
  const { colors, isDark } = useTheme()
  const styles = isDark ? darkStyles : lightStyles
  const { t } = useTranslation()
  const today = getToday()
  const [selectedDate, setSelectedDate] = useState(today)
  const isToday = selectedDate === today
  const [view, setView] = useState<TrackerView>('today') // Today = ring + logging, Trends = chart only
  const selectedDateRef = useRef(selectedDate)
  useEffect(() => { selectedDateRef.current = selectedDate }, [selectedDate])
  const [count, setCount] = useState(0)
  const [goal, setGoal] = useState(10000)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [pedometerAvailable, setPedometerAvailable] = useState(false)
  const [manualInput, setManualInput] = useState('')
  const [manualError, setManualError] = useState('')
  const [manualSaving, setManualSaving] = useState(false)
  const [showCalendar, setShowCalendar] = useState(false)
  const [trendKey, setTrendKey] = useState(0) // bump to refetch the trend chart
  const subscriptionRef = useRef<any>(null)
  const lastSyncRef = useRef(0)

  // Request permission, read today's total, then start live subscription (iOS only)
  useEffect(() => {
    if (Platform.OS !== 'ios') return
    let active = true

    async function readAndSync(force = false) {
      const start = new Date()
      start.setHours(0, 0, 0, 0)
      const result = await Pedometer.getStepCountAsync(start, new Date())
      if (!active) return
      // Only update count when user is viewing today — don't clobber past-day data
      if (selectedDateRef.current === getToday()) setCount(result.steps)
      const now = Date.now()
      if (force || now - lastSyncRef.current > 30_000) {
        lastSyncRef.current = now
        api.put(`/api/steps/${getToday()}`, { count: result.steps }).catch(() => {})
      }
    }

    async function setup() {
      const { granted } = await Pedometer.requestPermissionsAsync()
      if (!granted || !active) return
      const available = await Pedometer.isAvailableAsync()
      if (!available || !active) return
      setPedometerAvailable(true)
      await readAndSync(true)
      // On each live update, re-read full day total; throttled to once per 30s
      subscriptionRef.current = Pedometer.watchStepCount(() => { readAndSync() })
    }

    // Flush immediately when app goes to background
    const appStateSub = AppState.addEventListener('change', state => {
      if (state === 'background' || state === 'inactive') readAndSync(true)
    })

    setup()
    return () => {
      active = false
      subscriptionRef.current?.remove()
      appStateSub.remove()
    }
  }, [])

  const load = useCallback(async () => {
    try {
      const [stepsRes, profileRes] = await Promise.all([
        api.get(`/api/steps/${selectedDate}`),
        api.get('/api/profile'),
      ])
      // For past dates always use backend; for today only use backend if no pedometer
      if (!pedometerAvailable || selectedDate !== getToday()) setCount(stepsRes.data.count ?? 0)
      if (profileRes.data.targets?.stepsGoal) setGoal(profileRes.data.targets.stepsGoal)
    } catch (e) { console.error(e) }
  }, [selectedDate, pedometerAvailable])

  useEffect(() => {
    setLoading(true)
    load().finally(() => setLoading(false))
  }, [load])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    // Re-read pedometer on pull-to-refresh (iOS only — getStepCountAsync not supported on Android)
    if (Platform.OS === 'ios') {
      const available = await Pedometer.isAvailableAsync()
      if (available) {
        const start = new Date()
        start.setHours(0, 0, 0, 0)
        const result = await Pedometer.getStepCountAsync(start, new Date())
        setCount(result.steps)
        api.put(`/api/steps/${getToday()}`, { count: result.steps }).catch(() => {})
      }
    }
    await load()
    setTrendKey(k => k + 1)
    setRefreshing(false)
  }, [load])

  async function handleManualSave() {
    const err = checkNumber(t, 'steps', manualInput, { required: true, integer: true })
    if (err) { setManualError(err); return }
    const n = parseInt(manualInput)
    setManualSaving(true)
    try {
      await api.put(`/api/steps/${selectedDate}`, { count: n })
      setCount(n)
      setManualInput('')
      setTrendKey(k => k + 1)
    } catch (e) { console.error(e) } finally {
      setManualSaving(false)
    }
  }

const STEPS_COLOR = trackerColors(isDark).steps // same green as the Steps row on Home

const progress = Math.min(1, count / goal)
  const pct = Math.round(progress * 100)
  const ringColor = pct >= 100 ? colors.accent : STEPS_COLOR

  const stepsCat = isDark
    ? require('@/assets/images/cats/rep-cat-steps-girl.webp')
    : require('@/assets/images/cats/rep-cat-steps.webp')

  function motivationalText() {
    if (pct >= 100) return t('steps.dailyGoalReached')
    if (pct >= 75) return t('steps.soClose')
    if (pct >= 50) return t('steps.pastHalfway')
    if (pct >= 25) return t('steps.niceStart')
    return t('steps.letsWalk')
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={STEPS_COLOR} />}
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/(home)')}
            hitSlop={8}
            style={styles.backBtn}
          >
            <ChevronLeft size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>{t('nutrition.steps')}</Text>
          {pedometerAvailable && isToday && (
            <View style={styles.autoBadge}>
              <Smartphone size={11} color={STEPS_COLOR} />
              <Text style={[styles.autoBadgeTxt, { color: STEPS_COLOR }]}>{t('steps.auto')}</Text>
            </View>
          )}
        </View>

        <ViewSwitch value={view} onChange={setView} />

        {view === 'today' ? (<>
        {/* Date navigation */}
        <View style={styles.dateNav}>
          <TouchableOpacity
            onPress={() => { setCount(0); setSelectedDate(addDays(selectedDate, -1)) }}
            hitSlop={12}
          >
            <ChevronLeft size={20} color={colors.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setShowCalendar(true)}
            hitSlop={8}
            activeOpacity={0.6}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
          >
            <Calendar size={14} color={STEPS_COLOR} />
            <Text style={styles.dateLabel}>{formatDisplayDate(selectedDate, today) ?? t('common.today')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => { if (!isToday) { setCount(0); setSelectedDate(addDays(selectedDate, 1)) } }}
            hitSlop={12}
            disabled={isToday}
          >
            <ChevronRight size={20} color={isToday ? colors.borderMuted : colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator color={STEPS_COLOR} style={{ marginTop: 48 }} />
        ) : (
          <>
            <View style={styles.card}>
              {/* Cat hero */}
              <View style={styles.catHero}>
                <View style={[styles.catGlow, { backgroundColor: pct >= 100 ? colors.accent : STEPS_COLOR }]} />
                <Image source={stepsCat} style={styles.catImg} contentFit="contain" />
              </View>

              {/* Big count */}
              <Text style={[styles.bigCount, { color: pct >= 100 ? colors.accent : STEPS_COLOR }]}>
                {formatCount(count)}
              </Text>
              <Text style={styles.countSub}>{isToday ? t('steps.stepsToday') : t('steps.stepsOnThisDay')}</Text>

              {/* Goal row */}
              <TouchableOpacity
                onPress={() => router.push('/(tabs)/edit-targets')}
                hitSlop={8}
                style={styles.goalRow}
              >
                <Footprints size={13} color={colors.textMuted} />
                <Text style={styles.goalText}>{t('steps.goal')} {formatCount(goal)}</Text>
                <Settings2 size={11} color={colors.borderMuted} />
              </TouchableOpacity>

              {/* Progress bar */}
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${Math.min(100, pct)}%` as any, backgroundColor: pct >= 100 ? colors.accent : STEPS_COLOR }]} />
              </View>

              {/* Motivational text */}
              <Text style={[styles.motive, pct >= 100 && { color: colors.accent }]}>
                {motivationalText()}
              </Text>
            </View>

            {/* Stats row - separate card */}
            <View style={styles.statsCard}>
              <View style={styles.statItem}>
                <Text style={[styles.statVal, { color: pct >= 100 ? colors.accent : STEPS_COLOR }]}>{pct}%</Text>
                <Text style={styles.statLbl}>{t('steps.progress')}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statVal}>{formatCount(count)}</Text>
                <Text style={styles.statLbl}>{t('steps.steps')}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statVal}>{Math.max(0, goal - count).toLocaleString()}</Text>
                <Text style={styles.statLbl}>{t('steps.remaining')}</Text>
              </View>
            </View>

            {Platform.OS !== 'web' && (!pedometerAvailable ? (
              <View style={styles.manualCard}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <PencilLine size={16} color={colors.textMuted} />
                  <Text style={styles.manualTitle}>{t('steps.logManually')}</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <TextInput
                    style={[styles.manualInput, { backgroundColor: colors.elevated, borderColor: manualError ? colors.error : colors.border, color: colors.textPrimary }]}
                    value={manualInput}
                    onChangeText={v => { setManualInput(onlyInt(v)); setManualError('') }}
                    placeholder="e.g. 7500"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="number-pad"
                    maxLength={6}
                    returnKeyType="done"
                    onSubmitEditing={handleManualSave}
                  />
                  <TouchableOpacity
                    style={[styles.manualBtn, { backgroundColor: STEPS_COLOR }]}
                    onPress={handleManualSave}
                    activeOpacity={0.85}
                    disabled={manualSaving}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '700', color: isDark ? '#0A0A0A' : '#FFFFFF' }}>
                      {manualSaving ? '…' : t('common.save')}
                    </Text>
                  </TouchableOpacity>
                </View>
                {!!manualError && <Text style={{ fontSize: 12, color: colors.error, marginTop: 8 }}>{manualError}</Text>}
              </View>
            ) : (
              <View style={styles.autoNote}>
                <Smartphone size={14} color={colors.textMuted} />
                <Text style={styles.autoNoteTxt}>{t('steps.autoTracked')}</Text>
              </View>
            ))}
          </>
        )}
        </>) : (
          <TrendCard>
            <StepsTrend todayCount={isToday ? count : 0} goal={goal} color={STEPS_COLOR} refreshKey={trendKey} />
          </TrendCard>
        )}
      </ScrollView>

      {/* Calendar: jump to any past date (iOS, Android, web) */}
      <DatePickerModal
        visible={showCalendar}
        value={selectedDate}
        max={today}
        onPick={d => { if (d !== selectedDate) { setCount(0); setSelectedDate(d) } }}
        onClose={() => setShowCalendar(false)}
        showToday
      />
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    scroll: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 120, gap: 16 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    backBtn: {},
    title: { fontSize: 24, fontWeight: '700', color: c.textPrimary },
    dateNav: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      backgroundColor: c.surface, borderRadius: 12,
      borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 16, paddingVertical: 10,
    },
    dateLabel: { fontSize: 15, fontWeight: '600', color: c.textPrimary },
    autoBadge: {
      flexDirection: 'row', alignItems: 'center', gap: 4,
      backgroundColor: c.elevated, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3,
      borderWidth: 1, borderColor: c.border,
    },
    autoBadgeTxt: { fontSize: 11, fontWeight: '500' },
    autoNote: {
      flexDirection: 'row', alignItems: 'center', gap: 8,
      backgroundColor: c.surface, borderRadius: 12, padding: 16,
      borderWidth: 1, borderColor: c.border,
    },
    autoNoteTxt: { fontSize: 13, color: c.textMuted, flex: 1 },
    card: {
      backgroundColor: c.surface, borderRadius: 24,
      borderWidth: 1, borderColor: c.border,
      padding: 24, gap: 14, alignItems: 'center',
    },
    catHero: { alignItems: 'center', justifyContent: 'center', width: 160, height: 160 },
    catGlow: { position: 'absolute', width: 120, height: 120, borderRadius: 60, opacity: 0.08 },
    catImg: { width: 150, height: 150 },
    bigCount: { fontSize: 52, fontWeight: '800', letterSpacing: -2 },
    countSub: { fontSize: 13, color: c.textMuted, marginTop: -8 },
    goalRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    goalText: { fontSize: 13, color: c.textMuted },
    motive: { fontSize: 14, fontWeight: '500', color: c.textSecondary, textAlign: 'center' },
    statsCard: {
      flexDirection: 'row',
      backgroundColor: c.surface, borderRadius: 20,
      borderWidth: 1, borderColor: c.border, overflow: 'hidden',
    },
    statItem: { flex: 1, alignItems: 'center', paddingVertical: 16, gap: 2 },
    statDivider: { width: 1, backgroundColor: c.border },
    statVal: { fontSize: 20, fontWeight: '700', color: c.textPrimary },
    statLbl: { fontSize: 11, color: c.textMuted },
    barTrack: {
      alignSelf: 'stretch', height: 8,
      backgroundColor: c.border, borderRadius: 4, overflow: 'hidden',
    },
    barFill: { height: 8, borderRadius: 4 },
    manualCard: {
      backgroundColor: c.surface, borderRadius: 16,
      borderWidth: 1, borderColor: c.border, padding: 16,
    },
    manualTitle: { fontSize: 14, fontWeight: '600', color: c.textPrimary },
    manualInput: {
      flex: 1, borderRadius: 10, borderWidth: 1,
      paddingHorizontal: 14, paddingVertical: 12, fontSize: 15,
    },
    manualBtn: {
      borderRadius: 10, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center',
    },
  })
}

const darkStyles = makeStyles(darkColors)
const lightStyles = makeStyles(lightColors)
