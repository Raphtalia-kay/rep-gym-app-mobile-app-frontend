import { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, RefreshControl, Platform,
  Modal, TextInput, Animated, TouchableWithoutFeedback,
  KeyboardAvoidingView,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChevronLeft, Dumbbell, Trophy, Trash2, Plus, X } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import * as SecureStore from 'expo-secure-store'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import i18n, { localeCode } from '@/lib/i18n'
import { getCatalog, addToCatalog, removeFromCatalog } from '@/lib/exerciseCatalog'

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
  } catch {}
}

type ExerciseItem = {
  name: string
  catalogOnly: boolean
  prWeight?: number
  prReps?: number
  prDate?: string
  sessions?: number
}

function buildExerciseList(workouts: any[], catalog: string[], hidden: string[]): ExerciseItem[] {
  const hiddenSet = new Set(hidden.map(h => h.trim().toLowerCase()))

  // Build history map: lowercase key → { name, weight, reps, date, sessions }
  const historyMap = new Map<string, { name: string; weight: number; reps: number; date: string; sessions: Set<string> }>()
  for (const w of workouts ?? []) {
    for (const s of w.sets ?? []) {
      const name: string = s.exerciseName
      if (!name || hiddenSet.has(name.trim().toLowerCase())) continue
      const weight = parseFloat(s.weight) || 0
      const reps = parseInt(s.reps) || 0
      const key = name.trim().toLowerCase()
      if (!historyMap.has(key)) {
        historyMap.set(key, { name: name.trim(), weight, reps, date: w.date ?? '', sessions: new Set([w.date]) })
      } else {
        const cur = historyMap.get(key)!
        cur.sessions.add(w.date)
        if (weight > cur.weight || (weight === cur.weight && reps > cur.reps)) {
          cur.weight = weight; cur.reps = reps; cur.date = w.date ?? ''
        }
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
    if (h) {
      result.push({ name: catalogName, catalogOnly: false, prWeight: h.weight, prReps: h.reps, prDate: h.date, sessions: h.sessions.size })
    } else {
      result.push({ name: catalogName, catalogOnly: true })
    }
  }

  // History-only exercises (not in catalog)
  for (const [key, h] of historyMap) {
    if (!seen.has(key)) {
      result.push({ name: h.name, catalogOnly: false, prWeight: h.weight, prReps: h.reps, prDate: h.date, sessions: h.sessions.size })
    }
  }

  return result.sort((a, b) => a.name.localeCompare(b.name))
}

function formatDate(dateStr: string) {
  if (!dateStr) return ''
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString(localeCode(i18n.language), { month: 'short', day: 'numeric' })
}

function AddExerciseSheet({
  visible, onClose, onSave, colors,
}: {
  visible: boolean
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
  const inputRef = useRef<TextInput>(null)

  useEffect(() => {
    if (visible) {
      setName(''); setError(''); setSaving(false)
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start(() => {
        inputRef.current?.focus()
      })
    } else {
      Animated.timing(translateY, { toValue: 400, duration: 200, useNativeDriver: true }).start()
    }
  }, [visible])

  async function handleSave() {
    if (!name.trim()) { setError(t('workout.enterExerciseName')); return }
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
              ? <ActivityIndicator color="#fff" size="small" />
              : <Text style={{ fontSize: 15, fontWeight: '700', color: '#fff' }}>{t('common.save')}</Text>
            }
          </TouchableOpacity>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

export default function MyExercisesScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const { t } = useTranslation()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const [exercises, setExercises] = useState<ExerciseItem[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [sheetVisible, setSheetVisible] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const toastOpacity = useRef(new Animated.Value(0)).current
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const load = useCallback(async () => {
    try {
      const [res, hidden, catalog] = await Promise.all([
        api.get('/api/workouts'),
        getHidden(),
        getCatalog(),
      ])
      setExercises(buildExerciseList(res.data ?? [], catalog, hidden))
    } catch {}
  }, [])

  useEffect(() => {
    setLoading(true)
    load().finally(() => setLoading(false))
  }, [load])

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
    await addToCatalog(name)
    setExercises(prev => {
      const key = name.toLowerCase()
      if (prev.some(e => e.name.toLowerCase() === key)) return prev
      return [...prev, { name, catalogOnly: true }].sort((a, b) => a.name.localeCompare(b.name))
    })
    showToast(`Added ${name}`)
  }

  function removeExercise(item: ExerciseItem) {
    Alert.alert(t('myExercises.removeTitle'), `"${item.name}" — ${t('myExercises.removeMessage')}`, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.remove'), style: 'destructive', onPress: async () => {
          setExercises(prev => prev.filter(e => e.name !== item.name))
          await removeFromCatalog(item.name)
          if (!item.catalogOnly) {
            const hidden = await getHidden()
            if (!hidden.includes(item.name)) await saveHidden([...hidden, item.name])
          }
        },
      },
    ])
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
        <ActivityIndicator color={colors.accent} style={{ marginTop: 48 }} />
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
                <Plus size={16} color="#fff" />
                <Text style={styles.emptyBtnTxt}>{t('myExercises.addExercise')}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.list}>
              {exercises.map(item => (
                <View key={item.name} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={styles.iconBox}>
                      <Dumbbell size={14} color={colors.accent} />
                    </View>
                    <Text style={styles.exName}>{item.name.replace(/\b\w/g, c => c.toUpperCase())}</Text>
                    <TouchableOpacity onPress={() => removeExercise(item)} hitSlop={8}>
                      <Trash2 size={15} color={colors.textMuted} />
                    </TouchableOpacity>
                  </View>

                  {item.catalogOnly ? (
                    <Text style={styles.notLoggedTxt}>{t('myExercises.notLoggedYet')}</Text>
                  ) : (
                    <>
                      <View style={styles.prRow}>
                        <View style={styles.prBadge}>
                          <Trophy size={10} color="#C8893E" />
                          <Text style={styles.prBadgeTxt}>PR</Text>
                        </View>
                        <Text style={styles.prValue}>
                          {(item.prWeight ?? 0) > 0 ? `${item.prWeight} kg` : t('myExercises.bodyweight')} × {item.prReps} {t('workout.repsLabel')}
                        </Text>
                      </View>
                      <View style={styles.metaRow}>
                        <Text style={styles.metaTxt}>{formatDate(item.prDate ?? '')}</Text>
                        <Text style={styles.metaDot}>·</Text>
                        <Text style={styles.metaTxt}>{item.sessions} {(item.sessions ?? 0) !== 1 ? t('myExercises.sessions') : t('myExercises.session')}</Text>
                      </View>
                    </>
                  )}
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
        colors={colors}
      />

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
    emptyBtnTxt: { fontSize: 14, fontWeight: '700', color: '#fff' },
    list: { gap: 10 },
    card: {
      backgroundColor: c.surface, borderRadius: 16,
      borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 14, paddingVertical: 12, gap: 8,
    },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    iconBox: {
      width: 28, height: 28, borderRadius: 8,
      backgroundColor: c.accent + '18',
      alignItems: 'center', justifyContent: 'center',
    },
    exName: { flex: 1, fontSize: 14, fontWeight: '600', color: c.textPrimary },
    notLoggedTxt: { fontSize: 12, color: c.textMuted, fontStyle: 'italic' },
    prRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    prBadge: {
      flexDirection: 'row', alignItems: 'center', gap: 3,
      backgroundColor: '#2A1A06', borderRadius: 6,
      paddingHorizontal: 7, paddingVertical: 3,
    },
    prBadgeTxt: { fontSize: 10, fontWeight: '700', color: '#C8893E' },
    prValue: { fontSize: 15, fontWeight: '700', color: c.textPrimary },
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    metaTxt: { fontSize: 11, color: c.textMuted },
    metaDot: { fontSize: 11, color: c.borderMuted },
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
