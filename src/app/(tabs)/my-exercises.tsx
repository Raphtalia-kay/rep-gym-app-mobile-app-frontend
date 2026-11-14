import { useState, useCallback, useEffect, useMemo } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, RefreshControl, Platform,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ChevronLeft, Dumbbell, Trash2 } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import * as SecureStore from 'expo-secure-store'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'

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

export default function MyExercisesScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const [exercises, setExercises] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async () => {
    try {
      const [res, hidden] = await Promise.all([
        api.get('/api/workouts'),
        getHidden(),
      ])
      const names = new Set<string>()
      for (const w of res.data ?? []) {
        for (const s of w.sets ?? []) {
          if (s.exerciseName) names.add(s.exerciseName)
        }
      }
      setExercises([...names].filter(n => !hidden.includes(n)))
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
    Alert.alert('Remove exercise', `Remove "${name}" from your list?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove', style: 'destructive', onPress: async () => {
          setExercises(prev => prev.filter(e => e !== name))
          const hidden = await getHidden()
          if (!hidden.includes(name)) await saveHidden([...hidden, name])
        },
      },
    ])
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/profile')}
          hitSlop={8}
        >
          <ChevronLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>My Exercises</Text>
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
          <Text style={styles.subtitle}>{exercises.length} exercise{exercises.length !== 1 ? 's' : ''} logged</Text>

          {exercises.length === 0 ? (
            <View style={styles.empty}>
              <Dumbbell size={40} color={colors.border} />
              <Text style={styles.emptyTxt}>No exercises yet</Text>
              <Text style={styles.emptyHint}>Add workouts to build your exercise list</Text>
            </View>
          ) : (
            <View style={styles.card}>
              {exercises.map((ex, idx) => (
                <View key={ex}>
                  {idx > 0 && <View style={styles.divider} />}
                  <View style={styles.row}>
                    <View style={styles.rowIcon}>
                      <Dumbbell size={14} color={colors.accent} />
                    </View>
                    <Text style={styles.exName}>{ex}</Text>
                    <TouchableOpacity onPress={() => removeExercise(ex)} hitSlop={8}>
                      <Trash2 size={16} color={colors.textMuted} />
                    </TouchableOpacity>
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
      paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12,
    },
    title: { fontSize: 18, fontWeight: '700', color: c.textPrimary },
    scroll: { paddingHorizontal: 20, paddingBottom: 120, gap: 12 },
    subtitle: { fontSize: 12, color: c.textMuted, fontWeight: '500' },
    empty: { alignItems: 'center', paddingTop: 60, gap: 10 },
    emptyTxt: { fontSize: 15, fontWeight: '600', color: c.textMuted },
    emptyHint: { fontSize: 13, color: c.borderMuted, textAlign: 'center' },
    card: {
      backgroundColor: c.surface, borderRadius: 14,
      borderWidth: 1, borderColor: c.border, overflow: 'hidden',
    },
    divider: { height: 1, backgroundColor: c.border },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 14 },
    rowIcon: {
      width: 30, height: 30, borderRadius: 8,
      backgroundColor: c.accent + '22', alignItems: 'center', justifyContent: 'center',
    },
    exName: { flex: 1, fontSize: 14, fontWeight: '500', color: c.textPrimary },
  })
}
