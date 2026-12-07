import { useState, useCallback, useEffect, useMemo, useRef, type ComponentRef } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, Platform,
  Modal, TextInput, Animated, TouchableWithoutFeedback,
  KeyboardAvoidingView,
} from 'react-native'
import PawLoader from '@/components/PawLoader'
import { autoFocus } from '@/lib/focus'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChevronLeft, Dumbbell, Trash2, Plus, X } from 'lucide-react-native'
import { useFocusEffect, useRouter } from 'expo-router'
import * as SecureStore from 'expo-secure-store'
import { api } from '@/lib/api'
import { useAuth } from '@/context/auth'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import { getCatalogState, addToCatalog, removeFromCatalog } from '@/lib/exerciseCatalog'
import RemoveExerciseDialog from '@/components/RemoveExerciseDialog'

const HIDDEN_KEY = 'hidden_exercises'

async function getHidden(): Promise<string[]> {
  try {
    const val = Platform.OS === 'web'
      ? localStorage.getItem(HIDDEN_KEY)
      : await SecureStore.getItemAsync(HIDDEN_KEY)
    return val ? JSON.parse(val) : []
  } catch { return [] }
}

async function saveHidden(list: string[]): Promise<void> {
  try {
    const val = JSON.stringify(list)
    Platform.OS === 'web'
      ? localStorage.setItem(HIDDEN_KEY, val)
      : await SecureStore.setItemAsync(HIDDEN_KEY, val)
  } catch (e) { console.error(e) }
}

type ExerciseItem = {
  name: string
  catalogOnly: boolean
  totalSets?: number
  prWeight?: number
  prReps?: number
  prDate?: string
  sessions?: number
}

function buildExerciseList(workouts: any[], catalog: string[], hidden: string[]): ExerciseItem[] {
  const hiddenSet = new Set(hidden.map(h => h.trim().toLowerCase()))

  // Build history map: lowercase key → { name, totalSets }
  const historyMap = new Map<string, { name: string; totalSets: number }>()
  for (const w of workouts ?? []) {
    for (const s of w.sets ?? []) {
      const name: string = s.exerciseName
      if (!name || hiddenSet.has(name.trim().toLowerCase())) continue
      const key = name.trim().toLowerCase()
      if (!historyMap.has(key)) {
        historyMap.set(key, { name: name.trim(), totalSets: 1 })
      } else {
        historyMap.get(key)!.totalSets++
      }
    }
  }

  const result: ExerciseItem[] = []
  const seen = new Set<string>()

  // Catalog exercises (prefer catalog casing)
  for (const catalogName of catalog) {
    if (hiddenSet.has(catalogName.toLowerCase())) continue
    const key = catalogName.toLowerCase()
    seen.add(key)
    const h = historyMap.get(key)
    result.push({ name: catalogName, catalogOnly: !h, totalSets: h?.totalSets ?? 0 })
  }

  // History-only exercises (not in catalog)
  for (const [key, h] of historyMap) {
    if (!seen.has(key)) {
      result.push({ name: h.name, catalogOnly: false, totalSets: h.totalSets })
    }
  }

  return result.sort((a, b) => a.name.localeCompare(b.name))
}


