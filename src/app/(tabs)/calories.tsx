import { useState, useCallback, useEffect, useRef, useMemo } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, Alert, ActivityIndicator,
  Modal, Animated, TouchableWithoutFeedback, RefreshControl,
} from 'react-native'

import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { Plus, Flame, Trash2, X, ChevronLeft, Zap, Settings2 } from 'lucide-react-native'
import GymCat, { GymCatPose } from '@/components/DumbbellCharacter'
import { useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'

const CAL_COLOR = '#F97316'

type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack'
type Entry = { id: string; mealName: string; calories: number; mealType: MealType | null }
type CalData = { date: string; entries: Entry[]; total: number }

const MEAL_TYPES: { key: MealType; label: string; pose: GymCatPose }[] = [
  { key: 'breakfast', label: 'Breakfast', pose: 'default'  },
  { key: 'lunch',     label: 'Lunch',     pose: 'protein'  },
  { key: 'dinner',    label: 'Dinner',    pose: 'workout'  },
  { key: 'snack',     label: 'Snack',     pose: 'steps'    },
]

function getToday() { return new Date().toISOString().split('T')[0] }

function getDefaultMealType(): MealType {
  const h = new Date().getHours()
  if (h >= 5 && h < 11) return 'breakfast'
  if (h >= 11 && h < 15) return 'lunch'
  if (h >= 15 && h < 18) return 'snack'
  return 'dinner'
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
            <Trash2 size={24} color={CAL_COLOR} />
          </View>
          <Text style={{ fontSize: 17, fontWeight: '700', color: colors.textPrimary }}>Delete meal?</Text>
          <Text style={{ fontSize: 14, color: colors.textSecondary, textAlign: 'center', lineHeight: 20, marginBottom: 8 }}>
            This action cannot be undone.
          </Text>
          <TouchableOpacity
            style={{
              width: '100%', backgroundColor: '#DC2626', borderRadius: 12,
              paddingVertical: 14, alignItems: 'center',
            }}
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

function AddEntrySheet({ visible, onClose, onAdd, colors }: {
  visible: boolean
  onClose: () => void
  onAdd: (mealName: string, calories: number, mealType: MealType) => void
  colors: ThemeColors
}) {
  const insets = useSafeAreaInsets()
  const translateY = useRef(new Animated.Value(600)).current
  const [mealType, setMealType] = useState<MealType>(getDefaultMealType())
  const [mealName, setMealName] = useState('')
  const [calories, setCalories] = useState('')
  const [error, setError] = useState('')
  const nameRef = useRef<TextInput>(null)

  useEffect(() => {
    if (visible) {
      setMealType(getDefaultMealType())
      setMealName('')
      setCalories('')
      setError('')
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start(
        () => nameRef.current?.focus()
      )
    } else {
      Animated.timing(translateY, { toValue: 600, duration: 220, useNativeDriver: true }).start()
    }
  }, [visible])

  function handleAdd() {
    if (!mealName.trim()) { setError('Enter a meal name'); return }
    const c = parseInt(calories)
    if (!c || c <= 0) { setError('Enter calories greater than 0'); return }
    onAdd(mealName.trim(), c, mealType)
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
        borderTopLeftRadius: 24, borderTopRightRadius: 24,
        paddingHorizontal: 20, paddingTop: 12,
        paddingBottom: insets.bottom + 16,
      }, { transform: [{ translateY }] }]}>
        <View style={{ width: 36, height: 4, backgroundColor: colors.borderMuted, borderRadius: 2, alignSelf: 'center', marginBottom: 20 }} />

        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: colors.textPrimary }}>Add meal</Text>
          <TouchableOpacity onPress={onClose} hitSlop={8}><X size={20} color={colors.textMuted} /></TouchableOpacity>
        </View>

        {/* Meal type pills */}
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 20 }}>
          {MEAL_TYPES.map(({ key, label, pose }) => (
            <TouchableOpacity
              key={key}
              onPress={() => setMealType(key)}
              style={{
                flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 12,
                borderWidth: 1.5,
                borderColor: mealType === key ? CAL_COLOR : colors.border,
                backgroundColor: mealType === key ? '#431407' : colors.elevated,
              }}
              activeOpacity={0.7}
            >
              <GymCat size={44} pose={pose} isDark={true} />
              <Text style={{ fontSize: 10, fontWeight: '600', color: mealType === key ? CAL_COLOR : colors.textMuted, marginTop: 2 }}>{label}</Text>
            </TouchableOpacity>
          ))}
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
            style={{ backgroundColor: CAL_COLOR, borderRadius: 12, paddingVertical: 15, alignItems: 'center' }}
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
  const [sheetVisible, setSheetVisible] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; calories: number } | null>(null)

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

  async function handleAdd(mealName: string, calories: number, mealType: MealType) {
    try {
      const res = await api.post('/api/calories', { date: today, mealName, calories, mealType })
      setData(d => ({ ...d, entries: [res.data, ...d.entries], total: d.total + calories }))
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.error ?? 'Failed to add meal')
    }
  }

  function handleDelete(id: string, calories: number) {
    setDeleteTarget({ id, calories })
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    const { id, calories } = deleteTarget
    setDeleteTarget(null)
    try {
      await api.delete(`/api/calories/${id}`)
      setData(d => ({ ...d, entries: d.entries.filter(e => e.id !== id), total: Math.max(0, d.total - calories) }))
    } catch {
      Alert.alert('Error', 'Failed to delete entry')
    }
  }

  const progress = Math.min(1, data.total / goal)
  const pct = Math.round(progress * 100)

  // Group entries by meal type
  const grouped = useMemo(() => {
    const order: (MealType | 'other')[] = ['breakfast', 'lunch', 'dinner', 'snack', 'other']
    const groups: Record<string, Entry[]> = {}
    for (const entry of data.entries) {
      const key = entry.mealType ?? 'other'
      if (!groups[key]) groups[key] = []
      groups[key].push(entry)
    }
    return order.filter(k => groups[k]?.length > 0).map(k => ({
      key: k,
      label: MEAL_TYPES.find(m => m.key === k)?.label ?? 'Other',
      pose: (MEAL_TYPES.find(m => m.key === k)?.pose ?? 'default') as GymCatPose,
      entries: groups[k],
      subtotal: groups[k].reduce((s, e) => s + e.calories, 0),
    }))
  }, [data.entries])

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={CAL_COLOR} />}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')} hitSlop={8} style={styles.backBtn}>
            <ChevronLeft size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>Calories</Text>
        </View>

        {/* Progress card */}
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
          {pct >= 100 && <Text style={{ fontSize: 13, color: colors.error, fontWeight: '500' }}>Daily limit reached</Text>}
        </View>

        {/* Add button */}
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setSheetVisible(true)}
          activeOpacity={0.85}
        >
          <Plus size={18} color="#fff" />
          <Text style={styles.addBtnTxt}>Add meal</Text>
        </TouchableOpacity>

        {/* Grouped entries */}
        {loading ? (
          <ActivityIndicator color={CAL_COLOR} style={{ marginTop: 32 }} />
        ) : grouped.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTxt}>No meals logged today</Text>
            <Text style={styles.emptyHint}>Tap "Add meal" to add your first entry</Text>
          </View>
        ) : (
          grouped.map(group => (
            <View key={group.key}>
              {/* Section header */}
              <View style={styles.groupHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <GymCat size={24} pose={group.pose} isDark={true} />
                  <Text style={styles.groupLabel}>{group.label}</Text>
                </View>
                <Text style={[styles.groupSubtotal, { color: CAL_COLOR }]}>{group.subtotal} kcal</Text>
              </View>
              <View style={styles.list}>
                {group.entries.map((entry, idx) => (
                  <View key={entry.id}>
                    {idx > 0 && <View style={styles.divider} />}
                    <View style={styles.entryRow}>
                      <View style={styles.entryLeft}>
                        <View style={[styles.entryDot, { backgroundColor: CAL_COLOR }]} />
                        <Text style={styles.entryName} numberOfLines={1}>{entry.mealName}</Text>
                      </View>
                      <View style={styles.entryRight}>
                        <Text style={[styles.entryVal, { color: CAL_COLOR }]}>{entry.calories} kcal</Text>
                        <TouchableOpacity
                          onPress={() => handleDelete(entry.id, entry.calories)}
                          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                          style={styles.deleteBtn}
                          activeOpacity={0.5}
                        >
                          <Trash2 size={16} color={colors.textMuted} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {sheetVisible && (
        <AddEntrySheet
          visible={sheetVisible}
          onClose={() => setSheetVisible(false)}
          onAdd={handleAdd}
          colors={colors}
        />
      )}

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
    scroll: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 120, gap: 16 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    backBtn: {},
    title: { fontSize: 24, fontWeight: '700', color: c.textPrimary },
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
      paddingHorizontal: 16, paddingVertical: 13, minHeight: 48,
    },
    entryRowActive: { backgroundColor: c.elevated },
    entryLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
    entryDot: { width: 7, height: 7, borderRadius: 3.5 },
    entryName: { fontSize: 14, fontWeight: '500', color: c.textPrimary, flex: 1 },
    entryRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    deleteBtn: { padding: 4 },
    entryVal: { fontSize: 14, fontWeight: '700' },
  })
}
