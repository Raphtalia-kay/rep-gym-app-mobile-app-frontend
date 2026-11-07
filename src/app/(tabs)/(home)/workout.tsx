import { useState, useCallback, useEffect, useRef } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, Alert, ActivityIndicator,
  Modal, Animated, TouchableWithoutFeedback,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { Plus, ChevronLeft, CalendarDays, Trash2, Check, X } from 'lucide-react-native'
import { api } from '@/lib/api'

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

// ── Date Picker Sheet (works on web + native) ─────────────────────────────────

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
  visible, selected, onSelect, onClose,
}: {
  visible: boolean; selected: string; onSelect: (d: string) => void; onClose: () => void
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
    Animated.spring(translateY, {
      toValue: visible ? 0 : 600,
      useNativeDriver: true,
      bounciness: 3,
    }).start()
  }, [visible])

  if (!visible) return null

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={pickerStyles.overlay} />
      </TouchableWithoutFeedback>
      <Animated.View style={[pickerStyles.sheet, { paddingBottom: insets.bottom + 8, transform: [{ translateY }] }]}>
        <View style={pickerStyles.handle} />
        <View style={pickerStyles.header}>
          <Text style={pickerStyles.title}>Select Date</Text>
          <TouchableOpacity onPress={onClose} hitSlop={8}>
            <X size={20} color="#5C5C66" />
          </TouchableOpacity>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 320 }}>
          {dates.map((d, idx) => (
            <View key={d}>
              {idx > 0 && <View style={pickerStyles.divider} />}
              <TouchableOpacity
                style={[pickerStyles.row, d === selected && pickerStyles.rowSelected]}
                onPress={() => onSelect(d)}
                activeOpacity={0.7}
              >
                <Text style={[pickerStyles.rowLabel, d === selected && pickerStyles.rowLabelSelected]}>
                  {labelDate(d, today)}
                </Text>
                <Text style={pickerStyles.rowDate}>{d}</Text>
                {d === selected && <Check size={15} color="#A3E635" strokeWidth={3} style={{ marginLeft: 8 }} />}
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      </Animated.View>
    </Modal>
  )
}

const pickerStyles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: '#161618',
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
    paddingHorizontal: 20, paddingTop: 12,
  },
  handle: { width: 36, height: 4, backgroundColor: '#3A3A3E', borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { fontSize: 16, fontWeight: '700', color: '#FAFAF9' },
  divider: { height: 1, backgroundColor: '#2A2A2E' },
  row: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 14, paddingHorizontal: 4,
  },
  rowSelected: { },
  rowLabel: { flex: 1, fontSize: 15, color: '#FAFAF9', fontWeight: '500' },
  rowLabelSelected: { color: '#A3E635' },
  rowDate: { fontSize: 13, color: '#5C5C66' },
})

// ── Bottom Sheet ──────────────────────────────────────────────────────────────

