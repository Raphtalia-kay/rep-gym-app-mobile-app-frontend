import { useState, useCallback, useEffect, useRef, useMemo } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, Alert, ActivityIndicator,
  Modal, Animated, TouchableWithoutFeedback,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { Plus, ChevronLeft, CalendarDays, Trash2, Check, X, Trophy, LayoutTemplate } from 'lucide-react-native'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import { WORKOUT_TEMPLATES, templateSelection } from '@/data/templates'

type SetRow = {
  key: string
  exerciseName: string
  reps: number
  weight: number
}

type Workout = {
  id: string
  date: string
  sets: { id: string; exerciseName: string; sets: number; reps: number; weight: number }[]
}

function getToday() {
  return new Date().toISOString().split('T')[0]
}

function formatDate(d: string) {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(y, m - 1, day).toLocaleDateString('en-US', {
    weekday: 'long', month: 'short', day: 'numeric',
  })
}

function getSetNumber(rows: SetRow[], index: number): number {
  const name = rows[index].exerciseName.trim().toLowerCase()
  if (!name) return 1
  let count = 0
  for (let i = 0; i <= index; i++) {
    if (rows[i].exerciseName.trim().toLowerCase() === name) count++
  }
  return count
}

function buildRecentDates(n = 14): string[] {
  const dates: string[] = []
  const now = new Date()
  for (let i = 0; i < n; i++) {
    const d = new Date(now)
    d.setDate(now.getDate() - i)
    dates.push(d.toISOString().split('T')[0])
  }
  return dates
}

function labelDate(iso: string, todayIso: string): string {
  if (iso === todayIso) return 'Today'
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  if (iso === yesterday.toISOString().split('T')[0]) return 'Yesterday'
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

function DatePickerSheet({
  visible, selected, onSelect, onClose, colors,
}: {
  visible: boolean; selected: string; onSelect: (d: string) => void; onClose: () => void; colors: ThemeColors
}) {
  const insets = useSafeAreaInsets()
  const translateY = useRef(new Animated.Value(600)).current
  const [today, setToday] = useState('')
  const [dates, setDates] = useState<string[]>([])

  useEffect(() => {
    setToday(getToday())
    setDates(buildRecentDates(14))
  }, [])

  useEffect(() => {
    Animated.spring(translateY, { toValue: visible ? 0 : 600, useNativeDriver: true, bounciness: 3 }).start()
  }, [visible])

  if (!visible) return null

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
        paddingBottom: insets.bottom + 8,
      }, { transform: [{ translateY }] }]}>
        <View style={{ width: 36, height: 4, backgroundColor: colors.borderMuted, borderRadius: 2, alignSelf: 'center', marginBottom: 16 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: colors.textPrimary }}>Select Date</Text>
          <TouchableOpacity onPress={onClose} hitSlop={8}><X size={20} color={colors.textMuted} /></TouchableOpacity>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 320 }}>
          {dates.map((d, idx) => (
            <View key={d}>
              {idx > 0 && <View style={{ height: 1, backgroundColor: colors.border }} />}
              <TouchableOpacity
                style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 4 }}
                onPress={() => onSelect(d)}
                activeOpacity={0.7}
              >
                <Text style={[{ flex: 1, fontSize: 15, fontWeight: '500' }, { color: d === selected ? colors.accent : colors.textPrimary }]}>
                  {labelDate(d, today)}
                </Text>
                <Text style={{ fontSize: 13, color: colors.textMuted }}>{d}</Text>
                {d === selected && <Check size={15} color={colors.accent} strokeWidth={3} style={{ marginLeft: 8 }} />}
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      </Animated.View>
    </Modal>
  )
}

