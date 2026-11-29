import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity,
  ScrollView, ActivityIndicator, Alert, Platform,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ChevronLeft, ChevronRight, Target, Download, Trash2, GripVertical, UserX, Scale } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import * as SecureStore from 'expo-secure-store'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import { useAuth } from '@/context/auth'
import { getUnit, saveUnit, WeightUnit } from '@/lib/unit'
import { useTranslation } from 'react-i18next'
import i18n, { saveLanguage, Language } from '@/lib/i18n'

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

type Targets = { proteinGoal: number; stepsGoal: number }

export default function SettingsScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const { t } = useTranslation()
  const [targets, setTargets] = useState<Targets | null>(null)
  const [exercises, setExercises] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [unit, setUnit] = useState<WeightUnit>('kg')
  const [lang, setLang] = useState<Language>(i18n.language as Language)
  const { signOut } = useAuth()

  const load = useCallback(async () => {
    try {
      const [profileRes, workoutsRes, hidden, savedUnit] = await Promise.all([
        api.get('/api/profile'),
        api.get('/api/workouts'),
        getHidden(),
        getUnit(),
      ])
      setUnit(savedUnit)
      setTargets(profileRes.data?.targets ?? null)
      const names = new Set<string>()
      for (const w of workoutsRes.data ?? []) {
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

  async function handleExport() {
    setExporting(true)
    try {
      await api.get('/api/workouts/export')
      Alert.alert(t('settings.exported'), t('settings.exportedMessage'))
    } catch {
      Alert.alert(t('settings.exportData'), t('settings.exportComingSoon'))
    }
    setExporting(false)
  }

  function confirmDeleteAccount() {
    Alert.alert(
      t('settings.deleteAccountTitle'),
      t('settings.deleteAccountMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'), style: 'destructive', onPress: async () => {
            setDeleting(true)
            try {
              await api.delete('/api/profile')
              await signOut()
            } catch {
              Alert.alert(t('common.error'), t('settings.failedToDeleteAccount'))
            }
            setDeleting(false)
          },
        },
      ],
    )
  }

  function removeExercise(name: string) {
    Alert.alert(t('settings.removeExercise'), `"${name}" — ${t('settings.removeExerciseMessage')}`, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.remove'), style: 'destructive', onPress: async () => {
          setExercises(prev => prev.filter(e => e !== name))
          const hidden = await getHidden()
          if (!hidden.includes(name)) await saveHidden([...hidden, name])
        },
      },
    ])
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.replace('/(tabs)/profile')}
            hitSlop={8}
          >
            <ChevronLeft size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{t('settings.title')}</Text>
        </View>

        {loading ? (
          <ActivityIndicator color={colors.textSecondary} style={{ paddingVertical: 24 }} />
        ) : (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>{t('settings.dailyTargets')}</Text>
              <View style={styles.card}>
                <TouchableOpacity style={styles.row} onPress={() => router.push('/(tabs)/edit-targets')} activeOpacity={0.7}>
                  <Target size={16} color="#FBBF24" />
                  <View style={styles.rowContent}>
                    <Text style={styles.rowLabel}>{t('settings.protein')}</Text>
                    <Text style={styles.rowValue}>{targets?.proteinGoal ?? 120}g {t('settings.perDay')}</Text>
                  </View>
                  <ChevronRight size={16} color={colors.textMuted} />
                </TouchableOpacity>
                <View style={styles.divider} />
                <TouchableOpacity style={styles.row} onPress={() => router.push('/(tabs)/edit-targets')} activeOpacity={0.7}>
                  <Target size={16} color="#FBBF24" />
                  <View style={styles.rowContent}>
                    <Text style={styles.rowLabel}>{t('settings.steps')}</Text>
                    <Text style={styles.rowValue}>{(targets?.stepsGoal ?? 10000).toLocaleString()} {t('settings.perDay')}</Text>
                  </View>
                  <ChevronRight size={16} color={colors.textMuted} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>{t('settings.preferences')}</Text>
              <View style={styles.card}>
                <View style={styles.row}>
                  <Scale size={16} color={colors.textSecondary} />
                  <Text style={[styles.rowLabel, { flex: 1 }]}>{t('settings.weightUnit')}</Text>
                  <View style={{ flexDirection: 'row', backgroundColor: colors.elevated, borderRadius: 8, padding: 2 }}>
                    {(['kg', 'lb'] as WeightUnit[]).map(u => (
                      <TouchableOpacity
                        key={u}
                        onPress={async () => { setUnit(u); await saveUnit(u) }}
                        style={{
                          paddingHorizontal: 14, paddingVertical: 6, borderRadius: 6,
                          backgroundColor: unit === u ? colors.accent : 'transparent',
                        }}
                        activeOpacity={0.7}
                      >
                        <Text style={{ fontSize: 13, fontWeight: '600', color: unit === u ? '#fff' : colors.textMuted }}>{u}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
                <View style={styles.divider} />
                <View style={styles.row}>
                  <Text style={[styles.rowLabel, { flex: 1 }]}>{t('settings.language')}</Text>
                  <View style={{ flexDirection: 'row', backgroundColor: colors.elevated, borderRadius: 8, padding: 2 }}>
                    {(['en', 'th', 'zh'] as Language[]).map(l => (
                      <TouchableOpacity
                        key={l}
                        onPress={async () => {
                          setLang(l)
                          await i18n.changeLanguage(l)
                          await saveLanguage(l)
                          api.put('/api/profile', { language: l }).catch(() => {})
                        }}
                        style={{
                          paddingHorizontal: 14, paddingVertical: 6, borderRadius: 6,
                          backgroundColor: lang === l ? colors.accent : 'transparent',
                        }}
                        activeOpacity={0.7}
                      >
                        <Text style={{ fontSize: 13, fontWeight: '600', color: lang === l ? '#fff' : colors.textMuted }}>
                          {l === 'en' ? 'EN' : l === 'th' ? 'TH' : '中'}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>{t('settings.myExercises')}</Text>
              <View style={styles.card}>
                {exercises.length === 0 ? (
                  <View style={styles.emptyRow}>
                    <Text style={styles.emptyTxt}>{t('settings.noExercises')}</Text>
                  </View>
                ) : (
                  exercises.map((ex, idx) => (
                    <View key={ex}>
                      {idx > 0 && <View style={styles.divider} />}
                      <View style={styles.exRow}>
                        <GripVertical size={16} color={colors.border} />
                        <Text style={styles.exName}>{ex}</Text>
                        <TouchableOpacity onPress={() => removeExercise(ex)} hitSlop={8}>
                          <Trash2 size={16} color={colors.textMuted} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))
                )}
              </View>
            </View>

            <View style={styles.section}>
              <View style={styles.card}>
                <TouchableOpacity style={styles.row} onPress={handleExport} activeOpacity={0.7}>
                  <Download size={16} color="#C8893E" />
                  <Text style={[styles.rowLabel, { color: '#C8893E', flex: 1 }]}>{t('settings.exportData')}</Text>
                  {exporting
                    ? <ActivityIndicator size="small" color="#C8893E" />
                    : <ChevronRight size={16} color={colors.textMuted} />
                  }
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.section}>
              <View style={styles.card}>
                <TouchableOpacity style={styles.row} onPress={confirmDeleteAccount} disabled={deleting} activeOpacity={0.7}>
                  <UserX size={16} color="#EF4444" />
                  <Text style={[styles.rowLabel, { color: '#EF4444', flex: 1 }]}>{t('settings.deleteAccount')}</Text>
                  {deleting && <ActivityIndicator size="small" color="#EF4444" />}
                </TouchableOpacity>
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    scroll: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 120, gap: 20 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    headerTitle: { fontSize: 20, fontWeight: '600', color: c.textPrimary },
    section: { gap: 8 },
    sectionLabel: { fontSize: 11, fontWeight: '500', color: c.textSecondary },
    card: {
      backgroundColor: c.surface,
      borderRadius: 12, borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 14, overflow: 'hidden',
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
    rowContent: { flex: 1 },
    rowLabel: { fontSize: 14, fontWeight: '500', color: c.textPrimary },
    rowValue: { fontSize: 12, color: c.textSecondary, marginTop: 1 },
    divider: { height: 1, backgroundColor: c.elevated },
    exRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
    exName: { flex: 1, fontSize: 14, color: c.textPrimary },
    emptyRow: { paddingVertical: 16, alignItems: 'center' },
    emptyTxt: { fontSize: 13, color: c.textMuted },
  })
}
