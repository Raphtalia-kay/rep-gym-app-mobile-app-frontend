import { useState, useCallback, useEffect, useRef, useMemo, type ComponentRef } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, RefreshControl, Modal,
  TextInput, Animated, TouchableWithoutFeedback, KeyboardAvoidingView, Platform,
} from 'react-native'
import DateTimePicker from '@react-native-community/datetimepicker'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChevronLeft, Plus, Trash2, Scale, X, TrendingDown, TrendingUp, Minus, Calendar } from 'lucide-react-native'
import Svg, { Path, Circle, Line, Text as SvgText } from 'react-native-svg'
import { useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import { getUnit, toDisplay, toKg, WeightUnit } from '@/lib/unit'
import { checkNumber, onlyDecimal } from '@/lib/validation'
import i18n, { localeCode } from '@/lib/i18n'

type WeightLog = {
  id: string
  weight: number
  note: string | null
  date: string
  loggedAt: number
}

function avg(arr: number[]) {
  return arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : null
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString(localeCode(i18n.language), { weekday: 'short', month: 'short', day: 'numeric' })
}

function formatShortDate(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString(localeCode(i18n.language), { month: 'short', day: 'numeric' })
}

function formatDateBtn(dateStr: string | null, placeholder: string) {
  if (!dateStr) return placeholder
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString(localeCode(i18n.language), { month: 'short', day: 'numeric' })
}

function WeightChart({ logs, accent, colors }: { logs: WeightLog[]; accent: string; colors: ThemeColors }) {
  const byDate = useMemo(() => {
    const map = new Map<string, number>()
    for (const l of logs) {
      if (!map.has(l.date)) map.set(l.date, l.weight)
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-30)
  }, [logs])

  if (byDate.length < 2) return null

  const W = 320, H = 120, PX = 20, PY = 12
  const weights = byDate.map(([, w]) => w)
  const minW = Math.min(...weights) - 1
  const maxW = Math.max(...weights) + 1
  const range = maxW - minW || 1

  const pts = byDate.map(([, w], i) => ({
    x: PX + (i / (byDate.length - 1)) * (W - PX * 2),
    y: PY + (1 - (w - minW) / range) * (H - PY * 2),
  }))

  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')

  const labelIdxs = byDate.length <= 6
    ? byDate.map((_, i) => i)
    : [0, Math.floor((byDate.length - 1) / 2), byDate.length - 1]

  return (
    <View style={{ alignItems: 'center', marginBottom: 4 }}>
      <Svg width={W} height={H + 20}>
        {[0, 0.5, 1].map(t => {
          const y = PY + (1 - t) * (H - PY * 2)
          return (
            <Line key={t} x1={PX} y1={y} x2={W - PX} y2={y}
              stroke={colors.border} strokeWidth={1} strokeDasharray="3,3" />
          )
        })}
        <Path d={d} fill="none" stroke={accent} strokeWidth={2} strokeLinejoin="round" />
        {pts.map((p, i) => (
          <Circle key={i} cx={p.x} cy={p.y} r={3} fill={accent} />
        ))}
        {labelIdxs.map(i => (
          <SvgText key={i} x={pts[i].x} y={H + 16} textAnchor="middle"
            fontSize={9} fill={colors.textMuted}>
            {formatShortDate(byDate[i][0])}
          </SvgText>
        ))}
      </Svg>
    </View>
  )
}

function LogWeightSheet({
  visible, onClose, onLog, colors, unit, accent,
}: {
  visible: boolean
  onClose: () => void
  onLog: (weight: number, note: string) => Promise<void>
  colors: ThemeColors
  unit: WeightUnit
  accent: string
}) {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const translateY = useRef(new Animated.Value(400)).current
  const [weight, setWeight] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null)

  useEffect(() => {
    if (visible) {
      setWeight(''); setNote(''); setError('')
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start(() => {
        inputRef.current?.focus()
      })
    } else {
      Animated.timing(translateY, { toValue: 400, duration: 200, useNativeDriver: true }).start()
    }
  }, [visible])

  async function handleLog() {
    const err = checkNumber(t, 'bodyWeight', weight, { required: true, unit })
    if (err) { setError(err); return }
    const w = parseFloat(weight)
    setSaving(true)
    try {
      await onLog(toKg(w, unit), note.trim())
      onClose()
    } catch {
      setError(t('weight.failedToSave'))
      setSaving(false)
    }
  }

  if (!visible) return null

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
        <Animated.View style={{
          backgroundColor: colors.surface,
          borderTopLeftRadius: 20, borderTopRightRadius: 20,
          paddingHorizontal: 20, paddingTop: 12,
          paddingBottom: insets.bottom + 16,
          transform: [{ translateY }],
        }}>
          <View style={{ width: 36, height: 4, backgroundColor: colors.borderMuted, borderRadius: 2, alignSelf: 'center', marginBottom: 20 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: colors.textPrimary }}>{t('weight.logTitle')}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={8}><X size={20} color={colors.textMuted} /></TouchableOpacity>
          </View>
          <Text style={{ fontSize: 13, color: colors.textMuted, marginBottom: 20 }}>
            {t('weight.logSubtitle')}
          </Text>

          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>{t('weight.weightLabel')}</Text>
              <TextInput
                ref={inputRef}
                style={{
                  backgroundColor: colors.elevated, borderRadius: 10,
                  borderWidth: 1, borderColor: error ? colors.error : colors.border,
                  paddingHorizontal: 14, paddingVertical: 13,
                  fontSize: 22, fontWeight: '700', color: colors.textPrimary,
                  textAlign: 'center',
                }}
                value={weight}
                onChangeText={v => { setWeight(onlyDecimal(v)); setError('') }}
                placeholder="70.0"
                placeholderTextColor={colors.borderMuted}
                keyboardType="decimal-pad"
                maxLength={6}
              />
            </View>
            <View style={{ width: 70 }}>
              <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>{t('weight.unit')}</Text>
              <View style={{ flexDirection: 'row', backgroundColor: colors.elevated, borderRadius: 10, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}>
                {(['kg', 'lbs'] as const).map(u => (
                  <TouchableOpacity
                    key={u}
                    style={{ flex: 1, paddingVertical: 13, alignItems: 'center', backgroundColor: unit === u ? accent : 'transparent' }}
                    onPress={() => {/* unit is from parent, display only */}}
                    activeOpacity={0.7}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '700', color: unit === u ? '#fff' : colors.textMuted }}>{u}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>

          <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>
            {t('weight.note')} <Text style={{ color: colors.textMuted, fontWeight: '400' }}>({t('common.optional').toLowerCase()})</Text>
          </Text>
          <TextInput
            style={{
              backgroundColor: colors.elevated, borderRadius: 10,
              borderWidth: 1, borderColor: colors.border,
              paddingHorizontal: 14, paddingVertical: 13,
              fontSize: 15, color: colors.textPrimary, marginBottom: 20,
            }}
            value={note}
            onChangeText={setNote}
            placeholder="e.g. morning, after workout"
            placeholderTextColor={colors.borderMuted}
            maxLength={200}
            returnKeyType="done"
            onSubmitEditing={handleLog}
          />

          {!!error && <Text style={{ fontSize: 12, color: colors.error, marginBottom: 12 }}>{error}</Text>}

          <TouchableOpacity
            style={[{ backgroundColor: accent, borderRadius: 12, paddingVertical: 15, alignItems: 'center' }, saving && { opacity: 0.6 }]}
            onPress={handleLog}
            disabled={saving}
            activeOpacity={0.85}
          >
            {saving
              ? <ActivityIndicator color="#fff" size="small" />
              : <Text style={{ fontSize: 15, fontWeight: '700', color: '#fff' }}>{t('weight.logWeight')}</Text>
            }
          </TouchableOpacity>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

export default function WeightScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const { t } = useTranslation()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const accent = colors.accent

  const [logs, setLogs] = useState<WeightLog[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [sheetVisible, setSheetVisible] = useState(false)
  const [unit, setUnit] = useState<WeightUnit>('kg')
  const [fromDate, setFromDate] = useState<string | null>(null)
  const [toDate, setToDate] = useState<string | null>(null)
  const [datePickerTarget, setDatePickerTarget] = useState<'from' | 'to' | null>(null)

  const load = useCallback(async () => {
    try {
      const [res, savedUnit] = await Promise.all([
        api.get('/api/weight?limit=365'),
        getUnit(),
      ])
      setLogs(res.data)
      setUnit(savedUnit)
    } catch (e) { console.error(e) }
  }, [])

  useEffect(() => {
    setLoading(true)
    load().finally(() => setLoading(false))
  }, [load])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await load()
    setRefreshing(false)
  }, [load])

  async function handleLog(weight: number, note: string) {
    const res = await api.post('/api/weight', { weight, note: note || undefined })
    setLogs(prev => [res.data, ...prev])
  }

  function handleDelete(log: WeightLog) {
    Alert.alert(t('weight.deleteTitle'), `${toDisplay(log.weight, unit).toFixed(1)} ${unit}?`, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'), style: 'destructive', onPress: async () => {
          try {
            await api.delete(`/api/weight/${log.id}`)
            setLogs(prev => prev.filter(l => l.id !== log.id))
          } catch {
            Alert.alert(t('common.error'), t('weight.failedToDelete'))
          }
        },
      },
    ])
  }

  // Stats
  const now = new Date()
  const thisWeekLogs = useMemo(() => {
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 7)
    return logs.filter(l => new Date(l.date + 'T00:00:00') >= cutoff).map(l => l.weight)
  }, [logs])
  const thisMonthLogs = useMemo(() => {
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 30)
    return logs.filter(l => new Date(l.date + 'T00:00:00') >= cutoff).map(l => l.weight)
  }, [logs])
  const thisYearLogs = useMemo(() => {
    return logs.filter(l => new Date(l.date + 'T00:00:00').getFullYear() === now.getFullYear()).map(l => l.weight)
  }, [logs])

  const weekAvg = avg(thisWeekLogs)
  const monthAvg = avg(thisMonthLogs)
  const yearAvg = avg(thisYearLogs)

  const prevWeekLogs = useMemo(() => {
    const from = new Date(); from.setDate(from.getDate() - 14)
    const to = new Date(); to.setDate(to.getDate() - 7)
    return logs.filter(l => { const d = new Date(l.date + 'T00:00:00'); return d >= from && d < to }).map(l => l.weight)
  }, [logs])
  const prevAvg = avg(prevWeekLogs)
  const trend = weekAvg && prevAvg ? weekAvg - prevAvg : null

  // History filtered
  const filteredLogs = useMemo(() => {
    let result = logs
    if (fromDate) result = result.filter(l => l.date >= fromDate)
    if (toDate) result = result.filter(l => l.date <= toDate)
    return result
  }, [logs, fromDate, toDate])

  const grouped = useMemo(() => {
    const map = new Map<string, WeightLog[]>()
    for (const l of filteredLogs) {
      const existing = map.get(l.date) ?? []
      map.set(l.date, [...existing, l])
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [filteredLogs])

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
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.navigate('/(tabs)/profile')} hitSlop={8}>
          <ChevronLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.title}>{t('weight.title')}</Text>
          <Text style={styles.headerSub}>{t('weight.subtitle')}</Text>
        </View>
        <TouchableOpacity onPress={() => setSheetVisible(true)} hitSlop={8}>
          <Plus size={22} color={accent} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator color={accent} style={{ marginTop: 48 }} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={accent} />}
        >
          {/* 3 stat cards */}
          <View style={styles.statsRow}>
            {[
              { label: t('weight.thisWeek'), value: weekAvg },
              { label: t('weight.thisMonth'), value: monthAvg },
              { label: t('weight.thisYear'), value: yearAvg },
            ].map(({ label, value }) => (
              <View key={label} style={styles.statCard}>
                <Text style={styles.statLabel}>{label}</Text>
                {value ? (
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 2, marginTop: 4 }}>
                    <Text style={styles.statValue}>{toDisplay(value, unit).toFixed(1)}</Text>
                    <Text style={styles.statUnit}>{unit}</Text>
                  </View>
                ) : (
                  <Text style={styles.statNoData}>{t('weight.noData')}</Text>
                )}
                {value && trend !== null && label === t('weight.thisWeek') && (
                  <View style={[styles.trendBadge, { backgroundColor: trend <= 0 ? '#14532d' : '#431407' }]}>
                    {trend < -0.05
                      ? <TrendingDown size={9} color="#4ade80" />
                      : trend > 0.05
                      ? <TrendingUp size={9} color="#f97316" />
                      : <Minus size={9} color={colors.textMuted} />}
                    <Text style={[styles.trendTxt, { color: trend <= -0.05 ? '#4ade80' : trend >= 0.05 ? '#f97316' : colors.textMuted }]}>
                      {trend > 0 ? '+' : ''}{toDisplay(trend, unit).toFixed(1)} {unit}
                    </Text>
                  </View>
                )}
              </View>
            ))}
          </View>

          {/* Trend chart */}
          <View style={styles.chartCard}>
            <Text style={styles.chartTitle}>{t('weight.trend')}</Text>
            {logs.length >= 2 ? (
              <WeightChart logs={logs} accent={accent} colors={colors} />
            ) : (
              <View style={{ paddingVertical: 32, alignItems: 'center' }}>
                <Text style={{ fontSize: 13, color: colors.textMuted, textAlign: 'center' }}>
                  {t('weight.trendHint')}
                </Text>
              </View>
            )}
          </View>

          {/* History */}
          <View style={{ gap: 10 }}>
            <Text style={styles.sectionTitle}>{t('weight.history')}</Text>

            {/* Date range filter */}
            <View style={styles.dateRow}>
              <TouchableOpacity style={[styles.datePill, !!fromDate && { borderColor: accent + '55', backgroundColor: accent + '18' }]} onPress={() => setDatePickerTarget('from')} activeOpacity={0.7}>
                <Calendar size={12} color={fromDate ? accent : colors.textMuted} />
                <Text style={[styles.datePillTxt, fromDate && { color: accent }]}>{formatDateBtn(fromDate, 'From')}</Text>
                {fromDate && <TouchableOpacity onPress={() => setFromDate(null)} hitSlop={8}><X size={11} color={colors.textMuted} /></TouchableOpacity>}
              </TouchableOpacity>
              <TouchableOpacity style={[styles.datePill, !!toDate && { borderColor: accent + '55', backgroundColor: accent + '18' }]} onPress={() => setDatePickerTarget('to')} activeOpacity={0.7}>
                <Calendar size={12} color={toDate ? accent : colors.textMuted} />
                <Text style={[styles.datePillTxt, toDate && { color: accent }]}>{formatDateBtn(toDate, 'To')}</Text>
                {toDate && <TouchableOpacity onPress={() => setToDate(null)} hitSlop={8}><X size={11} color={colors.textMuted} /></TouchableOpacity>}
              </TouchableOpacity>
            </View>

            {logs.length === 0 ? (
              <View style={styles.empty}>
                <Scale size={40} color={colors.border} />
                <Text style={styles.emptyTxt}>{t('weight.noWeighIns')}</Text>
                <Text style={styles.emptyHint}>{t('weight.hint')}</Text>
                <TouchableOpacity style={[styles.emptyBtn, { backgroundColor: accent }]} onPress={() => setSheetVisible(true)} activeOpacity={0.85}>
                  <Plus size={16} color="#fff" />
                  <Text style={styles.emptyBtnTxt}>{t('weight.logWeight')}</Text>
                </TouchableOpacity>
              </View>
            ) : grouped.length === 0 ? (
              <Text style={{ fontSize: 13, color: colors.textMuted, textAlign: 'center', paddingVertical: 24 }}>{t('weight.noDataInRange')}</Text>
            ) : (
              grouped.map(([date, entries]) => (
                <View key={date}>
                  <Text style={styles.dateLabel}>{formatDate(date)}</Text>
                  <View style={styles.list}>
                    {entries.map((log, idx) => (
                      <View key={log.id}>
                        {idx > 0 && <View style={styles.divider} />}
                        <View style={styles.row}>
                          <View style={[styles.iconBox, { backgroundColor: accent + '18' }]}>
                            <Scale size={14} color={accent} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.rowWeight}>{toDisplay(log.weight, unit).toFixed(1)} {unit}</Text>
                            {log.note ? <Text style={styles.rowNote}>{log.note}</Text> : null}
                          </View>
                          <TouchableOpacity onPress={() => handleDelete(log)} hitSlop={8} activeOpacity={0.6}>
                            <Trash2 size={15} color={colors.textMuted} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              ))
            )}
          </View>
        </ScrollView>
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
              <Text style={{ fontSize: 16, fontWeight: '600', color: accent }}>Done</Text>
            </TouchableOpacity>
          </View>
        </Modal>
      )}
      {Platform.OS === 'android' && datePickerTarget !== null && (
        <DateTimePicker value={pickerValue} mode="date" display="default" maximumDate={new Date()} onChange={onPickerChange} />
      )}

      <LogWeightSheet
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        onLog={handleLog}
        colors={colors}
        unit={unit}
        accent={accent}
      />
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    header: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 20, paddingTop: 8, paddingBottom: 14,
    },
    headerCenter: { flex: 1, alignItems: 'center', gap: 1 },
    title: { fontSize: 17, fontWeight: '700', color: c.textPrimary },
    headerSub: { fontSize: 11, color: c.textMuted },
    scroll: { paddingHorizontal: 20, paddingBottom: 120, gap: 14 },
    statsRow: { flexDirection: 'row', gap: 8 },
    statCard: {
      flex: 1, backgroundColor: c.surface, borderRadius: 14,
      borderWidth: 1, borderColor: c.border,
      padding: 12, gap: 2,
    },
    statLabel: { fontSize: 10, color: c.textMuted, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
    statValue: { fontSize: 18, fontWeight: '700', color: c.textPrimary },
    statUnit: { fontSize: 11, color: c.textSecondary },
    statNoData: { fontSize: 13, color: c.borderMuted, marginTop: 4 },
    trendBadge: {
      flexDirection: 'row', alignItems: 'center', gap: 2,
      borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2,
      alignSelf: 'flex-start', marginTop: 4,
    },
    trendTxt: { fontSize: 10, fontWeight: '700' },
    chartCard: {
      backgroundColor: c.surface, borderRadius: 16,
      borderWidth: 1, borderColor: c.border,
      padding: 16, gap: 10,
    },
    chartTitle: { fontSize: 13, fontWeight: '600', color: c.textSecondary },
    sectionTitle: { fontSize: 15, fontWeight: '700', color: c.textPrimary },
    dateRow: { flexDirection: 'row', gap: 8 },
    datePill: {
      flexDirection: 'row', alignItems: 'center', gap: 5,
      paddingHorizontal: 12, paddingVertical: 7,
      borderRadius: 20, borderWidth: 1, borderColor: c.borderMuted,
      backgroundColor: c.elevated,
    },
    datePillTxt: { fontSize: 12, fontWeight: '500', color: c.textMuted },
    empty: { alignItems: 'center', paddingTop: 32, gap: 8 },
    emptyTxt: { fontSize: 15, fontWeight: '600', color: c.textMuted },
    emptyHint: { fontSize: 13, color: c.borderMuted, textAlign: 'center' },
    emptyBtn: {
      flexDirection: 'row', alignItems: 'center', gap: 8,
      borderRadius: 12, paddingHorizontal: 24, paddingVertical: 13, marginTop: 4,
    },
    emptyBtnTxt: { fontSize: 14, fontWeight: '700', color: '#fff' },
    dateLabel: { fontSize: 12, fontWeight: '600', color: c.textMuted, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 4 },
    list: {
      backgroundColor: c.surface, borderRadius: 14,
      borderWidth: 1, borderColor: c.border, overflow: 'hidden',
    },
    divider: { height: 1, backgroundColor: c.border, marginHorizontal: 14 },
    row: {
      flexDirection: 'row', alignItems: 'center',
      paddingHorizontal: 14, paddingVertical: 13, gap: 10,
    },
    iconBox: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
    rowWeight: { fontSize: 15, fontWeight: '700', color: c.textPrimary },
    rowNote: { fontSize: 12, color: c.textMuted, marginTop: 1 },
  })
}
