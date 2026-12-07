import { useState, useCallback, useEffect, useRef } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Platform, AppState, TextInput,
} from 'react-native'
import PawLoader from '@/components/PawLoader'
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
  const [trackingMode, setTrackingMode] = useState<'checking' | 'automatic' | 'manual'>(
    Platform.OS === 'ios' ? 'checking' : 'manual',
  )
  const automaticTracking = useRef(false)
  const deviceCount = useRef(0)
  const [manualEntryOpen, setManualEntryOpen] = useState(false)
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
      deviceCount.current = result.steps
      // Only update count when user is viewing today — don't clobber past-day data
      if (selectedDateRef.current === getToday()) setCount(result.steps)
      const now = Date.now()
      if (force || now - lastSyncRef.current > 30_000) {
        lastSyncRef.current = now
        api.put(`/api/steps/${getToday()}`, { count: result.steps }).catch(() => {})
      }
    }

    async function setup() {
      try {
        const { granted } = await Pedometer.requestPermissionsAsync()
        if (!active) return
        if (granted && await Pedometer.isAvailableAsync() && active) {
          automaticTracking.current = true
          await readAndSync(true)
          if (!active) return
          // On each live update, re-read full day total; throttled to once per 30s
          subscriptionRef.current = Pedometer.watchStepCount(() => { void refreshDeviceCount() })
          setTrackingMode('automatic')
          return
        }
      } catch {
        automaticTracking.current = false
      }
      if (active) setTrackingMode('manual')
    }

    async function refreshDeviceCount(force = false) {
      if (!automaticTracking.current) return
      try {
        await readAndSync(force)
      } catch {
        if (!active) return
        automaticTracking.current = false
        subscriptionRef.current?.remove()
        subscriptionRef.current = null
        setTrackingMode('manual')
      }
    }

    // Flush immediately when app goes to background
    const appStateSub = AppState.addEventListener('change', state => {
      if (state === 'background' || state === 'inactive') void refreshDeviceCount(true)
    })

    setup()
    return () => {
      active = false
      automaticTracking.current = false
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
      if (selectedDate === selectedDateRef.current && (!automaticTracking.current || selectedDate !== getToday())) {
        setCount(stepsRes.data.count ?? 0)
      }
      if (profileRes.data.targets?.stepsGoal) setGoal(profileRes.data.targets.stepsGoal)
    } catch (e) { console.error(e) }
  }, [selectedDate])

  useEffect(() => {
    setLoading(true)
    load().finally(() => setLoading(false))
  }, [load, trackingMode])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    try {
      if (isToday && automaticTracking.current) {
        const start = new Date()
        start.setHours(0, 0, 0, 0)
        const result = await Pedometer.getStepCountAsync(start, new Date())
        deviceCount.current = result.steps
        if (selectedDateRef.current === selectedDate) setCount(result.steps)
        api.put(`/api/steps/${selectedDate}`, { count: result.steps }).catch(() => {})
      }
    } catch {
      automaticTracking.current = false
      subscriptionRef.current?.remove()
      subscriptionRef.current = null
      setTrackingMode('manual')
    } finally {
      await load()
      setTrendKey(k => k + 1)
      setRefreshing(false)
    }
  }, [isToday, load, selectedDate])

  const canLogManually = Platform.OS !== 'web' && trackingMode === 'manual'

  function changeDate(date: string) {
    if (date === selectedDate) return
    selectedDateRef.current = date
    setSelectedDate(date)
    setCount(date === today && automaticTracking.current ? deviceCount.current : 0)
    setManualEntryOpen(false)
    setManualInput('')
    setManualError('')
  }

  async function handleManualSave() {
    if (manualSaving || !canLogManually) return
    const err = checkNumber(t, 'steps', manualInput, { required: true, integer: true })
    if (err) { setManualError(err); return }
    const n = parseInt(manualInput)
    setManualSaving(true)
    try {
      await api.put(`/api/steps/${selectedDate}`, { count: n })
      if (selectedDateRef.current === selectedDate) {
        setCount(n)
        setManualEntryOpen(false)
        setManualInput('')
      }
      setTrendKey(k => k + 1)
    } catch {
      if (selectedDateRef.current === selectedDate) setManualError(t('steps.failedToSave'))
    } finally {
      setManualSaving(false)
    }
  }

  const STEPS_COLOR = trackerColors(isDark).steps // same green as the Steps row on Home

  const progress = Math.min(1, count / goal)
  const pct = Math.round(progress * 100)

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
        keyboardShouldPersistTaps="handled"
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
        </View>

        <ViewSwitch value={view} onChange={setView} />

        {view === 'today' ? (<>
        {/* Date navigation */}
        <View style={styles.dateNav}>
          <TouchableOpacity
            onPress={() => changeDate(addDays(selectedDate, -1))}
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
            onPress={() => changeDate(addDays(selectedDate, 1))}
            hitSlop={12}
            disabled={isToday}
          >
            <ChevronRight size={20} color={isToday ? colors.borderMuted : colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {loading ? (
          <PawLoader color={colors.accent} style={{ marginTop: 48 }} />
        ) : (
          <>
            {canLogManually ? (
              <View style={styles.trackingCard}>
                <View style={styles.trackingHeader}>
                  <PencilLine size={16} color={STEPS_COLOR} />
                  <Text style={styles.trackingTitle}>{t('steps.logManually')}</Text>
                </View>
                <Text style={styles.trackingDetail}>{t('steps.manualHint')}</Text>
                {manualEntryOpen ? (
                  <View style={styles.manualRow}>
                    <TextInput
                      style={[styles.manualInput, manualError && styles.manualInputError]}
                      value={manualInput}
                      onChangeText={v => { setManualInput(onlyInt(v)); setManualError('') }}
                      accessibilityLabel={t('steps.enterSteps')}
                      placeholder={t('steps.stepCountExample')}
                      placeholderTextColor={colors.textMuted}
                      keyboardType="number-pad"
                      maxLength={6}
                      returnKeyType="done"
                      editable={!manualSaving}
                      onSubmitEditing={handleManualSave}
                    />
                    <TouchableOpacity
                      style={[styles.manualBtn, { backgroundColor: STEPS_COLOR }]}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: manualSaving, busy: manualSaving }}
                      onPress={handleManualSave}
                      activeOpacity={0.85}
                      disabled={manualSaving}
                    >
                      {manualSaving
                        ? <PawLoader size="small" color={colors.btnPrimaryText} label={t('common.saving')} />
                        : <Text style={styles.manualBtnText}>{t('common.save')}</Text>}
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={[styles.manualBtn, { backgroundColor: STEPS_COLOR }]}
                    accessibilityRole="button"
                    onPress={() => setManualEntryOpen(true)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.manualBtnText}>{t('steps.enterSteps')}</Text>
                  </TouchableOpacity>
                )}
                {!!manualError && <Text accessibilityLiveRegion="polite" style={styles.manualError}>{manualError}</Text>}
              </View>
            ) : (
              <View style={styles.trackingCard}>
                <View style={styles.trackingHeader}>
                  <Smartphone size={16} color={STEPS_COLOR} />
                  <Text style={styles.trackingTitle}>
                    {t(trackingMode === 'automatic' && isToday ? 'steps.auto' : 'steps.savedSteps')}
                  </Text>
                </View>
                <Text style={styles.trackingDetail}>
                  {t(trackingMode === 'checking' && isToday
                    ? 'steps.checkingTracking'
                    : trackingMode === 'automatic' && isToday ? 'steps.autoTracked' : 'steps.savedStepsHint')}
                </Text>
              </View>
            )}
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
        onPick={changeDate}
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
    trackingCard: {
      backgroundColor: c.surface, borderRadius: 16, borderWidth: 1, borderColor: c.border,
      padding: 16, gap: 8,
    },
    trackingHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    trackingTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: c.textPrimary },
    trackingDetail: { fontSize: 13, color: c.textSecondary, marginBottom: 2 },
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
    manualRow: { flexDirection: 'row', gap: 10 },
    manualInput: {
      flex: 1, borderRadius: 10, borderWidth: 1,
      paddingHorizontal: 14, paddingVertical: 12, fontSize: 15,
      backgroundColor: c.elevated, borderColor: c.border, color: c.textPrimary,
    },
    manualInputError: { borderColor: c.error },
    manualError: { fontSize: 13, color: c.error },
    manualBtn: {
      minHeight: 44, borderRadius: 10, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center',
    },
    manualBtnText: { fontSize: 14, fontWeight: '700', color: c.btnPrimaryText },

  })
}

const darkStyles = makeStyles(darkColors)
const lightStyles = makeStyles(lightColors)
