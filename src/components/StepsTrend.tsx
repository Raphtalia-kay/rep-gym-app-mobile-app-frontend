import { useEffect, useMemo, useState } from 'react'
import { Platform } from 'react-native'
import { Pedometer } from 'expo-sensors'
import { useTranslation } from 'react-i18next'
import TrendChart from '@/components/TrendChart'
import { api } from '@/lib/api'

const ymd = (d: Date) => d.toLocaleDateString('en-CA')

/**
 * Steps trend (W / M / 6M / Y) under the daily ring, like Apple Health:
 * summary is the daily AVERAGE, with a dashed line at the daily goal.
 * On iPhone the last 7 days are filled in from the phone's motion history (it keeps ~7 days),
 * so days the app wasn't opened still show up. Android can't read past days.
 */
export default function StepsTrend({ todayCount, goal, color, refreshKey }: {
  todayCount: number
  goal: number
  color: string
  /** change this to refetch (e.g. after pull-to-refresh or a manual save) */
  refreshKey?: number
}) {
  const { t } = useTranslation()
  const [saved, setSaved] = useState<Map<string, number>>(new Map())

  useEffect(() => {
    let active = true
    const to = new Date()
    const from = new Date(to.getFullYear(), to.getMonth() - 11, 1) // covers the 12-month "Y" view
    ;(async () => {
      let rows: { date: string; count: number }[] = []
      try {
        rows = (await api.get('/api/steps', { params: { from: ymd(from), to: ymd(to) } })).data ?? []
      } catch { return }
      const m = new Map(rows.map(r => [r.date, r.count]))
      if (active) setSaved(new Map(m))

      // iPhone: backfill the last 7 days from the phone if it counted more than we saved
      if (Platform.OS !== 'ios') return
      try {
        if (!(await Pedometer.isAvailableAsync())) return
        if (!(await Pedometer.getPermissionsAsync()).granted) return
        let changed = false
        for (let i = 1; i <= 7; i++) {
          const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - i)
          const end = new Date(start); end.setDate(end.getDate() + 1)
          const { steps } = await Pedometer.getStepCountAsync(start, end)
          const date = ymd(start)
          if (steps > (m.get(date) ?? 0)) {
            m.set(date, steps)
            changed = true
            api.put(`/api/steps/${date}`, { count: Math.min(steps, 100000) }).catch(() => {})
          }
        }
        if (changed && active) setSaved(new Map(m))
      } catch {}
    })()
    return () => { active = false }
  }, [refreshKey])

  // Today's bar follows the live pedometer / manual count on screen
  const byDate = useMemo(() => {
    const m = new Map(saved)
    const today = ymd(new Date())
    m.set(today, Math.max(m.get(today) ?? 0, todayCount))
    return m
  }, [saved, todayCount])

  return (
    <TrendChart
      valueByDate={byDate}
      mode="avg"
      unitLabel={t('steps.stepsUnit')}
      color={color}
      goal={goal}
      labels={{ range: t('steps.dailyAverage'), selected: t('steps.steps'), selectedMulti: t('steps.dailyAverage') }}
      goalHitText={(hit, days) => t('common.goalHit', { hit, days })}
    />
  )
}
