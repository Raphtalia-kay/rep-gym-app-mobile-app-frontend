import { useState, useCallback, useEffect, useRef, useMemo } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, RefreshControl, Modal,
  TextInput, Animated, TouchableWithoutFeedback, KeyboardAvoidingView, Platform,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChevronLeft, Plus, Trash2, Scale, X, TrendingDown, TrendingUp, Minus } from 'lucide-react-native'
import Svg, { Path, Circle, Line, Text as SvgText } from 'react-native-svg'
import { useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import { getUnit, toDisplay, toKg, WeightUnit } from '@/lib/unit'
import i18n, { localeCode } from '@/lib/i18n'

const ACCENT = '#5B8DC8'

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

// Simple SVG line chart
function WeightChart({ logs, colors }: { logs: WeightLog[]; colors: ThemeColors }) {
  // Use latest entry per day, last 30 days with data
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
        {/* Grid lines */}
        {[0, 0.5, 1].map(t => {
          const y = PY + (1 - t) * (H - PY * 2)
          const val = (minW + t * range).toFixed(1)
          return (
            <Line key={t} x1={PX} y1={y} x2={W - PX} y2={y}
              stroke={colors.border} strokeWidth={1} strokeDasharray="3,3" />
          )
        })}
        {/* Line */}
        <Path d={d} fill="none" stroke={ACCENT} strokeWidth={2} strokeLinejoin="round" />
        {/* Dots */}
        {pts.map((p, i) => (
          <Circle key={i} cx={p.x} cy={p.y} r={3} fill={ACCENT} />
        ))}
        {/* X labels */}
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
  visible, onClose, onLog, colors, unit,
}: {
  visible: boolean
  onClose: () => void
  onLog: (weight: number, note: string) => Promise<void>
  colors: ThemeColors
  unit: WeightUnit
}) {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const translateY = useRef(new Animated.Value(400)).current
  const [weight, setWeight] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef<TextInput>(null)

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
    const w = parseFloat(weight)
    if (!w || w <= 0) { setError(t('weight.enterValidWeight')); return }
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
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: colors.textPrimary }}>{t('weight.logTitle')}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={8}><X size={20} color={colors.textMuted} /></TouchableOpacity>
          </View>

          <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>{t('weight.weightLabel')} ({unit})</Text>
          <TextInput
            ref={inputRef}
            style={{
              backgroundColor: colors.elevated, borderRadius: 10,
              borderWidth: 1, borderColor: error ? colors.error : colors.border,
              paddingHorizontal: 14, paddingVertical: 13,
              fontSize: 24, fontWeight: '700', color: colors.textPrimary,
              marginBottom: 16, textAlign: 'center',
            }}
            value={weight}
            onChangeText={v => { setWeight(v.replace(/[^0-9.]/g, '')); setError('') }}
            placeholder="70.0"
            placeholderTextColor={colors.borderMuted}
            keyboardType="decimal-pad"
            maxLength={6}
          />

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
            style={[{ backgroundColor: ACCENT, borderRadius: 12, paddingVertical: 15, alignItems: 'center' }, saving && { opacity: 0.6 }]}
            onPress={handleLog}
            disabled={saving}
            activeOpacity={0.85}
          >
            {saving
              ? <ActivityIndicator color="#fff" size="small" />
              : <Text style={{ fontSize: 15, fontWeight: '700', color: '#fff' }}>{t('common.save')}</Text>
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
  const [logs, setLogs] = useState<WeightLog[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [sheetVisible, setSheetVisible] = useState(false)
  const [unit, setUnit] = useState<WeightUnit>('kg')

  const load = useCallback(async () => {
    try {
      const [res, savedUnit] = await Promise.all([
        api.get('/api/weight?limit=90'),
        getUnit(),
      ])
      setLogs(res.data)
      setUnit(savedUnit)
    } catch {}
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
  const latest = logs[0]
  const thisWeek = useMemo(() => {
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - 7)
    return logs.filter(l => new Date(l.date + 'T00:00:00') >= cutoff).map(l => l.weight)
  }, [logs])
  const thisMonth = useMemo(() => {
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - 30)
    return logs.filter(l => new Date(l.date + 'T00:00:00') >= cutoff).map(l => l.weight)
  }, [logs])

  const weekAvg = avg(thisWeek)
  const monthAvg = avg(thisMonth)

  // Trend: compare latest to 7-day-ago average
  const prevWeek = useMemo(() => {
    const from = new Date(); from.setDate(from.getDate() - 14)
    const to = new Date(); to.setDate(to.getDate() - 7)
    return logs.filter(l => {
      const d = new Date(l.date + 'T00:00:00')
      return d >= from && d < to
    }).map(l => l.weight)
  }, [logs])
  const prevAvg = avg(prevWeek)
  const trend = weekAvg && prevAvg ? weekAvg - prevAvg : null

  // Group logs by date
  const grouped = useMemo(() => {
    const map = new Map<string, WeightLog[]>()
    for (const l of logs) {
      const existing = map.get(l.date) ?? []
      map.set(l.date, [...existing, l])
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [logs])

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/profile')} hitSlop={8}>
          <ChevronLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.title}>{t('weight.title')}</Text>
          {!loading && logs.length > 0 && <Text style={styles.headerSub}>{logs.length} {t('weight.entries')}</Text>}
        </View>
        <TouchableOpacity onPress={() => setSheetVisible(true)} hitSlop={8}>
          <Plus size={22} color={ACCENT} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator color={ACCENT} style={{ marginTop: 48 }} />
      ) : logs.length === 0 ? (
        <View style={styles.empty}>
          <Scale size={48} color={colors.border} />
          <Text style={styles.emptyTxt}>{t('weight.noWeighIns')}</Text>
          <Text style={styles.emptyHint}>{t('weight.hint')}</Text>
          <TouchableOpacity style={styles.emptyBtn} onPress={() => setSheetVisible(true)} activeOpacity={0.85}>
            <Plus size={16} color="#fff" />
            <Text style={styles.emptyBtnTxt}>{t('weight.logWeight')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ACCENT} />}
        >
          {/* Latest */}
          <View style={styles.heroCard}>
            <Text style={styles.heroLabel}>{t('weight.current')}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
              <Text style={styles.heroValue}>{toDisplay(latest.weight, unit).toFixed(1)}</Text>
              <Text style={styles.heroUnit}>{unit}</Text>
              {trend !== null && (
                <View style={[styles.trendBadge, { backgroundColor: trend <= 0 ? '#14532d' : '#431407' }]}>
                  {trend < -0.05
                    ? <TrendingDown size={11} color="#4ade80" />
                    : trend > 0.05
                    ? <TrendingUp size={11} color="#f97316" />
                    : <Minus size={11} color={colors.textMuted} />}
                  <Text style={[styles.trendTxt, { color: trend <= -0.05 ? '#4ade80' : trend >= 0.05 ? '#f97316' : colors.textMuted }]}>
                    {trend > 0 ? '+' : ''}{toDisplay(trend, unit).toFixed(1)} {unit}
                  </Text>
                </View>
              )}
            </View>
            <Text style={styles.heroDate}>{formatDate(latest.date)}</Text>
          </View>

          {/* Averages */}
          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>{t('weight.sevenDayAvg')}</Text>
              <Text style={styles.statValue}>{weekAvg ? toDisplay(weekAvg, unit).toFixed(1) : '—'}<Text style={styles.statUnit}> {unit}</Text></Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>{t('weight.thirtyDayAvg')}</Text>
              <Text style={styles.statValue}>{monthAvg ? toDisplay(monthAvg, unit).toFixed(1) : '—'}<Text style={styles.statUnit}> {unit}</Text></Text>
            </View>
          </View>

          {/* Chart */}
          {logs.length >= 2 && (
            <View style={styles.chartCard}>
              <Text style={styles.chartTitle}>{t('weight.trend')}</Text>
              <WeightChart logs={logs} colors={colors} />
            </View>
          )}

          {/* Log button */}
          <TouchableOpacity style={styles.logBtn} onPress={() => setSheetVisible(true)} activeOpacity={0.85}>
            <Plus size={17} color="#fff" />
            <Text style={styles.logBtnTxt}>{t('weight.logWeight')}</Text>
          </TouchableOpacity>

          {/* History grouped by date */}
          {grouped.map(([date, entries]) => (
            <View key={date}>
              <Text style={styles.dateLabel}>{formatDate(date)}</Text>
              <View style={styles.list}>
                {entries.map((log, idx) => (
                  <View key={log.id}>
                    {idx > 0 && <View style={styles.divider} />}
                    <View style={styles.row}>
                      <View style={styles.iconBox}>
                        <Scale size={14} color={ACCENT} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowWeight}>{toDisplay(log.weight, unit).toFixed(1)} {unit}</Text>
                        {log.note ? <Text style={styles.rowNote}>{log.note}</Text> : null}
                      </View>
                      <TouchableOpacity
                        onPress={() => handleDelete(log)}
                        hitSlop={8}
                        activeOpacity={0.6}
                      >
                        <Trash2 size={15} color={colors.textMuted} />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      <LogWeightSheet
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        onLog={handleLog}
        colors={colors}
        unit={unit}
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
    headerCenter: { alignItems: 'center', gap: 1 },
    title: { fontSize: 17, fontWeight: '700', color: c.textPrimary },
    headerSub: { fontSize: 11, color: c.textMuted },
    scroll: { paddingHorizontal: 20, paddingBottom: 120, gap: 14 },
    empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingTop: 80 },
    emptyTxt: { fontSize: 15, fontWeight: '600', color: c.textMuted },
    emptyHint: { fontSize: 13, color: c.borderMuted, textAlign: 'center' },
    emptyBtn: {
      flexDirection: 'row', alignItems: 'center', gap: 8,
      backgroundColor: ACCENT, borderRadius: 12,
      paddingHorizontal: 24, paddingVertical: 13, marginTop: 8,
    },
    emptyBtnTxt: { fontSize: 14, fontWeight: '700', color: '#fff' },
    heroCard: {
      backgroundColor: c.surface, borderRadius: 16,
      borderWidth: 1, borderColor: c.border,
      padding: 20, gap: 4,
    },
    heroLabel: { fontSize: 12, fontWeight: '600', color: c.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 },
    heroValue: { fontSize: 48, fontWeight: '800', color: c.textPrimary, lineHeight: 56 },
    heroUnit: { fontSize: 18, fontWeight: '500', color: c.textSecondary, paddingBottom: 8 },
    heroDate: { fontSize: 13, color: c.textMuted },
    trendBadge: {
      flexDirection: 'row', alignItems: 'center', gap: 3,
      borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3, marginLeft: 6,
    },
    trendTxt: { fontSize: 11, fontWeight: '700' },
    statsRow: { flexDirection: 'row', gap: 10 },
    statCard: {
      flex: 1, backgroundColor: c.surface, borderRadius: 14,
      borderWidth: 1, borderColor: c.border,
      padding: 14, gap: 4,
    },
    statLabel: { fontSize: 11, color: c.textMuted, fontWeight: '500' },
    statValue: { fontSize: 22, fontWeight: '700', color: c.textPrimary },
    statUnit: { fontSize: 13, fontWeight: '400', color: c.textSecondary },
    chartCard: {
      backgroundColor: c.surface, borderRadius: 16,
      borderWidth: 1, borderColor: c.border,
      padding: 16, gap: 10,
    },
    chartTitle: { fontSize: 13, fontWeight: '600', color: c.textSecondary },
    logBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      gap: 8, backgroundColor: ACCENT, borderRadius: 14, paddingVertical: 15,
    },
    logBtnTxt: { fontSize: 15, fontWeight: '700', color: '#fff' },
    dateLabel: { fontSize: 12, fontWeight: '600', color: c.textMuted, textTransform: 'uppercase', letterSpacing: 0.4 },
    list: {
      backgroundColor: c.surface, borderRadius: 14,
      borderWidth: 1, borderColor: c.border, overflow: 'hidden',
    },
    divider: { height: 1, backgroundColor: c.border, marginHorizontal: 14 },
    row: {
      flexDirection: 'row', alignItems: 'center',
      paddingHorizontal: 14, paddingVertical: 13, gap: 10,
    },
    iconBox: {
      width: 32, height: 32, borderRadius: 8,
      backgroundColor: ACCENT + '18',
      alignItems: 'center', justifyContent: 'center',
    },
    rowWeight: { fontSize: 15, fontWeight: '700', color: c.textPrimary },
    rowNote: { fontSize: 12, color: c.textMuted, marginTop: 1 },
  })
}
