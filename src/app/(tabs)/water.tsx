import { useState, useCallback, useEffect, useRef, useMemo, type ComponentRef } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, Alert,
  Modal, Animated, TouchableWithoutFeedback, RefreshControl,
} from 'react-native'
import PawLoader from '@/components/PawLoader'
import { autoFocus } from '@/lib/focus'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { Droplets, Trash2, X, ChevronLeft, ChevronRight, Plus, Settings2, Calendar } from 'lucide-react-native'
import DatePickerModal from '@/components/DatePickerModal'
import { ViewSwitch, TrendCard, MetricTrend, type TrackerView } from '@/components/TrackerTrends'
import { trackerColors } from '@/lib/trackerColors'
import { useFocusEffect, useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import { checkNumber, onlyInt } from '@/lib/validation'
import i18n, { localeCode } from '@/lib/i18n'
import { shiftTrackerDate } from '@/lib/trackerDate'
import WaterCat from '@/components/WaterCat'

const WATER_COLOR = '#5B8DC8'

const QUICK_AMOUNTS = [
  { label: '150 ml', ml: 150 },
  { label: '250 ml', ml: 250 },
  { label: '350 ml', ml: 350 },
  { label: '500 ml', ml: 500 },
]

type Entry = { id: string; ml: number; note: string | null; createdAt: string }
type WaterData = { date: string; entries: Entry[]; total: number }

function getToday() { return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' }) }

function formatTime(val: string | number) {
  const d = new Date(typeof val === 'number' ? val * 1000 : val)
  return d.toLocaleTimeString(localeCode(i18n.language), { hour: '2-digit', minute: '2-digit' })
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
            backgroundColor: '#0D1A2E', alignItems: 'center', justifyContent: 'center', marginBottom: 4,
          }}>
            <Trash2 size={24} color={WATER_COLOR} />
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

function CustomAmountSheet({ visible, onClose, onAdd, colors }: {
  visible: boolean
  onClose: () => void
  onAdd: (ml: number) => void
  colors: ThemeColors
}) {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const translateY = useRef(new Animated.Value(400)).current
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null)

  useEffect(() => {
    if (visible) {
      setAmount(''); setError('')
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start(
        () => autoFocus(inputRef)
      )
    } else {
      Animated.timing(translateY, { toValue: 400, duration: 220, useNativeDriver: true }).start()
    }
  }, [visible])

  function handleAdd() {
    const err = checkNumber(t, 'water', amount, { required: true, integer: true })
    if (err) { setError(err); return }
    const ml = parseInt(amount)
    onAdd(ml)
    onClose()
  }

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={{ ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.6)' }} />
      </TouchableWithoutFeedback>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1, justifyContent: 'flex-end' }}
        pointerEvents="box-none"
      >
        <Animated.View style={[{
          backgroundColor: colors.surface,
          borderTopLeftRadius: 20, borderTopRightRadius: 20,
          paddingHorizontal: 20, paddingTop: 12,
          paddingBottom: insets.bottom + 16,
        }, { transform: [{ translateY }] }]}>
          <View style={{ width: 36, height: 4, backgroundColor: colors.borderMuted, borderRadius: 2, alignSelf: 'center', marginBottom: 20 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: colors.textPrimary }}>{t('nutrition.customAmount')}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={8}><X size={20} color={colors.textMuted} /></TouchableOpacity>
          </View>
          <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>{t('nutrition.amountMl')}</Text>
          <TextInput
            ref={inputRef}
            style={{
              backgroundColor: colors.elevated, borderRadius: 10,
              borderWidth: 1, borderColor: error ? colors.error : colors.border,
              paddingHorizontal: 14, paddingVertical: 13,
              fontSize: 15, color: colors.textPrimary, marginBottom: error ? 8 : 16,
            }}
            value={amount}
            onChangeText={v => { setAmount(onlyInt(v)); setError('') }}
            placeholder="e.g. 400"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            maxLength={4}
            returnKeyType="done"
            onSubmitEditing={handleAdd}
          />
          {!!error && <Text style={{ fontSize: 12, color: colors.error, marginBottom: 12 }}>{error}</Text>}
          <TouchableOpacity
            style={{ backgroundColor: WATER_COLOR, borderRadius: 12, paddingVertical: 15, alignItems: 'center' }}
            onPress={handleAdd}
            activeOpacity={0.85}
          >
            <Text style={{ fontSize: 15, fontWeight: '700', color: '#fff' }}>{t('nutrition.addWater')}</Text>
          </TouchableOpacity>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

