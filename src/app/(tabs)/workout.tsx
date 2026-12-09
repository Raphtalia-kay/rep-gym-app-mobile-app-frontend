import { useState, useCallback, useEffect, useRef, useMemo, type ComponentRef } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, Alert,
  Modal, Animated, TouchableWithoutFeedback,
} from 'react-native'
import PawLoader from '@/components/PawLoader'
import { autoFocus } from '@/lib/focus'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { Plus, Trash2, X, ChevronLeft, ChevronRight, Dumbbell, Calendar } from 'lucide-react-native'
import DatePickerModal from '@/components/DatePickerModal'
import * as SecureStore from 'expo-secure-store'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import GymCat, { type GymCatPose } from '@/components/DumbbellCharacter'

// Split names are free text, so match on the word: "Push day" → push cat, "Legs" → leg cat.
function splitCatPose(name?: string): GymCatPose {
  const n = name?.toLowerCase() ?? ''
  if (/\bpush/.test(n)) return 'push'
  if (/\bpull/.test(n)) return 'pull'
  if (/\bleg/.test(n)) return 'leg'
  return 'workout'
}
import TabHeader from '@/components/TabHeader'
import { templateSelection, WORKOUT_TEMPLATES } from '@/data/templates'
import { getUnit, toDisplay, toKg, WeightUnit } from '@/lib/unit'
import { useTranslation } from 'react-i18next'
import { checkNumber, onlyDecimal, NAME_MAX, NOTE_MAX } from '@/lib/validation'
import i18n, { localeCode } from '@/lib/i18n'
import { useAuth } from '@/context/auth'
import { getCatalogState, addToCatalog } from '@/lib/exerciseCatalog'

const HIDDEN_EXERCISES_KEY = 'hidden_exercises'
async function getHiddenExercises(): Promise<Set<string>> {
  try {
    const val = Platform.OS === 'web'
      ? localStorage.getItem(HIDDEN_EXERCISES_KEY)
      : await SecureStore.getItemAsync(HIDDEN_EXERCISES_KEY)
    const list: string[] = val ? JSON.parse(val) : []
    return new Set(list.map(h => h.trim().toLowerCase()))
  } catch { return new Set() }
}

type Split = { id: string; name: string; createdAt: string }

type WorkoutSet = {
  id: string
  workoutId: string
  exerciseName: string
  setNumber: number
  reps: number
  partialReps: number
  weight: number
  notes: string | null
}

type Session = {
  id: string
  date: string
  splitId: string | null
  sets: WorkoutSet[]
}

function getToday() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' })
}

function formatDate(d: string) {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(y, m - 1, day).toLocaleDateString(localeCode(i18n.language), {
    weekday: 'long', month: 'short', day: 'numeric',
  })
}

function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const result = new Date(y, m - 1, d + days)
  return result.toLocaleDateString('en-CA')
}

type PrefillData = {
  exerciseName: string
  weight?: number
  reps?: number
  partialReps?: number
}

