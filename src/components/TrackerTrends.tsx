import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { useTranslation } from 'react-i18next'
import TrendChart from '@/components/TrendChart'
import { useTheme } from '@/context/theme'
import { api } from '@/lib/api'

/**
 * Shared pieces for the tracker screens (Steps, Water, Protein, Calories):
 *   ViewSwitch  – Date label and Trends at the top, so the chart never makes the logging screen longer
 *   TrendCard   – the card the chart sits in
 *   MetricTrend – W / M / 6M / Y daily-average chart for water / protein / calories
 */
export type TrackerView = 'today' | 'trends'

export function ViewSwitch({ value, onChange, dateLabel }: {
  value: TrackerView
  onChange: (v: TrackerView) => void
  dateLabel: string
}) {
  const { t } = useTranslation()
  const { colors, isDark } = useTheme()
  const opts: { v: TrackerView; label: string }[] = [
    { v: 'today', label: dateLabel },
    { v: 'trends', label: t('common.trends') },
  ]
  return (
    <View style={[st.track, { backgroundColor: isDark ? '#1C1C1E' : '#E9E9EB' }]} accessibilityRole="tablist">
      {opts.map(o => {
        const on = o.v === value
        return (
          <TouchableOpacity
            key={o.v}
            style={[st.seg, on && [st.segOn, { backgroundColor: isDark ? '#3A3A3C' : '#FFFFFF' }]]}
            onPress={() => onChange(o.v)}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
            <Text style={[st.segTxt, { color: colors.textPrimary }, on && st.segTxtOn]}>{o.label}</Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

export function TrendCard({ children }: { children: ReactNode }) {
  const { colors } = useTheme()
  return (
    <View style={[st.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>{children}</View>
  )
}

const ymd = (d: Date) => d.toLocaleDateString('en-CA')
// 1000 → "1 L", 1250 → "1.25 L", 1500 → "1.5 L", 500 → "500 ml"
const litres = (v: number) => (v >= 1000 ? `${+(v / 1000).toFixed(2)} L` : `${Math.round(v)} ml`)
const kshort = (v: number) => (v >= 1000 ? `${+(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : `${Math.round(v)}`)

type Metric = 'water' | 'protein' | 'calories'
const UNIT: Record<Metric, string> = { water: 'ml', protein: 'g', calories: 'kcal' }

export function MetricTrend({ metric, todayValue, goal, color, refreshKey }: {
  metric: Metric
  /** live value for today from the screen (so a just-added glass shows up at once) */
  todayValue: number
  goal: number
  color: string
  refreshKey?: number
}) {
  const { t } = useTranslation()
  const [saved, setSaved] = useState<Map<string, number>>(new Map())

  useEffect(() => {
    let active = true
    const to = new Date()
    const from = new Date(to.getFullYear(), to.getMonth() - 11, 1) // covers the 12-month "Y" view
    api.get(`/api/trends/${metric}`, { params: { from: ymd(from), to: ymd(to) } })
      .then(res => { if (active) setSaved(new Map((res.data ?? []).map((r: { date: string; value: number }) => [r.date, Number(r.value)]))) })
      .catch(() => {})
    return () => { active = false }
  }, [metric, refreshKey])

  const byDate = useMemo(() => {
    const m = new Map(saved)
    const today = ymd(new Date())
    if (todayValue > 0) m.set(today, todayValue)
    return m
  }, [saved, todayValue])

  return (
    <TrendChart
      valueByDate={byDate}
      mode="avg"
      unitLabel={UNIT[metric]}
      color={color}
      goal={goal}
      formatAxis={metric === 'water' ? litres : kshort}
      labels={{ range: t('common.dailyAverage'), selected: t('common.total'), selectedMulti: t('common.dailyAverage') }}
      goalHitText={(hit, days) => t('common.goalHit', { hit, days })}
    />
  )
}

const st = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: 9, padding: 2, marginBottom: 16 },
  seg: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 7, borderRadius: 7 },
  segOn: { shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  segTxt: { fontSize: 13, fontWeight: '500' },
  segTxtOn: { fontWeight: '600' },
  card: { borderRadius: 16, borderWidth: 1, padding: 16 },
})
