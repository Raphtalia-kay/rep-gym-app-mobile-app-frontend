import { useState, useCallback, useEffect } from 'react'
import { useFocusEffect } from 'expo-router'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, RefreshControl, Modal, Pressable, Platform,
} from 'react-native'
import PawLoader from '@/components/PawLoader'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  Flame, ChevronRight, Sun, LogOut,
  Target, Dumbbell, Settings2, Check, Pencil, Clock, User, LayoutList, Scale, Timer, TrendingUp,
} from 'lucide-react-native'
import { useRouter } from 'expo-router'
import * as SecureStore from 'expo-secure-store'
import { useAuth } from '@/context/auth'
import { useDailyTargets } from '@/context/daily-targets'
import { useTranslation } from 'react-i18next'
import i18n, { localeCode } from '@/lib/i18n'
import { useTheme, ThemeColors, darkColors, lightColors } from '@/context/theme'
import TabHeader from '@/components/TabHeader'
import { api } from '@/lib/api'
import { getUnit, toDisplay, type WeightUnit } from '@/lib/unit'
import CatAvatar, { VARIANT_COUNT } from '@/components/CatAvatar'
import Animated, {
  useSharedValue, useAnimatedStyle, withTiming, Easing,
} from 'react-native-reanimated'

/** 1 → "1", 7500 → "7.5k", 10000 → "10k" */
function formatSteps(n: number): string {
  if (n < 1000) return String(n)
  return `${parseFloat((n / 1000).toFixed(1))}k`
}

type ProfileData = {
  name?: string
  weight?: number
  height?: number
  age?: number
  gender?: string
}

type Workout = {
  date: string
}