function LogSetSheet({
  visible, onClose, onLog, colors, prefill, nextSetNumber, unit, splits, initialSplitId,
}: {
  visible: boolean
  onClose: () => void
  onLog: (data: { exerciseName: string; setNumber: number; reps: number; partialReps: number; weight: number; notes: string; splitId: string | null }) => Promise<void>
  colors: ThemeColors
  prefill?: PrefillData
  nextSetNumber?: number
  unit: WeightUnit
  splits: Split[]
  initialSplitId: string | null
}) {
  const insets = useSafeAreaInsets()
  const { t } = useTranslation()
  const translateY = useRef(new Animated.Value(600)).current
  const [exerciseName, setExerciseName] = useState('')
  const [setNumber, setSetNumber] = useState('')
  const [weight, setWeight] = useState('')
  const [reps, setReps] = useState('')
  const [partialReps, setPartialReps] = useState('')
  const [notes, setNotes] = useState('')
  const [logSplitId, setLogSplitId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [logging, setLogging] = useState(false)
  const exRef = useRef<ComponentRef<typeof TextInput>>(null)

  useEffect(() => {
    if (visible) {
      setExerciseName(prefill?.exerciseName ?? '')
      setSetNumber(String(nextSetNumber ?? 1))
      setWeight(prefill?.weight ? String(toDisplay(prefill.weight, unit)) : '')
      setReps(prefill?.reps ? String(prefill.reps) : '')
      setPartialReps(prefill?.partialReps ? String(prefill.partialReps) : '')
      setLogSplitId(initialSplitId === 'all' ? null : initialSplitId)
      setNotes(''); setError('')
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start(() => {
        if (!prefill?.exerciseName) autoFocus(exRef)
      })
    } else {
      Animated.timing(translateY, { toValue: 600, duration: 220, useNativeDriver: true }).start()
    }
  }, [visible])

  async function handleLog() {
    if (!exerciseName.trim()) { setError(t('workout.enterExerciseName')); return }
    if (!reps) { setError(t('workout.enterReps')); return }
    const invalid = checkNumber(t, 'setNumber', setNumber, { integer: true })
      ?? checkNumber(t, 'liftWeight', weight, { unit })
      ?? checkNumber(t, 'reps', reps, { integer: true })
      ?? checkNumber(t, 'partialReps', partialReps, { integer: true })
    if (invalid) { setError(invalid); return }
    const repsNum = parseInt(reps)
    setLogging(true)
    try {
      await onLog({
        exerciseName: exerciseName.trim(),
        setNumber: parseInt(setNumber) || 1,
        reps: repsNum,
        partialReps: parseInt(partialReps) || 0,
        weight: toKg(parseFloat(weight) || 0, unit),
        notes: notes.trim(),
        splitId: logSplitId,
      })
      setLogging(false)
      onClose()
    } catch (e: any) {
      if (e?.code === 'ECONNABORTED') {
        setError(t('workout.requestTimeout'))
      } else {
        setError(e?.response?.data?.error ?? e?.message ?? t('workout.failedToLogSet'))
      }
      setLogging(false)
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
        <Animated.View style={[{
          backgroundColor: colors.surface,
          borderTopLeftRadius: 20, borderTopRightRadius: 20,
          paddingHorizontal: 20, paddingTop: 12,
          paddingBottom: insets.bottom + 16,
        }, { transform: [{ translateY }] }]}>
          <View style={{ width: 36, height: 4, backgroundColor: colors.borderMuted, borderRadius: 2, alignSelf: 'center', marginBottom: 20 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: colors.textPrimary }}>{t('workout.logSet')}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={8}><X size={20} color={colors.textMuted} /></TouchableOpacity>
          </View>

          {splits.length > 0 && (
            <>
              <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '600', marginBottom: 4 }}>{t('workout.optionalSplit')}</Text>
              <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 8 }}>{t('workout.splitHint')}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 6 }}
                style={{ marginBottom: 16 }}
                keyboardShouldPersistTaps="handled"
              >
                {[{ id: null, name: t('workout.noSplit') }, ...splits].map(s => (
                  <TouchableOpacity
                    key={s.id ?? 'no-split'}
                    style={{ paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: logSplitId === s.id ? colors.accent + '55' : colors.borderMuted, backgroundColor: logSplitId === s.id ? colors.accent + '18' : colors.elevated }}
                    onPress={() => setLogSplitId(s.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: logSplitId === s.id }}
                    activeOpacity={0.7}
                  >
                    <Text style={{ fontSize: 13, fontWeight: logSplitId === s.id ? '700' : '500', color: logSplitId === s.id ? colors.accent : colors.textMuted }}>{s.name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          )}

          <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>{t('workout.exercise')}</Text>
          <TextInput
            ref={exRef}
            style={[{
              backgroundColor: colors.elevated, borderRadius: 10,
              borderWidth: 1, paddingHorizontal: 14, paddingVertical: 13,
              fontSize: 15, color: colors.textPrimary, marginBottom: 16,
            }, { borderColor: error && !exerciseName.trim() ? colors.error : colors.border }]}
            value={exerciseName}
            onChangeText={v => { setExerciseName(v.replace(/\b\w/g, c => c.toUpperCase())); setError('') }}
            placeholder="e.g. Bench Press"
            placeholderTextColor={colors.borderMuted}
            maxLength={NAME_MAX}
            returnKeyType="next"
          />

          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
            <View style={{ flex: 0.6 }}>
              <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>{t('workout.setNumber')}</Text>
              <TextInput
                style={{ backgroundColor: colors.elevated, borderRadius: 10, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: colors.textPrimary }}
                value={setNumber}
                onChangeText={v => setSetNumber(v.replace(/[^0-9]/g, ''))}
                placeholder="1"
                placeholderTextColor={colors.borderMuted}
                keyboardType="number-pad"
                maxLength={2}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>Weight ({unit})</Text>
              <TextInput
                style={{ backgroundColor: colors.elevated, borderRadius: 10, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: colors.textPrimary }}
                value={weight}
                onChangeText={v => { setWeight(onlyDecimal(v)); setError('') }}
                placeholder="0"
                placeholderTextColor={colors.borderMuted}
                keyboardType="decimal-pad"
                maxLength={6}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>{t('workout.fullReps')}</Text>
              <TextInput
                style={[{ backgroundColor: colors.elevated, borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: colors.textPrimary }, { borderColor: error && !reps ? colors.error : colors.border }]}
                value={reps}
                onChangeText={v => { setReps(v.replace(/[^0-9]/g, '')); setError('') }}
                placeholder="e.g. 10"
                placeholderTextColor={colors.borderMuted}
                keyboardType="number-pad"
                maxLength={3}
              />
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 12, marginBottom: 20 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>
                {t('workout.partialReps')} <Text style={{ color: colors.textMuted, fontWeight: '400' }}>{t('workout.opt')}</Text>
              </Text>
              <TextInput
                style={{ backgroundColor: colors.elevated, borderRadius: 10, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: colors.textPrimary }}
                value={partialReps}
                onChangeText={v => setPartialReps(v.replace(/[^0-9]/g, ''))}
                placeholder="0"
                placeholderTextColor={colors.borderMuted}
                keyboardType="number-pad"
                maxLength={3}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>
                {t('workout.notes')} <Text style={{ color: colors.textMuted, fontWeight: '400' }}>{t('workout.opt')}</Text>
              </Text>
              <TextInput
                style={{ backgroundColor: colors.elevated, borderRadius: 10, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: colors.textPrimary }}
                value={notes}
                onChangeText={setNotes}
                maxLength={NOTE_MAX}
                placeholder="e.g. slow eccentrics"
                placeholderTextColor={colors.borderMuted}
                returnKeyType="done"
                onSubmitEditing={handleLog}
              />
            </View>
          </View>

          {!!error && <Text style={{ fontSize: 12, color: colors.error, marginBottom: 12 }}>{error}</Text>}

          <TouchableOpacity
            style={[{ backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 15, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 }, logging && { opacity: 0.6 }]}
            onPress={handleLog}
            disabled={logging}
            activeOpacity={0.85}
          >
            {logging
              ? <PawLoader color={colors.accentText} size="small" label={t('common.saving')} />
              : <Text style={{ fontSize: 15, fontWeight: '700', color: colors.accentText }}>{t('workout.logSet')}</Text>
            }
          </TouchableOpacity>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

function EditSetSheet({
  visible, onClose, onSave, set, colors, unit,
}: {
  visible: boolean
  onClose: () => void
  onSave: (data: { setNumber: number; weight: number; reps: number; partialReps: number; notes: string }) => Promise<void>
  set: WorkoutSet | null
  colors: ThemeColors
  unit: WeightUnit
}) {
  const insets = useSafeAreaInsets()
  const { t } = useTranslation()
  const translateY = useRef(new Animated.Value(600)).current
  const [setNum, setSetNum] = useState('')
  const [weight, setWeight] = useState('')
  const [reps, setReps] = useState('')
  const [partialReps, setPartialReps] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (visible && set) {
      setSetNum(String(set.setNumber))
      setWeight(set.weight > 0 ? String(toDisplay(set.weight, unit)) : '')
      setReps(String(set.reps))
      setPartialReps(set.partialReps > 0 ? String(set.partialReps) : '')
      setNotes(set.notes ?? '')
      setError('')
      setSaving(false)
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start()
    } else {
      Animated.timing(translateY, { toValue: 600, duration: 220, useNativeDriver: true }).start()
    }
  }, [visible])

  async function handleSave() {
    if (!reps) { setError(t('workout.enterReps')); return }
    const invalid = checkNumber(t, 'setNumber', setNum, { integer: true })
      ?? checkNumber(t, 'liftWeight', weight, { unit })
      ?? checkNumber(t, 'reps', reps, { integer: true })
      ?? checkNumber(t, 'partialReps', partialReps, { integer: true })
    if (invalid) { setError(invalid); return }
    const repsNum = parseInt(reps)
    setSaving(true)
    try {
      await onSave({
        setNumber: parseInt(setNum) || 1,
        weight: toKg(parseFloat(weight) || 0, unit),
        reps: repsNum,
        partialReps: parseInt(partialReps) || 0,
        notes: notes.trim(),
      })
      onClose()
    } catch {
      setError(t('workout.failedToSave'))
      setSaving(false)
    }
  }

  if (!visible || !set) return null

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
            <Text style={{ fontSize: 18, fontWeight: '700', color: colors.textPrimary }}>{t('workout.editSet')}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={8}><X size={20} color={colors.textMuted} /></TouchableOpacity>
          </View>
          <Text style={{ fontSize: 13, color: colors.textMuted, marginBottom: 20 }}>
            {set.exerciseName}
          </Text>

          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
            <View style={{ flex: 0.6 }}>
              <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>{t('workout.setNumber')}</Text>
              <TextInput
                style={{ backgroundColor: colors.elevated, borderRadius: 10, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: colors.textPrimary }}
                value={setNum}
                onChangeText={v => setSetNum(v.replace(/[^0-9]/g, ''))}
                placeholder="1"
                placeholderTextColor={colors.borderMuted}
                keyboardType="number-pad"
                maxLength={2}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>Weight ({unit})</Text>
              <TextInput
                style={{ backgroundColor: colors.elevated, borderRadius: 10, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: colors.textPrimary }}
                value={weight}
                onChangeText={v => { setWeight(onlyDecimal(v)); setError('') }}
                placeholder="0"
                placeholderTextColor={colors.borderMuted}
                keyboardType="decimal-pad"
                maxLength={6}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>{t('workout.fullReps')}</Text>
              <TextInput
                style={[{ backgroundColor: colors.elevated, borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: colors.textPrimary }, { borderColor: error ? colors.error : colors.border }]}
                value={reps}
                onChangeText={v => { setReps(v.replace(/[^0-9]/g, '')); setError('') }}
                placeholder="e.g. 10"
                placeholderTextColor={colors.borderMuted}
                keyboardType="number-pad"
                maxLength={3}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>{t('workout.partials')}</Text>
              <TextInput
                style={{ backgroundColor: colors.elevated, borderRadius: 10, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: colors.textPrimary }}
                value={partialReps}
                onChangeText={v => setPartialReps(v.replace(/[^0-9]/g, ''))}
                placeholder="0"
                placeholderTextColor={colors.borderMuted}
                keyboardType="number-pad"
                maxLength={2}
              />
            </View>
          </View>

          <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>{t('workout.notes')}</Text>
          <TextInput
            style={{ backgroundColor: colors.elevated, borderRadius: 10, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: colors.textPrimary, marginBottom: 16 }}
            value={notes}
            onChangeText={setNotes}
            maxLength={NOTE_MAX}
            placeholder={t('common.optional')}
            placeholderTextColor={colors.borderMuted}
          />

          {!!error && <Text style={{ fontSize: 12, color: colors.error, marginBottom: 12 }}>{error}</Text>}

          <TouchableOpacity
            style={[{ backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 15, alignItems: 'center' }, saving && { opacity: 0.6 }]}
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.85}
          >
            {saving
              ? <PawLoader color={colors.accentText} size="small" label={t('common.saving')} />
              : <Text style={{ fontSize: 15, fontWeight: '700', color: colors.accentText }}>{t('common.save')}</Text>
            }
          </TouchableOpacity>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

