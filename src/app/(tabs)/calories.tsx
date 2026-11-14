import { useState, useCallback, useEffect, useRef, useMemo } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, Alert, ActivityIndicator,
  Modal, Animated, TouchableWithoutFeedback, RefreshControl,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { Plus, Flame, Trash2, X, ChevronLeft, Zap, Settings2 } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'

const CAL_COLOR = '#F97316'

type Entry = { id: string; mealName: string; calories: number }
type CalData = { date: string; entries: Entry[]; total: number }

function getToday() { return new Date().toISOString().split('T')[0] }

function AddEntrySheet({ visible, initial, onClose, onAdd, colors }: {
  visible: boolean
  initial?: { mealName: string; calories: string }
  onClose: () => void
  onAdd: (mealName: string, calories: number) => void
  colors: ThemeColors
}) {
  const insets = useSafeAreaInsets()
  const translateY = useRef(new Animated.Value(500)).current
  const [mealName, setMealName] = useState('')
  const [calories, setCalories] = useState('')
  const [error, setError] = useState('')
  const nameRef = useRef<TextInput>(null)

  useEffect(() => {
    if (visible) {
      setMealName(initial?.mealName ?? '')
      setCalories(initial?.calories ?? '')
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
    const c = parseInt(calories)
    if (!c || c <= 0) { setError('Enter calories greater than 0'); return }
    onAdd(mealName.trim(), c)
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
            style={{
              backgroundColor: colors.elevated, borderRadius: 10,
              borderWidth: 1, borderColor: error ? colors.error : colors.border,
              paddingHorizontal: 14, paddingVertical: 13,
              fontSize: 15, color: colors.textPrimary, marginBottom: 4,
            }}
            value={mealName}
            onChangeText={v => { setMealName(v); setError('') }}
            placeholder="e.g. Grilled salmon"
            placeholderTextColor={colors.textMuted}
            returnKeyType="next"
          />
          {!!error && <Text style={{ fontSize: 12, color: colors.error, marginBottom: 8 }}>{error}</Text>}
          <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8, marginTop: 8 }}>Calories (kcal)</Text>
          <TextInput
            style={{
              backgroundColor: colors.elevated, borderRadius: 10,
              borderWidth: 1, borderColor: colors.border,
              paddingHorizontal: 14, paddingVertical: 13,
              fontSize: 15, color: colors.textPrimary, marginBottom: 16,
            }}
            value={calories}
            onChangeText={v => { setCalories(v.replace(/[^0-9]/g, '')); setError('') }}
            placeholder="e.g. 350"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            maxLength={5}
            returnKeyType="done"
            onSubmitEditing={handleAdd}
          />
          <TouchableOpacity
            style={{ backgroundColor: CAL_COLOR, borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginTop: 4 }}
            onPress={handleAdd}
            activeOpacity={0.85}
          >
            <Text style={{ fontSize: 15, fontWeight: '700', color: '#fff' }}>Add meal</Text>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </Animated.View>
    </Modal>
  )
}

