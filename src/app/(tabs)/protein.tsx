import { useState, useCallback, useEffect, useMemo } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, Modal, Alert,
} from 'react-native'
import PawLoader from '@/components/PawLoader'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Plus, Trash2, Check, ChevronLeft, ChevronRight, Settings2, Calendar } from 'lucide-react-native'
import DatePickerModal from '@/components/DatePickerModal'
import { ViewSwitch, TrendCard, MetricTrend, type TrackerView } from '@/components/TrackerTrends'
import { trackerColors } from '@/lib/trackerColors'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import i18n, { localeCode } from '@/lib/i18n'
import ProteinCat from '@/components/ProteinCat'
import AddMealSheet, { MealType, MEAL_TYPES } from '@/components/AddMealSheet'

type MealEntry = {
  id: string
  mealName: string
  protein: number
  calories: number
  mealType: string | null
}

type MealsData = {
  date: string
  entries: MealEntry[]
  proteinTotal: number
}

function getToday() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' })
}

function sentenceCase(s: string) {
  if (!s) return s
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()
}

function DeleteConfirmModal({ visible, onCancel, onConfirm, colors }: {
  visible: boolean
  onCancel: () => void
  onConfirm: () => void
  colors: ThemeColors
}) {
  const { t } = useTranslation()
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 }} pointerEvents="box-none">
        <View style={{
          backgroundColor: colors.surface, borderRadius: 20, padding: 24,
          width: '100%', alignItems: 'center', gap: 8,
          borderWidth: 1, borderColor: colors.border,
        }}>
          <View style={{
            width: 52, height: 52, borderRadius: 26,
            backgroundColor: '#431407', alignItems: 'center', justifyContent: 'center', marginBottom: 4,
          }}>
            <Trash2 size={24} color={colors.warning} />
          </View>
          <Text style={{ fontSize: 17, fontWeight: '700', color: colors.textPrimary }}>{t('nutrition.deleteEntry')}</Text>
          <Text style={{ fontSize: 14, color: colors.textSecondary, textAlign: 'center', lineHeight: 20, marginBottom: 8 }}>
            {t('nutrition.cannotBeUndone')}
          </Text>
          <TouchableOpacity
            style={{ width: '100%', backgroundColor: '#DC2626', borderRadius: 12, paddingVertical: 14, alignItems: 'center' }}
            onPress={onConfirm}
            activeOpacity={0.85}
          >
            <Text style={{ fontSize: 15, fontWeight: '700', color: '#fff' }}>{t('common.delete')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={{
              width: '100%', backgroundColor: colors.elevated, borderRadius: 12,
              paddingVertical: 14, alignItems: 'center',
              borderWidth: 1, borderColor: colors.border,
            }}
            onPress={onCancel}
            activeOpacity={0.7}
          >
            <Text style={{ fontSize: 15, fontWeight: '600', color: colors.textPrimary }}>{t('common.cancel')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  )
}


