import { useState, useCallback, useEffect, useRef } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Platform, AppState, TextInput,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Footprints, ChevronLeft, Smartphone, Settings2, PencilLine } from 'lucide-react-native'
import Svg, { Circle } from 'react-native-svg'
import { useRouter } from 'expo-router'
import { Pedometer } from 'expo-sensors'
import { api } from '@/lib/api'
import { useTheme, ThemeColors, darkColors, lightColors } from '@/context/theme'

function getToday() {
  return new Date().toISOString().split('T')[0]
}

function formatCount(n: number) {
  return n.toLocaleString()
}

function ProgressRing({ progress, size, color, bgColor }: { progress: number; size: number; color: string; bgColor: string }) {
  const sw = 10
  const r = (size - sw) / 2
  const circ = 2 * Math.PI * r
  const offset = circ - Math.min(1, Math.max(0, progress)) * circ
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={bgColor} strokeWidth={sw} fill="none" />
      <Circle
        cx={size / 2} cy={size / 2} r={r}
        stroke={color} strokeWidth={sw} fill="none"
        strokeDasharray={`${circ} ${circ}`}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </Svg>
  )
}

export default function StepsScreen() {
  const router = useRouter()
  const { colors, isDark } = useTheme()
  const styles = isDark ? darkStyles : lightStyles
  const today = getToday()
  const [count, setCount] = useState(0)
  const [goal, setGoal] = useState(10000)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [pedometerAvailable, setPedometerAvailable] = useState(false)
  const [manualInput, setManualInput] = useState('')
  const [manualSaving, setManualSaving] = useState(false)
  const subscriptionRef = useRef<any>(null)
  const lastSyncRef = useRef(0)

  // Request permission, read today's total, then start live subscription
  useEffect(() => {
    if (Platform.OS === 'web') return
    let active = true

    async function readAndSync(force = false) {
      const start = new Date()
      start.setHours(0, 0, 0, 0)
      const result = await Pedometer.getStepCountAsync(start, new Date())
      if (!active) return
      setCount(result.steps)
      const now = Date.now()
      if (force || now - lastSyncRef.current > 30_000) {
        lastSyncRef.current = now
        api.put(`/api/steps/${getToday()}`, { count: result.steps }).catch(() => {})
      }
    }

    async function setup() {
      const { granted } = await Pedometer.requestPermissionsAsync()
      if (!granted || !active) return
      const available = await Pedometer.isAvailableAsync()
      if (!available || !active) return
      setPedometerAvailable(true)
      await readAndSync(true)
      // On each live update, re-read full day total; throttled to once per 30s
      subscriptionRef.current = Pedometer.watchStepCount(() => { readAndSync() })
    }

    // Flush immediately when app goes to background
    const appStateSub = AppState.addEventListener('change', state => {
      if (state === 'background' || state === 'inactive') readAndSync(true)
    })

    setup()
    return () => {
      active = false
      subscriptionRef.current?.remove()
      appStateSub.remove()
    }
  }, [])

  const load = useCallback(async () => {
    try {
      const [stepsRes, profileRes] = await Promise.all([
        api.get(`/api/steps/${today}`),
        api.get('/api/profile'),
      ])
      // Only use backend count if pedometer isn't available
      if (!pedometerAvailable) setCount(stepsRes.data.count ?? 0)
      if (profileRes.data.targets?.stepsGoal) setGoal(profileRes.data.targets.stepsGoal)
    } catch {}
  }, [today, pedometerAvailable])

  useEffect(() => {
    setLoading(true)
    load().finally(() => setLoading(false))
  }, [load])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    // Re-read pedometer on pull-to-refresh
    if (Platform.OS !== 'web') {
      const available = await Pedometer.isAvailableAsync()
      if (available) {
        const start = new Date()
        start.setHours(0, 0, 0, 0)
        const result = await Pedometer.getStepCountAsync(start, new Date())
        setCount(result.steps)
        api.put(`/api/steps/${getToday()}`, { count: result.steps }).catch(() => {})
      }
    }
    await load()
    setRefreshing(false)
  }, [load])

  async function handleManualSave() {
    const n = parseInt(manualInput)
    if (!n || n < 0) return
    setManualSaving(true)
    try {
      await api.put(`/api/steps/${today}`, { count: n })
      setCount(n)
      setManualInput('')
    } catch {} finally {
      setManualSaving(false)
    }
  }

