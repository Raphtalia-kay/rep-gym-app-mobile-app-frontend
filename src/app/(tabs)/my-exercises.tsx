import { useState, useCallback, useEffect, useMemo } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, RefreshControl, Platform,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ChevronLeft, Dumbbell, Trophy, Trash2 } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import * as SecureStore from 'expo-secure-store'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import i18n, { localeCode } from '@/lib/i18n'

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

type ExercisePR = {
  name: string
  prWeight: number
  prReps: number
  prDate: string
  sessions: number
}

function computePRs(workouts: any[], hidden: string[]): ExercisePR[] {
  const map = new Map<string, { weight: number; reps: number; date: string; sessions: Set<string> }>()

  for (const w of workouts ?? []) {
    for (const s of w.sets ?? []) {
      const name: string = s.exerciseName
      if (!name || hidden.includes(name)) continue
      const weight = parseFloat(s.weight) || 0
      const reps = parseInt(s.reps) || 0

      if (!map.has(name)) {
        map.set(name, { weight, reps, date: w.date ?? '', sessions: new Set([w.date]) })
      } else {
        const cur = map.get(name)!
        cur.sessions.add(w.date)
        if (weight > cur.weight || (weight === cur.weight && reps > cur.reps)) {
          cur.weight = weight
          cur.reps = reps
          cur.date = w.date ?? ''
        }
      }
    }
  }

  return [...map.entries()]
    .map(([name, v]) => ({
      name,
      prWeight: v.weight,
      prReps: v.reps,
      prDate: v.date,
      sessions: v.sessions.size,
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

function formatDate(dateStr: string) {
  if (!dateStr) return ''
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString(localeCode(i18n.language), { month: 'short', day: 'numeric' })
}

export default function MyExercisesScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const { t } = useTranslation()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const [prs, setPRs] = useState<ExercisePR[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async () => {
    try {
      const [res, hidden] = await Promise.all([
        api.get('/api/workouts'),
        getHidden(),
      ])
      setPRs(computePRs(res.data ?? [], hidden))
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

  function removeExercise(name: string) {
    Alert.alert(t('myExercises.removeTitle'), `"${name}" — ${t('myExercises.removeMessage')}`, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.remove'), style: 'destructive', onPress: async () => {
          setPRs(prev => prev.filter(e => e.name !== name))
          const hidden = await getHidden()
          if (!hidden.includes(name)) await saveHidden([...hidden, name])
        },
      },
    ])
  }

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
        <View style={{ width: 22 }} />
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
            {prs.length} {prs.length !== 1 ? t('history.exercises') : t('history.exercise')} {t('myExercises.tracked')}
          </Text>

          {prs.length === 0 ? (
            <View style={styles.empty}>
              <Dumbbell size={40} color={colors.border} />
              <Text style={styles.emptyTxt}>{t('myExercises.noExercises')}</Text>
              <Text style={styles.emptyHint}>{t('myExercises.hint')}</Text>
            </View>
          ) : (
            <View style={styles.list}>
              {prs.map(pr => (
                <View key={pr.name} style={styles.card}>
                  {/* Top row */}
                  <View style={styles.cardTop}>
                    <View style={styles.iconBox}>
                      <Dumbbell size={14} color={colors.accent} />
                    </View>
                    <Text style={styles.exName}>{pr.name}</Text>
                    <TouchableOpacity onPress={() => removeExercise(pr.name)} hitSlop={8}>
                      <Trash2 size={15} color={colors.textMuted} />
                    </TouchableOpacity>
                  </View>

                  {/* PR row */}
                  <View style={styles.prRow}>
                    <View style={styles.prBadge}>
                      <Trophy size={10} color="#C8893E" />
                      <Text style={styles.prBadgeTxt}>PR</Text>
                    </View>
                    <Text style={styles.prValue}>
                      {pr.prWeight > 0 ? `${pr.prWeight} kg` : t('myExercises.bodyweight')} × {pr.prReps} {t('workout.repsLabel')}
                    </Text>
                  </View>

                  {/* Meta row */}
                  <View style={styles.metaRow}>
                    <Text style={styles.metaTxt}>{formatDate(pr.prDate)}</Text>
                    <Text style={styles.metaDot}>·</Text>
                    <Text style={styles.metaTxt}>{pr.sessions} {pr.sessions !== 1 ? t('myExercises.sessions') : t('myExercises.session')}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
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
  })
}
