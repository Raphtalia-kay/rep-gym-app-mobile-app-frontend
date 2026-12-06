import { useMemo, useState } from 'react'
import { View, Text, TouchableOpacity, Platform, StyleSheet, type GestureResponderEvent } from 'react-native'
import Svg, { Path, Line, Text as SvgText } from 'react-native-svg'
import { useTranslation } from 'react-i18next'
import i18n, { localeCode } from '@/lib/i18n'
import { useTheme } from '@/context/theme'

/**
 * Apple Health style trend chart, shared by Total Lifted (Analytics) and Steps:
 *   segmented W / M / 6M / Y control → big summary number → clean bar chart.
 * Tap or drag across the bars to see one day / week / month.
 *
 * mode 'sum': bars and summary are totals (Total Lifted).
 * mode 'avg': summary is the daily average, and week/month bars are daily averages (Steps).
 *             Days with no data are left out of averages (steps are only saved on days the app is opened).
 */
export type TrendMode = 'sum' | 'avg'
type Period = 'W' | 'M' | '6M' | 'Y'
type Bucket = { start: Date; end: Date; value: number; label: string }

const PERIODS: Period[] = ['W', 'M', '6M', 'Y']
const CHART_H = 170
const AXIS_W = 40 // y-axis labels on the right, like Apple Health
const LABEL_H = 22
const FONT = Platform.OS === 'web' ? '-apple-system, BlinkMacSystemFont, system-ui, sans-serif' : undefined

const ymd = (d: Date) => d.toLocaleDateString('en-CA')
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }

