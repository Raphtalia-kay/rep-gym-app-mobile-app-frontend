import { useState, useCallback, useEffect, useRef, useMemo } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, Alert, ActivityIndicator,
  Modal, Animated, TouchableWithoutFeedback, RefreshControl,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { Plus, Beef, Trash2, X, Check, Zap, ChevronLeft } from 'lucide-react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'

type Entry = {
  id: string
  mealName: string
  grams: number
}

type ProteinData = {
  date: string
  entries: Entry[]
  total: number
}

function getToday() {
  return new Date().toISOString().split('T')[0]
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
            backgroundColor: '#431407', alignItems: 'center', justifyContent: 'center', marginBottom: 4,
          }}>
            <Trash2 size={24} color={colors.warning} />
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

function AddEntrySheet({
  visible, initial, onClose, onAdd, colors,
}: {
  visible: boolean
  initial?: { mealName: string; grams: string }
  onClose: () => void
  onAdd: (mealName: string, grams: number) => void
  colors: ThemeColors
}) {
  const insets = useSafeAreaInsets()
  const translateY = useRef(new Animated.Value(500)).current
  const [mealName, setMealName] = useState('')
  const [grams, setGrams] = useState('')
  const [error, setError] = useState('')
  const nameRef = useRef<TextInput>(null)

  useEffect(() => {
    if (visible) {
      setMealName(initial?.mealName ?? '')
      setGrams(initial?.grams ?? '')
      setError('')
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start(
        () => { if (!initial?.mealName) nameRef.current?.focus() }
      )
    } else {
      Animated.timing(translateY, { toValue: 500, duration: 220, useNativeDriver: true }).start()
    }
  }, [visible])

  function handleAdd() {
    if (!mealName.trim()) { setError('Enter a meal name'); return }
    const g = parseInt(grams)
    if (!g || g <= 0) { setError('Enter grams greater than 0'); return }
    onAdd(mealName.trim(), g)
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
          <Text style={{ fontSize: 18, fontWeight: '700', color: colors.textPrimary }}>Add Meal</Text>
          <TouchableOpacity onPress={onClose} hitSlop={8}><X size={20} color={colors.textMuted} /></TouchableOpacity>
        </View>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>Meal name</Text>
          <TextInput
            ref={nameRef}
            style={[{
              backgroundColor: colors.elevated, borderRadius: 10,
              borderWidth: 1, borderColor: error ? colors.error : colors.border,
              paddingHorizontal: 14, paddingVertical: 13,
              fontSize: 15, color: colors.textPrimary, marginBottom: 4,
            }]}
            value={mealName}
            onChangeText={v => { setMealName(v); setError('') }}
            placeholder="e.g. Chicken breast"
            placeholderTextColor={colors.textMuted}
            returnKeyType="next"
          />
          {!!error && <Text style={{ fontSize: 12, color: colors.error, marginBottom: 8 }}>{error}</Text>}
          <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8, marginTop: 8 }}>Protein (g)</Text>
          <TextInput
            style={{
              backgroundColor: colors.elevated, borderRadius: 10,
              borderWidth: 1, borderColor: colors.border,
              paddingHorizontal: 14, paddingVertical: 13,
              fontSize: 15, color: colors.textPrimary, marginBottom: 16,
            }}
            value={grams}
            onChangeText={v => { setGrams(v.replace(/[^0-9]/g, '')); setError('') }}
            placeholder="e.g. 30"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            maxLength={4}
            returnKeyType="done"
            onSubmitEditing={handleAdd}
          />
          <TouchableOpacity
            style={{ backgroundColor: colors.btnPrimary, borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginTop: 4 }}
            onPress={handleAdd}
            activeOpacity={0.85}
          >
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.btnPrimaryText }}>Add meal</Text>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </Animated.View>
    </Modal>
  )
}

