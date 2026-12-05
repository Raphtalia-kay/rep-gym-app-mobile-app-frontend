import { useState, useCallback, useEffect, useMemo } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, RefreshControl, Modal, Pressable, Platform,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ChevronLeft, ChevronDown, TrendingUp, BarChart2, Flame, Trophy, Zap, Calendar, Clock, Check } from 'lucide-react-native'
import Svg, { Path, Circle, Rect, Line, Text as SvgText, Defs, LinearGradient, Stop } from 'react-native-svg'
import { useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import { getUnit, toDisplay, WeightUnit } from '@/lib/unit'
import { useTranslation } from 'react-i18next'
import i18n, { localeCode } from '@/lib/i18n'

type WorkoutSet = { id: string; exerciseName: string; setNumber: number; reps: number; weight: number }
type Workout = { id: string; date: string; sets: WorkoutSet[] }

function est1RM(weight: number, reps: number) {
  if (reps <= 1) return weight
  return Math.round(weight * (1 + reps / 30) * 10) / 10
}

function formatDateLabel(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString(localeCode(i18n.language), { weekday: 'short', month: 'short', day: 'numeric' })
}

function fmtShort(dateStr: string) {
  const [, m, d] = dateStr.split('-')
  return `${parseInt(m)}/${parseInt(d)}`
}

function getWeekLabel(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00')
  const start = new Date(d); start.setDate(d.getDate() - d.getDay())
  const end = new Date(start); end.setDate(start.getDate() + 6)
  const fmt = (x: Date) => `${x.toLocaleDateString(localeCode(i18n.language), { month: 'short' })} ${x.getDate()}`
  return `${fmt(start)}-${end.getDate()}`
}

function getMonthLabel(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString(localeCode(i18n.language), { month: 'short', year: '2-digit' })
}

const AXIS_FONT = Platform.OS === 'web' ? '-apple-system, BlinkMacSystemFont, system-ui, sans-serif' : undefined

// ── Line chart ───────────────────────────────────────────────────────────────
function LineChart({ points, color, borderColor, labelColor, noDataLabel }: { points: { x: string; y: number; date: string }[]; color: string; borderColor: string; labelColor: string; noDataLabel: string }) {
  if (points.length === 0) return (
    <View style={{ height: 160, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: 12, color: borderColor }}>{noDataLabel}</Text>
    </View>
  )
  if (points.length === 1) {
    const p = points[0]
    return (
      <View style={{ height: 160, alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
        <Text style={{ fontSize: 11, color: borderColor }}>{p.x}</Text>
      </View>
    )
  }

  const W = 320, H = 150, PX = 36, PY = 12
  const ys = points.map(p => p.y)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  const range = maxY - minY || 1
  const bottom = PY + (H - PY * 2)

  const pts = points.map((p, i) => ({
    x: PX + (i / (points.length - 1)) * (W - PX - 10),
    y: PY + (1 - (p.y - minY) / range) * (H - PY * 2),
  }))

  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const areaPath = `M${pts[0].x.toFixed(1)},${bottom} ` + pts.map(p => `L${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') + ` L${pts[pts.length - 1].x.toFixed(1)},${bottom} Z`
  const yLabels = [minY, (minY + maxY) / 2, maxY]
  const labelIdxs = points.length <= 5
    ? points.map((_, i) => i)
    : [0, Math.floor((points.length - 1) / 2), points.length - 1]

  return (
    <View style={{ alignItems: 'center' }}>
      <Svg width={W} height={H + 20}>
        <Defs>
          <LinearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity="0.25" />
            <Stop offset="1" stopColor={color} stopOpacity="0.02" />
          </LinearGradient>
        </Defs>
        {yLabels.map((v, i) => {
          const y = PY + (1 - (v - minY) / range) * (H - PY * 2)
          return <Line key={i} x1={PX - 4} y1={y} x2={W - 10} y2={y} stroke={borderColor} strokeWidth={1} strokeDasharray="4,4" />
        })}
        {yLabels.map((v, i) => {
          const y = PY + (1 - (v - minY) / range) * (H - PY * 2)
          return <SvgText key={i} x={PX - 6} y={y + 4} textAnchor="end" fontSize={11} fontFamily={AXIS_FONT} fill={labelColor}>{v.toFixed(0)}</SvgText>
        })}
        <Path d={areaPath} fill="url(#areaGrad)" />
        <Path d={linePath} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((p, i) => (
          <Circle key={i} cx={p.x} cy={p.y} r={4} fill={color} stroke="#fff" strokeWidth={1.5} />
        ))}
        {labelIdxs.map(i => (
          <SvgText key={i} x={pts[i].x} y={H + 16} textAnchor="middle" fontSize={11} fontFamily={AXIS_FONT} fill={labelColor}>{points[i].x}</SvgText>
        ))}
      </Svg>
    </View>
  )
}

// ── Bar chart ────────────────────────────────────────────────────────────────
function BarChart({ bars, color, borderColor, labelColor, noDataLabel }: { bars: { label: string; value: number }[]; color: string; borderColor: string; labelColor: string; noDataLabel: string }) {
  if (bars.length === 0 || bars.every(b => b.value === 0)) return (
    <View style={{ height: 140, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: 12, color: borderColor }}>{noDataLabel}</Text>
    </View>
  )

  const W = 310, H = 130, PX = 36, PY = 10
  const maxV = Math.max(...bars.map(b => b.value), 1)
  const barW = Math.max(4, (W - PX - 10) / bars.length - 2)

  return (
    <View style={{ alignItems: 'center' }}>
      <Svg width={W} height={H + 20}>
        {[0, 0.5, 1].map((t, i) => {
          const y = PY + (1 - t) * (H - PY)
          const val = Math.round(t * maxV)
          return (
            <Line key={i} x1={PX - 4} y1={y} x2={W - 10} y2={y} stroke={borderColor} strokeWidth={1} strokeDasharray="3,3" />
          )
        })}
        {[0, 0.5, 1].map((t, i) => {
          const y = PY + (1 - t) * (H - PY)
          const val = Math.round(t * maxV)
          return (
            <SvgText key={i} x={PX - 6} y={y + 4} textAnchor="end" fontSize={11} fontFamily={AXIS_FONT} fill={labelColor}>
              {val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}
            </SvgText>
          )
        })}
        {bars.map((b, i) => {
          const x = PX + i * ((W - PX - 10) / bars.length) + 1
          const h = Math.max(2, (b.value / maxV) * (H - PY))
          const y = H - h + PY
          return <Rect key={i} x={x} y={y} width={barW} height={h} fill={color} rx={2} opacity={0.85} />
        })}
        {bars.length <= 15 && bars.map((b, i) => {
          // many bars → label every other one (always the latest) so labels don't overlap
          if (bars.length > 8 && (bars.length - 1 - i) % 2 !== 0) return null
          const x = PX + i * ((W - PX - 10) / bars.length) + 1 + barW / 2
          return (
            <SvgText key={i} x={x} y={H + 16} textAnchor="middle" fontSize={9} fontFamily={AXIS_FONT} fill={labelColor}>{b.label}</SvgText>
          )
        })}
      </Svg>
    </View>
  )
}

type VolumePeriod = 'day' | 'week' | 'month' | 'year'
type ExerciseMetric = '1rm' | 'weight' | 'reps'

export default function ProgressScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const { t } = useTranslation()
  const accent = colors.accent

  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [unit, setUnit] = useState<WeightUnit>('kg')

  const [exercise, setExercise] = useState<string | null>(null)
  const [metric, setMetric] = useState<ExerciseMetric>('1rm')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [volumePeriod, setVolumePeriod] = useState<VolumePeriod>('week')

  const load = useCallback(async () => {
    try {
      const [res, savedUnit] = await Promise.all([api.get('/api/workouts'), getUnit()])
      setWorkouts(res.data)
      setUnit(savedUnit)
    } catch (e) { console.error(e) }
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

  const exercises = useMemo(() => {
    const names = new Set<string>()
    for (const w of workouts) for (const s of w.sets ?? []) names.add(s.exerciseName)
    return [...names].sort()
  }, [workouts])

  useEffect(() => {
    if (exercises.length > 0 && !exercise) setExercise(exercises[0])
  }, [exercises])

  // Progression chart points
  const exercisePoints = useMemo(() => {
    if (!exercise) return []
    const byDate = new Map<string, number>()
    for (const w of workouts) {
      const sets = (w.sets ?? []).filter(s => s.exerciseName.trim().toLowerCase() === exercise.trim().toLowerCase())
      if (sets.length === 0) continue
      let best = -Infinity
      for (const s of sets) {
        let val = 0
        if (metric === 'weight') val = toDisplay(s.weight, unit)
        else if (metric === 'reps') val = s.reps
        else val = toDisplay(est1RM(s.weight, s.reps), unit)
        if (val > best) best = val
      }
      if (best > -Infinity) byDate.set(w.date, best)
    }
    return [...byDate.entries()].sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, y]) => ({ x: fmtShort(date), y, date }))
  }, [exercise, metric, workouts, unit])

  // Per-exercise PRs for Personal Records table
  const personalRecords = useMemo(() => {
    const map = new Map<string, { maxWeight: number; maxWeightDate: string; maxReps: number; maxRepsDate: string; best1RM: number; best1RMDate: string }>()
    for (const w of workouts) {
      for (const s of w.sets ?? []) {
        const key = s.exerciseName.trim().toLowerCase()
        const existing = map.get(key)
        const ew = toDisplay(s.weight, unit)
        const e1rm = toDisplay(est1RM(s.weight, s.reps), unit)
        if (!existing) {
          map.set(key, { maxWeight: ew, maxWeightDate: w.date, maxReps: s.reps, maxRepsDate: w.date, best1RM: e1rm, best1RMDate: w.date })
        } else {
          if (ew > existing.maxWeight) { existing.maxWeight = ew; existing.maxWeightDate = w.date }
          if (s.reps > existing.maxReps) { existing.maxReps = s.reps; existing.maxRepsDate = w.date }
          if (e1rm > existing.best1RM) { existing.best1RM = e1rm; existing.best1RMDate = w.date }
        }
      }
    }
    return [...map.entries()]
      .map(([key, pr]) => ({
        name: exercises.find(e => e.trim().toLowerCase() === key) ?? key,
        ...pr,
      }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [workouts, unit, exercises])

  // Current exercise PRs (for summary pills)
  const exPR = exercise ? personalRecords.find(r => r.name.trim().toLowerCase() === exercise.trim().toLowerCase()) : null

  // Volume bars
  const volumeBars = useMemo(() => {
    const today = new Date()
    if (volumePeriod === 'day') {
      // Last 14 days
      const result: { label: string; value: number }[] = []
      for (let i = 13; i >= 0; i--) {
        const d = new Date(today); d.setDate(today.getDate() - i)
        const dateStr = d.toLocaleDateString('en-CA')
        const vol = workouts.filter(w => w.date === dateStr)
          .reduce((s, w) => s + (w.sets ?? []).reduce((ss, set) => ss + toDisplay(set.weight, unit) * set.reps, 0), 0)
        result.push({ label: fmtShort(dateStr), value: Math.round(vol) })
      }
      return result
    } else if (volumePeriod === 'week') {
      // Last 8 weeks
      const result: { label: string; value: number }[] = []
      for (let i = 7; i >= 0; i--) {
        const weekStart = new Date(today)
        weekStart.setDate(today.getDate() - today.getDay() - i * 7)
        const weekEnd = new Date(weekStart); weekEnd.setDate(weekStart.getDate() + 6)
        const startStr = weekStart.toLocaleDateString('en-CA')
        const endStr = weekEnd.toLocaleDateString('en-CA')
        const vol = workouts.filter(w => w.date >= startStr && w.date <= endStr)
          .reduce((s, w) => s + (w.sets ?? []).reduce((ss, set) => ss + toDisplay(set.weight, unit) * set.reps, 0), 0)
        const label = `${weekStart.toLocaleDateString(localeCode(i18n.language), { month: 'short' })} ${weekStart.getDate()}-${weekEnd.getDate()}`
        result.push({ label, value: Math.round(vol) })
      }
      return result
    } else if (volumePeriod === 'month') {
      // Last 6 months
      const result: { label: string; value: number }[] = []
      for (let i = 5; i >= 0; i--) {
        const d = new Date(today.getFullYear(), today.getMonth() - i, 1)
        const y = d.getFullYear(), m = d.getMonth()
        const startStr = `${y}-${String(m + 1).padStart(2, '0')}-01`
        const endStr = `${y}-${String(m + 1).padStart(2, '0')}-31`
        const vol = workouts.filter(w => w.date >= startStr && w.date <= endStr)
          .reduce((s, w) => s + (w.sets ?? []).reduce((ss, set) => ss + toDisplay(set.weight, unit) * set.reps, 0), 0)
        result.push({ label: d.toLocaleDateString(localeCode(i18n.language), { month: 'short' }), value: Math.round(vol) })
      }
      return result
    } else {
      // Last 3 years
      const result: { label: string; value: number }[] = []
      for (let i = 2; i >= 0; i--) {
        const y = today.getFullYear() - i
        const vol = workouts.filter(w => w.date.startsWith(`${y}`))
          .reduce((s, w) => s + (w.sets ?? []).reduce((ss, set) => ss + toDisplay(set.weight, unit) * set.reps, 0), 0)
        result.push({ label: `${y}`, value: Math.round(vol) })
      }
      return result
    }
  }, [workouts, volumePeriod, unit])

  // Consistency stats
  const thisWeekSessions = useMemo(() => {
    const start = new Date(); start.setDate(start.getDate() - start.getDay())
    const startStr = start.toLocaleDateString('en-CA')
    const dateSet = new Set(workouts.filter(w => w.date >= startStr).map(w => w.date))
    return dateSet.size
  }, [workouts])

  const avgPerWeek = useMemo(() => {
    if (workouts.length === 0) return 0
    const dates = [...new Set(workouts.map(w => w.date))].sort()
    if (dates.length === 0) return 0
    const first = new Date(dates[0] + 'T00:00:00')
    const last = new Date()
    const weeks = Math.max(1, (last.getTime() - first.getTime()) / (7 * 24 * 60 * 60 * 1000))
    return Math.round((dates.length / weeks) * 10) / 10
  }, [workouts])

  const currentStreak = useMemo(() => {
    const dates = [...new Set(workouts.map(w => w.date))].sort().reverse()
    if (dates.length === 0) return 0
    const today = new Date().toLocaleDateString('en-CA')
    const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1)
    const yesterdayStr = yesterday.toLocaleDateString('en-CA')
    if (dates[0] !== today && dates[0] !== yesterdayStr) return 0
    let streak = 1
    for (let i = 1; i < dates.length; i++) {
      const prev = new Date(dates[i - 1] + 'T00:00:00')
      const curr = new Date(dates[i] + 'T00:00:00')
      const diff = (prev.getTime() - curr.getTime()) / (24 * 60 * 60 * 1000)
      if (diff === 1) streak++
      else break
    }
    return streak
  }, [workouts])

  const lastWorkout = useMemo(() => {
    const dates = [...new Set(workouts.map(w => w.date))].sort().reverse()
    if (dates.length === 0) return null
    const today = new Date().toLocaleDateString('en-CA')
    const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1)
    if (dates[0] === today) return t('common.today')
    if (dates[0] === yesterday.toLocaleDateString('en-CA')) return t('common.yesterday')
    return formatDateLabel(dates[0])
  }, [workouts, t])

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.navigate('/(tabs)/profile')} hitSlop={8}>
          <ChevronLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.title}>{t('progress.title')}</Text>
          <Text style={styles.headerSub}>{t('progress.subtitle')}</Text>
        </View>
        <View style={{ width: 22 }} />
      </View>

      {loading ? (
        <ActivityIndicator color={accent} style={{ marginTop: 48 }} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={accent} />}
        >
          {/* ── Progression ── */}
          <View style={styles.card}>
            <View style={styles.cardTitleRow}>
              <View style={styles.cardIconBox}><TrendingUp size={14} color={accent} /></View>
              <Text style={styles.cardTitle}>{t('progress.progression')}</Text>
            </View>

            {/* Exercise picker */}
            <View style={{ marginBottom: 10 }}>
              <Text style={styles.fieldLabel}>{t('progress.exercise')}</Text>
              <TouchableOpacity style={styles.picker} onPress={() => setPickerOpen(true)} activeOpacity={0.8}>
                <Text style={styles.pickerTxt} numberOfLines={1}>{exercise ?? t('progress.selectExercise')}</Text>
                <ChevronDown size={15} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Exercise picker modal */}
            <Modal visible={pickerOpen} transparent animationType="slide" onRequestClose={() => setPickerOpen(false)}>
              <Pressable style={styles.pickerBackdrop} onPress={() => setPickerOpen(false)} />
              <View style={styles.pickerSheet}>
                <View style={styles.pickerHandle} />
                <Text style={styles.pickerSheetTitle}>{t('progress.exercise')}</Text>
                <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                  {exercises.map((ex, i) => {
                    const selected = exercise === ex
                    return (
                      <TouchableOpacity
                        key={ex}
                        style={[styles.pickerItem, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}
                        onPress={() => { setExercise(ex); setPickerOpen(false) }}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.pickerItemTxt, selected && { color: accent, fontWeight: '700' }]}>{ex}</Text>
                        {selected && <Check size={15} color={accent} />}
                      </TouchableOpacity>
                    )
                  })}
                </ScrollView>
              </View>
            </Modal>

            {/* Metric pills */}
            <View style={{ marginBottom: 12 }}>
              <Text style={styles.fieldLabel}>{t('progress.metric')}</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {(['1rm', 'weight', 'reps'] as ExerciseMetric[]).map(m => (
                  <TouchableOpacity
                    key={m}
                    style={[styles.metricPill, metric === m && { backgroundColor: accent + '20', borderColor: accent + '55' }]}
                    onPress={() => setMetric(m)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.metricPillTxt, metric === m && { color: accent, fontWeight: '700' }]}>
                      {m === '1rm' ? t('progress.est1rm') : m === 'weight' ? t('home.weight') : t('workout.reps')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <LineChart labelColor={colors.textMuted} points={exercisePoints} color={accent} borderColor={colors.borderMuted} noDataLabel={t('progress.noData')} />

            {/* PR summary row */}
            {exPR && (
              <View style={styles.prSummaryRow}>
                {[
                  { label: t('progress.maxWeight'), value: `${exPR.maxWeight.toFixed(1)} ${unit}`, date: formatDateLabel(exPR.maxWeightDate) },
                  { label: t('progress.maxReps'), value: `${exPR.maxReps}`, date: formatDateLabel(exPR.maxRepsDate) },
                  { label: t('progress.est1rm'), value: `${exPR.best1RM.toFixed(1)} ${unit}`, date: formatDateLabel(exPR.best1RMDate) },
                ].map((item, i, arr) => (
                  <View key={item.label} style={[styles.prSummaryCell, i < arr.length - 1 && styles.prSummaryCellBorder]}>
                    <Text style={styles.prSummaryLabel}>{item.label}</Text>
                    <Text style={styles.prSummaryValue}>{item.value}</Text>
                    <Text style={styles.prSummaryDate}>{item.date}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* ── Volume + Consistency ── */}
          <View style={styles.card}>
            <View style={styles.cardTitleRow}>
              <View style={styles.cardIconBox}><BarChart2 size={14} color={accent} /></View>
              <Text style={styles.cardTitle}>{t('progress.volume')}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
              {(['day', 'week', 'month', 'year'] as VolumePeriod[]).map(p => (
                <TouchableOpacity
                  key={p}
                  style={[styles.periodPill, volumePeriod === p && { backgroundColor: accent + '20', borderColor: accent + '55' }]}
                  onPress={() => setVolumePeriod(p)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.periodPillTxt, volumePeriod === p && { color: accent, fontWeight: '700' }]}>
                    {p === 'day' ? t('progress.periodDay') : p === 'week' ? t('progress.periodWeek') : p === 'month' ? t('progress.periodMonth') : t('progress.periodYear')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <BarChart labelColor={colors.textMuted} bars={volumeBars} color={accent} borderColor={colors.borderMuted} noDataLabel={t('progress.noData')} />
          </View>

          {/* ── Consistency stats 2×2 ── */}
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
            {([
              { label: t('home.thisWeek').toUpperCase(), value: `${thisWeekSessions}`, sub: thisWeekSessions !== 1 ? t('history.sessions') : t('history.session'), icon: <Calendar size={13} color={accent} /> },
              { label: t('home.avgPerWeek').toUpperCase(), value: `${avgPerWeek}`, sub: t('history.sessions'), icon: <Zap size={13} color={accent} /> },
              { label: t('progress.currentStreak').toUpperCase(), value: `${currentStreak}`, sub: currentStreak !== 1 ? t('progress.days') : t('progress.day'), icon: <Flame size={13} color={accent} /> },
              { label: t('progress.lastWorkout').toUpperCase(), value: lastWorkout ?? '—', sub: '', icon: <Clock size={13} color={accent} /> },
            ] as const).map(item => (
              <View key={item.label} style={styles.statCard}>
                <View style={styles.statIconRow}>
                  {item.icon}
                  <Text style={styles.statLabel}>{item.label}</Text>
                </View>
                <Text style={[styles.statValue, item.label === t('progress.lastWorkout').toUpperCase() && { fontSize: 20 }]}>{item.value}</Text>
                {!!item.sub && <Text style={styles.statSub}>{item.sub}</Text>}
              </View>
            ))}
          </View>

          {/* ── Personal Records ── */}
          {personalRecords.length > 0 && (
            <View style={styles.card}>
              <View style={styles.cardTitleRow}>
                <View style={styles.cardIconBox}><Trophy size={14} color={accent} /></View>
                <Text style={styles.cardTitle}>{t('progress.personalRecords')}</Text>
              </View>
              <View style={styles.prTable}>
                {/* Header */}
                <View style={[styles.prRow, styles.prHeader]}>
                  <Text style={[styles.prCell, styles.prHeaderTxt, { flex: 2 }]}>{t('progress.exercise')}</Text>
                  <Text style={[styles.prCell, styles.prHeaderTxt]}>{t('progress.maxWt')}</Text>
                  <Text style={[styles.prCell, styles.prHeaderTxt]}>{t('progress.maxReps')}</Text>
                  <Text style={[styles.prCell, styles.prHeaderTxt]}>{t('progress.oneRM')}</Text>
                </View>
                {personalRecords.map((pr, i) => (
                  <View key={pr.name}>
                    {i > 0 && <View style={styles.prDivider} />}
                    <View style={styles.prRow}>
                      <Text style={[styles.prCell, styles.prNameTxt, { flex: 2 }]} numberOfLines={1}>{pr.name}</Text>
                      <View style={[styles.prCell, { gap: 1 }]}>
                        <Text style={[styles.prValTxt, { color: accent }]}>{pr.maxWeight.toFixed(1)} {unit}</Text>
                        <Text style={styles.prDateTxt}>{formatDateLabel(pr.maxWeightDate)}</Text>
                      </View>
                      <View style={[styles.prCell, { gap: 1 }]}>
                        <Text style={[styles.prValTxt, { color: accent }]}>{pr.maxReps} reps</Text>
                        <Text style={styles.prDateTxt}>{formatDateLabel(pr.maxRepsDate)}</Text>
                      </View>
                      <View style={[styles.prCell, { gap: 1 }]}>
                        <Text style={[styles.prValTxt, { color: accent }]}>{pr.best1RM.toFixed(1)} {unit}</Text>
                        <Text style={styles.prDateTxt}>{formatDateLabel(pr.best1RMDate)}</Text>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}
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
      paddingHorizontal: 20, paddingTop: 8, paddingBottom: 14,
    },
    headerCenter: { flex: 1, alignItems: 'center', gap: 2 },
    title: { fontSize: 17, fontWeight: '700', color: c.textPrimary },
    headerSub: { fontSize: 11, color: c.textMuted },
    scroll: { paddingHorizontal: 20, paddingBottom: 120, gap: 14, paddingTop: 4 },
    card: {
      backgroundColor: c.surface, borderRadius: 16,
      borderWidth: 1, borderColor: c.border, padding: 16, gap: 0,
      overflow: 'visible',
    },
    cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
    cardIconBox: {
      width: 26, height: 26, borderRadius: 8,
      backgroundColor: c.accent + '18',
      alignItems: 'center', justifyContent: 'center',
    },
    cardTitle: { fontSize: 16, fontWeight: '700', color: c.textPrimary },
    fieldLabel: { fontSize: 11, color: c.textMuted, fontWeight: '500', marginBottom: 6 },
    picker: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      backgroundColor: c.elevated, borderRadius: 12, borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 14, paddingVertical: 12,
    },
    pickerTxt: { fontSize: 14, fontWeight: '600', color: c.textPrimary, flex: 1 },
    pickerBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
    pickerSheet: {
      backgroundColor: c.surface,
      borderTopLeftRadius: 20, borderTopRightRadius: 20,
      paddingHorizontal: 0, paddingBottom: 40, maxHeight: '70%',
    },
    pickerHandle: {
      width: 36, height: 4, borderRadius: 2,
      backgroundColor: c.borderMuted, alignSelf: 'center', marginTop: 10, marginBottom: 4,
    },
    pickerSheetTitle: {
      fontSize: 13, fontWeight: '600', color: c.textMuted,
      paddingHorizontal: 20, paddingVertical: 12,
      borderBottomWidth: 1, borderBottomColor: c.border,
    },
    pickerItem: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 20, paddingVertical: 15,
    },
    pickerItemTxt: { fontSize: 15, color: c.textPrimary },
    metricPill: {
      paddingHorizontal: 14, paddingVertical: 7,
      borderRadius: 20, borderWidth: 1, borderColor: c.borderMuted,
      backgroundColor: c.elevated,
    },
    metricPillTxt: { fontSize: 12, fontWeight: '500', color: c.textMuted },
    periodPill: {
      paddingHorizontal: 12, paddingVertical: 6,
      borderRadius: 20, borderWidth: 1, borderColor: c.borderMuted,
      backgroundColor: c.elevated,
    },
    periodPillTxt: { fontSize: 12, fontWeight: '500', color: c.textMuted },
    prSummaryRow: {
      flexDirection: 'row', marginTop: 12,
      backgroundColor: c.elevated, borderRadius: 12,
      borderWidth: 1, borderColor: c.border, overflow: 'hidden',
    },
    prSummaryCell: { flex: 1, padding: 10, gap: 2 },
    prSummaryCellBorder: { borderRightWidth: 1, borderRightColor: c.border },
    prSummaryLabel: { fontSize: 9, fontWeight: '600', color: c.textMuted, letterSpacing: 0.3 },
    prSummaryValue: { fontSize: 13, fontWeight: '700', color: c.accent },
    prSummaryDate: { fontSize: 9, color: c.textMuted },
    statCard: {
      flex: 1, minWidth: '45%', backgroundColor: c.surface, borderRadius: 14,
      borderWidth: 1, borderColor: c.border, padding: 14, gap: 2,
    },
    statIconRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 4 },
    statLabel: { fontSize: 10, fontWeight: '600', color: c.textMuted, letterSpacing: 0.5 },
    statValue: { fontSize: 28, fontWeight: '800', color: c.textPrimary, lineHeight: 36 },
    statSub: { fontSize: 12, color: c.textMuted },
    prTable: { gap: 0 },
    prHeader: { paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: c.border },
    prRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 10 },
    prHeaderTxt: { fontSize: 11, fontWeight: '600', color: c.textMuted },
    prCell: { flex: 1 },
    prNameTxt: { fontSize: 13, fontWeight: '700', color: c.textPrimary },
    prValTxt: { fontSize: 12, fontWeight: '600', color: c.textPrimary },
    prDateTxt: { fontSize: 10, color: c.textMuted },
    prDivider: { height: 1, backgroundColor: c.border },
  })
}