function AddExerciseSheet({
  visible, onClose, onAdd, colors,
}: {
  visible: boolean; onClose: () => void; onAdd: (exerciseName: string, reps: number, weight: number) => void; colors: ThemeColors
}) {
  const insets = useSafeAreaInsets()
  const translateY = useRef(new Animated.Value(400)).current
  const [exerciseName, setExerciseName] = useState('')
  const [reps, setReps] = useState('')
  const [weight, setWeight] = useState('')
  const [error, setError] = useState('')
  const exRef = useRef<TextInput>(null)

  useEffect(() => {
    if (visible) {
      setExerciseName(''); setReps(''); setWeight(''); setError('')
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start(() => exRef.current?.focus())
    } else {
      Animated.timing(translateY, { toValue: 500, duration: 220, useNativeDriver: true }).start()
    }
  }, [visible])

  function handleAdd() {
    if (!exerciseName.trim()) { setError('Enter exercise name'); return }
    onAdd(exerciseName.trim(), parseInt(reps) || 1, parseFloat(weight) || 0)
    onClose()
  }

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={{ ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)' }} />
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
            <Text style={{ fontSize: 18, fontWeight: '700', color: colors.textPrimary }}>Add Exercise</Text>
            <TouchableOpacity onPress={onClose} hitSlop={8}><X size={20} color={colors.textMuted} /></TouchableOpacity>
          </View>
          <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>Exercise</Text>
          <TextInput
            ref={exRef}
            style={[{
              backgroundColor: colors.elevated, borderRadius: 10,
              borderWidth: 1, paddingHorizontal: 14, paddingVertical: 13,
              fontSize: 15, color: colors.textPrimary, marginBottom: 16,
            }, { borderColor: error ? colors.error : colors.border }]}
            value={exerciseName}
            onChangeText={v => { setExerciseName(v); setError('') }}
            placeholder="e.g. Bench Press"
            placeholderTextColor={colors.borderMuted}
            returnKeyType="next"
          />
          {!!error && <Text style={{ fontSize: 12, color: colors.error, marginTop: -12, marginBottom: 12 }}>{error}</Text>}
          <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>Reps</Text>
          <TextInput
            style={{ backgroundColor: colors.elevated, borderRadius: 10, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: colors.textPrimary, marginBottom: 16 }}
            value={reps}
            onChangeText={v => setReps(v.replace(/[^0-9]/g, ''))}
            placeholder="e.g. 10"
            placeholderTextColor={colors.borderMuted}
            keyboardType="number-pad"
            maxLength={3}
            returnKeyType="next"
          />
          <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>Weight (kg)</Text>
          <TextInput
            style={{ backgroundColor: colors.elevated, borderRadius: 10, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: colors.textPrimary, marginBottom: 16 }}
            value={weight}
            onChangeText={v => setWeight(v.replace(/[^0-9.]/g, ''))}
            placeholder="e.g. 60"
            placeholderTextColor={colors.borderMuted}
            keyboardType="decimal-pad"
            maxLength={6}
            returnKeyType="done"
            onSubmitEditing={handleAdd}
          />
          <TouchableOpacity
            style={{ backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginTop: 4 }}
            onPress={handleAdd}
            activeOpacity={0.85}
          >
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.accentText }}>Add</Text>
          </TouchableOpacity>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

