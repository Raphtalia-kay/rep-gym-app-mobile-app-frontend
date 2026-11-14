import { useState, useCallback, useEffect, useRef, useMemo } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, Alert, ActivityIndicator,
  Modal, Animated, TouchableWithoutFeedback, RefreshControl,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { Droplets, Trash2, X, ChevronLeft, Plus, Settings2 } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'

const WATER_COLOR = '#60A5FA'

const QUICK_AMOUNTS = [
  { label: '150 ml', ml: 150 },
  { label: '250 ml', ml: 250 },
  { label: '350 ml', ml: 350 },
  { label: '500 ml', ml: 500 },
]

type Entry = { id: string; ml: number; note: string | null; createdAt: string }
type WaterData = { date: string; entries: Entry[]; total: number }

function getToday() { return new Date().toISOString().split('T')[0] }

function formatTime(val: string | number) {
  const d = new Date(typeof val === 'number' ? val * 1000 : val)
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
}

function DeleteConfirmModal({ visible, onCancel, onConfirm, colors }: {
  visible: boolean
  onCancel: () => void
  onConfirm: () => void
  colors: ThemeColors
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 }}>
        <View style={{
          backgroundColor: colors.surface, borderRadius: 20, padding: 24,
          width: '100%', alignItems: 'center', gap: 8,
          borderWidth: 1, borderColor: colors.border,
        }}>
          <View style={{
            width: 52, height: 52, borderRadius: 26,
            backgroundColor: '#172554', alignItems: 'center', justifyContent: 'center', marginBottom: 4,
          }}>
            <Trash2 size={24} color={WATER_COLOR} />
          </View>
          <Text style={{ fontSize: 17, fontWeight: '700', color: colors.textPrimary }}>Delete entry?</Text>
          <Text style={{ fontSize: 14, color: colors.textSecondary, textAlign: 'center', lineHeight: 20, marginBottom: 8 }}>
            This action cannot be undone.
          </Text>
          <TouchableOpacity
            style={{ width: '100%', backgroundColor: '#DC2626', borderRadius: 12, paddingVertical: 14, alignItems: 'center' }}
            onPress={onConfirm}
            activeOpacity={0.85}
          >
            <Text style={{ fontSize: 15, fontWeight: '700', color: '#fff' }}>Delete</Text>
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
            <Text style={{ fontSize: 15, fontWeight: '600', color: colors.textPrimary }}>Cancel</Text>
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
  const insets = useSafeAreaInsets()
  const translateY = useRef(new Animated.Value(400)).current
  const [amount, setAmount] = useState('')
  const inputRef = useRef<TextInput>(null)

  useEffect(() => {
    if (visible) {
      setAmount('')
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start(
        () => inputRef.current?.focus()
      )
    } else {
      Animated.timing(translateY, { toValue: 400, duration: 220, useNativeDriver: true }).start()
    }
  }, [visible])

  function handleAdd() {
    const ml = parseInt(amount)
    if (!ml || ml <= 0) return
    onAdd(ml)
    onClose()
  }

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={{ ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)' }} />
      </TouchableWithoutFeedback>
      <Animated.View style={[{
        position: 'absolute', bottom: 0, left: 0, right: 0,
        backgroundColor: colors.surface,
        borderTopLeftRadius: 20, borderTopRightRadius: 20,
        paddingHorizontal: 20, paddingTop: 12,
        paddingBottom: insets.bottom + 16,
      }, { transform: [{ translateY }] }]}>
        <View style={{ width: 36, height: 4, backgroundColor: colors.borderMuted, borderRadius: 2, alignSelf: 'center', marginBottom: 20 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: colors.textPrimary }}>Custom amount</Text>
          <TouchableOpacity onPress={onClose} hitSlop={8}><X size={20} color={colors.textMuted} /></TouchableOpacity>
        </View>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>Amount (ml)</Text>
          <TextInput
            ref={inputRef}
            style={{
              backgroundColor: colors.elevated, borderRadius: 10,
              borderWidth: 1, borderColor: colors.border,
              paddingHorizontal: 14, paddingVertical: 13,
              fontSize: 15, color: colors.textPrimary, marginBottom: 16,
            }}
            value={amount}
            onChangeText={v => setAmount(v.replace(/[^0-9]/g, ''))}
            placeholder="e.g. 400"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            maxLength={4}
            returnKeyType="done"
            onSubmitEditing={handleAdd}
          />
          <TouchableOpacity
            style={{ backgroundColor: WATER_COLOR, borderRadius: 12, paddingVertical: 15, alignItems: 'center' }}
            onPress={handleAdd}
            activeOpacity={0.85}
          >
            <Text style={{ fontSize: 15, fontWeight: '700', color: '#fff' }}>Add water</Text>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </Animated.View>
    </Modal>
  )
}

