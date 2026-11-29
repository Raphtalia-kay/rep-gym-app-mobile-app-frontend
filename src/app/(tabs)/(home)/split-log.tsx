import { useState, useEffect, useMemo, useCallback } from 'react'
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ChevronLeft, ChevronRight } from 'lucide-react-native'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import { getUnit, toDisplay, WeightUnit } from '@/lib/unit'
import { useTranslation } from 'react-i18next'
import i18n, { localeCode } from '@/lib/i18n'

type SetRow = {
  id: string
  date: string
  exerciseName: string
  setNumber: number
  reps: number
  partialReps: number
  weight: number
  notes: string | null
}

type DateGroup = {
  date: string
  label: string
  sets: SetRow[]
}

function formatDateLabel(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString(localeCode(i18n.language), {
    weekday: 'short', month: 'short', day: 'numeric',
  })
}

export default function SplitLogScreen() {
  const { splitId, splitName } = useLocalSearchParams<{ splitId: string; splitName: string }>()
  const router = useRouter()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const { t } = useTranslation()
  const [groups, setGroups] = useState<DateGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [unit, setUnit] = useState<WeightUnit>('kg')

  const totalSets = useMemo(() => groups.reduce((sum, g) => sum + g.sets.length, 0), [groups])

  const load = useCallback(async () => {
    setLoadError(false)
    try {
      const [res, u] = await Promise.all([api.get('/api/workouts'), getUnit()])
      setUnit(u)
      const workouts = (res.data ?? []).filter((w: any) => w.splitId === splitId)
      const map = new Map<string, SetRow[]>()
      for (const w of workouts) {
        const existing = map.get(w.date) ?? []
        for (const s of w.sets ?? []) {
          existing.push({ ...s, date: w.date })
        }
        map.set(w.date, existing)
      }
      const sorted = [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
      setGroups(sorted.map(([date, sets]) => ({
        date,
        label: formatDateLabel(date),
        sets: sets.sort((a, b) => a.exerciseName.localeCompare(b.exerciseName) || a.setNumber - b.setNumber),
      })))
    } catch { setLoadError(true) }
  }, [splitId])

  useEffect(() => {
    setLoading(true)
    load().finally(() => setLoading(false))
  }, [load])

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={8}>
          <ChevronLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.title}>{splitName}</Text>
          {!loading && (
            <Text style={styles.headerSub}>
              {totalSets} {totalSets !== 1 ? 'sets' : 'set'}
              {'  ·  '}
              {groups.length} {groups.length !== 1 ? 'sessions' : 'session'}
            </Text>
          )}
        </View>
        <View style={{ width: 22 }} />
      </View>

      {loading ? (
        <ActivityIndicator color={colors.accent} style={{ marginTop: 48 }} />
      ) : loadError ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTxt}>{t('common.loadError')}</Text>
          <TouchableOpacity onPress={load} style={styles.retryBtn} activeOpacity={0.7}>
            <Text style={styles.retryTxt}>{t('common.retry')}</Text>
          </TouchableOpacity>
        </View>
      ) : groups.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTxt}>No sets logged for this split yet</Text>
        </View>
      ) : (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {groups.map(g => (
            <View key={g.date} style={styles.dateGroup}>
              <TouchableOpacity
                style={styles.dateHeader}
                onPress={() => router.push(`/(tabs)/(home)/workout-detail?date=${g.date}`)}
                activeOpacity={0.7}
              >
                <Text style={styles.dateLabel}>{g.label}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={styles.dateSets}>{g.sets.length} sets</Text>
                  <ChevronRight size={13} color={colors.borderMuted} />
                </View>
              </TouchableOpacity>
              {g.sets.map((s, i) => (
                <View key={s.id}>
                  {i > 0 && <View style={styles.divider} />}
                  <View style={styles.setRow}>
                    <View style={styles.setLeft}>
                      <Text style={styles.exName}>{s.exerciseName}</Text>
                      {s.notes ? <Text style={styles.notes} numberOfLines={1}>{s.notes}</Text> : null}
                    </View>
                    <View style={styles.setRight}>
                      <Text style={styles.setNum}>Set {s.setNumber}</Text>
                      <Text style={styles.setVal}>
                        {s.weight > 0 ? `${toDisplay(s.weight, unit)} ${unit}` : 'BW'}
                        {'  ×  '}
                        {s.partialReps > 0 ? `${s.reps}+${s.partialReps}` : s.reps} reps
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          ))}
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
      paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16,
    },
    headerCenter: { flex: 1, alignItems: 'center', gap: 2 },
    title: { fontSize: 17, fontWeight: '700', color: c.textPrimary },
    headerSub: { fontSize: 11, color: c.textMuted },
    scroll: { paddingHorizontal: 20, paddingBottom: 120, gap: 12 },
    dateGroup: {
      backgroundColor: c.surface, borderRadius: 16,
      borderWidth: 1, borderColor: c.border, overflow: 'hidden',
    },
    dateHeader: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 14, paddingVertical: 12,
      borderBottomWidth: 1, borderBottomColor: c.border,
    },
    dateLabel: { fontSize: 13, fontWeight: '700', color: c.textPrimary },
    dateSets: { fontSize: 11, color: c.textMuted },
    setRow: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 14, paddingVertical: 12,
    },
    setLeft: { flex: 1, gap: 2 },
    setRight: { alignItems: 'flex-end', gap: 2 },
    exName: { fontSize: 13, fontWeight: '600', color: c.textPrimary },
    notes: { fontSize: 11, color: c.textMuted, fontStyle: 'italic' },
    setNum: { fontSize: 11, color: c.textMuted },
    setVal: { fontSize: 13, fontWeight: '500', color: c.textSecondary },
    divider: { height: 1, backgroundColor: c.border, marginHorizontal: 14 },
    empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingTop: 100 },
    emptyTxt: { fontSize: 15, fontWeight: '600', color: c.textMuted },
    retryBtn: { marginTop: 4, paddingHorizontal: 20, paddingVertical: 8, borderRadius: 8, backgroundColor: c.accent },
    retryTxt: { fontSize: 14, fontWeight: '600', color: '#fff' },
  })
}