export default function WorkoutScreen() {
  const router = useRouter()
  const { date: dateParam } = useLocalSearchParams<{ date?: string }>()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const today = getToday()
  const [date, setDate] = useState(() => dateParam ?? today)
  const [dateLabel, setDateLabel] = useState('')
  const [pickerVisible, setPickerVisible] = useState(false)
  const [existingWorkout, setExistingWorkout] = useState<Workout | null>(null)
  const [rows, setRows] = useState<SetRow[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [longPressIdx, setLongPressIdx] = useState<number | null>(null)
  const [sheetVisible, setSheetVisible] = useState(false)
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false)
  const [prMap, setPrMap] = useState<Record<string, number>>({})
  const [prBanner, setPrBanner] = useState<string[]>([])
  const prBannerY = useRef(new Animated.Value(120)).current

  // Group consecutive rows by exercise name for display
  const displayGroups = useMemo(() => {
    const groups: { name: string; startIdx: number; count: number }[] = []
    for (let i = 0; i < rows.length; i++) {
      const name = rows[i].exerciseName
      if (groups.length === 0 || groups[groups.length - 1].name !== name) {
        groups.push({ name, startIdx: i, count: 1 })
      } else {
        groups[groups.length - 1].count++
      }
    }
    return groups
  }, [rows])

  useEffect(() => { setDateLabel(formatDate(date)) }, [date])

  // Build historical PR map (best weight per exercise, excluding today)
  useEffect(() => {
    api.get('/api/workouts').then(res => {
      const map: Record<string, number> = {}
      for (const w of res.data as Workout[]) {
        if (w.date === today) continue
        for (const s of w.sets) {
          const key = s.exerciseName.trim().toLowerCase()
          if (s.weight > 0 && (map[key] === undefined || s.weight > map[key])) {
            map[key] = s.weight
          }
        }
      }
      setPrMap(map)
    }).catch(() => {})
  }, [today])

  function isPR(exerciseName: string, weight: number) {
    if (weight <= 0) return false
    const key = exerciseName.trim().toLowerCase()
    const prev = prMap[key]
    return prev === undefined || weight > prev
  }

  const load = useCallback(async () => {
    setLoading(true)
    setExistingWorkout(null)
    setRows([])
    setSaved(false)
    try {
      const res = await api.get(`/api/workouts?date=${date}`)
      const data: Workout[] = res.data
      if (data.length > 0) {
        const w = data[0]
        setExistingWorkout(w)
        const expanded: SetRow[] = []
        for (const s of w.sets) {
          for (let i = 0; i < s.sets; i++) {
            expanded.push({ key: `${s.id}-${i}`, exerciseName: s.exerciseName, reps: s.reps, weight: s.weight })
          }
        }
        setRows(expanded)
      }
    } catch {}
    setLoading(false)
  }, [date])

  useEffect(() => { load() }, [load])

  // Pick up template selected from templates screen
  useFocusEffect(useCallback(() => {
    if (!templateSelection.pending) return
    const id = templateSelection.pending
    templateSelection.pending = null
    // Only apply if no existing workout is loaded yet
    setRows(current => {
      if (current.length > 0) return current
      const tpl = WORKOUT_TEMPLATES.find(t => t.id === id)
      if (!tpl) return current
      const expanded: SetRow[] = []
      for (const ex of tpl.exercises) {
        for (let i = 0; i < ex.sets; i++) {
          expanded.push({
            key: Math.random().toString(36).slice(2),
            exerciseName: ex.exerciseName,
            reps: ex.reps,
            weight: ex.weight,
          })
        }
      }
      return expanded
    })
  }, []))

  function handleAdd(exerciseName: string, reps: number, weight: number) {
    setRows(r => [...r, { key: Math.random().toString(36).slice(2), exerciseName, reps, weight }])
    setSaved(false)
  }

  function removeRow(idx: number) {
    setRows(r => r.filter((_, i) => i !== idx))
    setLongPressIdx(null)
    setSaved(false)
  }

  async function save() {
    if (rows.length === 0) { Alert.alert('No exercises', 'Add at least one exercise before saving.'); return }
    const sets = rows.map(r => ({ exerciseName: r.exerciseName, sets: 1, reps: r.reps, weight: r.weight }))
    setSaving(true)
    try {
      if (existingWorkout) {
        await api.put(`/api/workouts/${existingWorkout.id}`, { sets })
      } else {
        const res = await api.post('/api/workouts', { date, sets })
        setExistingWorkout(res.data)
      }
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
      // Detect new PRs
      const prNames = [...new Set(
        rows.filter(r => isPR(r.exerciseName, r.weight)).map(r => r.exerciseName)
      )]
      if (prNames.length > 0) {
        setPrBanner(prNames)
        Animated.spring(prBannerY, { toValue: 0, useNativeDriver: true, bounciness: 5 }).start()
        setTimeout(() => {
          Animated.timing(prBannerY, { toValue: 120, duration: 280, useNativeDriver: true }).start(
            () => setPrBanner([])
          )
        }, 3500)
      }
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.error ?? 'Failed to save workout')
    }
    setSaving(false)
  }

  function deleteWorkout() {
    if (!existingWorkout) return
    setDeleteConfirmVisible(true)
  }

  async function confirmDeleteWorkout() {
    if (!existingWorkout) return
    setDeleteConfirmVisible(false)
    try {
      await api.delete(`/api/workouts/${existingWorkout.id}`)
      setExistingWorkout(null)
      setRows([])
    } catch {
      Alert.alert('Error', 'Failed to delete workout')
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        {dateParam ? (
          <TouchableOpacity onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')} hitSlop={8}>
            <ChevronLeft size={22} color={colors.textPrimary} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 22 }} />
        )}
        <Text style={styles.title}>Workout</Text>
        {existingWorkout ? (
          <TouchableOpacity onPress={deleteWorkout} hitSlop={8}>
            <Trash2 size={18} color={colors.error} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 22 }} />
        )}
      </View>

      <View style={styles.datePillRow}>
        <TouchableOpacity style={styles.datePill} onPress={() => setPickerVisible(true)} activeOpacity={0.7}>
          <CalendarDays size={13} color={colors.accent} />
          <Text style={styles.datePillText}>{dateLabel}</Text>
        </TouchableOpacity>
      </View>

      <DatePickerSheet
        visible={pickerVisible}
        selected={date}
        onSelect={d => { setDate(d); setPickerVisible(false) }}
        onClose={() => setPickerVisible(false)}
        colors={colors}
      />

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={colors.accent} /></View>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
            onScrollBeginDrag={() => setLongPressIdx(null)}
          >
            {rows.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyRow}>
                  <Text style={styles.emptyTxt}>No exercises yet</Text>
                  <TouchableOpacity
                    style={styles.templateLink}
                    onPress={() => router.navigate('/(tabs)/templates')}
                    activeOpacity={0.7}
                  >
                    <LayoutTemplate size={13} color={colors.accent} />
                    <Text style={styles.templateLinkTxt}>Use a template</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              displayGroups.map((group) => (
                <View key={`${group.name}-${group.startIdx}`} style={styles.exGroup}>
                  {/* Exercise name header */}
                  <View style={styles.exGroupHeader}>
                    <Text style={styles.exGroupName}>{group.name}</Text>
                    <Text style={styles.exGroupCount}>{group.count} set{group.count !== 1 ? 's' : ''}</Text>
                  </View>
                  {/* Column labels */}
                  <View style={styles.tableHead}>
                    <Text style={[styles.colLabel, styles.setCol]}>Set</Text>
                    <Text style={[styles.colLabel, styles.repsCol]}>Reps</Text>
                    <Text style={[styles.colLabel, styles.weightCol]}>Weight</Text>
                  </View>
                  {/* Set rows */}
                  {Array.from({ length: group.count }, (_, i) => group.startIdx + i).map((idx, setIdx) => {
                    const row = rows[idx]
                    return (
                      <View key={row.key}>
                        <View style={styles.rowDivider} />
                        <TouchableOpacity
                          activeOpacity={1}
                          onLongPress={() => setLongPressIdx(longPressIdx === idx ? null : idx)}
                          style={[styles.tableRow, longPressIdx === idx && styles.tableRowActive]}
                        >
                          <Text style={[styles.setNum, styles.setCol]}>{setIdx + 1}</Text>
                          <View style={[styles.repsCol, { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }]}>
                            <Text style={styles.repsTxt}>{row.reps}</Text>
                            {isPR(row.exerciseName, row.weight) && (
                              <View style={styles.prChip}>
                                <Trophy size={9} color="#FBBF24" />
                                <Text style={styles.prChipTxt}>PR</Text>
                              </View>
                            )}
                          </View>
                          <Text style={[styles.weightTxt, styles.weightCol]}>
                            {row.weight > 0 ? `${row.weight}` : '—'}
                          </Text>
                          {longPressIdx === idx && (
                            <TouchableOpacity onPress={() => removeRow(idx)} hitSlop={6} style={{ marginLeft: 10 }}>
                              <Trash2 size={15} color={colors.error} />
                            </TouchableOpacity>
                          )}
                        </TouchableOpacity>
                      </View>
                    )
                  })}
                </View>
              ))
            )}

            {/* Add exercise row */}
            <View style={styles.addCard}>
              <TouchableOpacity style={styles.addRow} onPress={() => { setLongPressIdx(null); setSheetVisible(true) }}>
                <Plus size={13} color={colors.textMuted} />
                <Text style={styles.addRowTxt}>Add exercise</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity
              style={[styles.saveBtn, saving && { opacity: 0.6 }]}
              onPress={save}
              disabled={saving}
              activeOpacity={0.85}
            >
              {saving ? (
                <ActivityIndicator color={colors.bg} size="small" />
              ) : saved ? (
                <>
                  <Check size={15} color={colors.bg} strokeWidth={3} />
                  <Text style={styles.saveBtnTxt}>Saved!</Text>
                </>
              ) : (
                <Text style={styles.saveBtnTxt}>
                  {existingWorkout ? 'Update workout' : 'Save workout'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </>
      )}

      <AddExerciseSheet
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        onAdd={handleAdd}
        colors={colors}
      />

      {/* Delete workout confirmation */}
      <Modal visible={deleteConfirmVisible} transparent animationType="fade" onRequestClose={() => setDeleteConfirmVisible(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 }} pointerEvents="box-none">
          <View style={{ backgroundColor: colors.surface, borderRadius: 20, padding: 24, width: '100%', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.border }}>
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#431407', alignItems: 'center', justifyContent: 'center', marginBottom: 4 }}>
              <Trash2 size={24} color={colors.error} />
            </View>
            <Text style={{ fontSize: 17, fontWeight: '700', color: colors.textPrimary }}>Delete workout?</Text>
            <Text style={{ fontSize: 14, color: colors.textSecondary, textAlign: 'center', lineHeight: 20, marginBottom: 8 }}>
              This will remove all exercises logged for this session.
            </Text>
            <TouchableOpacity
              style={{ width: '100%', backgroundColor: '#DC2626', borderRadius: 12, paddingVertical: 14, alignItems: 'center' }}
              onPress={confirmDeleteWorkout}
              activeOpacity={0.85}
            >
              <Text style={{ fontSize: 15, fontWeight: '700', color: '#fff' }}>Delete</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{ width: '100%', backgroundColor: colors.elevated, borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: colors.border }}
              onPress={() => setDeleteConfirmVisible(false)}
              activeOpacity={0.7}
            >
              <Text style={{ fontSize: 15, fontWeight: '600', color: colors.textPrimary }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* PR celebration banner */}
      {prBanner.length > 0 && (
        <Animated.View style={[styles.prBanner, { transform: [{ translateY: prBannerY }] }]}>
          <View style={styles.prBannerIcon}>
            <Trophy size={20} color="#FBBF24" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.prBannerTitle}>New personal record{prBanner.length > 1 ? 's' : ''}!</Text>
            <Text style={styles.prBannerSub} numberOfLines={1}>{prBanner.join(' · ')}</Text>
          </View>
        </Animated.View>
      )}
    </SafeAreaView>
  )
}