function AddExerciseSheet({
  visible, onClose, onSave, existingNames, colors,
}: {
  visible: boolean
  existingNames: string[]
  onClose: () => void
  onSave: (name: string) => Promise<void>
  colors: ThemeColors
}) {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const translateY = useRef(new Animated.Value(400)).current
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null)

  useEffect(() => {
    if (visible) {
      setName(''); setError(''); setSaving(false)
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start(() => {
        autoFocus(inputRef)
      })
    } else {
      Animated.timing(translateY, { toValue: 400, duration: 200, useNativeDriver: true }).start()
    }
  }, [visible])

  async function handleSave() {
    if (!name.trim()) { setError(t('workout.enterExerciseName')); return }
    // Same name already in the list (ignore case and extra spaces): show it, don't save again
    const key = name.trim().replace(/\s+/g, ' ').toLowerCase()
    const dup = existingNames.find(n => n.trim().replace(/\s+/g, ' ').toLowerCase() === key)
    if (dup) { setError(t('myExercises.alreadyExists', { name: dup })); return }
    setSaving(true)
    try {
      await onSave(name.trim())
      onClose()
    } catch {
      setError(t('splits.failedToSave'))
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
            <Text style={{ fontSize: 18, fontWeight: '700', color: colors.textPrimary }}>{t('myExercises.newExercise')}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={8}><X size={20} color={colors.textMuted} /></TouchableOpacity>
          </View>

          <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>{t('common.name')}</Text>
          <TextInput
            ref={inputRef}
            style={{
              backgroundColor: colors.elevated, borderRadius: 10,
              borderWidth: 1, borderColor: error ? colors.error : colors.border,
              paddingHorizontal: 14, paddingVertical: 13,
              fontSize: 15, color: colors.textPrimary, marginBottom: 16,
            }}
            value={name}
            onChangeText={v => { setName(v.replace(/\b\w/g, c => c.toUpperCase())); setError('') }}
            placeholder="e.g. Bench Press"
            placeholderTextColor={colors.borderMuted}
            maxLength={60}
            returnKeyType="done"
            onSubmitEditing={handleSave}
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

export default function MyExercisesScreen() {
  const router = useRouter()
  const { user } = useAuth()
  const userId = user?.id
  const { colors } = useTheme()
  const { t } = useTranslation()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const [exercises, setExercises] = useState<ExerciseItem[]>([])
  const [removeTarget, setRemoveTarget] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [sheetVisible, setSheetVisible] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const toastOpacity = useState(() => new Animated.Value(0))[0]
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const load = useCallback(async () => {
    try {
      const [res, hidden, catalog] = await Promise.all([
        api.get('/api/workouts'),
        getHidden(),
        getCatalogState(userId),
      ])
      setExercises(buildExerciseList(res.data ?? [], catalog.names, [...hidden, ...catalog.archived]))
    } catch (e) { console.error(e) }
  }, [userId])

  useFocusEffect(useCallback(() => {
    void load().finally(() => setLoading(false))
  }, [load]))

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await load()
    setRefreshing(false)
  }, [load])

  function showToast(msg: string) {
    setToast(msg)
    toastOpacity.setValue(1)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => {
      Animated.timing(toastOpacity, { toValue: 0, duration: 300, useNativeDriver: true }).start(() => setToast(null))
    }, 2000)
  }

  async function handleSaveExercise(name: string) {
    await addToCatalog(name, userId)
    // If it was removed before, un-hide it so it doesn't vanish on the next reload
    const hidden = await getHidden()
    const unhidden = hidden.filter(h => h.trim().toLowerCase() !== name.toLowerCase())
    if (unhidden.length !== hidden.length) await saveHidden(unhidden)
    setExercises(prev => {
      const key = name.toLowerCase()
      if (prev.some(e => e.name.toLowerCase() === key)) return prev
      return [...prev, { name, catalogOnly: true }].sort((a, b) => a.name.localeCompare(b.name))
    })
    showToast(t('myExercises.added', { name }))
  }

  async function removeExercise(name: string) {
    await removeFromCatalog(name, userId)
    setExercises(previous => previous.filter(item => item.name !== name))
  }

  const loggedCount = exercises.filter(e => !e.catalogOnly).length

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.replace('/(tabs)/profile')} hitSlop={8}>
          <ChevronLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.title}>{t('profile.myExercises')}</Text>
          <Text style={styles.headerSub}>{t('myExercises.personalRecords')}</Text>
        </View>
        <TouchableOpacity onPress={() => setSheetVisible(true)} hitSlop={8}>
          <Plus size={22} color={colors.accent} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <PawLoader color={colors.accent} style={{ marginTop: 48 }} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
        >
          <Text style={styles.countLabel}>
            {loggedCount} {loggedCount !== 1 ? t('history.exercises') : t('history.exercise')} {t('myExercises.tracked')}
          </Text>

          {exercises.length === 0 ? (
            <View style={styles.empty}>
              <Dumbbell size={40} color={colors.border} />
              <Text style={styles.emptyTxt}>{t('myExercises.noExercises')}</Text>
              <Text style={styles.emptyHint}>{t('myExercises.hint')}</Text>
              <TouchableOpacity
                style={styles.emptyBtn}
                onPress={() => setSheetVisible(true)}
                activeOpacity={0.85}
              >
                <Plus size={16} color={colors.accentText} />
                <Text style={styles.emptyBtnTxt}>{t('myExercises.addExercise')}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.list}>
              {exercises.map(item => (
                <View key={item.name} style={styles.card}>
                  <Text style={styles.exName}>{item.name.replace(/\b\w/g, c => c.toUpperCase())}</Text>
                  <View style={{ flex: 1 }} />
                  <Text style={styles.setCount}>
                    {item.totalSets ?? 0} {(item.totalSets ?? 0) !== 1 ? 'sets' : 'set'}
                  </Text>
                  <TouchableOpacity
                    style={styles.exerciseRemoveBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`${t('common.remove')} · ${item.name}`}
                    onPress={() => setRemoveTarget(item.name)}
                  >
                    <Trash2 size={17} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}

      <AddExerciseSheet
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        onSave={handleSaveExercise}
        existingNames={exercises.map(e => e.name)}
        colors={colors}
      />

      {removeTarget && <RemoveExerciseDialog name={removeTarget} onClose={() => setRemoveTarget(null)} onRemove={removeExercise} />}

      {!!toast && (
        <Animated.View style={[styles.toast, { opacity: toastOpacity }]}>
          <Text style={styles.toastTxt}>✓ {toast}</Text>
        </Animated.View>
      )}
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
    scroll: { paddingHorizontal: 20, paddingBottom: 120, gap: 12 },
    countLabel: { fontSize: 12, color: c.textMuted, fontWeight: '500' },
    empty: { alignItems: 'center', paddingTop: 60, gap: 10 },
    emptyTxt: { fontSize: 15, fontWeight: '600', color: c.textMuted },
    emptyHint: { fontSize: 13, color: c.borderMuted, textAlign: 'center' },
    emptyBtn: {
      flexDirection: 'row', alignItems: 'center', gap: 8,
      backgroundColor: c.accent, borderRadius: 12,
      paddingHorizontal: 24, paddingVertical: 13, marginTop: 8,
    },
    emptyBtnTxt: { fontSize: 14, fontWeight: '700', color: c.accentText },
    list: { gap: 10 },
    card: {
      flexDirection: 'row', alignItems: 'center', gap: 12,
      backgroundColor: c.surface, borderRadius: 16,
      borderWidth: 1, borderColor: c.border,
      paddingLeft: 16, paddingRight: 6, paddingVertical: 2,
    },
    exerciseRemoveBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    exName: { flex: 1, fontSize: 14, fontWeight: '600', color: c.textPrimary },
    setCount: { fontSize: 13, color: c.textMuted, fontWeight: '500' },
    toast: {
      position: 'absolute', bottom: 36, alignSelf: 'center',
      backgroundColor: c.surface, borderRadius: 20,
      borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 20, paddingVertical: 10,
      shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 8, elevation: 4,
    },
    toastTxt: { fontSize: 14, fontWeight: '600', color: c.textPrimary },
  })
}