function ExercisePickerSheet({
  visible, onClose, onSelect, colors,
}: {
  visible: boolean
  onClose: () => void
  onSelect: (name: string) => void
  colors: ThemeColors
}) {
  const insets = useSafeAreaInsets()
  const { user } = useAuth()
  const { t } = useTranslation()
  const translateY = useRef(new Animated.Value(600)).current
  const [exercises, setExercises] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [newName, setNewName] = useState('')
  const searchRef = useRef<ComponentRef<typeof TextInput>>(null)
  const newRef = useRef<ComponentRef<typeof TextInput>>(null)

  useEffect(() => {
    if (visible) {
      setSearch('')
      setNewName('')
      setShowNew(false)
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start(() => {
        autoFocus(searchRef)
      })
      Promise.all([api.get('/api/workouts'), getHiddenExercises(), getCatalogState(user?.id)]).then(([res, hidden, catalog]) => {
        for (const name of catalog.archived) hidden.add(name.toLowerCase())
        // Build map: lowercase → display name (catalog name preferred over history name)
        const keyMap = new Map<string, string>()
        // Add history exercises
        for (const w of res.data ?? []) {
          for (const s of w.sets ?? []) {
            if (!s.exerciseName) continue
            const key = s.exerciseName.trim().toLowerCase()
            if (hidden.has(key)) continue
            if (!keyMap.has(key)) keyMap.set(key, s.exerciseName.trim())
          }
        }
        // Overlay catalog (catalog casing wins, also adds catalog-only exercises)
        for (const name of catalog.names) {
          const key = name.toLowerCase()
          if (!hidden.has(key)) keyMap.set(key, name)
        }
        const sorted = [...keyMap.values()].sort((a, b) => a.localeCompare(b))
        setExercises(sorted)
        if (sorted.length === 0) setShowNew(true)
      }).catch(() => {})
    } else {
      Animated.timing(translateY, { toValue: 600, duration: 220, useNativeDriver: true }).start()
    }
  }, [visible, user?.id])

  const filtered = useMemo(() => {
    if (!search.trim()) return exercises
    const q = search.trim().toLowerCase()
    return exercises.filter(e => e.toLowerCase().includes(q))
  }, [exercises, search])

  function handleSelect(name: string) {
    onSelect(name)
    onClose()
  }

  function handleNewConfirm() {
    if (!newName.trim()) return
    const name = newName.trim()
    addToCatalog(name, user?.id).catch(() => {})
    handleSelect(name)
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
          paddingTop: 12,
          paddingBottom: insets.bottom + 16,
          maxHeight: '82%',
          transform: [{ translateY }],
        }}>
          <View style={{ width: 36, height: 4, backgroundColor: colors.borderMuted, borderRadius: 2, alignSelf: 'center', marginBottom: 16 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: colors.textPrimary }}>{t('workout.chooseExercise')}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={8}><X size={20} color={colors.textMuted} /></TouchableOpacity>
          </View>

          <View style={{ paddingHorizontal: 20, marginBottom: 8 }}>
            <TextInput
              ref={searchRef}
              maxLength={NAME_MAX}
              style={{
                backgroundColor: colors.elevated, borderRadius: 10,
                borderWidth: 1, borderColor: colors.border,
                paddingHorizontal: 14, paddingVertical: 11,
                fontSize: 14, color: colors.textPrimary,
              }}
              value={search}
              onChangeText={v => { setSearch(v); setShowNew(false) }}
              placeholder={t('workout.searchExercises')}
              placeholderTextColor={colors.borderMuted}
              returnKeyType="search"
            />
          </View>

          <ScrollView
            style={{ maxHeight: 340 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {filtered.map((name, idx) => (
              <View key={name}>
                {idx > 0 && <View style={{ height: 1, backgroundColor: colors.border, marginHorizontal: 20 }} />}
                <TouchableOpacity
                  style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 13, gap: 12 }}
                  onPress={() => handleSelect(name)}
                  activeOpacity={0.6}
                >
                  <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: colors.accent + '18', alignItems: 'center', justifyContent: 'center' }}>
                    <Dumbbell size={14} color={colors.accent} />
                  </View>
                  <Text style={{ fontSize: 14, fontWeight: '500', color: colors.textPrimary, flex: 1 }}>{name}</Text>
                </TouchableOpacity>
              </View>
            ))}

            {filtered.length === 0 && !showNew && (
              <Text style={{ fontSize: 13, color: colors.textMuted, textAlign: 'center', paddingVertical: 20 }}>
                {t('workout.noMatches')}
              </Text>
            )}

            <View style={{ height: 1, backgroundColor: colors.border, marginHorizontal: 20, marginVertical: 4 }} />

            {showNew ? (
              <View style={{ paddingHorizontal: 20, paddingVertical: 12, gap: 10 }}>
                <TextInput
                  ref={newRef}
                  maxLength={NAME_MAX}
                  style={{
                    backgroundColor: colors.elevated, borderRadius: 10,
                    borderWidth: 1, borderColor: colors.accent,
                    paddingHorizontal: 14, paddingVertical: 11,
                    fontSize: 14, color: colors.textPrimary,
                  }}
                  value={newName}
                  onChangeText={v => setNewName(v.replace(/\b\w/g, c => c.toUpperCase()))}
                  placeholder="e.g. Bench Press"
                  placeholderTextColor={colors.borderMuted}
                  returnKeyType="done"
                  onSubmitEditing={handleNewConfirm}
                  autoFocus
                />
                <TouchableOpacity
                  style={{ backgroundColor: colors.accent, borderRadius: 10, paddingVertical: 12, alignItems: 'center' }}
                  onPress={handleNewConfirm}
                  activeOpacity={0.85}
                >
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.accentText }}>{t('common.add')}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, gap: 12 }}
                onPress={() => { setShowNew(true); setTimeout(() => autoFocus(newRef), 50) }}
                activeOpacity={0.6}
              >
                <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: colors.accent + '18', alignItems: 'center', justifyContent: 'center' }}>
                  <Plus size={15} color={colors.accent} />
                </View>
                <Text style={{ fontSize: 14, fontWeight: '600', color: colors.accent }}>{t('workout.newExercise')}</Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