const COL_SET = 36
const COL_REPS = 44
const COL_WEIGHT = 56

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    header: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12,
    },
    title: { fontSize: 18, fontWeight: '700', color: c.textPrimary },
    datePillRow: { paddingHorizontal: 20, paddingBottom: 16, flexDirection: 'row', gap: 8 },
    datePill: {
      flexDirection: 'row', alignItems: 'center', gap: 6,
      backgroundColor: c.surface, borderRadius: 20,
      borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 12, paddingVertical: 7,
    },
    datePillText: { fontSize: 13, color: c.textMuted, fontWeight: '500' },
    templatesPill: {
      flexDirection: 'row', alignItems: 'center', gap: 6,
      backgroundColor: c.surface, borderRadius: 20,
      borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 12, paddingVertical: 7,
    },
    templatesPillText: { fontSize: 13, color: c.textMuted, fontWeight: '500' },
    scroll: { paddingHorizontal: 20, paddingBottom: 16, gap: 10 },
    emptyCard: {
      backgroundColor: c.surface, borderRadius: 16,
      borderWidth: 1, borderColor: c.border, overflow: 'hidden',
    },
    emptyRow: { paddingVertical: 32, alignItems: 'center', gap: 10 },
    emptyTxt: { fontSize: 13, color: c.borderMuted },
    templateLink: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    templateLinkTxt: { fontSize: 13, color: c.accent, fontWeight: '600' },
    exGroup: {
      backgroundColor: c.surface, borderRadius: 16,
      borderWidth: 1, borderColor: c.border, overflow: 'hidden',
    },
    exGroupHeader: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 16, paddingVertical: 12,
      backgroundColor: c.elevated,
    },
    exGroupName: { fontSize: 14, fontWeight: '700', color: c.textPrimary },
    exGroupCount: { fontSize: 12, color: c.textMuted },
    tableHead: {
      flexDirection: 'row', alignItems: 'center',
      paddingHorizontal: 16, paddingVertical: 8,
    },
    colLabel: { fontSize: 11, fontWeight: '600', color: c.textMuted, textAlign: 'center' },
    setCol: { width: COL_SET, textAlign: 'center' },
    repsCol: { width: COL_REPS, textAlign: 'center' },
    weightCol: { width: COL_WEIGHT, textAlign: 'center' },
    rowDivider: { height: 1, backgroundColor: c.border },
    tableRow: {
      flexDirection: 'row', alignItems: 'center',
      paddingHorizontal: 16, minHeight: 48,
    },
    tableRowActive: { backgroundColor: c.elevated },
    setNum: { fontSize: 14, color: c.textMuted, textAlign: 'center' },
    repsTxt: { fontSize: 15, fontWeight: '700', color: c.textPrimary, textAlign: 'center' },
    weightTxt: { fontSize: 14, color: c.textMuted, textAlign: 'center' },
    addCard: {
      backgroundColor: c.surface, borderRadius: 16,
      borderWidth: 1, borderColor: c.border, overflow: 'hidden',
    },
    addRow: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      gap: 5, paddingVertical: 16,
    },
    addRowTxt: { fontSize: 13, color: c.textMuted, fontWeight: '500' },
    prChip: {
      flexDirection: 'row', alignItems: 'center', gap: 3,
      backgroundColor: '#854D0E44', borderRadius: 4,
      paddingHorizontal: 5, paddingVertical: 2,
    },
    prChipTxt: { fontSize: 9, fontWeight: '800', color: '#FBBF24', letterSpacing: 0.3 },
    prBanner: {
      position: 'absolute', bottom: 100, left: 20, right: 20,
      flexDirection: 'row', alignItems: 'center', gap: 12,
      backgroundColor: '#1C1917', borderRadius: 16,
      padding: 16, borderWidth: 1, borderColor: '#854D0E',
    },
    prBannerIcon: {
      width: 40, height: 40, borderRadius: 10,
      backgroundColor: '#854D0E44', alignItems: 'center', justifyContent: 'center',
    },
    prBannerTitle: { fontSize: 14, fontWeight: '700', color: '#FBBF24' },
    prBannerSub: { fontSize: 12, color: '#D97706', marginTop: 2 },
    footer: {
      paddingHorizontal: 20,
      paddingBottom: Platform.OS === 'ios' ? 32 : 20,
      paddingTop: 12,
      backgroundColor: c.bg,
    },
    saveBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      gap: 8, backgroundColor: c.textPrimary, borderRadius: 20, paddingVertical: 16,
    },
    saveBtnTxt: { fontSize: 15, fontWeight: '700', color: c.bg },
  })
}