export default function ProteinScreen() {
  const { quick } = useLocalSearchParams<{ quick?: string }>()
  const router = useRouter()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const today = getToday()
  const [data, setData] = useState<ProteinData>({ date: today, entries: [], total: 0 })
  const [goal, setGoal] = useState(120)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; grams: number } | null>(null)
  const [sheetVisible, setSheetVisible] = useState(false)
  const [sheetInitial, setSheetInitial] = useState<{ mealName: string; grams: string } | undefined>()
  const [dateLabel, setDateLabel] = useState('')

  useEffect(() => {
    setDateLabel(new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }))
  }, [])

  const load = useCallback(async () => {
    try {
      const [proteinRes, profileRes] = await Promise.all([
        api.get(`/api/protein/${today}`),
        api.get('/api/profile'),
      ])
      setData(proteinRes.data)
      if (profileRes.data.targets?.proteinGoal) setGoal(profileRes.data.targets.proteinGoal)
    } catch {}
  }, [today])

  useEffect(() => {
    setLoading(true)
    load().finally(() => setLoading(false))
  }, [load])

  useEffect(() => {
    if (quick === '1') {
      setSheetInitial({ mealName: 'Quick meal', grams: '30' })
      setSheetVisible(true)
    }
  }, [quick])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await load()
    setRefreshing(false)
  }, [load])

  async function handleAdd(mealName: string, grams: number) {
    try {
      const res = await api.post('/api/protein', { date: today, mealName, grams })
      setData(d => ({ ...d, entries: [res.data, ...d.entries], total: d.total + grams }))
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.error ?? 'Failed to add meal')
    }
  }

  function handleDelete(id: string, grams: number) {
    setDeleteTarget({ id, grams })
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    const { id, grams } = deleteTarget
    setDeleteTarget(null)
    try {
      await api.delete(`/api/protein/${id}`)
      setData(d => ({ ...d, entries: d.entries.filter(e => e.id !== id), total: Math.max(0, d.total - grams) }))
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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.warning} />}
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')}
            hitSlop={8}
            style={styles.backBtn}
          >
            <ChevronLeft size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>Protein</Text>
          <Text style={styles.subtitle}>{dateLabel}</Text>
        </View>

        <View style={styles.progressCard}>
          <View style={styles.progressTop}>
            <View style={styles.progressLeft}>
              <Beef size={18} color={colors.warning} />
              <Text style={styles.progressLabel}>Today's protein</Text>
            </View>
            <Text style={[styles.progressPct, { color: pct >= 100 ? colors.accent : colors.warning }]}>{pct}%</Text>
          </View>
          <View style={styles.progressNumbers}>
            <Text style={styles.totalGrams}>{data.total}g</Text>
            <Text style={styles.goalGrams}>of {goal}g</Text>
          </View>
          <View style={styles.barTrack}>
            <View style={[styles.barFill, { width: `${pct}%` as any, backgroundColor: pct >= 100 ? colors.accent : colors.warning }]} />
          </View>
          {pct >= 100 && (
            <View style={styles.goalReached}>
              <Check size={13} color={colors.accent} strokeWidth={3} />
              <Text style={styles.goalReachedTxt}>Daily goal reached!</Text>
            </View>
          )}
        </View>

        <View style={styles.actions}>
          <TouchableOpacity style={[styles.actionBtn, styles.actionBtnPrimary]} onPress={() => { setSheetInitial(undefined); setSheetVisible(true) }} activeOpacity={0.8}>
            <Plus size={16} color={colors.btnPrimaryText} />
            <Text style={[styles.actionTxt, { color: colors.btnPrimaryText }]}>Log meal</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={() => { setSheetInitial({ mealName: 'Quick meal', grams: '30' }); setSheetVisible(true) }} activeOpacity={0.8}>
            <Zap size={16} color={colors.warning} />
            <Text style={styles.actionTxt}>Quick +30g</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator color={colors.warning} style={{ marginTop: 32 }} />
        ) : data.entries.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTxt}>No meals logged today</Text>
            <Text style={styles.emptyHint}>Tap "Log meal" to add your first entry</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {data.entries.map((entry, idx) => (
              <View key={entry.id}>
                {idx > 0 && <View style={styles.divider} />}
                <View style={styles.entryRow}>
                  <View style={styles.entryLeft}>
                    <View style={styles.entryDot} />
                    <Text style={styles.entryName} numberOfLines={1}>{entry.mealName}</Text>
                  </View>
                  <View style={styles.entryRight}>
                    <Text style={styles.entryGrams}>{entry.grams}g</Text>
                    <TouchableOpacity
                      onPress={() => handleDelete(entry.id, entry.grams)}
                      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                      style={{ padding: 4 }}
                      activeOpacity={0.5}
                    >
                      <Trash2 size={16} color={colors.textMuted} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <AddEntrySheet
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
      borderWidth: 1, borderColor: c.border,
      padding: 20, gap: 12,
    },
    progressTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    progressLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    progressLabel: { fontSize: 14, fontWeight: '500', color: c.textSecondary },
    progressPct: { fontSize: 14, fontWeight: '700' },
    progressNumbers: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
    totalGrams: { fontSize: 36, fontWeight: '700', color: c.textPrimary },
    goalGrams: { fontSize: 15, color: c.textMuted },
    barTrack: { height: 6, backgroundColor: c.border, borderRadius: 3, overflow: 'hidden' },
    barFill: { height: 6, borderRadius: 3 },
    goalReached: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    goalReachedTxt: { fontSize: 13, color: c.accent, fontWeight: '500' },
    actions: { flexDirection: 'row', gap: 12 },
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
    list: { backgroundColor: c.surface, borderRadius: 12, borderWidth: 1, borderColor: c.border, overflow: 'hidden' },
    divider: { height: 1, backgroundColor: c.border, marginHorizontal: 16 },
    entryRow: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 16, paddingVertical: 14, minHeight: 52,
    },
    entryRowActive: { backgroundColor: c.elevated },
    entryLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
    entryDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: c.warning },
    entryName: { fontSize: 14, fontWeight: '500', color: c.textPrimary, flex: 1 },
    entryRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    entryGrams: { fontSize: 14, fontWeight: '700', color: c.warning },
  })
}
