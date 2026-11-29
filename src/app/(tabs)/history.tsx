import { useState, useCallback, useEffect, useMemo } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, RefreshControl, TextInput, Platform, Modal,
  TouchableWithoutFeedback, Alert,
} from 'react-native'
import DateTimePicker from '@react-native-community/datetimepicker'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ChevronLeft, ChevronRight, Search, X, Trash2, Calendar } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import i18n, { localeCode } from '@/lib/i18n'
import { getUnit, toDisplay, WeightUnit } from '@/lib/unit'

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
  label: string
  ids: string[]
  exerciseNames: string[]
  totalSets: number
  totalVolume: number
  splitId: string | null
}

function formatLabel(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString(localeCode(i18n.language), {
    weekday: 'short', month: 'short', day: 'numeric',
  })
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
    const totalVolume = ws.reduce((acc, w) =>
      acc + (w.sets ?? []).reduce((s, set) => s + set.reps * set.weight, 0), 0)
    return {
      date, label: formatLabel(date), ids: ws.map(w => w.id),
      exerciseNames: names, totalSets, totalVolume,
      splitId: ws[0]?.splitId ?? null,
    }
  })
}

const PAGE_SIZE = 15

export default function HistoryScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const { t } = useTranslation()

  const [groups, setGroups] = useState<DayGroup[]>([])
  const [splits, setSplits] = useState<Split[]>([])
  const [unit, setUnit] = useState<WeightUnit>('kg')
  const [selectedSplitId, setSelectedSplitId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [fromDate, setFromDate] = useState<string | null>(null)
  const [toDate, setToDate] = useState<string | null>(null)
  const [datePickerTarget, setDatePickerTarget] = useState<'from' | 'to' | null>(null)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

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

  useEffect(() => {
    getUnit().then(setUnit)
    setLoading(true)
    load().finally(() => setLoading(false))
  }, [load])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await load()
    setRefreshing(false)
  }, [load])

  const filteredGroups = useMemo(() => {
    let result = groups
    if (selectedSplitId) result = result.filter(g => g.splitId === selectedSplitId)
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase()
      result = result.filter(g => g.exerciseNames.some(n => n.toLowerCase().includes(q)))
    }
    if (fromDate) result = result.filter(g => g.date >= fromDate)
    if (toDate) result = result.filter(g => g.date <= toDate)
    return result
  }, [groups, selectedSplitId, searchQuery, fromDate, toDate])

  useEffect(() => { setPage(1) }, [selectedSplitId, searchQuery, fromDate, toDate])

  const totalPages = Math.max(1, Math.ceil(filteredGroups.length / PAGE_SIZE))
  const pagedGroups = useMemo(
    () => filteredGroups.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredGroups, page],
  )

  async function handleDelete(group: DayGroup) {
    Alert.alert(
      t('history.deleteTitle'),
      `${group.label} — ${t('history.deleteMessage')}`,
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'), style: 'destructive', onPress: async () => {
            try {
              await Promise.all(group.ids.map(id => api.delete(`/api/workouts/${id}`)))
              setGroups(prev => prev.filter(g => g.date !== group.date))
            } catch {
              Alert.alert(t('common.error'), t('workout.failedToDeleteSession'))
            }
          },
        },
      ],
    )
  }

  function formatDateBtn(dateStr: string | null, placeholder: string) {
    if (!dateStr) return placeholder
    const d = new Date(dateStr + 'T00:00:00')
    return d.toLocaleDateString(localeCode(i18n.language), { month: 'short', day: 'numeric' })
  }

  const pickerValue = datePickerTarget === 'from'
    ? (fromDate ? new Date(fromDate + 'T00:00:00') : new Date())
    : (toDate ? new Date(toDate + 'T00:00:00') : new Date())

  function onPickerChange(_: any, date?: Date) {
    if (Platform.OS === 'android') setDatePickerTarget(null)
    if (!date) return
    const str = date.toLocaleDateString('en-CA')
    if (datePickerTarget === 'from') setFromDate(str)
    else if (datePickerTarget === 'to') setToDate(str)
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.replace('/(tabs)/profile')} hitSlop={8}>
          <ChevronLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.title}>{t('history.title')}</Text>
          <Text style={styles.headerSub}>{t('history.subtitle')}</Text>
        </View>
        <View style={{ width: 22 }} />
      </View>

      {/* Search */}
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

      {/* Split pills */}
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

      {/* Date range */}
      {!loading && (
        <View style={styles.dateRow}>
          <TouchableOpacity style={[styles.datePill, !!fromDate && styles.datePillActive]} onPress={() => setDatePickerTarget('from')} activeOpacity={0.7}>
            <Calendar size={12} color={fromDate ? colors.accent : colors.textMuted} />
            <Text style={[styles.datePillTxt, fromDate && { color: colors.accent }]}>{formatDateBtn(fromDate, 'From')}</Text>
            {fromDate && (
              <TouchableOpacity onPress={() => setFromDate(null)} hitSlop={8}>
                <X size={11} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </TouchableOpacity>
          <TouchableOpacity style={[styles.datePill, !!toDate && styles.datePillActive]} onPress={() => setDatePickerTarget('to')} activeOpacity={0.7}>
            <Calendar size={12} color={toDate ? colors.accent : colors.textMuted} />
            <Text style={[styles.datePillTxt, toDate && { color: colors.accent }]}>{formatDateBtn(toDate, 'To')}</Text>
            {toDate && (
              <TouchableOpacity onPress={() => setToDate(null)} hitSlop={8}>
                <X size={11} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* iOS date picker modal */}
      {Platform.OS === 'ios' && datePickerTarget !== null && (
        <Modal transparent animationType="slide" visible>
          <TouchableWithoutFeedback onPress={() => setDatePickerTarget(null)}>
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} />
          </TouchableWithoutFeedback>
          <View style={{ backgroundColor: colors.surface, paddingBottom: 30 }}>
            <DateTimePicker
              value={pickerValue}
              mode="date"
              display="spinner"
              maximumDate={new Date()}
              onChange={onPickerChange}
              themeVariant="dark"
            />
            <TouchableOpacity
              style={{ alignSelf: 'flex-end', paddingHorizontal: 24, paddingVertical: 10 }}
              onPress={() => setDatePickerTarget(null)}
            >
              <Text style={{ fontSize: 16, fontWeight: '600', color: colors.accent }}>Done</Text>
            </TouchableOpacity>
          </View>
        </Modal>
      )}

      {/* Android date picker */}
      {Platform.OS === 'android' && datePickerTarget !== null && (
        <DateTimePicker
          value={pickerValue}
          mode="date"
          display="default"
          maximumDate={new Date()}
          onChange={onPickerChange}
        />
      )}

      {/* Content */}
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
          <Text style={styles.emptyTxt}>{groups.length === 0 ? t('history.noWorkouts') : t('history.noResults')}</Text>
          <Text style={styles.emptyHint}>{groups.length === 0 ? t('history.noWorkoutsHint') : t('history.noResultsHint')}</Text>
        </View>
      ) : (
        <>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
          >
            {pagedGroups.map(g => {
              const splitName = g.splitId ? splits.find(s => s.id === g.splitId)?.name : null
              const vol = Math.round(g.totalVolume)
              return (
                <TouchableOpacity
                  key={g.date}
                  style={styles.row}
                  activeOpacity={0.75}
                  onPress={() => router.push(`/(tabs)/(home)/workout-detail?date=${g.date}`)}
                >
                  <View style={[styles.splitBadge, !splitName && styles.splitBadgeEmpty]}>
                    <Text style={[styles.splitBadgeTxt, !splitName && { color: colors.textMuted }]}>
                      {splitName ?? '—'}
                    </Text>
                  </View>
                  <Text style={styles.dateLabel}>{g.label}</Text>
                  <View style={{ flex: 1 }} />
                  <Text style={styles.metaTxt}>
                    {g.totalSets} {t('history.sets')}
                    {vol > 0 ? ` · ${toDisplay(vol, unit)} ${unit}` : ''}
                  </Text>
                  <TouchableOpacity onPress={() => handleDelete(g)} hitSlop={10} style={{ marginLeft: 12 }}>
                    <Trash2 size={15} color={colors.textMuted} />
                  </TouchableOpacity>
                </TouchableOpacity>
              )
            })}
          </ScrollView>

          {/* Pagination */}
          <View style={styles.pagination}>
            <Text style={styles.pageInfo}>
              {filteredGroups.length} {filteredGroups.length !== 1 ? t('history.sessions') : t('history.session')} · {t('history.page')} {page} {t('history.of')} {totalPages}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                style={[styles.pageBtn, page <= 1 && styles.pageBtnDisabled]}
                onPress={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1}
                activeOpacity={0.7}
              >
                <ChevronLeft size={14} color={page <= 1 ? colors.borderMuted : colors.textSecondary} />
                <Text style={[styles.pageBtnTxt, page <= 1 && { color: colors.borderMuted }]}>{t('history.previous')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.pageBtn, page >= totalPages && styles.pageBtnDisabled]}
                onPress={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                activeOpacity={0.7}
              >
                <Text style={[styles.pageBtnTxt, page >= totalPages && { color: colors.borderMuted }]}>{t('history.next')}</Text>
                <ChevronRight size={14} color={page >= totalPages ? colors.borderMuted : colors.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>
        </>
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
    searchRow: {
      flexDirection: 'row', alignItems: 'center', gap: 8,
      marginHorizontal: 20, marginBottom: 10,
      backgroundColor: c.elevated, borderRadius: 10, borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 12, paddingVertical: 9,
    },
    searchInput: { flex: 1, fontSize: 14, color: c.textPrimary, padding: 0 },
    filterPill: {
      paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20,
      borderWidth: 1, borderColor: c.borderMuted, backgroundColor: c.elevated,
    },
    filterPillActive: { backgroundColor: c.accent + '18', borderColor: c.accent + '55' },
    filterPillTxt: { fontSize: 12, fontWeight: '500', color: c.textMuted },
    filterPillTxtActive: { fontSize: 12, fontWeight: '700', color: c.accent },
    dateRow: {
      flexDirection: 'row', paddingHorizontal: 20, gap: 8, marginBottom: 10,
    },
    datePill: {
      flexDirection: 'row', alignItems: 'center', gap: 5,
      paddingHorizontal: 12, paddingVertical: 7,
      borderRadius: 20, borderWidth: 1, borderColor: c.borderMuted,
      backgroundColor: c.elevated,
    },
    datePillActive: { borderColor: c.accent + '55', backgroundColor: c.accent + '18' },
    datePillTxt: { fontSize: 12, fontWeight: '500', color: c.textMuted },
    scroll: { paddingHorizontal: 20, paddingBottom: 16, gap: 8 },
    row: {
      flexDirection: 'row', alignItems: 'center', gap: 10,
      backgroundColor: c.surface, borderRadius: 14,
      borderWidth: 1, borderColor: c.border,
      paddingVertical: 14, paddingHorizontal: 14,
    },
    splitBadge: {
      backgroundColor: c.accent + '18', borderRadius: 8,
      paddingHorizontal: 8, paddingVertical: 4,
      borderWidth: 1, borderColor: c.accent + '44',
    },
    splitBadgeEmpty: {
      backgroundColor: c.elevated, borderColor: c.border,
    },
    splitBadgeTxt: { fontSize: 11, fontWeight: '700', color: c.accent },
    dateLabel: { fontSize: 14, fontWeight: '600', color: c.textPrimary },
    metaTxt: { fontSize: 12, color: c.textMuted, fontWeight: '500' },
    pagination: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 20, paddingVertical: 14,
      borderTopWidth: 1, borderTopColor: c.border,
    },
    pageInfo: { fontSize: 12, color: c.textMuted, fontWeight: '500' },
    pageBtn: {
      flexDirection: 'row', alignItems: 'center', gap: 4,
      paddingHorizontal: 14, paddingVertical: 8,
      borderRadius: 10, borderWidth: 1, borderColor: c.border,
      backgroundColor: c.elevated,
    },
    pageBtnDisabled: { opacity: 0.4 },
    pageBtnTxt: { fontSize: 13, fontWeight: '600', color: c.textSecondary },
    empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingTop: 100 },
    emptyTxt: { fontSize: 15, fontWeight: '600', color: c.textMuted },
    emptyHint: { fontSize: 13, color: c.borderMuted, textAlign: 'center' },
    retryBtn: { marginTop: 4, paddingHorizontal: 20, paddingVertical: 8, borderRadius: 8, backgroundColor: c.accent },
    retryTxt: { fontSize: 14, fontWeight: '600', color: '#fff' },
  })
}
