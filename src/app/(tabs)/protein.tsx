import { useState, useCallback, useEffect, useMemo } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, ActivityIndicator, RefreshControl, Modal,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Plus, Beef, Trash2, Check, ChevronLeft, Settings2 } from 'lucide-react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import ProteinCat from '@/components/ProteinCat'
import AddMealSheet, { MealType } from '@/components/AddMealSheet'

type Entry = {
  id: string
  mealName: string
  grams: number
}

type ProteinData = {
  date: string
  entries: Entry[]
  total: number
}

function getToday() {
  return new Date().toISOString().split('T')[0]
}

function DeleteConfirmModal({ visible, onCancel, onConfirm, colors }: {
  visible: boolean
  onCancel: () => void
  onConfirm: () => void
  colors: ThemeColors
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 }} pointerEvents="box-none">
        <View style={{
          backgroundColor: colors.surface, borderRadius: 20, padding: 24,
          width: '100%', alignItems: 'center', gap: 8,
          borderWidth: 1, borderColor: colors.border,
        }}>
          <View style={{
            width: 52, height: 52, borderRadius: 26,
            backgroundColor: '#431407', alignItems: 'center', justifyContent: 'center', marginBottom: 4,
          }}>
            <Trash2 size={24} color={colors.warning} />
          </View>
          <Text style={{ fontSize: 17, fontWeight: '700', color: colors.textPrimary }}>Delete entry?</Text>
          <Text style={{ fontSize: 14, color: colors.textSecondary, textAlign: 'center', lineHeight: 20, marginBottom: 8 }}>
            This action cannot be undone.
          </Text>
          <TouchableOpacity
            style={{ width: '100%', backgroundColor: '#DC2626', borderRadius: 12, paddingVertical: 14, alignItems: 'center' }}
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


