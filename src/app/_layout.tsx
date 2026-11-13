import { useEffect, useState } from 'react'
import { Platform } from 'react-native'
import { Stack, useRouter, useSegments } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import * as SecureStore from 'expo-secure-store'
import { AuthProvider, useAuth } from '@/context/auth'
import { ThemeProvider } from '@/context/theme'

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

  useEffect(() => {
    getOnboardingSeen().then(seen => {
      setOnboardingSeen(seen)
      setOnboardingChecked(true)
    })
  }, [])

  useEffect(() => {
    if (isLoading || !onboardingChecked) return

    SplashScreen.hideAsync()

    const inAuthGroup = segments[0] === '(auth)'
    const inProfileSetup = segments[1] === 'profile-setup'
    const inVerifyEmail = segments[1] === 'verify-email'
    const inResetPassword = segments[1] === 'reset-password'

    if (!user && !inAuthGroup) {
      router.replace(onboardingSeen ? '/(auth)/sign-in' : '/(auth)/splash')
    } else if (user && user.emailVerified === false && !inVerifyEmail) {
      router.replace(`/(auth)/verify-email?email=${encodeURIComponent(user.email)}`)
    } else if (user && inAuthGroup && !inProfileSetup && !inVerifyEmail && !inResetPassword) {
      router.replace('/(tabs)')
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