export default function WaterScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const today = getToday()
  const [data, setData] = useState<WaterData>({ date: today, entries: [], total: 0 })
  const [goal, setGoal] = useState(2000)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; ml: number } | null>(null)
  const [customVisible, setCustomVisible] = useState(false)
  const [dateLabel, setDateLabel] = useState('')

  useEffect(() => {
    setDateLabel(new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }))
  }, [])

  const load = useCallback(async () => {
    try {
      const [waterRes, profileRes] = await Promise.all([
        api.get(`/api/water/${today}`),
        api.get('/api/profile'),
      ])
      setData(waterRes.data)
      if (profileRes.data.targets?.waterGoal) setGoal(profileRes.data.targets.waterGoal)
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

  async function handleAdd(ml: number) {
    try {
      const res = await api.post('/api/water', { date: today, ml })
      setData(d => ({ ...d, entries: [res.data, ...d.entries], total: d.total + ml }))
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.error ?? 'Failed to add water')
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
      Alert.alert('Error', 'Failed to delete entry')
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
            onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')}
            hitSlop={8} style={styles.backBtn}
          >
            <ChevronLeft size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>Water</Text>
          <Text style={styles.subtitle}>{dateLabel}</Text>
        </View>

        {/* Progress card */}
        <View style={styles.progressCard}>
          <View style={styles.progressTop}>
            <View style={styles.progressLeft}>
              <Droplets size={18} color={WATER_COLOR} />
              <Text style={styles.progressLabel}>Today's intake</Text>
            </View>
            <Text style={[styles.progressPct, { color: pct >= 100 ? colors.accent : WATER_COLOR }]}>{pct}%</Text>
          </View>
          <View style={styles.progressNumbers}>
            <Text style={styles.totalVal}>{data.total}</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/edit-targets')} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={styles.goalVal}>of {goal} ml</Text>
              <Settings2 size={13} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
          <View style={styles.barTrack}>
            <View style={[styles.barFill, { width: `${pct}%` as any }]} />
          </View>
          {pct >= 100 && (
            <Text style={{ fontSize: 13, color: colors.accent, fontWeight: '500' }}>Daily goal reached!</Text>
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
          <Text style={[styles.actionTxt, { color: WATER_COLOR }]}>Custom amount</Text>
        </TouchableOpacity>

        {/* Entry list */}
        {loading ? (
          <ActivityIndicator color={WATER_COLOR} style={{ marginTop: 32 }} />
        ) : data.entries.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTxt}>No water logged today</Text>
            <Text style={styles.emptyHint}>Tap a cup size above to log water</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {data.entries.map((entry, idx) => (
              <View key={entry.id}>
                {idx > 0 && <View style={styles.divider} />}
                <View style={styles.entryRow}>
                  <View style={styles.entryLeft}>
                    <View style={styles.entryDot} />
                    <View>
                      <Text style={styles.entryVal}>{entry.ml} ml</Text>
                      <Text style={styles.entryTime}>{formatTime(entry.createdAt)}</Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    onPress={() => handleDelete(entry.id, entry.ml)}
                    hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                    style={{ padding: 4 }}
                    activeOpacity={0.5}
                  >
                    <Trash2 size={16} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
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
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    scroll: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 120, gap: 20 },
    header: { gap: 4 },
    backBtn: { marginBottom: 4 },
    title: { fontSize: 28, fontWeight: '700', color: c.textPrimary },
    subtitle: { fontSize: 13, color: c.textMuted },
    progressCard: {
      backgroundColor: c.surface, borderRadius: 16,
      borderWidth: 1, borderColor: c.border, padding: 20, gap: 12,
    },
    progressTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    progressLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    progressLabel: { fontSize: 14, fontWeight: '500', color: c.textSecondary },
    progressPct: { fontSize: 14, fontWeight: '700' },
    progressNumbers: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
    totalVal: { fontSize: 36, fontWeight: '700', color: c.textPrimary },
    goalVal: { fontSize: 15, color: c.textMuted },
    barTrack: { height: 8, backgroundColor: c.border, borderRadius: 4, overflow: 'hidden' },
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
      paddingHorizontal: 16, paddingVertical: 14, minHeight: 52,
    },
    entryRowActive: { backgroundColor: c.elevated },
    entryLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    entryDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: WATER_COLOR },
    entryVal: { fontSize: 14, fontWeight: '700', color: WATER_COLOR },
    entryTime: { fontSize: 11, color: c.textMuted, marginTop: 2 },
  })
}
