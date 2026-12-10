import { useState, useCallback, useEffect, useMemo } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, Modal, Alert,
} from 'react-native'
import PawLoader from '@/components/PawLoader'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Plus, Flame, Trash2, ChevronLeft, ChevronRight, Settings2, Calendar } from 'lucide-react-native'
import DatePickerModal from '@/components/DatePickerModal'
import { ViewSwitch, TrendCard, MetricTrend, type TrackerView } from '@/components/TrackerTrends'
import { trackerColors } from '@/lib/trackerColors'
import GymCat, { GymCatPose } from '@/components/DumbbellCharacter'
import CalorieCat from '@/components/CalorieCat'
import AddMealSheet, { MealType, MEAL_TYPES, getDefaultMealType } from '@/components/AddMealSheet'
import { useFocusEffect, useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import i18n, { localeCode } from '@/lib/i18n'
import { shiftTrackerDate } from '@/lib/trackerDate'

const CAL_COLOR = '#C8893E'

type MealEntry = { id: string; mealName: string; calories: number; protein: number; mealType: string | null }
type MealsData = { date: string; entries: MealEntry[]; caloriesTotal: number }

function getToday() { return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' }) }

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
            <Trash2 size={24} color={CAL_COLOR} />
          </View>
          <Text style={{ fontSize: 17, fontWeight: '700', color: colors.textPrimary }}>{t('nutrition.deleteMeal')}</Text>
          <Text style={{ fontSize: 14, color: colors.textSecondary, textAlign: 'center', lineHeight: 20, marginBottom: 8 }}>
            {t('nutrition.cannotBeUndone')}
          </Text>
          <TouchableOpacity
            style={{
              width: '100%', backgroundColor: '#DC2626', borderRadius: 12,
              paddingVertical: 14, alignItems: 'center',
            }}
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


export default function CaloriesScreen() {
  const router = useRouter()
  const { colors, isDark } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const { t } = useTranslation()
  const today = getToday()
  const [date, setDate] = useState(today)
  const isToday = date === today
  const [view, setView] = useState<TrackerView>('today')
  const [trendKey, setTrendKey] = useState(0)
  const [data, setData] = useState<MealsData>({ date, entries: [], caloriesTotal: 0 })
  const [goal, setGoal] = useState(2000)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [sheetVisible, setSheetVisible] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; calories: number } | null>(null)
  const [showCalendar, setShowCalendar] = useState(false)

  useFocusEffect(useCallback(() => {
    setDate(getToday())
    setView('today')
  }, []))

  function formatDateLabel(d: string) {
    if (d === today) return t('common.today')
    if (d === shiftTrackerDate(today, -1)) return t('common.yesterday')
    const [y, m, day] = d.split('-').map(Number)
    return new Date(y, m - 1, day).toLocaleDateString(localeCode(i18n.language), { day: 'numeric', month: 'short' })
  }

  const dateLabel = formatDateLabel(date)

  const load = useCallback(async () => {
    try {
      const [mealsRes, profileRes] = await Promise.all([
        api.get(`/api/meals/${date}`),
        api.get('/api/profile'),
      ])
      setData(mealsRes.data)
      if (profileRes.data.targets?.caloriesGoal) setGoal(profileRes.data.targets.caloriesGoal)
    } catch (e) { console.error(e) }
  }, [date])

  useEffect(() => {
    setLoading(true)
    load().finally(() => setLoading(false))
  }, [load])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await load()
    setTrendKey(k => k + 1)
    setRefreshing(false)
  }, [load])

  async function handleAdd(mealName: string, calories: number, protein: number, mealType: MealType) {
    const res = await api.post('/api/meals', { date, mealName, calories, protein, mealType })
    setData(d => ({
      ...d,
      entries: [res.data, ...d.entries],
      caloriesTotal: d.caloriesTotal + calories,
    }))
  }

  function handleDelete(id: string, calories: number) {
    setDeleteTarget({ id, calories })
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    const { id, calories } = deleteTarget
    setDeleteTarget(null)
    try {
      await api.delete(`/api/meals/${id}`)
      setData(d => ({
        ...d,
        entries: d.entries.filter(e => e.id !== id),
        caloriesTotal: Math.max(0, d.caloriesTotal - calories),
      }))
    } catch {
      Alert.alert(t('common.error'), t('nutrition.failedToDeleteEntry'))
    }
  }

  const progress = Math.min(1, data.caloriesTotal / goal)
  const pct = Math.round(progress * 100)

  // Group entries by meal type
  const grouped = useMemo(() => {
    const order: (MealType | 'other')[] = ['breakfast', 'lunch', 'dinner', 'snack', 'other']
    const groups: Record<string, MealEntry[]> = {}
    for (const entry of data.entries) {
      const key = (entry.mealType as MealType) ?? 'other'
      if (!groups[key]) groups[key] = []
      groups[key].push(entry)
    }
    return order.filter(k => groups[k]?.length > 0).map(k => ({
      key: k,
      label: t(`nutrition.${k}`),
      pose: (MEAL_TYPES.find(m => m.key === k)?.pose ?? 'default') as GymCatPose,
      entries: groups[k],
      subtotal: groups[k].reduce((s, e) => s + e.calories, 0),
    }))
  }, [data.entries, t])

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={CAL_COLOR} />}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/(home)')} hitSlop={8} style={styles.backBtn}>
            <ChevronLeft size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>{t('nutrition.calories')}</Text>
          <View style={{ flex: 1 }} />
          {view === 'today' && <View style={styles.dateNav}>
            <TouchableOpacity onPress={() => setDate(d => shiftTrackerDate(d, -1))} hitSlop={8}>
              <ChevronLeft size={18} color={colors.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setShowCalendar(true)}
              hitSlop={6}
              activeOpacity={0.6}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <Calendar size={12} color={CAL_COLOR} />
              <Text style={styles.dateNavTxt}>{dateLabel}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setDate(d => shiftTrackerDate(d, 1))} hitSlop={8} disabled={isToday}>
              <ChevronRight size={18} color={isToday ? colors.borderMuted : colors.textSecondary} />
            </TouchableOpacity>
          </View>}
        </View>

        <ViewSwitch value={view} onChange={setView} dateLabel={dateLabel} />

        {view === 'today' ? (<>
        {/* Cat hero */}
        <View style={styles.catHero}>
          <CalorieCat size={180} fillProgress={progress} />
          <View style={styles.statsRow}>
            <Text style={styles.totalVal}>{data.caloriesTotal.toLocaleString()}</Text>
            <TouchableOpacity
              onPress={() => router.push('/(tabs)/edit-targets')}
              hitSlop={8}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <Text style={styles.goalVal}>of {goal.toLocaleString()} kcal</Text>
              <Settings2 size={13} color={colors.textMuted} />
            </TouchableOpacity>
            <View style={{ flex: 1 }} />
            <Text style={[styles.pctBadge, { color: pct >= 100 ? colors.error : CAL_COLOR }]}>
              {pct}%
            </Text>
          </View>
          <View style={styles.barTrack}>
            <View style={[styles.barFill, { width: `${pct}%` as any, backgroundColor: pct >= 100 ? colors.error : CAL_COLOR }]} />
          </View>
          {pct >= 100 && (
            <Text style={{ fontSize: 13, color: colors.error, fontWeight: '600', textAlign: 'center' }}>
              {t('nutrition.dailyLimitReached')}
            </Text>
          )}
        </View>

        {/* Add button */}
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setSheetVisible(true)}
          activeOpacity={0.85}
        >
          <Plus size={18} color="#fff" />
          <Text style={styles.addBtnTxt}>{t('nutrition.addMeal')}</Text>
        </TouchableOpacity>

        {/* Grouped entries */}
        {loading ? (
          <PawLoader color={colors.accent} style={{ marginTop: 32 }} />
        ) : grouped.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTxt}>{t(isToday ? 'nutrition.noMealsToday' : 'nutrition.noMealsOnThisDay')}</Text>
            <Text style={styles.emptyHint}>{t('nutrition.tapToAddFirst')}</Text>
          </View>
        ) : (
          grouped.map(group => (
            <View key={group.key}>
              {/* Section header */}
              <View style={styles.groupHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <GymCat size={24} pose={group.pose} isDark={isDark} />
                  <Text style={styles.groupLabel}>{group.label}</Text>
                </View>
                <Text style={[styles.groupSubtotal, { color: CAL_COLOR }]}>{group.subtotal} kcal</Text>
              </View>
              <View style={styles.list}>
                {group.entries.map((entry, idx) => (
                  <View key={entry.id}>
                    {idx > 0 && <View style={styles.divider} />}
                    <View style={styles.entryRow}>
                      <Text style={styles.entryName} numberOfLines={1}>{sentenceCase(entry.mealName)}</Text>
                      <View style={styles.entryRight}>
                        <View style={styles.calPill}>
                          <Text style={styles.entryVal}>{entry.calories}</Text>
                          <Text style={styles.entryUnit}>kcal</Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => handleDelete(entry.id, entry.calories)}
                          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                          style={styles.deleteBtn}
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
          ))
        )}
        </>) : (
          <TrendCard>
            <MetricTrend metric="calories" todayValue={isToday ? data.caloriesTotal : 0} goal={goal} color={trackerColors(isDark).calories} refreshKey={trendKey} />
          </TrendCard>
        )}
      </ScrollView>

      <AddMealSheet
        visible={sheetVisible}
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
    catHero: { alignItems: 'center', gap: 10, paddingVertical: 4 },
    statsRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, width: '100%', paddingHorizontal: 4 },
    totalVal: { fontSize: 32, fontWeight: '700', color: c.textPrimary },
    goalVal: { fontSize: 14, color: c.textMuted },
    pctBadge: { fontSize: 16, fontWeight: '700' },
    barTrack: { height: 7, backgroundColor: c.border, borderRadius: 4, overflow: 'hidden', width: '100%' },
    barFill: { height: 7, borderRadius: 4 },
    addBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      gap: 8, backgroundColor: CAL_COLOR, borderRadius: 12, paddingVertical: 14,
    },
    addBtnTxt: { fontSize: 15, fontWeight: '700', color: '#fff' },
    groupHeader: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      marginBottom: 6,
    },
    groupLabel: { fontSize: 13, fontWeight: '600', color: c.textSecondary },
    groupSubtotal: { fontSize: 13, fontWeight: '700' },
    empty: { alignItems: 'center', paddingVertical: 40, gap: 8 },
    emptyTxt: { fontSize: 15, color: c.textMuted, fontWeight: '500' },
    emptyHint: { fontSize: 13, color: c.borderMuted },
    list: { backgroundColor: c.surface, borderRadius: 12, borderWidth: 1, borderColor: c.border, overflow: 'hidden' },
    divider: { height: 1, backgroundColor: c.border, marginHorizontal: 16 },
    entryRow: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 16, paddingVertical: 13, minHeight: 48, gap: 12,
    },
    entryName: { fontSize: 14, fontWeight: '500', color: c.textPrimary, flex: 1 },
    entryRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    calPill: {
      flexDirection: 'row', alignItems: 'baseline', gap: 3,
      backgroundColor: `${CAL_COLOR}18`, borderRadius: 8,
      paddingHorizontal: 10, paddingVertical: 4,
    },
    entryVal: { fontSize: 13, fontWeight: '700', color: CAL_COLOR },
    entryUnit: { fontSize: 11, fontWeight: '500', color: CAL_COLOR, opacity: 0.75 },
    deleteBtn: { padding: 4 },
    dateNav: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    dateNavTxt: { fontSize: 13, fontWeight: '600', color: c.textSecondary, minWidth: 72, textAlign: 'center' },
  })
}
