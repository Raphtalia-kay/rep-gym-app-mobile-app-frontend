import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import TrendChart from '@/components/TrendChart'
import { toDisplay, type WeightUnit } from '@/lib/unit'

type Workout = { date: string; sets?: { weight: number; reps: number }[] }

/** "Total Lifted" (weight × reps, all sets) on the shared Apple Health style chart. */
export default function VolumeChart({ workouts, unit, color }: { workouts: Workout[]; unit: WeightUnit; color: string }) {
  const { t } = useTranslation()
  const byDate = useMemo(() => {
    const m = new Map<string, number>()
    for (const w of workouts) {
      const v = (w.sets ?? []).reduce((s, set) => s + toDisplay(set.weight, unit) * set.reps, 0)
      m.set(w.date, (m.get(w.date) ?? 0) + v)
    }
    return m
  }, [workouts, unit])
  return (
    <TrendChart
      valueByDate={byDate}
      mode="sum"
      unitLabel={unit}
      color={color}
      labels={{ range: t('progress.total'), selected: t('progress.lifted') }}
    />
  )
}
