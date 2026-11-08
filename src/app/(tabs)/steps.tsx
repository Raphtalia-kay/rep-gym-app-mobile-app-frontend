import { useState, useCallback, useEffect, useMemo } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  Alert, ActivityIndicator, RefreshControl,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Footprints, Plus, Check, Pencil, X, ChevronLeft } from 'lucide-react-native'
import Svg, { Circle } from 'react-native-svg'
import { useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'

function getToday() {
  return new Date().toISOString().split('T')[0]
}

function formatCount(n: number) {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return `${n}`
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

const QUICK_ADDS = [1000, 2000, 5000]

export default function StepsScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const today = getToday()
  const [count, setCount] = useState(0)
  const [goal, setGoal] = useState(10000)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [editing, setEditing] = useState(false)
  const [inputVal, setInputVal] = useState('')
  const [dateLabel, setDateLabel] = useState('')

  useEffect(() => {
    setDateLabel(new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }))
  }, [])

  const load = useCallback(async () => {
    try {
      const [stepsRes, profileRes] = await Promise.all([
        api.get(`/api/steps/${today}`),
        api.get('/api/profile'),
      ])
      setCount(stepsRes.data.count ?? 0)
      if (profileRes.data.targets?.stepsGoal) setGoal(profileRes.data.targets.stepsGoal)
    } catch {}
  }, [today])

  useEffect(() => {
    setLoading(true)
    load().finally(() => setLoading(false))
  }, [load])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await load()
    setRefreshing(false)
  }, [load])

  async function updateSteps(newCount: number) {
    const clamped = Math.max(0, newCount)
    setSaving(true)
    try {
      await api.put(`/api/steps/${today}`, { count: clamped })
      setCount(clamped)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch {
      Alert.alert('Error', 'Failed to update steps')
    }
    setSaving(false)
  }

  async function confirmEdit() {
    const val = parseInt(inputVal)
    if (isNaN(val) || val < 0) { Alert.alert('Invalid', 'Enter a valid step count'); return }
    setEditing(false)
    await updateSteps(val)
  }

  const progress = Math.min(1, count / goal)
  const pct = Math.round(progress * 100)
  const ringColor = pct >= 100 ? colors.accent : colors.neutral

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
          <Text style={styles.subtitle}>{dateLabel}</Text>
        </View>

        {loading ? (
          <ActivityIndicator color={colors.neutral} style={{ marginTop: 48 }} />
        ) : (
          <>
            <View style={styles.card}>
              <View style={styles.ringRow}>
                <View style={styles.ringWrap}>
                  <ProgressRing progress={progress} size={160} color={ringColor} bgColor={colors.border} />
                  <View style={styles.ringCenter}>
                    <Footprints size={20} color={ringColor} />
                    <Text style={[styles.ringCount, { color: ringColor }]}>{formatCount(count)}</Text>
                    <Text style={styles.ringGoal}>of {formatCount(goal)}</Text>
                  </View>
                </View>
                <View style={styles.statsCol}>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>{pct}%</Text>
                    <Text style={styles.statLbl}>Progress</Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>{Math.max(0, goal - count).toLocaleString()}</Text>
                    <Text style={styles.statLbl}>Remaining</Text>
                  </View>
                </View>
              </View>
              {pct >= 100 && (
                <View style={styles.goalBadge}>
                  <Check size={13} color={colors.accent} strokeWidth={3} />
                  <Text style={styles.goalBadgeTxt}>Daily goal reached!</Text>
                </View>
              )}
            </View>

            {editing ? (
              <View style={styles.editRow}>
                <TextInput
                  style={styles.editInput}
                  value={inputVal}
                  onChangeText={v => setInputVal(v.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                  autoFocus
                  maxLength={6}
                  returnKeyType="done"
                  onSubmitEditing={confirmEdit}
                  placeholder="Enter steps"
                  placeholderTextColor={colors.borderMuted}
                />
                <TouchableOpacity style={styles.editConfirm} onPress={confirmEdit}>
                  <Check size={18} color="#000" strokeWidth={3} />
                </TouchableOpacity>
                <TouchableOpacity style={styles.editCancel} onPress={() => setEditing(false)}>
                  <X size={18} color={colors.textMuted} />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={styles.setManualBtn} onPress={() => { setInputVal(String(count)); setEditing(true) }} activeOpacity={0.7}>
                <Pencil size={15} color={colors.textMuted} />
                <Text style={styles.setManualTxt}>Set exact count</Text>
              </TouchableOpacity>
            )}

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Quick add</Text>
            </View>
            <View style={styles.quickRow}>
              {QUICK_ADDS.map(amount => (
                <TouchableOpacity
                  key={amount}
                  style={[styles.quickBtn, saving && styles.quickBtnDisabled]}
                  onPress={() => updateSteps(count + amount)}
                  disabled={saving}
                  activeOpacity={0.75}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color={colors.neutral} />
                  ) : saved ? (
                    <Check size={16} color={colors.accent} strokeWidth={3} />
                  ) : (
                    <>
                      <Plus size={14} color={colors.neutral} />
                      <Text style={styles.quickBtnTxt}>{amount >= 1000 ? `${amount / 1000}k` : amount}</Text>
                    </>
                  )}
                </TouchableOpacity>
              ))}
            </View>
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
    header: { gap: 4 },
    backBtn: { marginBottom: 4 },
    title: { fontSize: 28, fontWeight: '700', color: c.textPrimary },
    subtitle: { fontSize: 13, color: c.textMuted },
    card: {
      backgroundColor: c.surface, borderRadius: 16,
      borderWidth: 1, borderColor: c.border,
      padding: 20, gap: 16,
    },
    ringRow: { flexDirection: 'row', alignItems: 'center', gap: 20 },
    ringWrap: { alignItems: 'center', justifyContent: 'center' },
    ringCenter: { position: 'absolute', alignItems: 'center', gap: 2 },
    ringCount: { fontSize: 24, fontWeight: '800' },
    ringGoal: { fontSize: 12, color: c.textMuted },
    statsCol: { flex: 1, gap: 0 },
    statBox: { paddingVertical: 14, alignItems: 'center' },
    statDivider: { height: 1, backgroundColor: c.border },
    statVal: { fontSize: 22, fontWeight: '700', color: c.textPrimary },
    statLbl: { fontSize: 12, color: c.textMuted, marginTop: 2 },
    goalBadge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    goalBadgeTxt: { fontSize: 13, color: c.accent, fontWeight: '500' },
    editRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    editInput: {
      flex: 1, backgroundColor: c.surface,
      borderRadius: 10, borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 14, paddingVertical: 12,
      fontSize: 16, color: c.textPrimary,
    },
    editConfirm: {
      backgroundColor: c.accent, borderRadius: 10,
      width: 44, height: 44, alignItems: 'center', justifyContent: 'center',
    },
    editCancel: {
      backgroundColor: c.elevated, borderRadius: 10,
      width: 44, height: 44, alignItems: 'center', justifyContent: 'center',
      borderWidth: 1, borderColor: c.border,
    },
    setManualBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      gap: 8, backgroundColor: c.surface,
      borderRadius: 10, padding: 13,
      borderWidth: 1, borderColor: c.border,
    },
    setManualTxt: { fontSize: 13, color: c.textMuted, fontWeight: '500' },
    sectionHeader: { marginTop: 4 },
    sectionTitle: { fontSize: 13, color: c.textMuted, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
    quickRow: { flexDirection: 'row', gap: 12 },
    quickBtn: {
      flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      gap: 5, backgroundColor: c.surface, borderRadius: 10,
      paddingVertical: 14, borderWidth: 1, borderColor: c.border,
    },
    quickBtnDisabled: { opacity: 0.5 },
    quickBtnTxt: { fontSize: 14, fontWeight: '600', color: c.textPrimary },
  })
}