export default function WorkoutScreen() {
  const router = useRouter()
  const { colors, isDark } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const { t } = useTranslation()
  const today = getToday()
  const { date: paramDate, action } = useLocalSearchParams<{ date?: string; action?: string }>()
  const [workingDate, setWorkingDate] = useState(() => (paramDate && paramDate !== today) ? paramDate : today)
  const [showCalendar, setShowCalendar] = useState(false)

  function goToDate(newDate: string) {
    if (newDate === workingDate) return
    setSelectedSplitId(null); setSessions([])
    setWorkingDate(newDate)
    loadData(newDate)
  }

  useEffect(() => {
    setWorkingDate((paramDate && paramDate !== today) ? paramDate : today)
  }, [paramDate, today])

  const isEditingPast = workingDate !== today

  const [splits, setSplits] = useState<Split[]>([])
  const [selectedSplitId, setSelectedSplitId] = useState<string | null>(null)
  const [sessions, setSessions] = useState<Session[]>([])
  // 'all' = show all splits merged; a splitId string = show only that split
  const session = useMemo(() => {
    if (selectedSplitId === 'all') {
      if (sessions.length === 0) return null
      const allSets = sessions.flatMap(s => s.sets)
      return { ...sessions[0], sets: allSets, splitId: null } as Session
    }
    return sessions.find(s => selectedSplitId === null ? s.splitId === null : s.splitId === selectedSplitId) ?? null
  }, [sessions, selectedSplitId])
  const sessionRef = useRef<Session | null>(null)
  sessionRef.current = session
  const workingDateRef = useRef(workingDate)
  workingDateRef.current = workingDate
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [unit, setUnit] = useState<WeightUnit>('kg')
  const [logSheetVisible, setLogSheetVisible] = useState(false)
  const [pickerVisible, setPickerVisible] = useState(false)
  const [prefill, setPrefill] = useState<PrefillData | undefined>()

  const nextSetNumber = useMemo(() => {
    if (!prefill?.exerciseName || !session) return 1
    const existing = session.sets.filter(
      s => s.exerciseName.trim().toLowerCase() === prefill.exerciseName.trim().toLowerCase()
    )
    return existing.length === 0 ? 1 : Math.max(...existing.map(s => s.setNumber)) + 1
  }, [prefill, session])
  const [editSetTarget, setEditSetTarget] = useState<WorkoutSet | null>(null)
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false)
  const [deleteSetTarget, setDeleteSetTarget] = useState<WorkoutSet | null>(null)
  const [savedMsg, setSavedMsg] = useState<string | null>(null)
  const savedMsgOpacity = useRef(new Animated.Value(0)).current
  const savedMsgTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const exerciseGroups = useMemo(() => {
    if (!session) return []
    const keyMap = new Map<string, string>()    // lowercase key → display name
    const map = new Map<string, WorkoutSet[]>() // lowercase key → sets
    const splitIdMap = new Map<string, string | null>() // lowercase key → splitId
    for (const s of session.sets) {
      const key = s.exerciseName.trim().toLowerCase()
      if (!keyMap.has(key)) keyMap.set(key, s.exerciseName.trim())
      const existing = map.get(key) ?? []
      map.set(key, [...existing, s])
      if (!splitIdMap.has(key) && selectedSplitId === 'all') {
        const owner = sessions.find(sess => sess.id === s.workoutId)
        splitIdMap.set(key, owner?.splitId ?? null)
      }
    }
    return Array.from(map.entries()).map(([key, sets]) => ({
      name: keyMap.get(key)!,
      sets: sets.sort((a, b) => a.setNumber - b.setNumber),
      splitId: splitIdMap.get(key) ?? null,
    }))
  }, [session, selectedSplitId, sessions])

  const totalVolume = useMemo(() => {
    if (!session) return 0
    return Math.round(session.sets.reduce((sum, s) => sum + s.reps * toDisplay(s.weight, unit), 0))
  }, [session, unit])

  function exerciseVolume(sets: WorkoutSet[]) {
    const vol = Math.round(sets.reduce((sum, s) => sum + s.reps * toDisplay(s.weight, unit), 0))
    return vol > 0 ? `${vol.toLocaleString(localeCode(i18n.language))} ${unit}` : null
  }

  const loadData = useCallback(async (dateOverride?: string): Promise<Session[]> => {
    const date = dateOverride ?? workingDateRef.current
    setLoading(true)
    setLoadError(false)
    let result: Session[] = []
    try {
      const [splitsRes, workoutsRes] = await Promise.all([
        api.get('/api/splits'),
        api.get(`/api/workouts?date=${date}`),
      ])
      setSplits(splitsRes.data)
      const todayWorkouts: Session[] = workoutsRes.data
      result = todayWorkouts
      setSessions(todayWorkouts)
      // Auto-select the first session's split so the workout screen isn't blank
      if (todayWorkouts.length > 0) {
        setSelectedSplitId(todayWorkouts[0].splitId ?? null)
      }
    } catch { setLoadError(true) }
    setLoading(false)
    return result
  }, [])

  useFocusEffect(useCallback(() => {
    getUnit().then(setUnit)
    // Fix #6: resolve the correct date from paramDate before any async work
    const resolvedDate = (paramDate && paramDate !== today) ? paramDate : today
    setWorkingDate(resolvedDate)
    setSelectedSplitId(null) // reset before async load so loadData can't race with user tap
    setSessions([])
    async function init() {
      const existingSessions = await loadData(resolvedDate)

      const templateId = templateSelection.pending
      if (!templateId) return
      templateSelection.pending = null

      const template = WORKOUT_TEMPLATES.find(t => t.id === templateId)
      if (!template) return

      try {
        // Apply template to null-split session or first available session
        let currentSession = existingSessions.find(s => s.splitId === null) ?? existingSessions[0] ?? null
        if (!currentSession) {
          const res = await api.post('/api/workouts', { date: resolvedDate, splitId: null })
          currentSession = { ...res.data, sets: [] }
          setSessions(prev => [...prev, currentSession!])
        }

        const baseSets = new Map<string, WorkoutSet>()
        for (const s of sessionRef.current?.sets ?? []) baseSets.set(s.id, s)
        for (const s of currentSession!.sets ?? []) baseSets.set(s.id, s)
        const mergedSets = [...baseSets.values()]

        const newSets: WorkoutSet[] = []
        for (const ex of template.exercises) {
          const existing = [...mergedSets, ...newSets].filter(
            s => s.exerciseName.trim().toLowerCase() === ex.exerciseName.trim().toLowerCase()
          )
          const startSet = existing.length > 0 ? Math.max(...existing.map(s => s.setNumber)) + 1 : 1
          for (let i = 0; i < ex.sets; i++) {
            const res = await api.post(`/api/workouts/${currentSession!.id}/sets`, {
              exerciseName: ex.exerciseName,
              setNumber: startSet + i,
              reps: ex.reps,
              partialReps: 0,
              weight: ex.weight,
              notes: null,
            })
            newSets.push(res.data)
          }
        }

        setSessions(prev => prev.map(s =>
          s.id === currentSession!.id ? { ...s, sets: [...s.sets, ...newSets] } : s
        ))
      } catch {
        Alert.alert(t('common.error'), t('workout.failedToApplyTemplate'))
      }
    }
    init()
  }, [paramDate, today, loadData]))

  useFocusEffect(useCallback(() => {
    if (action !== 'log-set' || workingDate !== today || loading || loadError) return
    router.setParams({ action: undefined })
    setPrefill(undefined)
    setPickerVisible(true)
  }, [action, workingDate, today, loading, loadError, router, setPrefill, setPickerVisible]))

  async function handleLogSet(data: { exerciseName: string; setNumber: number; reps: number; partialReps: number; weight: number; notes: string; splitId: string | null }) {
    // Each split has its own session — find or create for data.splitId
    const targetSplitId = data.splitId
    let currentSession = sessions.find(s =>
      targetSplitId === null ? s.splitId === null : s.splitId === targetSplitId
    ) ?? null

    if (!currentSession) {
      const res = await api.post('/api/workouts', { date: workingDate, splitId: targetSplitId })
      currentSession = { ...res.data, sets: [] }
      setSessions(prev => [...prev, currentSession!])
    }
    setSelectedSplitId(targetSplitId)

    const res = await api.post(`/api/workouts/${currentSession!.id}/sets`, {
      exerciseName: data.exerciseName,
      setNumber: data.setNumber,
      reps: data.reps,
      partialReps: data.partialReps,
      weight: data.weight,
      notes: data.notes || null,
    })

    const newSet: WorkoutSet = res.data
    setSessions(prev => prev.map(s =>
      s.id === currentSession!.id ? { ...s, sets: [...s.sets, newSet] } : s
    ))

    // Show saved toast
    const msg = `${data.exerciseName} · set ${data.setNumber}`
    setSavedMsg(msg)
    savedMsgOpacity.setValue(1)
    if (savedMsgTimer.current) clearTimeout(savedMsgTimer.current)
    savedMsgTimer.current = setTimeout(() => {
      Animated.timing(savedMsgOpacity, { toValue: 0, duration: 300, useNativeDriver: true }).start(() => setSavedMsg(null))
    }, 1800)
  }

  function handleDeleteSet(setId: string) {
    setDeleteSetTarget(session?.sets.find(s => s.id === setId) ?? null)
  }

  async function confirmDeleteSet() {
    if (!deleteSetTarget) return
    const target = deleteSetTarget
    const workoutId = target.workoutId
    setDeleteSetTarget(null)
    try {
      await api.delete(`/api/workouts/${workoutId}/sets/${target.id}`)
      setSessions(prev => prev.map(s =>
        s.id === workoutId ? { ...s, sets: s.sets.filter(set => set.id !== target.id) } : s
      ))
    } catch {
      Alert.alert(t('common.error'), t('workout.failedToDeleteSet'))
    }
  }

  async function handleSaveSet(data: { setNumber: number; weight: number; reps: number; partialReps: number; notes: string }) {
    if (!editSetTarget) return
    const workoutId = editSetTarget.workoutId
    const res = await api.put(`/api/workouts/${workoutId}/sets/${editSetTarget.id}`, data)
    setSessions(prev => prev.map(s =>
      s.id === workoutId ? { ...s, sets: s.sets.map(set => set.id === editSetTarget.id ? res.data : set) } : s
    ))
  }

  async function handleDeleteSession() {
    if (!session) return
    const sessionId = session.id
    setDeleteConfirmVisible(false)
    try {
      await api.delete(`/api/workouts/${sessionId}`)
      setSessions(prev => prev.filter(s => s.id !== sessionId))
      setSelectedSplitId(null)
    } catch {
      Alert.alert(t('common.error'), t('workout.failedToDeleteSession'))
    }
  }

  function handleSplitSelect(splitId: string | null) {
    setSelectedSplitId(splitId)
  }

  const selectedSplitName = splits.find(split => split.id === selectedSplitId)?.name

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <TabHeader title={t('workout.title')} />

      {/* Date navigation */}
      <View style={styles.dateNav}>
        <TouchableOpacity
          onPress={() => {
            const newDate = addDays(workingDate, -1)
            setSelectedSplitId(null); setSessions([])
            setWorkingDate(newDate)
            loadData(newDate)
          }}
          hitSlop={12}
          activeOpacity={0.6}
        >
          <ChevronLeft size={20} color={colors.textMuted} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setShowCalendar(true)}
          hitSlop={8}
          activeOpacity={0.6}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
        >
          <Calendar size={14} color={colors.accent} />
          <Text style={styles.dateNavTxt}>{formatDate(workingDate)}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => {
            if (workingDate >= today) return
            const newDate = addDays(workingDate, 1)
            setSelectedSplitId(null); setSessions([])
            setWorkingDate(newDate)
            loadData(newDate)
          }}
          hitSlop={12}
          activeOpacity={workingDate >= today ? 1 : 0.6}
        >
          <ChevronRight size={20} color={workingDate >= today ? colors.borderMuted : colors.textMuted} />
        </TouchableOpacity>
      </View>


      {/* Split selector */}
      {(splits.length > 0 || sessions.length > 1) && <View style={styles.splitRow}>
        <Text style={styles.splitLabel}>{t('workout.splitLabel')}</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6 }}
          style={{ flexShrink: 1 }}
        >
          {sessions.length > 1 && (
            <TouchableOpacity
              style={[styles.splitPill, selectedSplitId === 'all' && styles.splitPillActive]}
              onPress={() => handleSplitSelect('all')}
              activeOpacity={0.7}
            >
              <Text style={[styles.splitPillTxt, selectedSplitId === 'all' && styles.splitPillTxtActive]}>All</Text>
            </TouchableOpacity>
          )}
          {[{ id: null, name: t('workout.noSplit') }, ...splits].map(split => (
            <TouchableOpacity
              key={split.id ?? 'no-split'}
              style={[styles.splitPill, selectedSplitId === split.id && styles.splitPillActive]}
              onPress={() => handleSplitSelect(split.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: selectedSplitId === split.id }}
              activeOpacity={0.7}
            >
              <Text style={[styles.splitPillTxt, selectedSplitId === split.id && styles.splitPillTxtActive]}>
                {split.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>}


      {loading ? (
        <View style={styles.center}><PawLoader color={colors.accent} /></View>
      ) : loadError ? (
        <View style={styles.center}>
          <GymCat size={140} pose="default" isDark={isDark} />
          <Text style={styles.errorTxt}>{t('common.loadError')}</Text>
          <TouchableOpacity onPress={() => loadData()} style={styles.retryBtn} activeOpacity={0.7}>
            <Text style={styles.retryTxt}>{t('common.retry')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            {exerciseGroups.length === 0 ? (
              <View style={styles.emptyState}>
                <GymCat size={160} pose={splitCatPose(selectedSplitName)} isDark={isDark} fitWorkoutArtwork />
                <View style={styles.emptyHeading}>
                  <Text accessibilityRole="header" style={styles.emptyTitle}>{t('workout.startSession')}</Text>
                  {!!selectedSplitName && <Text style={styles.emptySplitName}>{selectedSplitName}</Text>}
                </View>
                <Text style={styles.emptySubtitle}>{t('workout.logOneByOne')}</Text>
                <TouchableOpacity
                  style={styles.emptyAddBtn}
                  onPress={() => { setPrefill(undefined); setPickerVisible(true) }}
                  activeOpacity={0.85}
                >
                  <Plus size={17} color={colors.accentText} />
                  <Text style={styles.emptyAddBtnTxt}>{t('workout.logFirstSet')}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              exerciseGroups.map(group => {
                const volume = exerciseVolume(group.sets)
                const splitName = selectedSplitId === 'all' && group.splitId
                  ? splits.find(s => s.id === group.splitId)?.name
                  : undefined
                return (
                  <View key={group.name} style={styles.exGroup}>
                    <View style={styles.exGroupHeader}>
                      <View style={styles.exGroupInfo}>
                        <View style={styles.exGroupTitle}>
                          <Text style={styles.exGroupName}>{group.name.replace(/\b\w/g, c => c.toUpperCase())}</Text>
                          {splitName && (
                            <View style={styles.exSplitBadge}>
                              <Text style={styles.exSplitBadgeTxt}>{splitName}</Text>
                            </View>
                          )}
                        </View>
                        {volume && (
                          <Text style={styles.exVolume}>{t('workout.totalVolume')} · {volume}</Text>
                        )}
                      </View>
                      <TouchableOpacity
                        style={styles.exAddBtn}
                        onPress={() => {
                          const last = group.sets[group.sets.length - 1]
                          setPrefill({ exerciseName: group.name, weight: last?.weight, reps: last?.reps, partialReps: last?.partialReps })
                          setLogSheetVisible(true)
                        }}
                        hitSlop={8}
                        activeOpacity={0.7}
                      >
                        <Plus size={13} color={colors.accent} strokeWidth={2.5} />
                        <Text style={styles.exAddBtnTxt}>{t('workout.set')}</Text>
                      </TouchableOpacity>
                    </View>
                    {group.sets.map(set => (
                      <View key={set.id}>
                        <View style={styles.rowDivider} />
                        <TouchableOpacity style={styles.setRow} onPress={() => setEditSetTarget(set)} activeOpacity={0.6}>
                          <Text style={styles.setLabel}>{t('workout.set')} {set.setNumber}</Text>
                          <View style={styles.setMacros}>
                            {set.weight > 0 ? (
                              <Text style={styles.setWeightHero}>
                                {toDisplay(set.weight, unit)}<Text style={styles.setUnit}> {unit}</Text>
                              </Text>
                            ) : (
                              <Text style={styles.setWeightHero}>
                                BW
                              </Text>
                            )}
                            <Text style={styles.setDot}>×</Text>
                            <Text style={styles.setReps}>
                              {set.partialReps > 0 ? `${set.reps}+${set.partialReps}` : set.reps}
                              <Text style={styles.setUnit}> {t('workout.repsLabel')}</Text>
                            </Text>
                            {!!set.notes && (
                              <Text style={styles.setNotes} numberOfLines={1}>· {set.notes}</Text>
                            )}
                          </View>
                          <TouchableOpacity
                            onPress={() => handleDeleteSet(set.id)}
                            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                            style={styles.deleteRowBtn}
                            activeOpacity={0.5}
                          >
                            <Trash2 size={14} color={colors.borderMuted} />
                          </TouchableOpacity>
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )
              })
            )}
          </ScrollView>

          {exerciseGroups.length > 0 && (
            <View style={styles.footer}>
              <TouchableOpacity
                style={styles.logSetBtn}
                onPress={() => { setPrefill(undefined); setPickerVisible(true) }}
                activeOpacity={0.85}
              >
                <Plus size={17} color={colors.accentText} />
                <Text style={styles.logSetBtnTxt}>{t('workout.logSet')}</Text>
              </TouchableOpacity>
            </View>
          )}
        </>
      )}

      <EditSetSheet
        visible={!!editSetTarget}
        onClose={() => setEditSetTarget(null)}
        onSave={handleSaveSet}
        set={editSetTarget}
        colors={colors}
        unit={unit}
      />

      <ExercisePickerSheet
        visible={pickerVisible}
        onClose={() => setPickerVisible(false)}
        onSelect={name => {
          setPrefill({ exerciseName: name })
          setPickerVisible(false)
          setLogSheetVisible(true)
        }}
        colors={colors}
      />

      <LogSetSheet
        visible={logSheetVisible}
        onClose={() => { setLogSheetVisible(false); setPrefill(undefined) }}
        onLog={handleLogSet}
        colors={colors}
        prefill={prefill}
        nextSetNumber={nextSetNumber}
        unit={unit}
        splits={splits}
        initialSplitId={selectedSplitId}
      />

      {/* Delete set confirm */}
      <Modal
        visible={!!deleteSetTarget}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteSetTarget(null)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 }} pointerEvents="box-none">
          <View style={{ backgroundColor: colors.surface, borderRadius: 20, padding: 24, width: '100%', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.border }}>
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#2A1A06', alignItems: 'center', justifyContent: 'center', marginBottom: 4 }}>
              <Trash2 size={24} color={colors.error} />
            </View>
            <Text style={{ fontSize: 17, fontWeight: '700', color: colors.textPrimary }}>{t('workout.deleteSet')}?</Text>
            {deleteSetTarget && (
              <Text style={{ fontSize: 15, fontWeight: '600', color: colors.textSecondary, textAlign: 'center' }}>
                {deleteSetTarget.weight > 0 ? `${toDisplay(deleteSetTarget.weight, unit)} ${unit}` : 'BW'}
                {' × '}
                {deleteSetTarget.partialReps > 0
                  ? `${deleteSetTarget.reps}+${deleteSetTarget.partialReps}`
                  : deleteSetTarget.reps}
              </Text>
            )}
            <Text style={{ fontSize: 13, color: colors.textMuted, textAlign: 'center', marginBottom: 8 }}>
              {t('workout.thisSetWillBeRemoved')}
            </Text>
            <TouchableOpacity
              style={{ width: '100%', backgroundColor: '#DC2626', borderRadius: 12, paddingVertical: 14, alignItems: 'center' }}
              onPress={confirmDeleteSet}
              activeOpacity={0.85}
            >
              <Text style={{ fontSize: 15, fontWeight: '700', color: '#fff' }}>{t('common.delete')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{ width: '100%', backgroundColor: colors.elevated, borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: colors.border }}
              onPress={() => setDeleteSetTarget(null)}
              activeOpacity={0.7}
            >
              <Text style={{ fontSize: 15, fontWeight: '600', color: colors.textPrimary }}>{t('common.cancel')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>


      {/* Saved set toast */}
      {savedMsg && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            bottom: Platform.OS === 'ios' ? 122 : 100,
            alignSelf: 'center',
            backgroundColor: colors.surface,
            borderRadius: 20,
            paddingHorizontal: 18,
            paddingVertical: 10,
            borderWidth: 1,
            borderColor: colors.border,
            opacity: savedMsgOpacity,
            shadowColor: '#000',
            shadowOpacity: 0.2,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 4 },
            elevation: 6,
          }}
        >
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textPrimary }}>{savedMsg}</Text>
        </Animated.View>
      )}

      <Modal
        visible={deleteConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteConfirmVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 }} pointerEvents="box-none">
          <View style={{ backgroundColor: colors.surface, borderRadius: 20, padding: 24, width: '100%', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.border }}>
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#2A1A06', alignItems: 'center', justifyContent: 'center', marginBottom: 4 }}>
              <Trash2 size={24} color={colors.error} />
            </View>
            <Text style={{ fontSize: 17, fontWeight: '700', color: colors.textPrimary }}>{t('workout.deleteSessionTitle')}</Text>
            <Text style={{ fontSize: 14, color: colors.textSecondary, textAlign: 'center', lineHeight: 20, marginBottom: 8 }}>
              {t('workout.deleteSessionMessage')}
            </Text>
            <TouchableOpacity
              style={{ width: '100%', backgroundColor: '#DC2626', borderRadius: 12, paddingVertical: 14, alignItems: 'center' }}
              onPress={handleDeleteSession}
              activeOpacity={0.85}
            >
              <Text style={{ fontSize: 15, fontWeight: '700', color: '#fff' }}>{t('common.delete')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{ width: '100%', backgroundColor: colors.elevated, borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: colors.border }}
              onPress={() => setDeleteConfirmVisible(false)}
              activeOpacity={0.7}
            >
              <Text style={{ fontSize: 15, fontWeight: '600', color: colors.textPrimary }}>{t('common.cancel')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      {/* Calendar: jump to any past date (iOS, Android, web) */}
      <DatePickerModal
        visible={showCalendar}
        value={workingDate}
        max={today}
        onPick={goToDate}
        onClose={() => setShowCalendar(false)}
        showToday
      />
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
    errorTxt: { fontSize: 14, color: c.textSecondary, textAlign: 'center' },
    retryBtn: { paddingHorizontal: 20, paddingVertical: 8, borderRadius: 8, backgroundColor: c.accent },
    retryTxt: { fontSize: 14, fontWeight: '600', color: c.accentText },
    scroll: { paddingHorizontal: 20, paddingBottom: 20, gap: 12, flexGrow: 1 },

    dateNav: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 20, paddingBottom: 14, paddingTop: 2,
    },
    dateNavTxt: { fontSize: 14, fontWeight: '600', color: c.textPrimary },

    sessionStats: {
      paddingHorizontal: 20, paddingBottom: 10, paddingTop: 2,
    },
    sessionStatsTxt: {
      fontSize: 12, color: c.textMuted, fontWeight: '500', letterSpacing: 0.1,
    },

    splitRow: {
      paddingHorizontal: 20, gap: 10, marginBottom: 14,
    },
    splitLabel: { fontSize: 12, color: c.textMuted, fontWeight: '600', letterSpacing: 0.5 },
    splitPill: {
      paddingHorizontal: 12, paddingVertical: 5,
      borderRadius: 20, borderWidth: 1, borderColor: c.borderMuted,
      backgroundColor: c.elevated,
    },
    splitPillActive: {
      backgroundColor: c.accentBg, borderColor: c.accent + '55',
    },
    splitPillTxt: { fontSize: 12, fontWeight: '500', color: c.textMuted },
    splitPillTxtActive: { color: c.accent, fontWeight: '700' },

    emptyState: {
      flex: 1, alignItems: 'center', justifyContent: 'center',
      paddingTop: 20, paddingBottom: 40, gap: 10,
    },
    emptyHeading: { width: '100%', maxWidth: 360, marginTop: 8, gap: 4 },
    emptyTitle: { fontSize: 22, fontWeight: '700', color: c.textPrimary, textAlign: 'center' },
    emptySplitName: { fontSize: 15, fontWeight: '600', color: c.accent, textAlign: 'center' },
    emptySubtitle: { fontSize: 14, color: c.textSecondary, textAlign: 'center', marginBottom: 8 },
    emptyAddBtn: {
      flexDirection: 'row', alignItems: 'center', gap: 8,
      backgroundColor: c.accent, borderRadius: 14,
      paddingHorizontal: 28, paddingVertical: 15,
    },
    emptyAddBtnTxt: { fontSize: 15, fontWeight: '700', color: c.accentText },

    exGroup: {
      backgroundColor: c.surface, borderRadius: 16,
      borderWidth: 1, borderColor: c.border, overflow: 'hidden',
    },
    exAccentBar: {
      display: 'none',
    },
    exGroupHeader: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      gap: 12, paddingHorizontal: 16, paddingVertical: 13,
    },
    exGroupInfo: { flex: 1, gap: 4 },
    exGroupTitle: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
    exGroupName: { fontSize: 15, fontWeight: '700', color: c.textPrimary },
    exSplitBadge: {
      backgroundColor: c.accent + '18', borderRadius: 6,
      paddingHorizontal: 7, paddingVertical: 2,
      borderWidth: 1, borderColor: c.accent + '44',
    },
    exSplitBadgeTxt: { fontSize: 10, fontWeight: '700', color: c.accent },
    exVolume: { fontSize: 11, fontWeight: '600', color: c.textMuted },
    exAddBtn: {
      flexDirection: 'row', alignItems: 'center', gap: 3,
      backgroundColor: c.accentBg, borderRadius: 8,
      paddingHorizontal: 8, paddingVertical: 4,
      borderWidth: 1, borderColor: c.accent + '44',
    },
    exAddBtnTxt: { fontSize: 11, fontWeight: '700', color: c.accent },

    rowDivider: { height: 1, backgroundColor: c.border, marginLeft: 3 },
    setRow: {
      flexDirection: 'row', alignItems: 'center',
      paddingHorizontal: 16, paddingVertical: 11, gap: 10,
    },
    setLabel: { fontSize: 11, fontWeight: '600', color: c.textMuted, width: 36 },
    setMacros: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: 6 },
    setWeightHero: { fontSize: 17, fontWeight: '800', color: c.textPrimary },
    setDot: { fontSize: 13, color: c.textMuted, fontWeight: '400' },
    setReps: { fontSize: 14, fontWeight: '600', color: c.textSecondary },
    setNotes: { fontSize: 11, color: c.textMuted, fontStyle: 'italic', flex: 1 },
    setUnit: { fontSize: 11, fontWeight: '400', color: c.textMuted },
    deleteRowBtn: { padding: 4 },

    footer: {
      paddingHorizontal: 20,
      paddingBottom: Platform.OS === 'ios' ? 110 : 90,
      paddingTop: 12,
      backgroundColor: c.bg,
    },
    logSetBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      gap: 8, backgroundColor: c.accent, borderRadius: 14, paddingVertical: 15,
    },
    logSetBtnTxt: { fontSize: 15, fontWeight: '700', color: c.accentText },

    viewAllLink: {
      flexDirection: 'row', alignItems: 'center', gap: 4,
      marginHorizontal: 20, marginBottom: 10,
    },
    viewAllTxt: { fontSize: 12, fontWeight: '600', color: c.accent },
  })
}
