import { useState, useCallback, useEffect, useMemo } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, RefreshControl,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ChevronLeft, ChevronDown } from 'lucide-react-native'
import Svg, { Path, Circle, Rect, Line, Text as SvgText } from 'react-native-svg'
import { useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import { getUnit, toDisplay, WeightUnit } from '@/lib/unit'
import { useTranslation } from 'react-i18next'

const ACCENT = '#C8893E'

type WorkoutSet = { id: string; exerciseName: string; setNumber: number; reps: number; weight: number }
type Workout = { id: string; date: string; sets: WorkoutSet[] }

function est1RM(weight: number, reps: number) {
  if (reps === 1) return weight
  return Math.round(weight * (1 + reps / 30) * 10) / 10
}

// ── Simple line chart ──────────────────────────────────────────────────────
function LineChart({ points, color, unit: unitLabel }: {
  points: { x: string; y: number }[]
  color: string
  unit: string
}) {
  const { t } = useTranslation()
  if (points.length < 2) return (
    <View style={{ height: 120, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: 12, color: '#666' }}>{t('progress.notEnoughData')}</Text>
    </View>
  )

  const W = 320, H = 120, PX = 36, PY = 12
  const ys = points.map(p => p.y)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  const range = maxY - minY || 1

  const pts = points.map((p, i) => ({
    x: PX + (i / (points.length - 1)) * (W - PX - 10),
    y: PY + (1 - (p.y - minY) / range) * (H - PY * 2),
  }))

  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')

  const labelIdxs = points.length <= 5
    ? points.map((_, i) => i)
    : [0, Math.floor((points.length - 1) / 2), points.length - 1]

  const yLabels = [minY, (minY + maxY) / 2, maxY]

  return (
    <View style={{ alignItems: 'center' }}>
      <Svg width={W} height={H + 20}>
        {yLabels.map((v, i) => {
          const y = PY + (1 - (v - minY) / range) * (H - PY * 2)
          return (
            <Line key={i} x1={PX - 4} y1={y} x2={W - 10} y2={y}
              stroke="#2a2a2a" strokeWidth={1} strokeDasharray="3,3" />
          )
        })}
        {yLabels.map((v, i) => {
          const y = PY + (1 - (v - minY) / range) * (H - PY * 2)
          return (
            <SvgText key={i} x={PX - 6} y={y + 4} textAnchor="end"
              fontSize={8} fill="#666">{v.toFixed(1)}</SvgText>
          )
        })}
        <Path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
        {pts.map((p, i) => (
          <Circle key={i} cx={p.x} cy={p.y} r={3} fill={color} />
        ))}
        {labelIdxs.map(i => (
          <SvgText key={i} x={pts[i].x} y={H + 16} textAnchor="middle"
            fontSize={8} fill="#666">{points[i].x}</SvgText>
        ))}
      </Svg>
    </View>
  )
}

// ── Bar chart for volume ───────────────────────────────────────────────────
function BarChart({ bars, color }: { bars: { label: string; value: number }[]; color: string }) {
  if (bars.length === 0) return (
    <View style={{ height: 120, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: 12, color: '#666' }}>No data</Text>
    </View>
  )

  const W = 320, H = 120, PX = 40, PY = 10
  const maxV = Math.max(...bars.map(b => b.value), 1)
  const barW = Math.max(4, (W - PX - 10) / bars.length - 3)

  return (
    <View style={{ alignItems: 'center' }}>
      <Svg width={W} height={H + 20}>
        {[0, 0.5, 1].map((t, i) => {
          const y = PY + (1 - t) * (H - PY)
          const val = Math.round(t * maxV)
          return (
            <Line key={i} x1={PX - 4} y1={y} x2={W - 10} y2={y}
              stroke="#2a2a2a" strokeWidth={1} strokeDasharray="3,3" />
          )
        })}
        {[0, 0.5, 1].map((t, i) => {
          const y = PY + (1 - t) * (H - PY)
          const val = Math.round(t * maxV)
          return (
            <SvgText key={i} x={PX - 6} y={y + 4} textAnchor="end" fontSize={8} fill="#666">
              {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
            </SvgText>
          )
        })}
        {bars.map((b, i) => {
          const x = PX + i * ((W - PX - 10) / bars.length) + 2
          const h = Math.max(2, (b.value / maxV) * (H - PY))
          const y = H - h + PY
          return (
            <Rect key={i} x={x} y={y} width={barW} height={h}
              fill={color} rx={2} opacity={0.85} />
          )
        })}
        {bars.length <= 12 && bars.map((b, i) => {
          const x = PX + i * ((W - PX - 10) / bars.length) + 2 + barW / 2
          return (
            <SvgText key={i} x={x} y={H + 16} textAnchor="middle" fontSize={7} fill="#666">
              {b.label}
            </SvgText>
          )
        })}
      </Svg>
    </View>
  )
}

// ── Helper: format date label for chart ───────────────────────────────────
function fmtLabel(dateStr: string) {
  const [, m, d] = dateStr.split('-')
  return `${parseInt(m)}/${parseInt(d)}`
}

// ── Main screen ───────────────────────────────────────────────────────────
type Mode = 'exercise' | 'volume'
type ExerciseMetric = 'weight' | 'reps' | '1rm'
type VolumePeriod = '7d' | '30d' | '90d'

export default function ProgressScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const { t } = useTranslation()

  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [unit, setUnit] = useState<WeightUnit>('kg')

  const [mode, setMode] = useState<Mode>('exercise')
  const [metric, setMetric] = useState<ExerciseMetric>('weight')
  const [period, setPeriod] = useState<VolumePeriod>('30d')
  const [exercise, setExercise] = useState<string | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)

  const load = useCallback(async () => {
    try {
      const [res, savedUnit] = await Promise.all([api.get('/api/workouts'), getUnit()])
      setWorkouts(res.data)
      setUnit(savedUnit)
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

  // All exercise names across all workouts
  const exercises = useMemo(() => {
    const names = new Set<string>()
    for (const w of workouts) for (const s of w.sets ?? []) names.add(s.exerciseName)
    return [...names].sort()
  }, [workouts])

  // Auto-select first exercise
  useEffect(() => {
    if (exercises.length > 0 && !exercise) setExercise(exercises[0])
  }, [exercises])

  // Exercise chart points — best set per session by selected metric
  const exercisePoints = useMemo(() => {
    if (!exercise) return []
    const byDate = new Map<string, number>()
    for (const w of workouts) {
      const sets = (w.sets ?? []).filter(s =>
        s.exerciseName.trim().toLowerCase() === exercise.trim().toLowerCase()
      )
      if (sets.length === 0) continue
      let best = -Infinity
      for (const s of sets) {
        let val = 0
        if (metric === 'weight') val = toDisplay(s.weight, unit)
        else if (metric === 'reps') val = s.reps
        else val = toDisplay(est1RM(s.weight, s.reps), unit)
        if (val > best) best = val
      }
      if (best > 0) byDate.set(w.date, best)
    }
    return [...byDate.entries()].sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, y]) => ({ x: fmtLabel(date), y }))
  }, [exercise, metric, workouts, unit])

  // Volume chart — total volume per day within period
  const volumeBars = useMemo(() => {
    const days = period === '7d' ? 7 : period === '30d' ? 30 : 90
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - days + 1)
    const cutoffStr = cutoff.toISOString().split('T')[0]

    const byDate = new Map<string, number>()
    for (const w of workouts) {
      if (w.date < cutoffStr) continue
      const vol = (w.sets ?? []).reduce((s, set) => s + toDisplay(set.weight, unit) * set.reps, 0)
      byDate.set(w.date, (byDate.get(w.date) ?? 0) + vol)
    }

    // Fill all days in range
    const result: { label: string; value: number }[] = []
    for (let i = 0; i < days; i++) {
      const d = new Date(cutoff)
      d.setDate(cutoff.getDate() + i)
      const dateStr = d.toISOString().split('T')[0]
      const [, m, day] = dateStr.split('-')
      result.push({ label: `${parseInt(m)}/${parseInt(day)}`, value: byDate.get(dateStr) ?? 0 })
    }
    return result
  }, [workouts, period, unit])

  const totalVolume = useMemo(() => Math.round(volumeBars.reduce((s, b) => s + b.value, 0)), [volumeBars])
  const activeDays = useMemo(() => volumeBars.filter(b => b.value > 0).length, [volumeBars])

  const latestExVal = exercisePoints[exercisePoints.length - 1]?.y
  const prevExVal = exercisePoints[exercisePoints.length - 2]?.y
  const exDiff = latestExVal !== undefined && prevExVal !== undefined ? latestExVal - prevExVal : null

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/history')} hitSlop={8}>
          <ChevronLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('progress.title')}</Text>
        <View style={{ width: 22 }} />
      </View>

      {/* Mode toggle */}
      <View style={styles.modeRow}>
        {(['exercise', 'volume'] as Mode[]).map(m => (
          <TouchableOpacity
            key={m}
            style={[styles.modeBtn, mode === m && styles.modeBtnActive]}
            onPress={() => setMode(m)}
            activeOpacity={0.7}
          >
            <Text style={[styles.modeTxt, mode === m && styles.modeTxtActive]}>
              {m === 'exercise' ? t('progress.exercise') : t('progress.volume')}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <ActivityIndicator color={ACCENT} style={{ marginTop: 48 }} />
      ) : workouts.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTxt}>{t('progress.noWorkoutData')}</Text>
          <Text style={styles.emptyHint}>{t('progress.logWorkoutsHint')}</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ACCENT} />}
        >
          {mode === 'exercise' ? (
            <>
              {/* Exercise picker */}
              <TouchableOpacity
                style={styles.picker}
                onPress={() => setPickerOpen(v => !v)}
                activeOpacity={0.8}
              >
                <Text style={styles.pickerTxt} numberOfLines={1}>{exercise ?? t('progress.selectExercise')}</Text>
                <ChevronDown size={16} color={colors.textMuted} />
              </TouchableOpacity>

              {pickerOpen && (
                <View style={styles.pickerList}>
                  {exercises.map(ex => (
                    <TouchableOpacity
                      key={ex}
                      style={[styles.pickerItem, exercise === ex && styles.pickerItemActive]}
                      onPress={() => { setExercise(ex); setPickerOpen(false) }}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.pickerItemTxt, exercise === ex && { color: ACCENT }]}>{ex}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* Metric toggle */}
              <View style={styles.pillRow}>
                {(['weight', 'reps', '1rm'] as ExerciseMetric[]).map(m => (
                  <TouchableOpacity
                    key={m}
                    style={[styles.pill, metric === m && styles.pillActive]}
                    onPress={() => setMetric(m)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.pillTxt, metric === m && styles.pillTxtActive]} numberOfLines={1} adjustsFontSizeToFit>
                      {m === '1rm' ? t('progress.est1rm') : m === 'weight' ? `${t('workout.weight')} (${unit})` : t('workout.reps')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Stats row */}
              {latestExVal !== undefined && (
                <View style={styles.statsRow}>
                  <View style={styles.statCard}>
                    <Text style={styles.statLabel}>{t('progress.latest')}</Text>
                    <Text style={styles.statVal}>
                      {latestExVal.toFixed(1)}
                      <Text style={styles.statUnit}> {metric === 'reps' ? 'reps' : unit}</Text>
                    </Text>
                  </View>
                  {exDiff !== null && (
                    <View style={styles.statCard}>
                      <Text style={styles.statLabel}>{t('progress.vsPrevSession')}</Text>
                      <Text style={[styles.statVal, { color: exDiff >= 0 ? '#4ade80' : '#f97316' }]}>
                        {exDiff >= 0 ? '+' : ''}{exDiff.toFixed(1)}
                        <Text style={[styles.statUnit, { color: exDiff >= 0 ? '#4ade80' : '#f97316' }]}> {metric === 'reps' ? 'reps' : unit}</Text>
                      </Text>
                    </View>
                  )}
                  <View style={styles.statCard}>
                    <Text style={styles.statLabel}>{t('progress.sessions')}</Text>
                    <Text style={styles.statVal}>{exercisePoints.length}</Text>
                  </View>
                </View>
              )}

              {/* Chart */}
              <View style={styles.chartCard}>
                <Text style={styles.chartTitle}>
                  {metric === 'weight' ? `${t('progress.bestWeight')} (${unit})` : metric === 'reps' ? t('progress.bestReps') : `${t('progress.est1rm')} (${unit})`} {t('progress.perSession')}
                </Text>
                <LineChart points={exercisePoints} color={ACCENT} unit={metric === 'reps' ? 'reps' : unit} />
              </View>
            </>
          ) : (
            <>
              {/* Period toggle */}
              <View style={styles.pillRow}>
                {(['7d', '30d', '90d'] as VolumePeriod[]).map(p => (
                  <TouchableOpacity
                    key={p}
                    style={[styles.pill, period === p && styles.pillActive]}
                    onPress={() => setPeriod(p)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.pillTxt, period === p && styles.pillTxtActive]} numberOfLines={1} adjustsFontSizeToFit>
                      {p === '7d' ? t('progress.period7d') : p === '30d' ? t('progress.period30d') : t('progress.period90d')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Summary stats */}
              <View style={styles.statsRow}>
                <View style={styles.statCard}>
                  <Text style={styles.statLabel}>{t('progress.totalVolume')}</Text>
                  <Text style={styles.statVal}>
                    {totalVolume >= 1000 ? `${(totalVolume / 1000).toFixed(1)}k` : totalVolume}
                    <Text style={styles.statUnit}> {unit}</Text>
                  </Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statLabel}>{t('progress.activeDays')}</Text>
                  <Text style={styles.statVal}>{activeDays}</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statLabel}>{t('progress.avgSession')}</Text>
                  <Text style={styles.statVal}>
                    {activeDays > 0 ? Math.round(totalVolume / activeDays) : 0}
                    <Text style={styles.statUnit}> {unit}</Text>
                  </Text>
                </View>
              </View>

              {/* Volume bar chart */}
              <View style={styles.chartCard}>
                <Text style={styles.chartTitle}>{t('progress.volume')} ({unit}) {t('progress.perDay')}</Text>
                <BarChart bars={volumeBars} color={ACCENT} />
              </View>
            </>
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
      paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12,
    },
    title: { fontSize: 17, fontWeight: '700', color: c.textPrimary },
    modeRow: {
      flexDirection: 'row', marginHorizontal: 20, marginBottom: 4,
      backgroundColor: c.elevated, borderRadius: 10, padding: 3,
    },
    modeBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
    modeBtnActive: { backgroundColor: c.surface, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 4 },
    modeTxt: { fontSize: 13, fontWeight: '500', color: c.textMuted },
    modeTxtActive: { color: c.textPrimary, fontWeight: '700' },
    scroll: { paddingHorizontal: 20, paddingBottom: 120, gap: 12, paddingTop: 8 },
    picker: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      backgroundColor: c.surface, borderRadius: 10, borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 14, paddingVertical: 12,
    },
    pickerTxt: { fontSize: 14, fontWeight: '600', color: c.textPrimary, flex: 1 },
    pickerList: {
      backgroundColor: c.surface, borderRadius: 10, borderWidth: 1, borderColor: c.border,
      overflow: 'hidden', maxHeight: 200,
    },
    pickerItem: { paddingHorizontal: 14, paddingVertical: 11 },
    pickerItemActive: { backgroundColor: c.elevated },
    pickerItemTxt: { fontSize: 13, color: c.textPrimary },
    pillRow: { flexDirection: 'row', gap: 8 },
    pill: {
      flex: 1, paddingVertical: 8, alignItems: 'center',
      backgroundColor: c.elevated, borderRadius: 8, borderWidth: 1, borderColor: c.border,
    },
    pillActive: { backgroundColor: ACCENT + '18', borderColor: ACCENT + '55' },
    pillTxt: { fontSize: 12, fontWeight: '500', color: c.textMuted },
    pillTxtActive: { color: ACCENT, fontWeight: '700' },
    statsRow: { flexDirection: 'row', gap: 8 },
    statCard: {
      flex: 1, backgroundColor: c.surface, borderRadius: 12,
      borderWidth: 1, borderColor: c.border, padding: 12, gap: 3,
    },
    statLabel: { fontSize: 10, color: c.textMuted, fontWeight: '500' },
    statVal: { fontSize: 18, fontWeight: '700', color: c.textPrimary },
    statUnit: { fontSize: 11, fontWeight: '400', color: c.textSecondary },
    chartCard: {
      backgroundColor: c.surface, borderRadius: 14,
      borderWidth: 1, borderColor: c.border, padding: 16, gap: 10,
    },
    chartTitle: { fontSize: 12, fontWeight: '600', color: c.textSecondary },
    empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingTop: 100 },
    emptyTxt: { fontSize: 15, fontWeight: '600', color: c.textMuted },
    emptyHint: { fontSize: 13, color: c.borderMuted, textAlign: 'center' },
  })
}