// Round the top of the axis up to a tidy number (e.g. 11.5k → 12k) so gridlines land on round values without much empty space
function niceMax(v: number) {
  if (v <= 0) return 1
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (v <= m * p) return m * p
  return 10 * p
}
const short = (v: number) => (v >= 1000 ? `${+(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : `${Math.round(v)}`)

function buildBuckets(period: Period, volByDate: Map<string, number>, mode: TrendMode): Bucket[] {
  const loc = localeCode(i18n.language)
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const sum = (a: Date, b: Date) => {
    let v = 0, n = 0
    for (let d = new Date(a); d <= b; d = addDays(d, 1)) {
      const x = volByDate.get(ymd(d)) ?? 0
      v += x
      if (x > 0) n++
    }
    return mode === 'avg' ? (n ? v / n : 0) : v
  }
  const out: Bucket[] = []
  if (period === 'W' || period === 'M') {
    const days = period === 'W' ? 7 : 30
    for (let i = days - 1; i >= 0; i--) {
      const d = addDays(today, -i)
      const label = period === 'W'
        ? d.toLocaleDateString(loc, { weekday: 'narrow' })
        : (days - 1 - i) % 7 === 0 ? `${d.getDate()}` : '' // a date every 7 days
      out.push({ start: d, end: d, value: volByDate.get(ymd(d)) ?? 0, label })
    }
  } else if (period === '6M') {
    // 26 weeks, Sunday-start, last bar is this week
    const thisWeek = addDays(today, -today.getDay())
    let lastMonth = -1
    for (let i = 25; i >= 0; i--) {
      const s = addDays(thisWeek, -7 * i)
      const e = addDays(s, 6)
      const label = s.getMonth() !== lastMonth ? s.toLocaleDateString(loc, { month: 'short' }) : ''
      lastMonth = s.getMonth()
      out.push({ start: s, end: e, value: sum(s, e > today ? today : e), label })
    }
    if (out[0]) out[0].label = '' // first month is usually partial, and its label would hit the edge
  } else {
    for (let i = 11; i >= 0; i--) {
      const s = new Date(today.getFullYear(), today.getMonth() - i, 1)
      const e = new Date(s.getFullYear(), s.getMonth() + 1, 0)
      out.push({ start: s, end: e, value: sum(s, e > today ? today : e), label: s.toLocaleDateString(loc, { month: 'narrow' }) })
    }
  }
  return out
}

function rangeText(period: Period, b: Bucket | null, all: Bucket[]) {
  const loc = localeCode(i18n.language)
  const day = (d: Date, year = false) => d.toLocaleDateString(loc, { month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}) })
  if (b) {
    if (period === 'Y') return b.start.toLocaleDateString(loc, { month: 'long', year: 'numeric' })
    if (period === '6M') return `${day(b.start)} – ${day(b.end, true)}`
    return b.start.toLocaleDateString(loc, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
  }
  if (!all.length) return ''
  const today = new Date()
  return `${day(all[0].start)} – ${day(all[all.length - 1].end > today ? today : all[all.length - 1].end, true)}`
}

// Bar with only the top corners rounded
function barPath(x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h)
  return `M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h} Z`
}

export default function TrendChart({ valueByDate, mode, unitLabel, color, goal, labels, formatAxis = short, goalHitText }: {
  valueByDate: Map<string, number>
  mode: TrendMode
  unitLabel: string
  color: string
  /** optional dashed goal line, e.g. daily step goal */
  goal?: number
  /** summary labels: whole range, and a tapped bar */
  labels: { range: string; selected: string; selectedMulti?: string }
  /** axis / goal label format, e.g. litres for water */
  formatAxis?: (v: number) => string
  /** "Goal hit 5 of 7 days" under the summary (needs goal) */
  goalHitText?: (hit: number, days: number) => string
}) {
  const { t } = useTranslation()
  const { colors, isDark } = useTheme()
  const [period, setPeriod] = useState<Period>('W')
  const [selected, setSelected] = useState<number | null>(null)
  const [width, setWidth] = useState(0)

  const buckets = useMemo(() => buildBuckets(period, valueByDate, mode), [period, valueByDate, mode])
  const total = useMemo(() => {
    if (mode === 'sum') return buckets.reduce((s, b) => s + b.value, 0)
    // daily average across the whole range (days with data only)
    if (!buckets.length) return 0
    let v = 0, n = 0
    for (let d = new Date(buckets[0].start); d <= buckets[buckets.length - 1].end; d = addDays(d, 1)) {
      const x = valueByDate.get(ymd(d)) ?? 0
      if (x > 0) { v += x; n++ }
    }
    return n ? v / n : 0
  }, [buckets, mode, valueByDate])
  const sel = selected !== null ? buckets[selected] ?? null : null
  const shown = sel ? sel.value : total

  const plotW = Math.max(0, width - AXIS_W)
  const slot = buckets.length ? plotW / buckets.length : 0
  const barW = Math.max(2, slot * (buckets.length > 12 ? 0.62 : 0.55))
  // How many days in the range reached the goal (days up to today)
  const goalHit = useMemo(() => {
    if (!goal || !goalHitText || !buckets.length) return null
    const today = new Date(); today.setHours(0, 0, 0, 0)
    const last = buckets[buckets.length - 1].end > today ? today : buckets[buckets.length - 1].end
    let hit = 0, days = 0
    for (let d = new Date(buckets[0].start); d <= last; d = addDays(d, 1)) {
      days++
      if ((valueByDate.get(ymd(d)) ?? 0) >= goal) hit++
    }
    return { hit, days }
  }, [goal, goalHitText, buckets, valueByDate])

  const top = niceMax(Math.max(...buckets.map(b => b.value), goal ?? 0, 0))
  const yOf = (v: number) => CHART_H - (v / top) * (CHART_H - 8)

  // Tap / drag across the chart to pick a bar; release keeps it selected, tap the same bar again to clear
  const pick = (e: GestureResponderEvent) => {
    if (!slot) return
    const i = Math.min(buckets.length - 1, Math.max(0, Math.floor(e.nativeEvent.locationX / slot)))
    setSelected(i)
  }

  const trackBg = isDark ? '#1C1C1E' : '#E9E9EB'
  const thumbBg = isDark ? '#3A3A3C' : '#FFFFFF'
  const segLabel: Record<Period, string> = { W: t('progress.segW'), M: t('progress.segM'), '6M': t('progress.seg6M'), Y: t('progress.segY') }

  return (
    <View>
      {/* Segmented control */}
      <View style={[st.track, { backgroundColor: trackBg }]} accessibilityRole="tablist">
        {PERIODS.map(p => {
          const on = p === period
          return (
            <TouchableOpacity
              key={p}
              style={[st.seg, on && [st.segOn, { backgroundColor: thumbBg }]]}
              onPress={() => { setPeriod(p); setSelected(null) }}
              activeOpacity={0.7}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
            >
              <Text style={[st.segTxt, { color: colors.textPrimary }, on && st.segTxtOn]}>{segLabel[p]}</Text>
            </TouchableOpacity>
          )
        })}
      </View>

      {/* Summary: total for the range, or the tapped bar */}
      <View style={st.summary}>
        <Text style={[st.kicker, { color: colors.textSecondary }]}>{(sel ? (period === 'W' || period === 'M' ? labels.selected : labels.selectedMulti ?? labels.selected) : labels.range).toUpperCase()}</Text>
        <Text style={[st.big, { color: colors.textPrimary }]}>
          {Math.round(shown).toLocaleString()}
          <Text style={[st.unit, { color: colors.textSecondary }]}> {unitLabel}</Text>
        </Text>
        <Text style={[st.range, { color: colors.textSecondary }]}>{rangeText(period, sel, buckets)}</Text>
        {!sel && goalHit && goalHitText && (
          <Text style={[st.range, { color: goalHit.hit > 0 ? color : colors.textMuted, fontWeight: '600', marginTop: 4 }]}>
            {goalHitText(goalHit.hit, goalHit.days)}
          </Text>
        )}
      </View>

      {/* Chart */}
      <View onLayout={e => setWidth(e.nativeEvent.layout.width)} style={{ height: CHART_H + LABEL_H }}>
        {width > 0 && (
          <Svg width={width} height={CHART_H + LABEL_H}>
            {/* gridlines + right-hand axis */}
            {[0, 0.5, 1].map(f => {
              const y = yOf(top * f)
              return (
                <Line key={f} x1={0} y1={y} x2={plotW} y2={y}
                  stroke={f === 0 ? colors.borderMuted : colors.border} strokeWidth={f === 0 ? 1 : StyleSheet.hairlineWidth || 0.5} />
              )
            })}
            {[0.5, 1].map(f => (goal && Math.abs(yOf(top * f) - yOf(goal)) < 14) ? null : (
              <SvgText key={f} x={plotW + 6} y={yOf(top * f) + 4} fontSize={11} fontFamily={FONT} fill={colors.textMuted}>{formatAxis(top * f)}</SvgText>
            ))}
            <SvgText x={plotW + 6} y={yOf(0) + 4} fontSize={11} fontFamily={FONT} fill={colors.textMuted}>0</SvgText>

            {/* bars (empty days draw nothing) */}
            {buckets.map((b, i) => {
              if (b.value <= 0) return null
              const h = Math.max(3, CHART_H - yOf(b.value))
              const x = i * slot + (slot - barW) / 2
              return (
                <Path key={i} d={barPath(x, CHART_H - h, barW, h, Math.min(4, barW / 2))}
                  fill={color} opacity={sel && selected !== i ? 0.3 : 1} />
              )
            })}

            {/* goal line (dashed), labelled on the axis side */}
            {!!goal && goal > 0 && (
              <>
                <Line x1={0} y1={yOf(goal)} x2={plotW} y2={yOf(goal)} stroke={colors.textMuted} strokeWidth={1} strokeDasharray="4,4" />
                <SvgText x={plotW + 6} y={yOf(goal) + 4} fontSize={11} fontWeight="600" fontFamily={FONT} fill={colors.textSecondary}>{formatAxis(goal)}</SvgText>
              </>
            )}

            {/* selection guide line */}
            {sel && selected !== null && (
              <Line x1={selected * slot + slot / 2} y1={0} x2={selected * slot + slot / 2}
                y2={sel.value > 0 ? CHART_H - Math.max(3, CHART_H - yOf(sel.value)) - 3 : CHART_H}
                stroke={colors.textMuted} strokeWidth={1} strokeDasharray="2,3" />
            )}

            {/* x labels */}
            {buckets.map((b, i) => {
              if (!b.label) return null
              // M / 6M labels start at their bar (like Apple Health); one that would run into the axis is right-aligned instead
              const leftAligned = period === 'M' || period === '6M'
              const approxW = b.label.length * 6.5
              const atEdge = leftAligned && i * slot + approxW > plotW
              const x = atEdge ? plotW : leftAligned ? i * slot + 1 : i * slot + slot / 2
              return (
                <SvgText key={`l${i}`} x={x} y={CHART_H + 16} textAnchor={atEdge ? 'end' : leftAligned ? 'start' : 'middle'}
                  fontSize={11} fontFamily={FONT} fill={colors.textMuted}>{b.label}</SvgText>
              )
            })}
          </Svg>
        )}
        {/* touch layer over the plot area */}
        <View
          style={[StyleSheet.absoluteFill, { right: AXIS_W, bottom: LABEL_H }]}
          onStartShouldSetResponder={() => true}
          onResponderGrant={e => {
            const i = slot ? Math.min(buckets.length - 1, Math.max(0, Math.floor(e.nativeEvent.locationX / slot))) : null
            setSelected(prev => (prev === i ? null : i))
          }}
          onMoveShouldSetResponder={() => false}
          onResponderMove={pick}
          onResponderTerminationRequest={() => true}
        />
      </View>
    </View>
  )
}

const st = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: 9, padding: 2, marginBottom: 16 },
  seg: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 6, borderRadius: 7 },
  segOn: { shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  segTxt: { fontSize: 13, fontWeight: '500' },
  segTxtOn: { fontWeight: '600' },
  summary: { marginBottom: 12 },
  kicker: { fontSize: 12, fontWeight: '600', letterSpacing: 0.4 },
  big: { fontSize: 30, fontWeight: '700', marginTop: 2, fontVariant: ['tabular-nums'] },
  unit: { fontSize: 16, fontWeight: '600' },
  range: { fontSize: 13, marginTop: 1 },
})