export default function ProteinScreen() {
  const { quick } = useLocalSearchParams<{ quick?: string }>()
  const router = useRouter()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const today = getToday()
  const [data, setData] = useState<ProteinData>({ date: today, entries: [], total: 0 })
  const [goal, setGoal] = useState(120)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; grams: number } | null>(null)
  const [sheetVisible, setSheetVisible] = useState(false)
  const [sheetInitial, setSheetInitial] = useState<{ mealName?: string; protein?: string } | undefined>()

  const load = useCallback(async () => {
    try {
      const [proteinRes, profileRes] = await Promise.all([
        api.get(`/api/protein/${today}`),
        api.get('/api/profile'),
      ])
      setData(proteinRes.data)
      if (profileRes.data.targets?.proteinGoal) setGoal(profileRes.data.targets.proteinGoal)
    } catch {}
  }, [today])

  useEffect(() => {
    setLoading(true)
    load().finally(() => setLoading(false))
  }, [load])

  useEffect(() => {
    if (quick === '1') {
      setSheetInitial({ mealName: 'Quick meal', protein: '30' })
      setSheetVisible(true)
    }
  }, [quick])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await load()
    setRefreshing(false)
  }, [load])

  async function handleAdd(mealName: string, calories: number, protein: number, mealType: MealType) {
    try {
      const tasks: Promise<any>[] = []
      if (protein > 0) {
        tasks.push(
          api.post('/api/protein', { date: today, mealName, grams: protein })
            .then(res => setData(d => ({ ...d, entries: [res.data, ...d.entries], total: d.total + protein })))
        )
      }
      if (calories > 0) {
        tasks.push(api.post('/api/calories', { date: today, mealName, calories, mealType }))
      }
      await Promise.all(tasks)
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.error ?? 'Failed to add meal')
    }
  }

  function handleDelete(id: string, grams: number) {
    setDeleteTarget({ id, grams })
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    const { id, grams } = deleteTarget
    setDeleteTarget(null)
    try {
      await api.delete(`/api/protein/${id}`)
      setData(d => ({ ...d, entries: d.entries.filter(e => e.id !== id), total: Math.max(0, d.total - grams) }))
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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.warning} />}
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')}
            hitSlop={8}
            style={styles.backBtn}
          >
            <ChevronLeft size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>Protein</Text>
        </View>

        {/* Cat hero */}
        <View style={styles.catHero}>
          <ProteinCat size={180} fillProgress={progress} />
          <View style={styles.statsRow}>
            <Text style={styles.totalGrams}>{data.total}g</Text>
            <TouchableOpacity
              onPress={() => router.push('/(tabs)/edit-targets')}
              hitSlop={8}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <Text style={styles.goalGrams}>of {goal}g</Text>
              <Settings2 size={13} color={colors.textMuted} />
            </TouchableOpacity>
            <View style={{ flex: 1 }} />
            <Text style={[styles.pctBadge, { color: pct >= 100 ? colors.accent : colors.warning }]}>
              {pct}%
            </Text>
          </View>
          <View style={styles.barTrack}>
            <View style={[styles.barFill, { width: `${pct}%` as any, backgroundColor: pct >= 100 ? colors.accent : colors.warning }]} />
          </View>
          {pct >= 100 && (
            <View style={styles.goalReached}>
              <Check size={13} color={colors.accent} strokeWidth={3} />
              <Text style={styles.goalReachedTxt}>Goal reached! 💪</Text>
            </View>
          )}
        </View>

        <TouchableOpacity style={[styles.actionBtn, styles.actionBtnPrimary]} onPress={() => { setSheetInitial(undefined); setSheetVisible(true) }} activeOpacity={0.8}>
          <Plus size={16} color={colors.btnPrimaryText} />
          <Text style={[styles.actionTxt, { color: colors.btnPrimaryText }]}>Add meal</Text>
        </TouchableOpacity>

        {loading ? (
          <ActivityIndicator color={colors.warning} style={{ marginTop: 32 }} />
        ) : data.entries.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTxt}>No meals logged today</Text>
            <Text style={styles.emptyHint}>Tap "Add meal" to add your first entry</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {data.entries.map((entry, idx) => (
              <View key={entry.id}>
                {idx > 0 && <View style={styles.divider} />}
                <View style={styles.entryRow}>
                  <View style={styles.entryLeft}>
                    <View style={styles.entryDot} />
                    <Text style={styles.entryName} numberOfLines={1}>{entry.mealName}</Text>
                  </View>
                  <View style={styles.entryRight}>
                    <Text style={styles.entryGrams}>{entry.grams}g</Text>
                    <TouchableOpacity
                      onPress={() => handleDelete(entry.id, entry.grams)}
                      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                      style={{ padding: 4 }}
                      activeOpacity={0.5}
                    >
                      <Trash2 size={16} color={colors.textMuted} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <AddMealSheet
        visible={sheetVisible}
        initial={sheetInitial}
        onClose={() => setSheetVisible(false)}
        onAdd={handleAdd}
        colors={colors}
      />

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
    scroll: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 120, gap: 16 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    backBtn: {},
    title: { fontSize: 24, fontWeight: '700', color: c.textPrimary },
    catHero: { alignItems: 'center', gap: 10, paddingVertical: 4 },
    statsRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, width: '100%', paddingHorizontal: 4 },
    totalGrams: { fontSize: 32, fontWeight: '700', color: c.textPrimary },
    goalGrams: { fontSize: 14, color: c.textMuted },
    pctBadge: { fontSize: 16, fontWeight: '700' },
    barTrack: { height: 7, backgroundColor: c.border, borderRadius: 4, overflow: 'hidden', width: '100%' },
    barFill: { height: 7, borderRadius: 4 },
    goalReached: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    goalReachedTxt: { fontSize: 13, color: c.accent, fontWeight: '600' },
    actionBtn: {
      flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      gap: 6, backgroundColor: c.surface, borderRadius: 10,
      padding: 13, borderWidth: 1, borderColor: c.border,
    },
    actionBtnPrimary: { backgroundColor: c.btnPrimary, borderColor: c.btnPrimary },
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
    entryDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: c.warning },
    entryName: { fontSize: 14, fontWeight: '500', color: c.textPrimary, flex: 1 },
    entryRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    entryGrams: { fontSize: 14, fontWeight: '700', color: c.warning },
  })
}