export default function WaterScreen() {
  const router = useRouter()
  const { colors, isDark } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const { t } = useTranslation()
  const today = getToday()
  const [date, setDate] = useState(today)
  const isToday = date === today
  const [view, setView] = useState<TrackerView>('today')
  const [trendKey, setTrendKey] = useState(0)
  const [data, setData] = useState<WaterData>({ date, entries: [], total: 0 })
  const [goal, setGoal] = useState(2000)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; ml: number } | null>(null)
  const [customVisible, setCustomVisible] = useState(false)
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
      const [waterRes, profileRes] = await Promise.all([
        api.get(`/api/water/${date}`),
        api.get('/api/profile'),
      ])
      setData(waterRes.data)
      if (profileRes.data.targets?.waterGoal) setGoal(profileRes.data.targets.waterGoal)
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

  async function handleAdd(ml: number) {
    try {
      const res = await api.post('/api/water', { date, ml })
      setData(d => ({ ...d, entries: [res.data, ...d.entries], total: d.total + ml }))
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.response?.data?.error ?? t('nutrition.failedToAddWater'))
    }
  }

  function handleDelete(id: string, ml: number) {
    setDeleteTarget({ id, ml })
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    const { id, ml } = deleteTarget
    setDeleteTarget(null)
    try {
      await api.delete(`/api/water/${id}`)
      setData(d => ({ ...d, entries: d.entries.filter(e => e.id !== id), total: Math.max(0, d.total - ml) }))
    } catch {
      Alert.alert(t('common.error'), t('nutrition.failedToDeleteEntry'))
    }
  }

  const progress = Math.min(1, data.total / goal)
  const pct = Math.round(progress * 100)

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={WATER_COLOR} />}
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/(home)')}
            hitSlop={8} style={styles.backBtn}
          >
            <ChevronLeft size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>{t('nutrition.water')}</Text>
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
              <Calendar size={12} color={WATER_COLOR} />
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
          <WaterCat size={180} fillProgress={progress} />
          <View style={styles.statsRow}>
            <Text style={styles.totalVal}>{data.total}</Text>
            <TouchableOpacity
              onPress={() => router.push('/(tabs)/edit-targets')}
              hitSlop={8}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <Text style={styles.goalVal}>of {goal} ml</Text>
              <Settings2 size={13} color={colors.textMuted} />
            </TouchableOpacity>
            <View style={{ flex: 1 }} />
            <Text style={[styles.pctBadge, { color: pct >= 100 ? colors.accent : WATER_COLOR }]}>
              {pct}%
            </Text>
          </View>
          <View style={styles.barTrack}>
            <View style={[styles.barFill, { width: `${pct}%` as any }]} />
          </View>
          {pct >= 100 && (
            <Text style={{ fontSize: 13, color: colors.accent, fontWeight: '600', textAlign: 'center' }}>
              {t('nutrition.dailyGoalReached')}
            </Text>
          )}
        </View>

        {/* Quick-add row */}
        <View style={styles.quickRow}>
          {QUICK_AMOUNTS.map(({ label, ml }) => (
            <TouchableOpacity
              key={ml}
              style={styles.quickBtn}
              onPress={() => handleAdd(ml)}
              activeOpacity={0.7}
            >
              <Droplets size={14} color={WATER_COLOR} />
              <Text style={styles.quickTxt}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Custom amount button */}
        <TouchableOpacity style={styles.customBtn} onPress={() => setCustomVisible(true)} activeOpacity={0.8}>
          <Plus size={16} color={WATER_COLOR} />
          <Text style={[styles.actionTxt, { color: WATER_COLOR }]}>{t('nutrition.customAmount')}</Text>
        </TouchableOpacity>

        {/* Entry list */}
        {loading ? (
          <PawLoader color={colors.accent} style={{ marginTop: 32 }} />
        ) : data.entries.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTxt}>{t(isToday ? 'nutrition.noWaterToday' : 'nutrition.noWaterOnThisDay')}</Text>
            <Text style={styles.emptyHint}>{t('nutrition.tapCupToLog')}</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {data.entries.map((entry, idx) => (
              <View key={entry.id}>
                {idx > 0 && <View style={styles.divider} />}
                <View style={styles.entryRow}>
                  <Text style={styles.entryTime}>{formatTime(entry.createdAt)}</Text>
                  <View style={styles.entryRight}>
                    <View style={styles.mlPill}>
                      <Text style={styles.entryVal}>{entry.ml}</Text>
                      <Text style={styles.entryUnit}>ml</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => handleDelete(entry.id, entry.ml)}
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
        )}
        </>) : (
          <TrendCard>
            <MetricTrend metric="water" todayValue={isToday ? data.total : 0} goal={goal} color={trackerColors(isDark).water} refreshKey={trendKey} />
          </TrendCard>
        )}
      </ScrollView>

      <CustomAmountSheet
        visible={customVisible}
        onClose={() => setCustomVisible(false)}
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
    catHero: {
      alignItems: 'center', gap: 12,
      paddingVertical: 8,
    },
    statsRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, width: '100%', paddingHorizontal: 4 },
    totalVal: { fontSize: 32, fontWeight: '700', color: c.textPrimary },
    goalVal: { fontSize: 14, color: c.textMuted },
    pctBadge: { fontSize: 16, fontWeight: '700' },
    barTrack: { height: 8, backgroundColor: c.border, borderRadius: 4, overflow: 'hidden', width: '100%' },
    barFill: { height: 8, borderRadius: 4, backgroundColor: WATER_COLOR },
    quickRow: { flexDirection: 'row', gap: 10 },
    quickBtn: {
      flex: 1, flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      gap: 6, backgroundColor: c.surface, borderRadius: 12,
      paddingVertical: 14, borderWidth: 1, borderColor: c.border,
    },
    quickTxt: { fontSize: 12, fontWeight: '600', color: c.textPrimary },
    customBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      gap: 6, backgroundColor: c.surface, borderRadius: 10,
      padding: 13, borderWidth: 1, borderColor: c.border,
    },
    actionTxt: { fontWeight: '500', fontSize: 13 },
    empty: { alignItems: 'center', paddingVertical: 40, gap: 8 },
    emptyTxt: { fontSize: 15, color: c.textMuted, fontWeight: '500' },
    emptyHint: { fontSize: 13, color: c.borderMuted },
    list: { backgroundColor: c.surface, borderRadius: 12, borderWidth: 1, borderColor: c.border, overflow: 'hidden' },
    divider: { height: 1, backgroundColor: c.border, marginHorizontal: 16 },
    entryRow: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 16, paddingVertical: 13, minHeight: 48, gap: 12,
    },
    entryRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    mlPill: {
      flexDirection: 'row', alignItems: 'baseline', gap: 2,
      backgroundColor: `${WATER_COLOR}18`, borderRadius: 8,
      paddingHorizontal: 10, paddingVertical: 4,
    },
    entryVal: { fontSize: 13, fontWeight: '700', color: WATER_COLOR },
    entryUnit: { fontSize: 11, fontWeight: '500', color: WATER_COLOR, opacity: 0.75 },
    entryTime: { fontSize: 13, color: c.textSecondary, fontWeight: '500' },
    dateNav: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    dateNavTxt: { fontSize: 13, fontWeight: '600', color: c.textSecondary, minWidth: 72, textAlign: 'center' },
  })
}
