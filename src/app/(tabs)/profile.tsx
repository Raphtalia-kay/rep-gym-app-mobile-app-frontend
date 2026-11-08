import { useState, useCallback, useEffect, useMemo } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, ActivityIndicator, RefreshControl,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  Flame, ChevronRight, Moon, LogOut, Trash2,
  Target, Dumbbell, Download,
} from 'lucide-react-native'
import { useRouter, useFocusEffect } from 'expo-router'
import { useAuth } from '@/context/auth'
import { useTheme, ThemeColors } from '@/context/theme'
import { api } from '@/lib/api'

type ProfileData = {
  targets?: { proteinGoal: number; stepsGoal: number }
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
  const today = new Date().toISOString().split('T')[0]
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0]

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
  const { colors, isDark, toggleTheme } = useTheme()
  const [, setFocusTick] = useState(0)
  useFocusEffect(useCallback(() => { setFocusTick(n => n + 1) }, []))
  const styles = useMemo(() => makeStyles(colors), [colors])
  const [profile, setProfile] = useState<ProfileData>({})
  const [streak, setStreak] = useState({ current: 0, best: 0 })
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [joinLabel, setJoinLabel] = useState('')

  const initials = user?.name
    ? user.name.split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()
    : '?'

  const load = useCallback(async () => {
    try {
      const [profileRes, workoutsRes] = await Promise.all([
        api.get('/api/profile'),
        api.get('/api/workouts'),
      ])
      setProfile(profileRes.data ?? {})
      setStreak(computeStreak(workoutsRes.data ?? []))
    } catch {}
  }, [])

  useEffect(() => {
    setLoading(true)
    load().finally(() => setLoading(false))
  }, [load])

  useEffect(() => {
    const ts = (user as any)?.createdAt
    if (ts) {
      const d = new Date(ts)
      setJoinLabel(`Joined ${d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`)
    }
  }, [user])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await load()
    setRefreshing(false)
  }, [load])

  function confirmDelete() {
    Alert.alert(
      'Delete account',
      'This will permanently delete your account and all data. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive',
          onPress: async () => {
            try {
              await api.delete('/api/auth/delete-user')
            } catch {}
            await signOut()
          },
        },
      ]
    )
  }

  const targets = profile.targets

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.textSecondary} />}
      >
        <Text style={styles.title}>Profile</Text>

        <View style={styles.profileHeader}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <Text style={styles.name}>{user?.name ?? '—'}</Text>
          {!!joinLabel && <Text style={styles.joinedTxt}>{joinLabel}</Text>}
        </View>

        {loading ? (
          <ActivityIndicator color={colors.textSecondary} style={{ paddingVertical: 24 }} />
        ) : (
          <>
            {streak.current > 0 && (
              <View style={styles.streakCard}>
                <View style={styles.streakLeft}>
                  <Flame size={16} color="#F97316" />
                  <Text style={styles.streakTxt}>{streak.current} day streak</Text>
                </View>
                <Text style={styles.streakBest}>Best: {streak.best}</Text>
              </View>
            )}

            {/* Body info — always shown */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Body info</Text>
              <TouchableOpacity activeOpacity={0.8} onPress={() => router.push('/(tabs)/edit-profile')}>
                <View style={styles.infoCard}>
                  {(profile.weight || profile.height || profile.age || profile.gender) ? (
                    [
                      { label: 'Weight', value: profile.weight ? `${profile.weight} kg` : null },
                      { label: 'Height', value: profile.height ? `${profile.height} cm` : null },
                      { label: 'Age', value: profile.age ? `${profile.age}` : null },
                      { label: 'Gender', value: profile.gender ?? null },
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
                      <Text style={styles.infoLabel}>Add your body info</Text>
                      <ChevronRight size={14} color={colors.textMuted} style={{ marginLeft: 'auto' as any }} />
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            </View>

            {/* Settings */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Settings</Text>
              <View style={styles.infoCard}>
                <TouchableOpacity style={styles.settingsRow} activeOpacity={0.7} onPress={() => router.push('/(tabs)/edit-targets')}>
                  <Target size={16} color="#FBBF24" />
                  <Text style={[styles.settingsRowTxt, { color: '#FBBF24' }]}>Daily targets</Text>
                  <View style={styles.spacer} />
                  {targets && (
                    <Text style={styles.settingsMeta}>
                      {targets.proteinGoal}g · {(targets.stepsGoal / 1000).toFixed(0)}k steps
                    </Text>
                  )}
                  <ChevronRight size={16} color={colors.textMuted} />
                </TouchableOpacity>
                <View style={styles.innerDivider} />
                <TouchableOpacity style={styles.settingsRow} activeOpacity={0.7} onPress={() => router.push('/(tabs)/settings')}>
                  <Dumbbell size={16} color="#FBBF24" />
                  <Text style={[styles.settingsRowTxt, { color: '#FBBF24' }]}>My exercises</Text>
                  <View style={styles.spacer} />
                  <ChevronRight size={16} color={colors.textMuted} />
                </TouchableOpacity>
                <View style={styles.innerDivider} />
                <TouchableOpacity style={styles.settingsRow} activeOpacity={0.7} onPress={() => router.push('/(tabs)/settings')}>
                  <Download size={16} color="#F97316" />
                  <Text style={[styles.settingsRowTxt, { color: '#F97316' }]}>Export data</Text>
                  <View style={styles.spacer} />
                  <ChevronRight size={16} color={colors.textMuted} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Dark mode toggle — functional */}
            <TouchableOpacity style={styles.modeCard} onPress={toggleTheme} activeOpacity={0.8}>
              <Moon size={16} color={colors.textSecondary} />
              <Text style={styles.modeTxt}>Dark mode</Text>
              <View style={styles.spacer} />
              <View style={[styles.toggleTrack, isDark && styles.toggleTrackOn]}>
                <View style={[styles.toggleThumb, isDark && styles.toggleThumbOn]} />
              </View>
            </TouchableOpacity>

            <TouchableOpacity style={styles.logoutBtn} onPress={signOut} activeOpacity={0.8}>
              <LogOut size={16} color={colors.error} />
              <Text style={styles.logoutTxt}>Log out</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.deleteBtn} onPress={confirmDelete} activeOpacity={0.8}>
              <Trash2 size={16} color={colors.error} />
              <Text style={styles.logoutTxt}>Delete Account</Text>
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
    avatar: {
      width: 64, height: 64, borderRadius: 32,
      backgroundColor: c.accent,
      alignItems: 'center', justifyContent: 'center',
    },
    avatarText: { fontSize: 22, fontWeight: '700', color: c.accentText },
    name: { fontSize: 20, fontWeight: '700', color: c.textPrimary },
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
    deleteBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
      borderWidth: 1, borderColor: c.border,
      borderRadius: 12, height: 40,
    },
    logoutTxt: { fontSize: 13, fontWeight: '500', color: c.error },
  })
}
