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

type Split = { id: string; name: string }

type SetRow = {
  id: string
  date: string
  splitId: string | null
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
  splitId: string | null
  sets: SetRow[]
}

function formatDateLabel(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString(localeCode(i18n.language), {
    weekday: 'short', month: 'short', day: 'numeric',
  })
}

export default function SplitLogScreen() {
  const { splitId: initSplitId, splitName } = useLocalSearchParams<{ splitId: string; splitName: string }>()
  const router = useRouter()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const { t } = useTranslation()

  const [splits, setSplits] = useState<Split[]>([])
  const [allGroups, setAllGroups] = useState<DateGroup[]>([])
  // null = All splits; a splitId string = filter to that split
  const [filterSplitId, setFilterSplitId] = useState<string | null>(initSplitId ?? null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [unit, setUnit] = useState<WeightUnit>('kg')

  const load = useCallback(async () => {
    setLoadError(false)
    try {
      const [workoutsRes, splitsRes, u] = await Promise.all([
        api.get('/api/workouts'),
        api.get('/api/splits'),
        getUnit(),
      ])
      setUnit(u)
      setSplits(splitsRes.data ?? [])

      const workouts: any[] = workoutsRes.data ?? []
      const map = new Map<string, SetRow[]>()
      for (const w of workouts) {
        const existing = map.get(w.date) ?? []
        for (const s of w.sets ?? []) {
          existing.push({ ...s, date: w.date, splitId: w.splitId ?? null })
        }
        map.set(w.date, existing)
      }
      const sorted = [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
      // Determine the splitId for each date group from first set
      setAllGroups(sorted.map(([date, sets]) => ({
        date,
        label: formatDateLabel(date),
        splitId: sets[0]?.splitId ?? null,
        sets: sets.sort((a, b) => a.exerciseName.localeCompare(b.exerciseName) || a.setNumber - b.setNumber),
      })))
    } catch { setLoadError(true) }
  }, [])

  useEffect(() => {
    setLoading(true)
    load().finally(() => setLoading(false))
  }, [load])

  const groups = useMemo(() =>
    filterSplitId === null
      ? allGroups
      : allGroups.filter(g => g.splitId === filterSplitId),
    [allGroups, filterSplitId],
  )

  const totalSets = useMemo(() => groups.reduce((sum, g) => sum + g.sets.length, 0), [groups])

  const activeSplitName = filterSplitId
    ? (splits.find(s => s.id === filterSplitId)?.name ?? splitName ?? '')
    : 'All splits'

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={8}>
          <ChevronLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.title}>Workout Log</Text>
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

      {/* Split filter pills */}
      {!loading && splits.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0, marginBottom: 10 }}
          contentContainerStyle={{ paddingHorizontal: 20, gap: 8, alignItems: 'center' }}
        >
          <TouchableOpacity
            style={[styles.pill, filterSplitId === null && styles.pillActive]}
            onPress={() => setFilterSplitId(null)}
            activeOpacity={0.7}
          >
            <Text style={[styles.pillTxt, filterSplitId === null && styles.pillTxtActive]}>All splits</Text>
          </TouchableOpacity>
          {splits.map(s => (
            <TouchableOpacity
              key={s.id}
              style={[styles.pill, filterSplitId === s.id && styles.pillActive]}
              onPress={() => setFilterSplitId(s.id)}
              activeOpacity={0.7}
            >
              <Text style={[styles.pillTxt, filterSplitId === s.id && styles.pillTxtActive]}>{s.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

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
          <Text style={styles.emptyTxt}>No sets logged{filterSplitId ? ` for ${activeSplitName}` : ''} yet</Text>
        </View>
      ) : (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {groups.map(g => {
            const groupSplitName = g.splitId ? splits.find(s => s.id === g.splitId)?.name : null
            return (
              <View key={g.date} style={styles.dateGroup}>
                <TouchableOpacity
                  style={styles.dateHeader}
                  onPress={() => router.push(`/(tabs)/(home)/workout-detail?date=${g.date}`)}
                  activeOpacity={0.7}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={styles.dateLabel}>{g.label}</Text>
                    {filterSplitId === null && groupSplitName && (
                      <View style={styles.splitBadge}>
                        <Text style={styles.splitBadgeTxt}>{groupSplitName}</Text>
                      </View>
                    )}
                  </View>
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
            )
          })}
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
    pill: {
      paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20,
      borderWidth: 1, borderColor: c.borderMuted, backgroundColor: c.elevated,
    },
    pillActive: { backgroundColor: c.accent + '18', borderColor: c.accent + '55' },
    pillTxt: { fontSize: 12, fontWeight: '500', color: c.textMuted },
    pillTxtActive: { fontSize: 12, fontWeight: '700', color: c.accent },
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
    splitBadge: {
      backgroundColor: c.accent + '18', borderRadius: 6,
      paddingHorizontal: 7, paddingVertical: 2,
      borderWidth: 1, borderColor: c.accent + '44',
    },
    splitBadgeTxt: { fontSize: 10, fontWeight: '700', color: c.accent },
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
