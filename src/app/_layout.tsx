import { useEffect, useRef, useState } from 'react'
import { AppState, AppStateStatus, Platform } from 'react-native'
import { Stack, useRouter, useSegments } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import * as SecureStore from 'expo-secure-store'
import { AuthProvider, useAuth } from '@/context/auth'
import { ThemeProvider } from '@/context/theme'
import { requestNotificationPermissions, scheduleDailyNotifications, registerPushToken } from '@/lib/notifications'
import { api } from '@/lib/api'
import '@/lib/i18n'
import { loadSavedLanguage } from '@/lib/i18n'
import { setupThaiLineHeight } from '@/lib/thaiLineHeight'

setupThaiLineHeight()

SplashScreen.preventAutoHideAsync()

async function getOnboardingSeen(): Promise<boolean> {
  try {
    const val = Platform.OS === 'web'
      ? localStorage.getItem('onboarding_seen')
      : await SecureStore.getItemAsync('onboarding_seen')
    return !!val
  } catch {
    return false
  }
}

function AuthGuard() {
  const { user, isLoading } = useAuth()
  const segments = useSegments()
  const router = useRouter()
  const [onboardingChecked, setOnboardingChecked] = useState(false)
  const [onboardingSeen, setOnboardingSeen] = useState(false)
  const appState = useRef(AppState.currentState)

  async function fetchAndSchedule() {
    if (!user) return
    try {
      const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' })
      const [summaryRes, profileRes] = await Promise.all([
        api.get(`/api/summary/${today}`),
        api.get('/api/profile'),
      ])
      await scheduleDailyNotifications({
        proteinTotal: summaryRes.data.proteinTotal ?? 0,
        proteinGoal: profileRes.data.targets?.proteinGoal ?? 120,
        steps: summaryRes.data.steps?.count ?? 0,
        stepsGoal: profileRes.data.targets?.stepsGoal ?? 10000,
        workoutLogged: (summaryRes.data.workouts?.length ?? 0) > 0,
      })
    } catch (e) { console.error(e) }
  }

  useEffect(() => {
    loadSavedLanguage()
    getOnboardingSeen().then(seen => {
      setOnboardingSeen(seen)
      setOnboardingChecked(true)
    })
  }, [])

  // Schedule notifications + register push token once user is authenticated
  useEffect(() => {
    if (!user || isLoading) return
    requestNotificationPermissions().then(granted => {
      if (granted) {
        fetchAndSchedule()
        registerPushToken()
      }
    })
  }, [user, isLoading])

  // Re-schedule when app comes back to foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next: AppStateStatus) => {
      if (appState.current?.match(/inactive|background/) && next === 'active') {
        fetchAndSchedule()
      }
      appState.current = next
    })
    return () => sub.remove()
  }, [user])

  useEffect(() => {
    if (isLoading || !onboardingChecked) return

    SplashScreen.hideAsync()

    const inAuthGroup = segments[0] === '(auth)'
    const inProfileSetup = segments[1] === 'profile-setup'
    const inVerifyEmail = segments[1] === 'verify-email'
    const inResetPassword = segments[1] === 'reset-password'
    const inNewPassword = segments[1] === 'new-password'

    if (!user && !inAuthGroup) {
      router.replace(onboardingSeen ? '/(auth)/sign-in' : '/(auth)/splash')
    } else if (user && user.emailVerified === false && !inVerifyEmail) {
      router.replace(`/(auth)/verify-email?email=${encodeURIComponent(user.email)}`)
    } else if (user && inAuthGroup && !inProfileSetup && !inVerifyEmail && !inResetPassword && !inNewPassword) {
      router.replace('/(tabs)/(home)')
    }
  }, [user, isLoading, segments, onboardingChecked, onboardingSeen])

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
    </Stack>
  )
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AuthGuard />
      </AuthProvider>
    </ThemeProvider>
  )
}
