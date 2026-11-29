import { useState, useCallback, useEffect, useMemo } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, RefreshControl, TextInput,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ChevronLeft, ChevronRight, Dumbbell, ClipboardList, TrendingUp, Search, X } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import i18n, { localeCode } from '@/lib/i18n'

type Split = { id: string; name: string }

type WorkoutSet = {
  id: string
  exerciseName: string
  setNumber: number
  reps: number
  weight: number
}

type Workout = {
  id: string
  date: string
  splitId: string | null
  sets: WorkoutSet[]
}

type DayGroup = {
  date: string
  dayNum: string
  dayName: string
  monthName: string
  exerciseNames: string[]
  exerciseCount: number
  totalSets: number
  splitId: string | null
}

function parseDateParts(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00')
  return {
    dayNum: d.getDate().toString(),
    dayName: d.toLocaleDateString(localeCode(i18n.language), { weekday: 'short' }).toUpperCase(),
    monthName: d.toLocaleDateString(localeCode(i18n.language), { month: 'short' }).toUpperCase(),
  }
}

function groupByDate(workouts: Workout[]): DayGroup[] {
  const map = new Map<string, Workout[]>()
  for (const w of workouts) {
    const existing = map.get(w.date) ?? []
    existing.push(w)
    map.set(w.date, existing)
  }
  const sorted = [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  return sorted.map(([date, ws]) => {
    const names = [...new Set(ws.flatMap(w => w.sets?.map(s => s.exerciseName) ?? []))]
    const totalSets = ws.reduce((acc, w) => acc + (w.sets?.length ?? 0), 0)
    const { dayNum, dayName, monthName } = parseDateParts(date)
    const splitId = ws[0]?.splitId ?? null
    return { date, dayNum, dayName, monthName, exerciseNames: names, exerciseCount: names.length, totalSets, splitId }
  })
}

function isToday(dateStr: string) {
  return dateStr === new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' })
}

export default function HistoryScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const { t } = useTranslation()
  const [groups, setGroups] = useState<DayGroup[]>([])
  const [splits, setSplits] = useState<Split[]>([])
  const [selectedSplitId, setSelectedSplitId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const PAGE_SIZE = 15

  const load = useCallback(async () => {
    setLoadError(false)
    try {
      const [workoutsRes, splitsRes] = await Promise.all([
        api.get('/api/workouts'),
        api.get('/api/splits'),
      ])
      setGroups(groupByDate(workoutsRes.data))
      setSplits(splitsRes.data)
    } catch { setLoadError(true) }
  }, [])

  const filteredGroups = useMemo(() => {
    let result = groups
    if (selectedSplitId) result = result.filter(g => g.splitId === selectedSplitId)
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase()
      result = result.filter(g => g.exerciseNames.some(n => n.toLowerCase().includes(q)))
    }
    return result
  }, [groups, selectedSplitId, searchQuery])

  // Reset page whenever filter or search changes
  useEffect(() => { setPage(1) }, [selectedSplitId, searchQuery])

  const pagedGroups = useMemo(() => filteredGroups.slice(0, page * PAGE_SIZE), [filteredGroups, page])
  const hasMore = filteredGroups.length > pagedGroups.length

  useEffect(() => {
    setLoading(true)
    load().finally(() => setLoading(false))
  }, [load])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await load()
    setRefreshing(false)
  }, [load])

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.replace('/(tabs)/profile')} hitSlop={8}>
          <ChevronLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.title}>{t('history.title')}</Text>
          {!loading && (
            <Text style={styles.headerSub}>{filteredGroups.length} {filteredGroups.length !== 1 ? t('history.sessions') : t('history.session')}</Text>
          )}
        </View>
        <TouchableOpacity onPress={() => router.push('/(tabs)/progress')} hitSlop={8}>
          <TrendingUp size={20} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* Search bar */}
      <View style={styles.searchRow}>
        <Search size={15} color={colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder={t('history.searchPlaceholder')}
          placeholderTextColor={colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
          returnKeyType="search"
          autoCorrect={false}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={8}>
            <X size={14} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Split filter */}
      {!loading && splits.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0, marginBottom: 8 }}
          contentContainerStyle={{ paddingHorizontal: 20, gap: 8, alignItems: 'center' }}
        >
          <TouchableOpacity
            style={[styles.filterPill, selectedSplitId === null && styles.filterPillActive]}
            onPress={() => setSelectedSplitId(null)}
            activeOpacity={0.7}
          >
            <Text style={[styles.filterPillTxt, selectedSplitId === null && styles.filterPillTxtActive]}>{t('history.all')}</Text>
          </TouchableOpacity>
          {splits.map(s => (
            <TouchableOpacity
              key={s.id}
              style={[styles.filterPill, selectedSplitId === s.id && styles.filterPillActive]}
              onPress={() => setSelectedSplitId(s.id)}
              activeOpacity={0.7}
            >
              <Text style={[styles.filterPillTxt, selectedSplitId === s.id && styles.filterPillTxtActive]}>{s.name}</Text>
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
      ) : filteredGroups.length === 0 ? (
        <View style={styles.empty}>
          <ClipboardList size={44} color={colors.border} />
          <Text style={styles.emptyTxt}>{groups.length === 0 ? t('history.noWorkouts') : t('history.noResults')}</Text>
          <Text style={styles.emptyHint}>{groups.length === 0 ? t('history.noWorkoutsHint') : t('history.noResultsHint')}</Text>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
        >
          {pagedGroups.map(g => {
            const today = isToday(g.date)
            return (
              <TouchableOpacity
                key={g.date}
                style={[styles.card, today && styles.cardToday]}
                activeOpacity={0.75}
                onPress={() => router.push(`/(tabs)/(home)/workout-detail?date=${g.date}`)}
              >
                {/* Date badge */}
                <View style={[styles.dateBadge, today && { backgroundColor: colors.accent + '22' }]}>
                  <Text style={[styles.badgeDayName, today && { color: colors.accent }]}>{g.dayName}</Text>
                  <Text style={[styles.badgeDayNum, today && { color: colors.accent }]}>{g.dayNum}</Text>
                  <Text style={[styles.badgeMonth, today && { color: colors.accent }]}>{g.monthName}</Text>
                </View>

                {/* Content */}
                <View style={styles.cardContent}>
                  <View style={styles.cardTopRow}>
                    {today && <Text style={styles.todayBadge}>{t('common.today')}</Text>}
                    {g.splitId && splits.find(s => s.id === g.splitId) && (
                      <View style={styles.splitBadge}>
                        <Text style={styles.splitBadgeTxt}>{splits.find(s => s.id === g.splitId)!.name}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.exerciseList} numberOfLines={2}>
                    {g.exerciseNames.join(' · ')}
                  </Text>
                  <View style={styles.metaRow}>
                    <Dumbbell size={11} color={colors.textMuted} />
                    <Text style={styles.metaTxt}>
                      {g.exerciseCount} {g.exerciseCount !== 1 ? t('history.exercises') : t('history.exercise')} · {g.totalSets} {t('history.sets')}
                    </Text>
                  </View>
                </View>

                <ChevronRight size={16} color={colors.borderMuted} />
              </TouchableOpacity>
            )
          })}
          {hasMore && (
            <TouchableOpacity style={styles.loadMore} onPress={() => setPage(p => p + 1)} activeOpacity={0.7}>
              <Text style={styles.loadMoreTxt}>{t('history.loadMore')} ({filteredGroups.length - pagedGroups.length} {t('history.remaining')})</Text>
            </TouchableOpacity>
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
      paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16,
    },
    headerCenter: { flex: 1, alignItems: 'center', gap: 2 },
    title: { fontSize: 17, fontWeight: '700', color: c.textPrimary },
    headerSub: { fontSize: 11, color: c.textMuted },
    scroll: { paddingHorizontal: 20, paddingBottom: 120, gap: 10 },
    card: {
      flexDirection: 'row', alignItems: 'center', gap: 14,
      backgroundColor: c.surface,
      borderRadius: 16, borderWidth: 1, borderColor: c.border,
      paddingVertical: 14, paddingHorizontal: 14,
    },
    cardToday: {
      borderColor: c.accent + '55',
    },
    dateBadge: {
      width: 48, alignItems: 'center', gap: 1,
      backgroundColor: c.elevated, borderRadius: 10, paddingVertical: 8,
    },
    badgeDayName: { fontSize: 9, fontWeight: '600', color: c.textMuted, letterSpacing: 0.5 },
    badgeDayNum: { fontSize: 20, fontWeight: '800', color: c.textPrimary, lineHeight: 24 },
    badgeMonth: { fontSize: 9, fontWeight: '600', color: c.textMuted, letterSpacing: 0.5 },
    cardContent: { flex: 1, gap: 4 },
    cardTopRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
    splitBadge: {
      backgroundColor: c.accent + '18', borderRadius: 6,
      paddingHorizontal: 7, paddingVertical: 2,
      borderWidth: 1, borderColor: c.accent + '44',
    },
    splitBadgeTxt: { fontSize: 10, fontWeight: '700', color: c.accent },
    todayBadge: {
      fontSize: 10, fontWeight: '700', color: c.accent,
    },
    exerciseList: { fontSize: 13, fontWeight: '500', color: c.textPrimary, lineHeight: 18 },
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    metaTxt: { fontSize: 11, color: c.textMuted },
    empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingTop: 100 },
    emptyTxt: { fontSize: 15, fontWeight: '600', color: c.textMuted },
    emptyHint: { fontSize: 13, color: c.borderMuted, textAlign: 'center' },
    retryBtn: { marginTop: 4, paddingHorizontal: 20, paddingVertical: 8, borderRadius: 8, backgroundColor: c.accent },
    retryTxt: { fontSize: 14, fontWeight: '600', color: '#fff' },
    filterPill: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: c.borderMuted, backgroundColor: c.elevated },
    filterPillActive: { backgroundColor: c.accent + '18', borderColor: c.accent + '55' },
    filterPillTxt: { fontSize: 12, fontWeight: '500', color: c.textMuted },
    filterPillTxtActive: { fontSize: 12, fontWeight: '700', color: c.accent },
    searchRow: {
      flexDirection: 'row', alignItems: 'center', gap: 8,
      marginHorizontal: 20, marginBottom: 10,
      backgroundColor: c.elevated, borderRadius: 10, borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 12, paddingVertical: 9,
    },
    searchInput: { flex: 1, fontSize: 14, color: c.textPrimary, padding: 0 },
    loadMore: {
      marginTop: 4, paddingVertical: 14, alignItems: 'center',
      backgroundColor: c.elevated, borderRadius: 12, borderWidth: 1, borderColor: c.border,
    },
    loadMoreTxt: { fontSize: 13, fontWeight: '600', color: c.textSecondary },
  })
}