export default function ProteinScreen() {
  const { quick, action } = useLocalSearchParams<{ quick?: string; action?: string }>()
  const router = useRouter()
  const { colors, isDark } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const { t } = useTranslation()
  const today = getToday()
  const [date, setDate] = useState(today)
  const isToday = date === today
  const [view, setView] = useState<TrackerView>('today') // Today = logging screen, Trends = chart only
  const [trendKey, setTrendKey] = useState(0)
  const [data, setData] = useState<MealsData>({ date, entries: [], proteinTotal: 0 })
  const [goal, setGoal] = useState(120)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; protein: number } | null>(null)
  const [sheetVisible, setSheetVisible] = useState(false)
  const [sheetInitial, setSheetInitial] = useState<{ mealName?: string; protein?: string } | undefined>()
  const [showCalendar, setShowCalendar] = useState(false)

  function shiftDate(d: string, days: number) {
    const dt = new Date(d)
    dt.setDate(dt.getDate() + days)
    return dt.toISOString().split('T')[0]
  }

  function formatDateLabel(d: string) {
    if (d === today) return t('common.today')
    if (d === shiftDate(today, -1)) return t('common.yesterday')
    const [y, m, day] = d.split('-').map(Number)
    return new Date(y, m - 1, day).toLocaleDateString(localeCode(i18n.language), { weekday: 'short', month: 'short', day: 'numeric' })
  }

  const load = useCallback(async () => {
    try {
      const [mealsRes, profileRes] = await Promise.all([
        api.get(`/api/meals/${date}`),
        api.get('/api/profile'),
      ])
      setData(mealsRes.data)
      if (profileRes.data.targets?.proteinGoal) setGoal(profileRes.data.targets.proteinGoal)
    } catch (e) { console.error(e) }
  }, [date])

  useEffect(() => {
    setLoading(true)
    load().finally(() => setLoading(false))
  }, [load])

  useEffect(() => {
    if (quick === '1') {
      setSheetInitial({ mealName: 'Quick meal', protein: '30' })
      setSheetVisible(true)
    }
  }, [quick])

  useFocusEffect(useCallback(() => {
    if (action !== 'add-meal') return
    router.setParams({ action: undefined })
    setDate(today)
    setView('today')
    setSheetInitial(undefined)
    setSheetVisible(true)
  }, [action, today, router]))

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await load()
    setTrendKey(k => k + 1)
    setRefreshing(false)
  }, [load])

  async function handleAdd(mealName: string, calories: number, protein: number, mealType: MealType) {
    const res = await api.post('/api/meals', { date, mealName, protein, calories, mealType })
    setData(d => ({
      ...d,
      entries: [res.data, ...d.entries],
      proteinTotal: d.proteinTotal + protein,
    }))
  }

  function handleDelete(id: string, protein: number) {
    setDeleteTarget({ id, protein })
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    const { id, protein } = deleteTarget
    setDeleteTarget(null)
    try {
      await api.delete(`/api/meals/${id}`)
      setData(d => ({
        ...d,
        entries: d.entries.filter(e => e.id !== id),
        proteinTotal: Math.max(0, d.proteinTotal - protein),
      }))
    } catch {
      Alert.alert(t('common.error'), t('nutrition.failedToDeleteEntry'))
    }
  }

  const progress = Math.min(1, data.proteinTotal / goal)
  const pct = Math.round(progress * 100)

  const groupedEntries = useMemo(() => {
    const map: Record<string, MealEntry[]> = {}
    for (const entry of data.entries) {
      const key = entry.mealType ?? 'other'
      if (!map[key]) map[key] = []
      map[key].push(entry)
    }
    return map
  }, [data.entries])

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.warning} />}
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/(home)')}
            hitSlop={8}
            style={styles.backBtn}
          >
            <ChevronLeft size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>{t('nutrition.protein')}</Text>
          <View style={{ flex: 1 }} />
          {/* Date navigator */}
          {view === 'today' && <View style={styles.dateNav}>
            <TouchableOpacity onPress={() => setDate(d => shiftDate(d, -1))} hitSlop={8}>
              <ChevronLeft size={18} color={colors.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setShowCalendar(true)}
              hitSlop={6}
              activeOpacity={0.6}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <Calendar size={12} color={colors.warning} />
              <Text style={styles.dateNavTxt}>{formatDateLabel(date)}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setDate(d => shiftDate(d, 1))}
              hitSlop={8}
              disabled={isToday}
            >
              <ChevronRight size={18} color={isToday ? colors.borderMuted : colors.textSecondary} />
            </TouchableOpacity>
          </View>}
        </View>

        <ViewSwitch value={view} onChange={setView} />

        {view === 'today' ? (<>
        {/* Cat hero */}
        <View style={styles.catHero}>
          <ProteinCat size={180} fillProgress={progress} />
          <View style={styles.statsRow}>
            <Text style={styles.totalGrams}>{data.proteinTotal}g</Text>
            <TouchableOpacity
              onPress={() => router.push('/(tabs)/edit-targets')}
              hitSlop={8}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <Text style={styles.goalGrams}>of {goal}g</Text>
              <Settings2 size={13} color={colors.textMuted} />
            </TouchableOpacity>
            <View style={{ flex: 1 }} />
            <Text style={[styles.pctBadge, { color: pct >= 100 ? colors.accent : colors.warning }]}>
              {pct}%
            </Text>
          </View>
          <View style={styles.barTrack}>
            <View style={[styles.barFill, { width: `${pct}%` as any, backgroundColor: pct >= 100 ? colors.accent : colors.warning }]} />
          </View>
          {pct >= 100 && (
            <View style={styles.goalReached}>
              <Check size={13} color={colors.accent} strokeWidth={3} />
              <Text style={styles.goalReachedTxt}>{t('nutrition.goalReached')} 💪</Text>
            </View>
          )}
        </View>

        {isToday ? (
          <TouchableOpacity style={[styles.actionBtn, styles.actionBtnPrimary]} onPress={() => { setSheetInitial(undefined); setSheetVisible(true) }} activeOpacity={0.8}>
            <Plus size={16} color={colors.btnPrimaryText} />
            <Text style={[styles.actionTxt, { color: colors.btnPrimaryText }]}>{t('nutrition.addMeal')}</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.readOnlyBadge}>
            <Text style={styles.readOnlyTxt}>{t('nutrition.readOnly')}</Text>
          </View>
        )}

        {loading ? (
          <PawLoader color={colors.accent} style={{ marginTop: 32 }} />
        ) : data.entries.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTxt}>{isToday ? t('nutrition.noMealsToday') : t('nutrition.noMealsOnThisDay')}</Text>
            {isToday && <Text style={styles.emptyHint}>{t('nutrition.tapToAddFirst')}</Text>}
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {MEAL_TYPES.map(({ key, label }) => {
              const entries = groupedEntries[key]
              if (!entries?.length) return null
              const sectionTotal = entries.reduce((sum, e) => sum + e.protein, 0)
              return (
                <View key={key}>
                  <View style={styles.sectionHeader}>
                    <Text style={styles.sectionLabel}>{label}</Text>
                    <Text style={styles.sectionTotal}>{sectionTotal}g</Text>
                  </View>
                  <View style={styles.list}>
                    {entries.map((entry, idx) => (
                      <View key={entry.id}>
                        {idx > 0 && <View style={styles.divider} />}
                        <View style={styles.entryRow}>
                          <Text style={styles.entryName} numberOfLines={1}>{sentenceCase(entry.mealName)}</Text>
                          <View style={styles.entryRight}>
                            <View style={styles.gramPill}>
                              <Text style={styles.entryGrams}>{entry.protein}</Text>
                              <Text style={styles.entryUnit}>g</Text>
                            </View>
                            {isToday && (
                              <TouchableOpacity
                                onPress={() => handleDelete(entry.id, entry.protein)}
                                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                                style={{ padding: 4 }}
                                activeOpacity={0.5}
                              >
                                <Trash2 size={15} color={colors.borderMuted} />
                              </TouchableOpacity>
                            )}
                          </View>
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              )
            })}
            {/* fallback: entries with no mealType */}
            {groupedEntries['other']?.length ? (
              <View>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionLabel}>Other</Text>
                  <Text style={styles.sectionTotal}>{groupedEntries['other'].reduce((s, e) => s + e.protein, 0)}g</Text>
                </View>
                <View style={styles.list}>
                  {groupedEntries['other'].map((entry, idx) => (
                    <View key={entry.id}>
                      {idx > 0 && <View style={styles.divider} />}
                      <View style={styles.entryRow}>
                        <Text style={styles.entryName} numberOfLines={1}>{sentenceCase(entry.mealName)}</Text>
                        <View style={styles.entryRight}>
                          <View style={styles.gramPill}>
                            <Text style={styles.entryGrams}>{entry.protein}</Text>
                            <Text style={styles.entryUnit}>g</Text>
                          </View>
                          <TouchableOpacity
                            onPress={() => handleDelete(entry.id, entry.protein)}
                            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                            style={{ padding: 4 }}
                            activeOpacity={0.5}
                          >
                            <Trash2 size={15} color={colors.borderMuted} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        )}
        </>) : (
          <TrendCard>
            <MetricTrend metric="protein" todayValue={isToday ? data.proteinTotal : 0} goal={goal} color={trackerColors(isDark).protein} refreshKey={trendKey} />
          </TrendCard>
        )}
      </ScrollView>

      <AddMealSheet
        visible={sheetVisible}
        initial={sheetInitial}
        onClose={() => setSheetVisible(false)}
        onAdd={handleAdd}
        colors={colors}
      />

      <DeleteConfirmModal
        visible={!!deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        colors={colors}
      />

      {/* Calendar: jump to any past date (iOS, Android, web) */}
      <DatePickerModal
        visible={showCalendar}
        value={date}
        max={today}
        onPick={setDate}
        onClose={() => setShowCalendar(false)}
        showToday
      />
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    scroll: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 120, gap: 16 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    backBtn: {},
    title: { fontSize: 24, fontWeight: '700', color: c.textPrimary },
    dateNav: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.elevated, borderRadius: 10, borderWidth: 1, borderColor: c.border, paddingHorizontal: 8, paddingVertical: 5 },
    dateNavTxt: { fontSize: 12, fontWeight: '600', color: c.textSecondary, minWidth: 72, textAlign: 'center' },
    readOnlyBadge: { alignItems: 'center', paddingVertical: 8 },
    readOnlyTxt: { fontSize: 12, color: c.textMuted, fontStyle: 'italic' },
    catHero: { alignItems: 'center', gap: 10, paddingVertical: 4 },
    statsRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, width: '100%', paddingHorizontal: 4 },
    totalGrams: { fontSize: 32, fontWeight: '700', color: c.textPrimary },
    goalGrams: { fontSize: 14, color: c.textMuted },
    pctBadge: { fontSize: 16, fontWeight: '700' },
    barTrack: { height: 7, backgroundColor: c.border, borderRadius: 4, overflow: 'hidden', width: '100%' },
    barFill: { height: 7, borderRadius: 4 },
    goalReached: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    goalReachedTxt: { fontSize: 13, color: c.accent, fontWeight: '600' },
    actionBtn: {
      flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      gap: 6, backgroundColor: c.surface, borderRadius: 10,
      padding: 13, borderWidth: 1, borderColor: c.border,
    },
    actionBtnPrimary: { backgroundColor: c.btnPrimary, borderColor: c.btnPrimary },
    actionTxt: { color: c.textPrimary, fontWeight: '500', fontSize: 13 },
    empty: { alignItems: 'center', paddingVertical: 40, gap: 8 },
    emptyTxt: { fontSize: 15, color: c.textMuted, fontWeight: '500' },
    emptyHint: { fontSize: 13, color: c.borderMuted },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, marginBottom: 6 },
    sectionLabel: { fontSize: 13, fontWeight: '600', color: c.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
    sectionTotal: { fontSize: 13, fontWeight: '700', color: c.warning },
    list: { backgroundColor: c.surface, borderRadius: 12, borderWidth: 1, borderColor: c.border, overflow: 'hidden' },
    divider: { height: 1, backgroundColor: c.border, marginHorizontal: 16 },
    entryRow: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 16, paddingVertical: 13, minHeight: 48, gap: 12,
    },
    entryName: { fontSize: 14, fontWeight: '500', color: c.textPrimary, flex: 1 },
    entryRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },

    gramPill: {
      flexDirection: 'row', alignItems: 'baseline', gap: 2,
      backgroundColor: `${c.warning}18`, borderRadius: 8,
      paddingHorizontal: 10, paddingVertical: 4,
    },
    entryGrams: { fontSize: 13, fontWeight: '700', color: c.warning },
    entryUnit: { fontSize: 11, fontWeight: '500', color: c.warning, opacity: 0.75 },
  })
}
