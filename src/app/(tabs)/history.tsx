import { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, TextInput, Modal,
} from 'react-native'
import PawLoader from '@/components/PawLoader'
import DatePickerModal from '@/components/DatePickerModal'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ChevronLeft, ChevronRight, Search, X, Trash2, Calendar } from 'lucide-react-native'
import { isAxiosError } from 'axios'
import { useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import { NAME_MAX } from '@/lib/validation'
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

  const [workouts, setWorkouts] = useState<Workout[]>([])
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
  const [deleteTarget, setDeleteTarget] = useState<DayGroup | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState(false)
  const deleteInFlight = useRef(false)
  const removedWorkoutIds = useRef(new Set<string>())

  const load = useCallback(async () => {
    setLoadError(false)
    try {
      const [workoutsRes, splitsRes] = await Promise.all([
        api.get('/api/workouts'),
        api.get('/api/splits'),
      ])
      setWorkouts(workoutsRes.data.filter((workout: Workout) => !removedWorkoutIds.current.has(workout.id)))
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

  const groups = useMemo(() => groupByDate(workouts), [workouts])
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
  const currentPage = Math.min(page, totalPages)
  const pagedGroups = useMemo(
    () => filteredGroups.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [filteredGroups, currentPage],
  )

  function closeDelete() {
    if (!deleteInFlight.current) setDeleteTarget(null)
  }

  async function confirmDelete() {
    if (!deleteTarget || deleteInFlight.current) return
    deleteInFlight.current = true
    setDeleting(true)
    setDeleteError(false)
    const results = await Promise.allSettled(deleteTarget.ids.map(id => api.delete(`/api/workouts/${id}`)))
    const failedIds = deleteTarget.ids.filter((id, index) => {
      const result = results[index]
      if (result.status === 'rejected' && !(isAxiosError(result.reason) && result.reason.response?.status === 404)) {
        return true
      }
      removedWorkoutIds.current.add(id)
      return false
    })
    setWorkouts(previous => previous.filter(workout => !removedWorkoutIds.current.has(workout.id)))
    setDeleteError(failedIds.length > 0)
    setDeleteTarget(failedIds.length ? { ...deleteTarget, ids: failedIds } : null)
    deleteInFlight.current = false
    setDeleting(false)
  }

  function formatDateBtn(dateStr: string | null, placeholder: string) {
    if (!dateStr) return placeholder
    const d = new Date(dateStr + 'T00:00:00')
    return d.toLocaleDateString(localeCode(i18n.language), { month: 'short', day: 'numeric' })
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
          maxLength={NAME_MAX}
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

      {/* From / To date picker (same component as Weight and Workout) */}
      <DatePickerModal
        visible={datePickerTarget !== null}
        value={(datePickerTarget === 'from' ? fromDate : toDate) ?? new Date().toLocaleDateString('en-CA')}
        min={datePickerTarget === 'to' ? fromDate ?? undefined : undefined}
        max={datePickerTarget === 'from' && toDate ? toDate : new Date().toLocaleDateString('en-CA')}
        onPick={d => datePickerTarget === 'from' ? setFromDate(d) : setToDate(d)}
        onClose={() => setDatePickerTarget(null)}
      />

      {/* Content */}
      {loading ? (
        <PawLoader color={colors.accent} style={{ marginTop: 48 }} />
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
                <View key={g.date} style={styles.row}>
                  <TouchableOpacity
                    style={styles.rowDetails}
                    activeOpacity={0.75}
                    onPress={() => router.push(`/(tabs)/(home)/workout-detail?date=${g.date}`)}
                  >
                    <View style={[styles.splitBadge, !splitName && styles.splitBadgeEmpty]}>
                      <Text
                        style={[styles.splitBadgeTxt, !splitName && { color: colors.textMuted }]}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                      >
                        {splitName ?? '—'}
                      </Text>
                    </View>
                    <Text style={styles.dateLabel}>{g.label}</Text>
                    <Text style={styles.metaTxt}>
                      {g.totalSets} {t('history.sets')}
                      {vol > 0 ? ` · ${toDisplay(vol, unit)} ${unit}` : ''}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.deleteBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`${t('common.delete')} · ${g.label}`}
                    onPress={() => { setDeleteError(false); setDeleteTarget(g) }}
                  >
                    <Trash2 size={17} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
              )
            })}
          </ScrollView>

          {/* Pagination */}
          <View style={styles.pagination}>
            <Text style={styles.pageInfo}>
              {filteredGroups.length} {filteredGroups.length !== 1 ? t('history.sessions') : t('history.session')} · {t('history.page')} {currentPage} {t('history.of')} {totalPages}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                style={[styles.pageBtn, currentPage <= 1 && styles.pageBtnDisabled]}
                onPress={() => setPage(currentPage - 1)}
                disabled={currentPage <= 1}
                activeOpacity={0.7}
              >
                <ChevronLeft size={14} color={currentPage <= 1 ? colors.borderMuted : colors.textSecondary} />
                <Text style={[styles.pageBtnTxt, currentPage <= 1 && { color: colors.borderMuted }]}>{t('history.previous')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.pageBtn, currentPage >= totalPages && styles.pageBtnDisabled]}
                onPress={() => setPage(currentPage + 1)}
                disabled={currentPage >= totalPages}
                activeOpacity={0.7}
              >
                <Text style={[styles.pageBtnTxt, currentPage >= totalPages && { color: colors.borderMuted }]}>{t('history.next')}</Text>
                <ChevronRight size={14} color={currentPage >= totalPages ? colors.borderMuted : colors.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>
        </>
      )}
      <Modal visible={deleteTarget !== null} transparent animationType="fade" onRequestClose={closeDelete}>
        <View style={styles.dialogBackdrop}>
          <View style={styles.dialog} accessibilityViewIsModal>
            <Text style={styles.dialogTitle}>{t('history.deleteTitle')}</Text>
            <Text style={styles.dialogDate}>{deleteTarget?.label}</Text>
            <Text style={styles.dialogMessage}>{t('history.deleteMessage')}</Text>
            {deleteError && (
              <Text style={styles.dialogError} accessibilityLiveRegion="polite">{t('workout.failedToDeleteSession')}</Text>
            )}
            <TouchableOpacity
              style={styles.confirmBtn}
              accessibilityRole="button"
              accessibilityLabel={t('common.delete')}
              accessibilityState={{ disabled: deleting, busy: deleting }}
              disabled={deleting}
              onPress={confirmDelete}
            >
              {deleting ? <PawLoader color="#fff" label={t('common.deleting')} /> : <Text style={styles.confirmBtnText}>{t('common.delete')}</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelBtn} accessibilityRole="button" disabled={deleting} onPress={closeDelete}>
              <Text style={styles.cancelBtnText}>{t('common.cancel')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
      flexDirection: 'row', alignItems: 'center', paddingRight: 6,
      backgroundColor: c.surface, borderRadius: 14,
      borderWidth: 1, borderColor: c.border,
    },
    rowDetails: {
      flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center',
      gap: 10, paddingVertical: 14, paddingLeft: 14,
    },
    deleteBtn: { width: 44, height: 44, flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
    splitBadge: {
      maxWidth: '30%', flexShrink: 1,
      backgroundColor: c.accent + '18', borderRadius: 8,
      paddingHorizontal: 8, paddingVertical: 4,
      borderWidth: 1, borderColor: c.accent + '44',
    },
    splitBadgeEmpty: {
      backgroundColor: c.elevated, borderColor: c.border,
    },
    splitBadgeTxt: { fontSize: 11, fontWeight: '700', color: c.accent },
    dateLabel: { flexShrink: 1, fontSize: 14, fontWeight: '600', color: c.textPrimary },
    metaTxt: { flexShrink: 1, marginStart: 'auto', fontSize: 12, color: c.textMuted, fontWeight: '500' },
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
    retryTxt: { fontSize: 14, fontWeight: '600', color: c.accentText },
    dialogBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 24 },
    dialog: { width: '100%', maxWidth: 400, padding: 24, gap: 8, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 20 },
    dialogTitle: { fontSize: 18, fontWeight: '700', color: c.textPrimary, textAlign: 'center' },
    dialogDate: { fontSize: 15, fontWeight: '600', color: c.textPrimary, textAlign: 'center' },
    dialogMessage: { fontSize: 14, color: c.textSecondary, textAlign: 'center', marginBottom: 8 },
    dialogError: { fontSize: 14, color: c.error, textAlign: 'center' },
    confirmBtn: { minHeight: 44, borderRadius: 12, backgroundColor: '#B91C1C', alignItems: 'center', justifyContent: 'center' },
    confirmBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
    cancelBtn: { minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.elevated, alignItems: 'center', justifyContent: 'center' },
    cancelBtnText: { fontSize: 15, fontWeight: '600', color: c.textPrimary },
  })
}