function computeStreak(workouts: Workout[]): { current: number; best: number } {
  if (!workouts.length) return { current: 0, best: 0 }
  const dates = [...new Set(workouts.map(w => w.date))].sort((a, b) => b.localeCompare(a))
  let current = 0
  let best = 0
  let streak = 1
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' })
  const yesterday = new Date(Date.now() - 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' })

  if (dates[0] !== today && dates[0] !== yesterday) {
    current = 0
  } else {
    current = 1
    for (let i = 1; i < dates.length; i++) {
      const prev = new Date(dates[i - 1] + 'T00:00:00')
      const curr = new Date(dates[i] + 'T00:00:00')
      if ((prev.getTime() - curr.getTime()) / 86400000 === 1) {
        current++
      } else break
    }
  }

  streak = 1
  best = 1
  for (let i = 1; i < dates.length; i++) {
    const prev = new Date(dates[i - 1] + 'T00:00:00')
    const curr = new Date(dates[i] + 'T00:00:00')
    if ((prev.getTime() - curr.getTime()) / 86400000 === 1) {
      streak++
      if (streak > best) best = streak
    } else {
      streak = 1
    }
  }

  return { current, best }
}

export default function ProfileScreen() {
  const router = useRouter()
  const { user, signOut } = useAuth()
  const { targets, hasSavedTargets, refreshTargets } = useDailyTargets()
  const { colors, isDark, toggleTheme } = useTheme()
  const styles = isDark ? darkStyles : lightStyles
  const { t } = useTranslation()
  const [profile, setProfile] = useState<ProfileData>({})
  const [unit, setUnit] = useState<WeightUnit>('kg')
  const [streak, setStreak] = useState({ current: 0, best: 0 })
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [joinLabel, setJoinLabel] = useState('')
  const [avatarVariant, setAvatarVariant] = useState<number | undefined>(undefined)
  const [pickerVisible, setPickerVisible] = useState(false)
  const [pendingVariant, setPendingVariant] = useState<number | undefined>(undefined)
  const sheetY = useSharedValue(400)
  const backdropOpacity = useSharedValue(0)

  const avatarKey = `avatar_variant_${user?.id ?? 'guest'}`

  useEffect(() => {
    async function loadVariant() {
      try {
        const saved = Platform.OS === 'web'
          ? localStorage.getItem(avatarKey)
          : await SecureStore.getItemAsync(avatarKey)
        if (saved !== null && saved !== undefined) setAvatarVariant(Number(saved))
      } catch (e) { console.error(e) }
    }
    loadVariant()
  }, [avatarKey])

  function openPicker() {
    setPendingVariant(avatarVariant)
    sheetY.value = 400
    backdropOpacity.value = 0
    setPickerVisible(true)
    sheetY.value = withTiming(0, { duration: 280, easing: Easing.out(Easing.cubic) })
    backdropOpacity.value = withTiming(1, { duration: 240, easing: Easing.out(Easing.quad) })
  }

  function closePicker() {
    sheetY.value = withTiming(400, { duration: 240, easing: Easing.in(Easing.cubic) })
    backdropOpacity.value = withTiming(0, { duration: 200, easing: Easing.in(Easing.quad) })
    setTimeout(() => setPickerVisible(false), 240)
  }

  async function confirmVariant() {
    if (pendingVariant !== undefined) {
      setAvatarVariant(pendingVariant)
      try {
        if (Platform.OS === 'web') {
          localStorage.setItem(avatarKey, String(pendingVariant))
        } else {
          await SecureStore.setItemAsync(avatarKey, String(pendingVariant))
        }
      } catch (e) { console.error(e) }
    }
    closePicker()
  }

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetY.value }],
  }))

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }))

  const load = useCallback(async () => {
    try {
      const [profileRes, workoutsRes] = await Promise.all([
        api.get('/api/profile'),
        api.get('/api/workouts'),
      ])
      const d = profileRes.data ?? {}
      setProfile({
        name: d.name,
        weight: d.profile?.weight,
        height: d.profile?.height,
        age: d.profile?.age,
        gender: d.profile?.gender,
      })
      setStreak(computeStreak(workoutsRes.data ?? []))
    } catch (e) { console.error(e) }
  }, [])

  useFocusEffect(useCallback(() => {
    setLoading(true)
    void getUnit().then(setUnit)
    load().finally(() => setLoading(false))
  }, [load]))

  useEffect(() => {
    const ts = (user as any)?.createdAt
    if (ts) {
      const d = new Date(ts)
      setJoinLabel(`${t('profile.joined')} ${d.toLocaleDateString(localeCode(i18n.language), { month: 'short', year: 'numeric' })}`)
    }
  }, [user])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await Promise.all([load(), refreshTargets()])
    setRefreshing(false)
  }, [load, refreshTargets])

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <TabHeader
        title={t('profile.title')}
        subtitle={t('profile.yourStatsGoals')}
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.textSecondary} />}
      >

        <View style={styles.profileHeader}>
          <TouchableOpacity onPress={openPicker} activeOpacity={0.8} style={{ position: 'relative' }}>
            <CatAvatar seed={user?.id ?? user?.name ?? ''} size={72} variantIndex={avatarVariant} />
            <View style={styles.editBadge}>
              <Pencil size={10} color="#fff" strokeWidth={2.5} />
            </View>
          </TouchableOpacity>
          <Text style={styles.name}>{profile.name ?? user?.name ?? '—'}</Text>
          {!!user?.email && <Text style={styles.emailTxt} numberOfLines={1}>{user.email}</Text>}
          {!!joinLabel && <Text style={styles.joinedTxt}>{joinLabel}</Text>}
        </View>

        {/* Avatar picker modal */}
        <Modal
          visible={pickerVisible}
          transparent
          animationType="none"
          onRequestClose={closePicker}
          statusBarTranslucent
        >
          <Animated.View style={[{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' }, backdropStyle]}>
            <Pressable style={{ flex: 1 }} onPress={closePicker} />
            <Animated.View style={[pickerSheet.sheet, sheetStyle]}>
              <View style={pickerSheet.handle} />
              <Text style={pickerSheet.title}>{t('profile.chooseYourAvatar')}</Text>
              <View style={pickerSheet.grid}>
                {Array.from({ length: VARIANT_COUNT }).map((_, i) => {
                  const selected = pendingVariant !== undefined ? pendingVariant === i : false
                  return (
                    <TouchableOpacity
                      key={i}
                      onPress={() => setPendingVariant(i)}
                      activeOpacity={0.75}
                      style={[pickerSheet.cell, selected && pickerSheet.cellSelected]}
                    >
                      <CatAvatar seed="" variantIndex={i} size={68} />
                      {selected && (
                        <View style={pickerSheet.checkBadge}>
                          <Check size={10} color="#000" strokeWidth={3} />
                        </View>
                      )}
                    </TouchableOpacity>
                  )
                })}
              </View>
              <TouchableOpacity style={pickerSheet.doneBtn} onPress={confirmVariant} activeOpacity={0.9}>
                <Text style={pickerSheet.doneTxt}>{t('common.done')}</Text>
              </TouchableOpacity>
            </Animated.View>
          </Animated.View>
        </Modal>

        {loading ? (
          <PawLoader color={colors.accent} style={{ paddingVertical: 24 }} />
        ) : (
          <>
            <View style={styles.streakCard}>
                <View style={styles.streakLeft}>
                  <Flame size={16} color="#C8893E" />
                  <Text style={styles.streakTxt}>{streak.current} {t('profile.dayStreak')}</Text>
                </View>
                <Text style={styles.streakBest}>{t('profile.best')} {streak.best}</Text>
              </View>

            {/* Body info — always shown */}
            <View style={styles.section}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={styles.sectionLabel}>{t('profile.bodyInfo')}</Text>
                <TouchableOpacity onPress={() => router.navigate('/(tabs)/edit-profile')} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Pencil size={11} color={colors.accent} />
                  <Text style={{ fontSize: 11, color: colors.accent, fontWeight: '500' }}>{t('common.edit')}</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity activeOpacity={0.8} onPress={() => router.navigate('/(tabs)/edit-profile')}>
                <View style={styles.infoCard}>
                  {(profile.weight || profile.height || profile.age || profile.gender) ? (
                    [
                      { label: t('profile.weightLabel'), value: profile.weight ? `${toDisplay(profile.weight, unit)} ${unit}` : null },
                      { label: t('profile.heightLabel'), value: profile.height ? `${profile.height} cm` : null },
                      { label: t('profile.ageLabel'), value: profile.age ? `${profile.age}` : null },
                      { label: t('profile.genderLabel'), value: profile.gender ?? null },
                    ].filter(r => r.value).map((row, idx, arr) => (
                      <View key={row.label}>
                        <View style={styles.infoRow}>
                          <Text style={styles.infoLabel}>{row.label}</Text>
                          <Text style={styles.infoValue}>{row.value}</Text>
                        </View>
                        {idx < arr.length - 1 && <View style={styles.innerDivider} />}
                      </View>
                    ))
                  ) : (
                    <View style={styles.infoRow}>
                      <Text style={styles.infoLabel}>{t('profile.addBodyInfo')}</Text>
                      <ChevronRight size={14} color={colors.textMuted} style={{ marginLeft: 'auto' as any }} />
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            </View>

            {/* Settings */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>{t('profile.settings')}</Text>
              <View style={styles.infoCard}>
                <TouchableOpacity style={styles.settingsRow} activeOpacity={0.7} onPress={() => router.navigate('/(tabs)/edit-targets')}>
                  <Target size={16} color="#C8893E" />
                  <Text style={[styles.settingsRowTxt, { color: '#C8893E' }]}>{t('profile.dailyTargets')}</Text>
                  <View style={styles.spacer} />
                  {hasSavedTargets && (
                    <Text style={styles.settingsMeta}>
                      {targets.proteinGoal}g · {formatSteps(targets.stepsGoal)} steps
                    </Text>
                  )}
                  <ChevronRight size={16} color={colors.textMuted} />
                </TouchableOpacity>
                <View style={styles.innerDivider} />
                <TouchableOpacity style={styles.settingsRow} activeOpacity={0.7} onPress={() => router.navigate('/(tabs)/my-exercises')}>
                  <Dumbbell size={16} color="#C8893E" />
                  <Text style={[styles.settingsRowTxt, { color: '#C8893E' }]}>{t('profile.myExercises')}</Text>
                  <View style={styles.spacer} />
                  <ChevronRight size={16} color={colors.textMuted} />
                </TouchableOpacity>
                <View style={styles.innerDivider} />
                <TouchableOpacity style={styles.settingsRow} activeOpacity={0.7} onPress={() => router.navigate('/(tabs)/splits')}>
                  <LayoutList size={16} color="#C8893E" />
                  <Text style={[styles.settingsRowTxt, { color: '#C8893E' }]}>{t('profile.splits')}</Text>
                  <View style={styles.spacer} />
                  <ChevronRight size={16} color={colors.textMuted} />
                </TouchableOpacity>
                <View style={styles.innerDivider} />
                <TouchableOpacity style={styles.settingsRow} activeOpacity={0.7} onPress={() => router.navigate('/(tabs)/weight')}>
                  <Scale size={16} color="#C8893E" />
                  <Text style={[styles.settingsRowTxt, { color: '#C8893E' }]}>{t('profile.bodyWeight')}</Text>
                  <View style={styles.spacer} />
                  <ChevronRight size={16} color={colors.textMuted} />
                </TouchableOpacity>
                <View style={styles.innerDivider} />
                <TouchableOpacity style={styles.settingsRow} activeOpacity={0.7} onPress={() => router.navigate('/(tabs)/progress')}>
                  <TrendingUp size={16} color="#C8893E" />
                  <Text style={[styles.settingsRowTxt, { color: '#C8893E' }]}>{t('profile.analytics')}</Text>
                  <View style={styles.spacer} />
                  <ChevronRight size={16} color={colors.textMuted} />
                </TouchableOpacity>
                <View style={styles.innerDivider} />
                <TouchableOpacity style={styles.settingsRow} activeOpacity={0.7} onPress={() => router.navigate('/(tabs)/history')}>
                  <Clock size={16} color="#5B8DC8" />
                  <Text style={[styles.settingsRowTxt, { color: '#5B8DC8' }]}>{t('profile.workoutHistory')}</Text>
                  <View style={styles.spacer} />
                  <ChevronRight size={16} color={colors.textMuted} />
                </TouchableOpacity>
                <View style={styles.innerDivider} />
                <TouchableOpacity style={styles.settingsRow} activeOpacity={0.7} onPress={() => router.navigate('/(tabs)/circuit')}>
                  <Timer size={16} color="#5B8DC8" />
                  <Text style={[styles.settingsRowTxt, { color: '#5B8DC8' }]}>{t('profile.circuitTimer')}</Text>
                  <View style={styles.spacer} />
                  <ChevronRight size={16} color={colors.textMuted} />
                </TouchableOpacity>
                <View style={styles.innerDivider} />
                <TouchableOpacity style={styles.settingsRow} activeOpacity={0.7} onPress={() => router.navigate('/(tabs)/settings')}>
                  <Settings2 size={16} color="#5B8DC8" />
                  <Text style={[styles.settingsRowTxt, { color: '#5B8DC8' }]}>{t('profile.settings')}</Text>
                  <View style={styles.spacer} />
                  <ChevronRight size={16} color={colors.textMuted} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Light mode toggle — functional */}
            <TouchableOpacity style={styles.modeCard} onPress={toggleTheme} activeOpacity={0.8}>
              <Sun size={16} color={colors.textSecondary} />
              <Text style={styles.modeTxt}>{t('profile.lightMode')}</Text>
              <View style={styles.spacer} />
              <View style={[styles.toggleTrack, !isDark && styles.toggleTrackOn]}>
                <View style={[styles.toggleThumb, !isDark && styles.toggleThumbOn]} />
              </View>
            </TouchableOpacity>

            <TouchableOpacity style={styles.logoutBtn} onPress={signOut} activeOpacity={0.8}>
              <LogOut size={16} color={colors.error} />
              <Text style={styles.logoutTxt}>{t('profile.logOut')}</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    scroll: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 120, gap: 14 },
    title: { fontSize: 28, fontWeight: '700', color: c.textPrimary },
    profileHeader: { alignItems: 'center', gap: 6, paddingVertical: 4 },
    editBadge: {
      position: 'absolute', bottom: 0, right: 0,
      width: 22, height: 22, borderRadius: 11,
      backgroundColor: '#C8893E',
      alignItems: 'center', justifyContent: 'center',
      borderWidth: 2, borderColor: c.bg,
    },
    name: { fontSize: 20, fontWeight: '700', color: c.textPrimary },
    emailTxt: { fontSize: 13, color: c.textSecondary },
    joinedTxt: { fontSize: 12, color: c.textSecondary },
    streakCard: {
      flexDirection: 'row', alignItems: 'center',
      backgroundColor: c.surface,
      borderRadius: 12, borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 14, paddingVertical: 11,
    },
    streakLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    streakTxt: { fontSize: 13, fontWeight: '600', color: c.textPrimary },
    streakBest: { marginLeft: 'auto' as any, fontSize: 11, color: c.textSecondary },
    section: { gap: 8 },
    sectionLabel: { fontSize: 11, fontWeight: '500', color: c.textSecondary },
    infoCard: {
      backgroundColor: c.surface,
      borderRadius: 12, borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 14, overflow: 'hidden',
    },
    infoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11 },
    infoLabel: { fontSize: 14, color: c.textSecondary },
    infoValue: { marginLeft: 'auto' as any, fontSize: 14, fontWeight: '500', color: c.textPrimary },
    innerDivider: { height: 1, backgroundColor: c.elevated },
    settingsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
    settingsRowTxt: { fontSize: 14, fontWeight: '500' },
    settingsMeta: { fontSize: 12, color: c.textMuted, marginRight: 4 },
    spacer: { flex: 1 },
    modeCard: {
      flexDirection: 'row', alignItems: 'center', gap: 8,
      backgroundColor: c.surface,
      borderRadius: 12, borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 14, paddingVertical: 12,
    },
    modeTxt: { fontSize: 14, color: c.textPrimary },
    toggleTrack: {
      width: 40, height: 22, borderRadius: 11,
      backgroundColor: c.border,
      justifyContent: 'center',
      paddingHorizontal: 2,
    },
    toggleTrackOn: { backgroundColor: c.accent },
    toggleThumb: {
      width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff',
      alignSelf: 'flex-start',
    },
    toggleThumbOn: { alignSelf: 'flex-end' },
    logoutBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
      borderWidth: 1, borderColor: c.border,
      borderRadius: 12, height: 40,
    },
    logoutTxt: { fontSize: 13, fontWeight: '500', color: c.error },
  })
}

const darkStyles = makeStyles(darkColors)
const lightStyles = makeStyles(lightColors)

const pickerSheet = StyleSheet.create({
  sheet: {
    backgroundColor: '#1C1C1E',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingBottom: 48,
    paddingTop: 12,
    alignItems: 'center',
  },
  handle: {
    width: 36, height: 4, borderRadius: 2,
    backgroundColor: '#3A3A3C', marginBottom: 20,
  },
  title: {
    fontSize: 17, fontWeight: '600', color: '#FFFFFF',
    marginBottom: 24,
  },
  grid: {
    flexDirection: 'row', flexWrap: 'wrap',
    justifyContent: 'center', gap: 16,
    marginBottom: 28,
  },
  cell: {
    borderRadius: 40, overflow: 'hidden',
    borderWidth: 3, borderColor: 'transparent',
    position: 'relative',
  },
  cellSelected: {
    borderColor: '#C8893E',
  },
  checkBadge: {
    position: 'absolute', bottom: 2, right: 2,
    width: 20, height: 20, borderRadius: 10,
    backgroundColor: '#C8893E',
    alignItems: 'center', justifyContent: 'center',
  },
  doneBtn: {
    width: '100%', backgroundColor: '#FFFFFF',
    borderRadius: 14, paddingVertical: 15, alignItems: 'center',
  },
  doneTxt: { fontSize: 16, fontWeight: '600', color: '#000000' },
})