export default function CaloriesScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const today = getToday()
  const [data, setData] = useState<CalData>({ date: today, entries: [], total: 0 })
  const [goal, setGoal] = useState(2000)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [longPressId, setLongPressId] = useState<string | null>(null)
  const [sheetVisible, setSheetVisible] = useState(false)
  const [sheetInitial, setSheetInitial] = useState<{ mealName: string; calories: string } | undefined>()
  const [dateLabel, setDateLabel] = useState('')

  useEffect(() => {
    setDateLabel(new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }))
  }, [])

  const load = useCallback(async () => {
    try {
      const [calRes, profileRes] = await Promise.all([
        api.get(`/api/calories/${today}`),
        api.get('/api/profile'),
      ])
      setData(calRes.data)
      if (profileRes.data.targets?.caloriesGoal) setGoal(profileRes.data.targets.caloriesGoal)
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

  async function handleAdd(mealName: string, calories: number) {
    try {
      const res = await api.post('/api/calories', { date: today, mealName, calories })
      setData(d => ({ ...d, entries: [res.data, ...d.entries], total: d.total + calories }))
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.error ?? 'Failed to add meal')
    }
  }

  async function handleDelete(id: string, calories: number) {
    setLongPressId(null)
    try {
      await api.delete(`/api/calories/${id}`)
      setData(d => ({ ...d, entries: d.entries.filter(e => e.id !== id), total: Math.max(0, d.total - calories) }))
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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={CAL_COLOR} />}
        onScrollBeginDrag={() => setLongPressId(null)}
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')}
            hitSlop={8} style={styles.backBtn}
          >
            <ChevronLeft size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>Calories</Text>
          <Text style={styles.subtitle}>{dateLabel}</Text>
        </View>

        <View style={styles.progressCard}>
          <View style={styles.progressTop}>
            <View style={styles.progressLeft}>
              <Flame size={18} color={CAL_COLOR} />
              <Text style={styles.progressLabel}>Today's calories</Text>
            </View>
            <Text style={[styles.progressPct, { color: pct >= 100 ? colors.error : CAL_COLOR }]}>{pct}%</Text>
          </View>
          <View style={styles.progressNumbers}>
            <Text style={styles.totalVal}>{data.total.toLocaleString()}</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/edit-targets')} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={styles.goalVal}>of {goal.toLocaleString()} kcal</Text>
              <Settings2 size={13} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
          <View style={styles.barTrack}>
            <View style={[styles.barFill, { width: `${pct}%` as any, backgroundColor: pct >= 100 ? colors.error : CAL_COLOR }]} />
          </View>
          {pct >= 100 && (
            <Text style={{ fontSize: 13, color: colors.error, fontWeight: '500' }}>Daily limit reached</Text>
          )}
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: CAL_COLOR, borderColor: CAL_COLOR }]}
            onPress={() => { setSheetInitial(undefined); setSheetVisible(true) }}
            activeOpacity={0.8}
          >
            <Plus size={16} color="#fff" />
            <Text style={[styles.actionTxt, { color: '#fff' }]}>Log meal</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => { setSheetInitial({ mealName: 'Snack', calories: '200' }); setSheetVisible(true) }}
            activeOpacity={0.8}
          >
            <Zap size={16} color={CAL_COLOR} />
            <Text style={styles.actionTxt}>Quick +200</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator color={CAL_COLOR} style={{ marginTop: 32 }} />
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
                <TouchableOpacity
                  activeOpacity={1}
                  onLongPress={() => setLongPressId(longPressId === entry.id ? null : entry.id)}
                  style={[styles.entryRow, longPressId === entry.id && styles.entryRowActive]}
                >
                  <View style={styles.entryLeft}>
                    <View style={[styles.entryDot, { backgroundColor: CAL_COLOR }]} />
                    <Text style={styles.entryName} numberOfLines={1}>{entry.mealName}</Text>
                  </View>
                  <View style={styles.entryRight}>
                    <Text style={[styles.entryVal, { color: CAL_COLOR }]}>{entry.calories} kcal</Text>
                    {longPressId === entry.id && (
                      <TouchableOpacity onPress={() => handleDelete(entry.id, entry.calories)} hitSlop={6} style={{ padding: 2 }}>
                        <Trash2 size={15} color={colors.error} />
                      </TouchableOpacity>
                    )}
                  </View>
                </TouchableOpacity>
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
    barTrack: { height: 6, backgroundColor: c.border, borderRadius: 3, overflow: 'hidden' },
    barFill: { height: 6, borderRadius: 3 },
    actions: { flexDirection: 'row', gap: 12 },
    actionBtn: {
      flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      gap: 6, backgroundColor: c.surface, borderRadius: 10,
      padding: 13, borderWidth: 1, borderColor: c.border,
    },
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
    entryDot: { width: 7, height: 7, borderRadius: 3.5 },
    entryName: { fontSize: 14, fontWeight: '500', color: c.textPrimary, flex: 1 },
    entryRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    entryVal: { fontSize: 14, fontWeight: '700' },
  })
}