const progress = Math.min(1, count / goal)
  const pct = Math.round(progress * 100)
  const ringColor = pct >= 100 ? colors.accent : colors.neutral

  function motivationalText() {
    if (pct >= 100) return 'Daily goal reached!'
    if (pct >= 75) return 'So close — keep going!'
    if (pct >= 50) return 'Past halfway, push on!'
    if (pct >= 25) return 'Nice start, keep moving!'
    return "Let's get walking!"
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.neutral} />}
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')}
            hitSlop={8}
            style={styles.backBtn}
          >
            <ChevronLeft size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>Steps</Text>
          {pedometerAvailable && (
            <View style={styles.autoBadge}>
              <Smartphone size={11} color={colors.neutral} />
              <Text style={[styles.autoBadgeTxt, { color: colors.neutral }]}>Auto</Text>
            </View>
          )}
        </View>

        {loading ? (
          <ActivityIndicator color={colors.neutral} style={{ marginTop: 48 }} />
        ) : (
          <>
            <View style={styles.card}>
              {/* Ring hero */}
              <View style={styles.ringWrap}>
                <ProgressRing progress={progress} size={200} color={ringColor} bgColor={colors.border} />
                <View style={styles.ringCenter}>
                  <Footprints size={22} color={ringColor} />
                  <Text style={[styles.ringCount, { color: ringColor }]}>{formatCount(count)}</Text>
                  <TouchableOpacity
                    onPress={() => router.push('/(tabs)/edit-targets')}
                    hitSlop={8}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}
                  >
                    <Text style={styles.ringGoal}>of {formatCount(goal)}</Text>
                    <Settings2 size={10} color={colors.borderMuted} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Motivational text */}
              <Text style={[styles.motive, pct >= 100 && { color: colors.accent }]}>
                {motivationalText()}
              </Text>

              {/* Stats row */}
              <View style={styles.statsRow}>
                <View style={styles.statItem}>
                  <Text style={[styles.statVal, { color: ringColor }]}>{pct}%</Text>
                  <Text style={styles.statLbl}>Progress</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Text style={styles.statVal}>{formatCount(count)}</Text>
                  <Text style={styles.statLbl}>Steps</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Text style={styles.statVal}>{Math.max(0, goal - count).toLocaleString()}</Text>
                  <Text style={styles.statLbl}>Remaining</Text>
                </View>
              </View>

              {/* Progress bar */}
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${Math.min(100, pct)}%` as any, backgroundColor: ringColor }]} />
              </View>
            </View>

            {!pedometerAvailable ? (
              <View style={styles.manualCard}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <PencilLine size={16} color={colors.textMuted} />
                  <Text style={styles.manualTitle}>Log steps manually</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <TextInput
                    style={[styles.manualInput, { backgroundColor: colors.elevated, borderColor: colors.border, color: colors.textPrimary }]}
                    value={manualInput}
                    onChangeText={v => setManualInput(v.replace(/[^0-9]/g, ''))}
                    placeholder="e.g. 7500"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="number-pad"
                    maxLength={6}
                    returnKeyType="done"
                    onSubmitEditing={handleManualSave}
                  />
                  <TouchableOpacity
                    style={[styles.manualBtn, { backgroundColor: colors.neutral }]}
                    onPress={handleManualSave}
                    activeOpacity={0.85}
                    disabled={manualSaving}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '700', color: '#fff' }}>
                      {manualSaving ? '…' : 'Save'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={styles.autoNote}>
                <Smartphone size={14} color={colors.textMuted} />
                <Text style={styles.autoNoteTxt}>Steps are tracked automatically from your device</Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    scroll: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 120, gap: 16 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    backBtn: {},
    title: { fontSize: 24, fontWeight: '700', color: c.textPrimary },
    autoBadge: {
      flexDirection: 'row', alignItems: 'center', gap: 4,
      backgroundColor: c.elevated, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3,
      borderWidth: 1, borderColor: c.border,
    },
    autoBadgeTxt: { fontSize: 11, fontWeight: '500' },
    autoNote: {
      flexDirection: 'row', alignItems: 'center', gap: 8,
      backgroundColor: c.surface, borderRadius: 12, padding: 16,
      borderWidth: 1, borderColor: c.border,
    },
    autoNoteTxt: { fontSize: 13, color: c.textMuted, flex: 1 },
    card: {
      backgroundColor: c.surface, borderRadius: 20,
      borderWidth: 1, borderColor: c.border,
      padding: 24, gap: 20, alignItems: 'center',
    },
    ringWrap: { alignItems: 'center', justifyContent: 'center' },
    ringCenter: { position: 'absolute', alignItems: 'center', gap: 4 },
    ringCount: { fontSize: 32, fontWeight: '800', letterSpacing: -1 },
    ringGoal: { fontSize: 13, color: c.textMuted },
    motive: { fontSize: 14, fontWeight: '500', color: c.textSecondary, textAlign: 'center' },
    statsRow: {
      flexDirection: 'row', alignSelf: 'stretch',
      backgroundColor: c.elevated, borderRadius: 12,
      borderWidth: 1, borderColor: c.border, overflow: 'hidden',
    },
    statItem: { flex: 1, alignItems: 'center', paddingVertical: 14, gap: 2 },
    statDivider: { width: 1, backgroundColor: c.border },
    statVal: { fontSize: 18, fontWeight: '700', color: c.textPrimary },
    statLbl: { fontSize: 11, color: c.textMuted },
    barTrack: {
      alignSelf: 'stretch', height: 6,
      backgroundColor: c.border, borderRadius: 3, overflow: 'hidden',
    },
    barFill: { height: 6, borderRadius: 3 },
    manualCard: {
      backgroundColor: c.surface, borderRadius: 16,
      borderWidth: 1, borderColor: c.border, padding: 16,
    },
    manualTitle: { fontSize: 14, fontWeight: '600', color: c.textPrimary },
    manualInput: {
      flex: 1, borderRadius: 10, borderWidth: 1,
      paddingHorizontal: 14, paddingVertical: 12, fontSize: 15,
    },
    manualBtn: {
      borderRadius: 10, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center',
    },
  })
}

const darkStyles = makeStyles(darkColors)
const lightStyles = makeStyles(lightColors)
