import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, Vibration, AppState,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  ChevronLeft, Play, Pause, Square, Plus, Trash2, Timer, Edit2, Check, Volume2, VolumeX,
} from 'lucide-react-native'
import { useRouter, useFocusEffect } from 'expo-router'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import { NAME_MAX } from '@/lib/validation'
import { api } from '@/lib/api'
import { useCircuitSounds } from '@/lib/circuitSounds'

// Starter circuit for a new form: 5 bodyweight moves, no equipment needed. User can edit or delete any of them.
const GET_READY_SECONDS = 5 // room for the voice ("Get ready. First up: ...") before 3-2-1-go
const DEFAULT_EXERCISES = ['Jumping Jacks', 'Push Ups', 'Bodyweight Squats', 'Mountain Climbers', 'Plank']

const ACCENT = '#C8893E'

// ── Types ──────────────────────────────────────────────────────────────────
type Circuit = {
  id: string
  name: string
  rounds: number
  workTime: number   // seconds per exercise
  restTime: number   // seconds between exercises
  roundRest: number  // seconds between rounds
  exercises: string[]
}

type Phase = 'get-ready' | 'work' | 'exercise-rest' | 'round-rest' | 'done'
type ScreenView = 'list' | 'create' | 'timer'

// ── Helpers ────────────────────────────────────────────────────────────────
function formatTime(s: number): string {
  if (s >= 60) return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`
  return s.toString()
}

function phaseLabel(p: Phase, t: (k: string) => string): string {
  switch (p) {
    case 'get-ready': return t('circuit.getReady')
    case 'work': return t('circuit.work')
    case 'exercise-rest': return t('circuit.rest')
    case 'round-rest': return t('circuit.roundRestLabel')
    case 'done': return t('circuit.done')
  }
}

function phaseColor(p: Phase): string {
  switch (p) {
    case 'get-ready': return '#94a3b8'
    case 'work': return '#4ade80'
    case 'exercise-rest': return ACCENT
    case 'round-rest': return '#60a5fa'
    case 'done': return '#4ade80'
  }
}

// ── Interval hook ──────────────────────────────────────────────────────────
function useInterval(cb: () => void, delay: number | null) {
  const ref = useRef(cb)
  useEffect(() => { ref.current = cb })
  useEffect(() => {
    if (delay === null) return
    const id = setInterval(() => ref.current(), delay)
    return () => clearInterval(id)
  }, [delay])
}

// ── Stepper ────────────────────────────────────────────────────────────────
function Stepper({ value, onChange, min = 1, max = 999, step = 1, suffix = '', textColor }: {
  value: number; onChange: (v: number) => void
  min?: number; max?: number; step?: number; suffix?: string; textColor?: string
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <TouchableOpacity
        onPress={() => onChange(Math.max(min, value - step))}
        style={stepperStyles.btn}
        activeOpacity={0.7}
      >
        <Text style={stepperStyles.sign}>−</Text>
      </TouchableOpacity>
      <Text style={[stepperStyles.val, textColor ? { color: textColor } : null]}>{value}{suffix}</Text>
      <TouchableOpacity
        onPress={() => onChange(Math.min(max, value + step))}
        style={stepperStyles.btn}
        activeOpacity={0.7}
      >
        <Text style={stepperStyles.sign}>+</Text>
      </TouchableOpacity>
    </View>
  )
}

const stepperStyles = StyleSheet.create({
  btn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  sign: { fontSize: 20, color: ACCENT, fontWeight: '700', lineHeight: 24 },
  val: { fontSize: 15, fontWeight: '700', color: '#fff', minWidth: 44, textAlign: 'center' },
})

// ── Main ───────────────────────────────────────────────────────────────────
export default function CircuitScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const { t } = useTranslation()

  const [view, setView] = useState<ScreenView>('list')
  const [circuits, setCircuits] = useState<Circuit[]>([])
  const [editId, setEditId] = useState<string | null>(null)

  // Form fields
  const [fname, setFname] = useState('My Circuit')
  const [frounds, setFrounds] = useState(3)
  const [fwork, setFwork] = useState(40)
  const [frest, setFrest] = useState(20)
  const [froundRest, setFroundRest] = useState(60)
  const [fexercises, setFexercises] = useState(DEFAULT_EXERCISES)

  // Timer state
  const [activeCircuit, setActiveCircuit] = useState<Circuit | null>(null)
  const [phase, setPhase] = useState<Phase>('get-ready')
  const [round, setRound] = useState(1)
  const [exerciseIdx, setExerciseIdx] = useState(0)
  const [timeLeft, setTimeLeft] = useState(3)
  const [paused, setPaused] = useState(false)
  const phaseDeadlineRef = useRef<number>(0)
  const sounds = useCircuitSounds()
  const cueRef = useRef('') // last sound cue played, so each beep/voice line fires exactly once
  // Always-current refs so the AppState callback avoids stale closures
  const phaseRef = useRef<Phase>('get-ready')
  phaseRef.current = phase
  const roundRef = useRef(1)
  roundRef.current = round
  const exerciseIdxRef = useRef(0)
  exerciseIdxRef.current = exerciseIdx
  const activeCircuitRef = useRef<Circuit | null>(null)
  activeCircuitRef.current = activeCircuit

  // Reload every time the screen comes into view (tab screens stay mounted, so a mount-only load goes stale)
  useFocusEffect(useCallback(() => {
    api.get('/api/circuits').then(res => setCircuits(res.data as Circuit[])).catch(() => {})
  }, []))

  // Advance through ALL phases that elapsed while the phone was locked
  useEffect(() => {
    if (view !== 'timer' || paused || phase === 'done') return
    const sub = AppState.addEventListener('change', nextState => {
      if (nextState !== 'active') return
      const circuit = activeCircuitRef.current
      if (!circuit) return

      const now = Date.now()
      let p = phaseRef.current
      let r = roundRef.current
      let ei = exerciseIdxRef.current
      let deadline = phaseDeadlineRef.current

      while (deadline <= now && p !== 'done') {
        if (p === 'get-ready') {
          p = 'work'
          deadline += circuit.workTime * 1000
        } else if (p === 'work') {
          if (ei < circuit.exercises.length - 1) {
            ei++
            p = 'exercise-rest'
            deadline += circuit.restTime * 1000
          } else if (r < circuit.rounds) {
            r++; ei = 0
            p = 'round-rest'
            deadline += circuit.roundRest * 1000
          } else {
            p = 'done'
            break
          }
        } else if (p === 'exercise-rest' || p === 'round-rest') {
          p = 'work'
          deadline += circuit.workTime * 1000
        }
      }

      phaseDeadlineRef.current = deadline
      setPhase(p)
      setRound(r)
      setExerciseIdx(ei)
      setTimeLeft(Math.max(0, Math.ceil((deadline - now) / 1000)))
      if (p === 'done') Vibration.vibrate([0, 300, 100, 300, 100, 500])
    })
    return () => sub.remove()
  }, [view, paused, phase])

  // ── Timer tick ───────────────────────────────────────────────────────────
  // Runs 4x a second so beeps land right on each second; side effects stay outside state updaters.
  useInterval(() => {
    if (!activeCircuit || phase === 'done') return
    const c = activeCircuit
    const remaining = Math.max(0, Math.ceil((phaseDeadlineRef.current - Date.now()) / 1000))

    if (remaining > 0) {
      const key = `${phase}-${round}-${exerciseIdx}-${remaining}`
      if (cueRef.current !== key) {
        cueRef.current = key
        if (remaining <= 3) {
          sounds.tick() // 3-2-1 countdown at the end of every phase
          if (phase === 'work') Vibration.vibrate(60)
        }
        if (phase === 'work' && c.workTime >= 20 && remaining === Math.ceil(c.workTime / 2)) {
          sounds.say(t('circuit.voiceHalfway'))
        }
      }
      setTimeLeft(remaining)
      return
    }

    const startWork = (idx: number, lastRound: boolean) => {
      Vibration.vibrate(200)
      sounds.go()
      const name = c.exercises[idx] ?? ''
      sounds.say(lastRound ? t('circuit.voiceLastRound', { name }) : name)
      setPhase('work')
      phaseDeadlineRef.current = Date.now() + c.workTime * 1000
      setTimeLeft(c.workTime)
    }

    if (phase === 'get-ready') { startWork(0, false); return }

    if (phase === 'work') {
      if (exerciseIdx < c.exercises.length - 1) {
        Vibration.vibrate(150)
        sounds.rest()
        if (c.restTime >= 3) sounds.say(t('circuit.voiceRest', { name: c.exercises[exerciseIdx + 1] }))
        setExerciseIdx(ei => ei + 1)
        setPhase('exercise-rest')
        phaseDeadlineRef.current = Date.now() + c.restTime * 1000
        setTimeLeft(c.restTime)
        return
      }
      if (round < c.rounds) {
        Vibration.vibrate(150)
        sounds.rest()
        if (c.roundRest >= 3) sounds.say(t('circuit.voiceRoundRest', { round }))
        setRound(r => r + 1)
        setExerciseIdx(0)
        setPhase('round-rest')
        phaseDeadlineRef.current = Date.now() + c.roundRest * 1000
        setTimeLeft(c.roundRest)
        return
      }
      // All done
      Vibration.vibrate([0, 300, 100, 300, 100, 500])
      sounds.finish()
      sounds.say(t('circuit.voiceDone'))
      setPhase('done')
      setTimeLeft(0)
      return
    }

    if (phase === 'exercise-rest') { startWork(exerciseIdx, false); return }
    if (phase === 'round-rest') { startWork(exerciseIdx, round === c.rounds); return }
  }, view === 'timer' && !paused && phase !== 'done' ? 250 : null)

  // ── Circuit actions ──────────────────────────────────────────────────────
  function openCreate() {
    setEditId(null)
    setFname('My Circuit')
    setFrounds(3); setFwork(40); setFrest(20); setFroundRest(60)
    setFexercises(DEFAULT_EXERCISES)
    setView('create')
  }

  function openEdit(c: Circuit) {
    setEditId(c.id)
    setFname(c.name)
    setFrounds(c.rounds); setFwork(c.workTime); setFrest(c.restTime); setFroundRest(c.roundRest)
    setFexercises([...c.exercises])
    setView('create')
  }

  async function saveCircuit() {
    const exercises = fexercises.map(e => e.trim()).filter(Boolean)
    if (!exercises.length) { Alert.alert(t('circuit.addAtLeastOneExercise')); return }
    const body = { name: fname.trim().replace(/\s+/g, ' ') || 'Circuit', rounds: frounds, workTime: fwork, restTime: frest, roundRest: froundRest, exercises }
    try {
      if (editId) {
        const { data } = await api.put(`/api/circuits/${editId}`, body)
        setCircuits(cs => cs.map(c => c.id === editId ? data as Circuit : c))
      } else {
        const { data } = await api.post('/api/circuits', body)
        setCircuits(cs => [...cs, data as Circuit])
      }
      setView('list')
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.response?.data?.error ?? t('common.error'))
    }
  }

  function deleteCircuit(id: string) {
    Alert.alert(t('circuit.deleteCircuit'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'), style: 'destructive', onPress: async () => {
          await api.delete(`/api/circuits/${id}`).catch(() => {})
          setCircuits(cs => cs.filter(c => c.id !== id))
        },
      },
    ])
  }

  function startCircuit(c: Circuit) {
    setActiveCircuit(c)
    setPhase('get-ready'); setRound(1); setExerciseIdx(0); setTimeLeft(GET_READY_SECONDS); setPaused(false)
    phaseDeadlineRef.current = Date.now() + GET_READY_SECONDS * 1000
    cueRef.current = ''
    sounds.say(t('circuit.voiceGetReady', { name: c.exercises[0] ?? '' }))
    setView('timer')
  }

  function stopTimer() { sounds.stopVoice(); setView('list'); setActiveCircuit(null) }

  // ── Timer view ───────────────────────────────────────────────────────────
  if (view === 'timer' && activeCircuit) {
    const color = phaseColor(phase)
    const urgent = phase === 'work' && timeLeft <= 3
    const currentEx = activeCircuit.exercises[exerciseIdx] ?? ''
    const nextEx = exerciseIdx < activeCircuit.exercises.length - 1
      ? activeCircuit.exercises[exerciseIdx + 1]
      : null

    return (
      <SafeAreaView style={[styles.container, { backgroundColor: '#0a0a0a' }]} edges={['top', 'bottom']}>
        {/* Sound on/off (beeps + voice) */}
        <TouchableOpacity
          style={timerSt.soundBtn}
          onPress={() => sounds.setMuted(!sounds.muted)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t('circuit.sound')}
          accessibilityState={{ checked: !sounds.muted }}
        >
          {sounds.muted ? <VolumeX size={22} color="#666" /> : <Volume2 size={22} color="#aaa" />}
        </TouchableOpacity>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          {/* Round pill */}
          <View style={timerSt.roundPill}>
            <Text style={timerSt.roundTxt}>{t('circuit.round')} {round} {t('circuit.of')} {activeCircuit.rounds}</Text>
          </View>

          {/* Phase label */}
          <Text style={[timerSt.phaseLabel, { color }]}>{phaseLabel(phase, t)}</Text>

          {/* Exercise name */}
          <Text style={timerSt.exerciseTxt} numberOfLines={2}>
            {phase === 'done' ? t('circuit.workoutComplete') : currentEx}
          </Text>

          {/* Countdown */}
          <Text style={[timerSt.countdown, { color: urgent ? '#f97316' : color }]}>
            {phase === 'done' ? '✓' : formatTime(timeLeft)}
          </Text>

          {/* Next up hint */}
          {phase === 'work' && nextEx && (
            <Text style={timerSt.nextTxt}>{t('circuit.next')}: {nextEx}</Text>
          )}
          {phase === 'work' && !nextEx && round < activeCircuit.rounds && (
            <Text style={timerSt.nextTxt}>{t('circuit.next')}: {t('circuit.roundRestLabel')} ({formatTime(activeCircuit.roundRest)})</Text>
          )}
          {(phase === 'exercise-rest') && (
            <Text style={timerSt.nextTxt}>{t('circuit.upNext')}: {currentEx}</Text>
          )}
          {phase === 'round-rest' && (
            <Text style={timerSt.nextTxt}>{t('circuit.upNext')}: {t('circuit.round')} {round} · {activeCircuit.exercises[0]}</Text>
          )}

          {/* Controls */}
          <View style={timerSt.controls}>
            {phase !== 'done' && (
              <TouchableOpacity
                style={[timerSt.btn, paused && { borderColor: '#4ade8055', backgroundColor: '#4ade8012' }]}
                onPress={() => {
                  if (!paused) sounds.stopVoice()
                  setPaused(p => {
                    if (p) phaseDeadlineRef.current = Date.now() + timeLeft * 1000
                    return !p
                  })
                }}
                activeOpacity={0.8}
              >
                {paused ? <Play size={28} color="#4ade80" /> : <Pause size={28} color="#aaa" />}
              </TouchableOpacity>
            )}
            <TouchableOpacity style={[timerSt.btn, { borderColor: '#ef444455' }]} onPress={stopTimer} activeOpacity={0.8}>
              <Square size={22} color="#ef4444" fill="#ef4444" />
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    )
  }

  // ── Create / Edit view ───────────────────────────────────────────────────
  if (view === 'create') {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setView('list')} hitSlop={8}>
            <ChevronLeft size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>{editId ? t('circuit.editCircuit') : t('circuit.newCircuit')}</Text>
          <TouchableOpacity onPress={saveCircuit} hitSlop={8}>
            <Check size={20} color={ACCENT} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.createScroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {/* Name */}
          <View style={styles.formSection}>
            <Text style={styles.sectionLabel}>{t('circuit.nameLabel')}</Text>
            <TextInput
              style={styles.nameInput}
              value={fname}
              onChangeText={setFname}
              maxLength={NAME_MAX}
              placeholder={t('circuit.circuitNamePlaceholder')}
              placeholderTextColor={colors.textMuted}
            />
          </View>

          {/* Settings */}
          <View style={styles.formSection}>
            <Text style={styles.sectionLabel}>{t('circuit.settingsLabel')}</Text>
            <View style={styles.card}>
              {[
                { label: t('circuit.rounds'), value: frounds, set: setFrounds, min: 1, max: 20 },
                { label: t('circuit.workTime'), value: fwork, set: setFwork, min: 5, max: 300, step: 5, suffix: t('circuit.seconds') },
                { label: t('circuit.restBetweenExercises'), value: frest, set: setFrest, min: 0, max: 120, step: 5, suffix: t('circuit.seconds') },
                { label: t('circuit.restBetweenRounds'), value: froundRest, set: setFroundRest, min: 0, max: 300, step: 5, suffix: t('circuit.seconds') },
              ].map((row, i) => (
                <View key={row.label}>
                  {i > 0 && <View style={styles.divider} />}
                  <View style={styles.settingRow}>
                    <Text style={styles.settingLabel}>{row.label}</Text>
                    <Stepper
                      value={row.value} onChange={row.set}
                      min={row.min} max={row.max} step={row.step} suffix={row.suffix}
                      textColor={colors.textPrimary}
                    />
                  </View>
                </View>
              ))}
            </View>
          </View>

          {/* Exercises */}
          <View style={styles.formSection}>
            <Text style={styles.sectionLabel}>{t('circuit.exercises')}</Text>
            <View style={styles.card}>
              {fexercises.map((ex, i) => (
                <View key={i}>
                  {i > 0 && <View style={styles.divider} />}
                  <View style={styles.exRow}>
                    <Text style={styles.exNum}>{i + 1}</Text>
                    <TextInput
                      style={styles.exInput}
                      value={ex}
                      onChangeText={v => setFexercises(prev => prev.map((e, j) => j === i ? v : e))}
                      maxLength={NAME_MAX}
                      placeholder={`Exercise ${i + 1}`}
                      placeholderTextColor={colors.textMuted}
                    />
                    {fexercises.length > 1 && (
                      <TouchableOpacity onPress={() => setFexercises(prev => prev.filter((_, j) => j !== i))} hitSlop={8}>
                        <Trash2 size={15} color={colors.textMuted} />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))}
            </View>
            <TouchableOpacity style={styles.addExRow} onPress={() => setFexercises(prev => [...prev, ''])} activeOpacity={0.7}>
              <Plus size={14} color={ACCENT} />
              <Text style={styles.addExTxt}>{t('circuit.addExercise')}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    )
  }

  // ── List view ────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.replace('/(tabs)/profile')} hitSlop={8}>
          <ChevronLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('circuit.title')}</Text>
        <TouchableOpacity onPress={openCreate} hitSlop={8}>
          <Plus size={22} color={ACCENT} />
        </TouchableOpacity>
      </View>

      {circuits.length === 0 ? (
        <View style={styles.empty}>
          <Timer size={44} color={colors.border} />
          <Text style={styles.emptyTxt}>{t('circuit.noCircuits')}</Text>
          <Text style={styles.emptyHint}>{t('circuit.noCircuitsHint')}</Text>
          <TouchableOpacity style={styles.createBtn} onPress={openCreate} activeOpacity={0.8}>
            <Plus size={16} color={colors.accentText} />
            <Text style={styles.createBtnTxt}>{t('circuit.newCircuit')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.listScroll} showsVerticalScrollIndicator={false}>
          {circuits.map(c => (
            <View key={c.id} style={styles.circuitCard}>
              <View style={styles.circuitTop}>
                <Text style={styles.circuitName}>{c.name}</Text>
                <View style={{ flexDirection: 'row', gap: 14 }}>
                  <TouchableOpacity onPress={() => openEdit(c)} hitSlop={8}>
                    <Edit2 size={15} color={colors.textMuted} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => deleteCircuit(c.id)} hitSlop={8}>
                    <Trash2 size={15} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>
              </View>
              <Text style={styles.circuitMeta}>
                {c.rounds} rounds · {c.workTime}s work / {c.restTime}s rest · {c.exercises.length} exercise{c.exercises.length !== 1 ? 's' : ''}
              </Text>
              <Text style={styles.circuitExercises} numberOfLines={1}>
                {c.exercises.join(' · ')}
              </Text>
              <TouchableOpacity style={styles.startBtn} onPress={() => startCircuit(c)} activeOpacity={0.8}>
                <Play size={14} color={colors.accentText} fill={colors.accentText} />
                <Text style={styles.startBtnTxt}>{t('circuit.start')}</Text>
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  )
}

// ── Timer stylesheet (dark-only) ───────────────────────────────────────────
const timerSt = StyleSheet.create({
  soundBtn: { position: 'absolute', top: 12, right: 20, zIndex: 1, padding: 6 },
  roundPill: {
    backgroundColor: '#1a1a1a', borderRadius: 20, borderWidth: 1, borderColor: '#333',
    paddingHorizontal: 14, paddingVertical: 5, marginBottom: 20,
  },
  roundTxt: { fontSize: 12, color: '#777', fontWeight: '600', letterSpacing: 0.5 },
  phaseLabel: { fontSize: 13, fontWeight: '800', letterSpacing: 3, marginBottom: 16 },
  exerciseTxt: {
    fontSize: 22, fontWeight: '700', color: '#fff', textAlign: 'center',
    paddingHorizontal: 36, marginBottom: 8,
  },
  countdown: { fontSize: 100, fontWeight: '800', lineHeight: 110, textAlign: 'center' },
  nextTxt: { fontSize: 13, color: '#555', marginTop: 12 },
  controls: { flexDirection: 'row', gap: 20, marginTop: 48 },
  btn: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: '#1a1a1a', borderWidth: 1, borderColor: '#333',
    alignItems: 'center', justifyContent: 'center',
  },
})

// ── App stylesheet ─────────────────────────────────────────────────────────
function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    header: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16,
    },
    title: { fontSize: 17, fontWeight: '700', color: c.textPrimary },

    // List
    listScroll: { paddingHorizontal: 20, paddingBottom: 120, gap: 12 },
    circuitCard: {
      backgroundColor: c.surface, borderRadius: 14, borderWidth: 1, borderColor: c.border,
      padding: 16, gap: 6,
    },
    circuitTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    circuitName: { fontSize: 15, fontWeight: '700', color: c.textPrimary },
    circuitMeta: { fontSize: 12, color: c.textSecondary },
    circuitExercises: { fontSize: 12, color: c.textMuted },
    startBtn: {
      flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
      marginTop: 6, backgroundColor: c.accent, borderRadius: 8,
      paddingHorizontal: 16, paddingVertical: 8,
    },
    startBtnTxt: { fontSize: 13, fontWeight: '700', color: c.accentText },

    // Empty
    empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
    emptyTxt: { fontSize: 15, fontWeight: '600', color: c.textMuted },
    emptyHint: { fontSize: 13, color: c.borderMuted },
    createBtn: {
      flexDirection: 'row', alignItems: 'center', gap: 6,
      marginTop: 8, backgroundColor: c.accent, borderRadius: 10,
      paddingHorizontal: 20, paddingVertical: 10,
    },
    createBtnTxt: { fontSize: 14, fontWeight: '700', color: c.accentText },

    // Create form
    createScroll: { paddingHorizontal: 20, paddingBottom: 120, gap: 20 },
    formSection: { gap: 8 },
    sectionLabel: { fontSize: 11, fontWeight: '600', color: c.textSecondary, letterSpacing: 0.5 },
    nameInput: {
      backgroundColor: c.surface, borderRadius: 10, borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: c.textPrimary,
    },
    card: {
      backgroundColor: c.surface, borderRadius: 12, borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 14, overflow: 'hidden',
    },
    divider: { height: 1, backgroundColor: c.elevated },
    settingRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
    settingLabel: { flex: 1, fontSize: 13, color: c.textPrimary },
    exRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
    exNum: { fontSize: 12, fontWeight: '600', color: c.textMuted, width: 18, textAlign: 'center' },
    exInput: { flex: 1, fontSize: 14, color: c.textPrimary, padding: 0 },
    addExRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8 },
    addExTxt: { fontSize: 13, fontWeight: '600', color: ACCENT },
  })
}