function AddExerciseSheet({
  visible,
  onClose,
  onAdd,
}: {
  visible: boolean
  onClose: () => void
  onAdd: (exerciseName: string, reps: number, weight: number) => void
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
      setExerciseName('')
      setReps('')
      setWeight('')
      setError('')
      Animated.spring(translateY, {
        toValue: 0, useNativeDriver: true, bounciness: 4,
      }).start(() => exRef.current?.focus())
    } else {
      Animated.timing(translateY, {
        toValue: 500, duration: 220, useNativeDriver: true,
      }).start()
    }
  }, [visible])

  function handleAdd() {
    if (!exerciseName.trim()) {
      setError('Enter exercise name')
      return
    }
    onAdd(exerciseName.trim(), parseInt(reps) || 1, parseFloat(weight) || 0)
    onClose()
  }

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={sheet.overlay} />
      </TouchableWithoutFeedback>
      <Animated.View style={[sheet.container, { paddingBottom: insets.bottom + 16, transform: [{ translateY }] }]}>
        {/* Handle */}
        <View style={sheet.handle} />

        {/* Header */}
        <View style={sheet.header}>
          <Text style={sheet.title}>Add Exercise</Text>
          <TouchableOpacity onPress={onClose} hitSlop={8}>
            <X size={20} color="#5C5C66" />
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {/* Exercise */}
          <Text style={sheet.label}>Exercise</Text>
          <TextInput
            ref={exRef}
            style={[sheet.input, error ? sheet.inputError : null]}
            value={exerciseName}
            onChangeText={v => { setExerciseName(v); setError('') }}
            placeholder="e.g. Bench Press"
            placeholderTextColor="#3A3A3E"
            returnKeyType="next"
          />
          {!!error && <Text style={sheet.errorTxt}>{error}</Text>}

          {/* Reps */}
          <Text style={sheet.label}>Reps</Text>
          <TextInput
            style={sheet.input}
            value={reps}
            onChangeText={v => setReps(v.replace(/[^0-9]/g, ''))}
            placeholder="e.g. 10"
            placeholderTextColor="#3A3A3E"
            keyboardType="number-pad"
            maxLength={3}
            returnKeyType="next"
          />

          {/* Weight */}
          <Text style={sheet.label}>Weight (kg)</Text>
          <TextInput
            style={sheet.input}
            value={weight}
            onChangeText={v => setWeight(v.replace(/[^0-9.]/g, ''))}
            placeholder="e.g. 60"
            placeholderTextColor="#3A3A3E"
            keyboardType="decimal-pad"
            maxLength={6}
            returnKeyType="done"
            onSubmitEditing={handleAdd}
          />

          {/* Add button */}
          <TouchableOpacity style={sheet.addBtn} onPress={handleAdd} activeOpacity={0.85}>
            <Text style={sheet.addBtnTxt}>Add</Text>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </Animated.View>
    </Modal>
  )
}

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function WorkoutScreen() {
  const router = useRouter()
  const today = getToday()
  const [date, setDate] = useState(today)
  const [dateLabel, setDateLabel] = useState('')
  const [pickerVisible, setPickerVisible] = useState(false)

  useEffect(() => { setDateLabel(formatDate(date)) }, [date])
  const [existingWorkout, setExistingWorkout] = useState<Workout | null>(null)
  const [rows, setRows] = useState<SetRow[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [longPressIdx, setLongPressIdx] = useState<number | null>(null)
  const [sheetVisible, setSheetVisible] = useState(false)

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
            expanded.push({
              key: `${s.id}-${i}`,
              exerciseName: s.exerciseName,
              reps: s.reps,
              weight: s.weight,
            })
          }
        }
        setRows(expanded)
      }
    } catch {}
    setLoading(false)
  }, [date])

  function openPicker() {
    setPickerVisible(true)
  }

  useEffect(() => { load() }, [load])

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
    if (rows.length === 0) {
      Alert.alert('No exercises', 'Add at least one exercise before saving.')
      return
    }

    const sets = rows.map(r => ({
      exerciseName: r.exerciseName,
      sets: 1,
      reps: r.reps,
      weight: r.weight,
    }))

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
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.error ?? 'Failed to save workout')
    }
    setSaving(false)
  }

  async function deleteWorkout() {
    if (!existingWorkout) return
    Alert.alert('Delete workout?', 'This will remove all exercises for today.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/api/workouts/${existingWorkout.id}`)
            setExistingWorkout(null)
            setRows([])
          } catch {
            Alert.alert('Error', 'Failed to delete workout')
          }
        },
      },
    ])
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')} hitSlop={8}>
          <ChevronLeft size={22} color="#FAFAF9" />
        </TouchableOpacity>
        <Text style={styles.title}>Log Workout</Text>
        {existingWorkout ? (
          <TouchableOpacity onPress={deleteWorkout} hitSlop={8}>
            <Trash2 size={18} color="#EF4444" />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 22 }} />
        )}
      </View>

      {/* Date pill */}
      <View style={styles.datePillRow}>
        <TouchableOpacity style={styles.datePill} onPress={openPicker} activeOpacity={0.7}>
          <CalendarDays size={13} color="#A3E635" />
          <Text style={styles.datePillText}>{dateLabel}</Text>
        </TouchableOpacity>
      </View>

      <DatePickerSheet
        visible={pickerVisible}
        selected={date}
        onSelect={d => { setDate(d); setPickerVisible(false) }}
        onClose={() => setPickerVisible(false)}
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color="#A3E635" />
        </View>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
            onScrollBeginDrag={() => setLongPressIdx(null)}
          >
            <View style={styles.table}>
              {/* Column headers */}
              <View style={styles.tableHead}>
                <Text style={[styles.colLabel, { flex: 1 }]}>Exercise</Text>
                <Text style={[styles.colLabel, styles.setCol]}>Set</Text>
                <Text style={[styles.colLabel, styles.repsCol]}>Reps</Text>
                <Text style={[styles.colLabel, styles.weightCol]}>Weight</Text>
              </View>

              {/* Exercise rows */}
              {rows.length === 0 ? (
                <View style={styles.emptyRow}>
                  <Text style={styles.emptyTxt}>No exercises yet — tap Add exercise</Text>
                </View>
              ) : (
                rows.map((row, idx) => (
                  <View key={row.key}>
                    <View style={styles.rowDivider} />
                    <TouchableOpacity
                      activeOpacity={1}
                      onLongPress={() => setLongPressIdx(longPressIdx === idx ? null : idx)}
                      style={[styles.tableRow, longPressIdx === idx && styles.tableRowActive]}
                    >
                      <Text style={[styles.exTxt, { flex: 1 }]} numberOfLines={1}>{row.exerciseName}</Text>
                      <Text style={[styles.setNum, styles.setCol]}>{getSetNumber(rows, idx)}</Text>
                      <Text style={[styles.repsTxt, styles.repsCol]}>{row.reps}</Text>
                      <Text style={[styles.weightTxt, styles.weightCol]}>
                        {row.weight > 0 ? `${row.weight}` : '—'}
                      </Text>
                      {longPressIdx === idx && (
                        <TouchableOpacity onPress={() => removeRow(idx)} hitSlop={6} style={styles.deleteBtn}>
                          <Trash2 size={15} color="#EF4444" />
                        </TouchableOpacity>
                      )}
                    </TouchableOpacity>
                  </View>
                ))
              )}

              {/* Add exercise */}
              <View style={styles.rowDivider} />
              <TouchableOpacity
                style={styles.addRow}
                onPress={() => { setLongPressIdx(null); setSheetVisible(true) }}
              >
                <Plus size={13} color="#5C5C66" />
                <Text style={styles.addRowTxt}>Add exercise</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>

          {/* Save — pinned to bottom */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={[styles.saveBtn, saving && { opacity: 0.6 }]}
              onPress={save}
              disabled={saving}
              activeOpacity={0.85}
            >
              {saving ? (
                <ActivityIndicator color="#000" size="small" />
              ) : saved ? (
                <>
                  <Check size={15} color="#000" strokeWidth={3} />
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
      />
    </SafeAreaView>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────

const COL_SET = 36
const COL_REPS = 44
const COL_WEIGHT = 56

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0C0C0E' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12,
  },
  title: { fontSize: 18, fontWeight: '700', color: '#FAFAF9' },

  datePillRow: { paddingHorizontal: 20, paddingBottom: 16 },
  datePill: {
    flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
    backgroundColor: '#161618', borderRadius: 20,
    borderWidth: 1, borderColor: '#2A2A2E',
    paddingHorizontal: 12, paddingVertical: 7,
  },
  datePillText: { fontSize: 13, color: '#5C5C66', fontWeight: '500' },

  scroll: { paddingHorizontal: 20, paddingBottom: 16 },

  table: {
    backgroundColor: '#161618', borderRadius: 16,
    borderWidth: 1, borderColor: '#2A2A2E', overflow: 'hidden',
  },
  tableHead: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#1E1E22', paddingHorizontal: 16, paddingVertical: 12,
  },
  colLabel: { fontSize: 12, fontWeight: '600', color: '#5C5C66', textAlign: 'center' },
  setCol: { width: COL_SET, textAlign: 'center' },
  repsCol: { width: COL_REPS, textAlign: 'center' },
  weightCol: { width: COL_WEIGHT, textAlign: 'center' },

  rowDivider: { height: 1, backgroundColor: '#2A2A2E' },

  emptyRow: { paddingVertical: 28, alignItems: 'center' },
  emptyTxt: { fontSize: 13, color: '#3A3A3E' },

  tableRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, minHeight: 52,
  },
  tableRowActive: { backgroundColor: '#1E1E22' },

  exTxt: { fontSize: 14, fontWeight: '500', color: '#FAFAF9' },
  setNum: { fontSize: 14, color: '#5C5C66', textAlign: 'center' },
  repsTxt: { fontSize: 14, fontWeight: '700', color: '#FAFAF9', textAlign: 'center' },
  weightTxt: { fontSize: 14, color: '#5C5C66', textAlign: 'center' },
  deleteBtn: { marginLeft: 10 },

  addRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 5, paddingVertical: 16,
  },
  addRowTxt: { fontSize: 13, color: '#5C5C66', fontWeight: '500' },

  footer: {
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === 'ios' ? 32 : 20,
    paddingTop: 12,
    backgroundColor: '#0C0C0E',
  },
  saveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, backgroundColor: '#E4E4E7', borderRadius: 20, paddingVertical: 16,
  },
  saveBtnTxt: { fontSize: 15, fontWeight: '700', color: '#0C0C0E' },

})

const sheet = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  container: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: '#161618',
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
    paddingHorizontal: 20, paddingTop: 12,
  },
  handle: {
    width: 36, height: 4, backgroundColor: '#3A3A3E',
    borderRadius: 2, alignSelf: 'center', marginBottom: 20,
  },
  header: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: 20,
  },
  title: { fontSize: 18, fontWeight: '700', color: '#FAFAF9' },
  label: { fontSize: 13, color: '#94949C', fontWeight: '500', marginBottom: 8 },
  input: {
    backgroundColor: '#1E1E22', borderRadius: 10,
    borderWidth: 1, borderColor: '#2A2A2E',
    paddingHorizontal: 14, paddingVertical: 13,
    fontSize: 15, color: '#FAFAF9', marginBottom: 16,
  },
  inputError: { borderColor: '#EF4444' },
  errorTxt: { fontSize: 12, color: '#EF4444', marginTop: -12, marginBottom: 12 },
  addBtn: {
    backgroundColor: '#A3E635', borderRadius: 12,
    paddingVertical: 15, alignItems: 'center', marginTop: 4,
  },
  addBtnTxt: { fontSize: 15, fontWeight: '700', color: '#000' },
})
