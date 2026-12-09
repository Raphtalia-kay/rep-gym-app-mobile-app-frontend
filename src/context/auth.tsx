import { createContext, useContext, useEffect, useState } from 'react'
import { Platform } from 'react-native'
import axios from 'axios'
import { api, GYM_API_URL, saveSession, clearSession, getSession } from '@/lib/api'
import i18n from '@/lib/i18n'

const BASE_URL = GYM_API_URL
const H = { headers: { Origin: BASE_URL } }

type User = {
  id: string
  name: string
  email: string
  emailVerified?: boolean
}

type AuthContextType = {
  user: User | null
  isLoading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (name: string, email: string, password: string) => Promise<void>
  signInWithGoogle: (idToken: string) => Promise<void>
  signInWithApple: (identityToken: string) => Promise<void>
  verifyEmail: (email: string, otp: string) => Promise<void>
  resendOTP: (email: string) => Promise<void>
  signOut: () => Promise<void>
  forgotPassword: (email: string) => Promise<void>
  resetPasswordWithOTP: (email: string, otp: string, password: string) => Promise<void>
  /** Change password while logged in; signs out every other device */
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
  /** Update the cached user after editing it elsewhere (e.g. name on Edit Profile) */
  updateUser: (patch: Partial<User>) => void
}

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // On app start — check if session token exists and load user
  useEffect(() => {
    async function loadSession() {
      try {
        const session = await getSession()
        if (!session) return

        const res = await axios.get(`${BASE_URL}/api/auth/get-session`, {
          headers: { Authorization: `Bearer ${session}` },
        })
        if (res.data?.user) {
          setUser(res.data.user)
          if (res.data.user.language) i18n.changeLanguage(res.data.user.language)
        }
      } catch {
        await clearSession()
      } finally {
        setIsLoading(false)
      }
    }
    loadSession()
  }, [])

  function syncLanguage() {
    api.put('/api/profile', { language: i18n.language }).catch(() => {})
  }

  async function signIn(email: string, password: string) {
    const res = await axios.post(`${BASE_URL}/api/auth/sign-in/email`, { email, password }, H)
    const token = res.data.token
    await saveSession(token)
    setUser(res.data.user)
    syncLanguage()
  }

  async function signUp(name: string, email: string, password: string) {
    const res = await axios.post(`${BASE_URL}/api/auth/sign-up/email`, { name, email, password }, H)
    const token = res.data.token
    await saveSession(token)
    setUser(res.data.user)
    syncLanguage()
  }

  async function signInWithGoogle(idToken: string) {
    const res = await axios.post(`${BASE_URL}/api/auth/sign-in/social`, {
      provider: 'google',
      idToken: { token: idToken },
    }, { headers: { Origin: BASE_URL } })
    const token = res.data.token
    await saveSession(token)
    setUser(res.data.user)
    syncLanguage()
  }

  async function signInWithApple(identityToken: string) {
    const res = await axios.post(`${BASE_URL}/api/auth/sign-in/social`, {
      provider: 'apple',
      idToken: { token: identityToken },
    }, { headers: { Origin: BASE_URL } })
    const token = res.data.token
    await saveSession(token)
    setUser(res.data.user)
    syncLanguage()
  }

  async function signOut() {
    try {
      const session = await getSession()
      if (session) {
        // Better Auth revokes the stored session. The API client sends a short-lived JWT.
        await axios.post(`${BASE_URL}/api/auth/sign-out`, {}, {
          headers: {
            Authorization: `Bearer ${session}`,
            ...(Platform.OS === 'web' ? {} : { Origin: new URL(BASE_URL).origin }),
          },
          timeout: 15000,
        })
      }
    } catch {
      // Clear the local session even if server revocation fails.
    }
    await clearSession()
    setUser(null)
  }

  async function verifyEmail(email: string, otp: string) {
    await axios.post(`${BASE_URL}/api/auth/email-otp/verify-email`, { email, otp }, H)
    setUser(prev => prev ? { ...prev, emailVerified: true } : prev)
  }

  async function resendOTP(email: string) {
    await axios.post(`${BASE_URL}/api/auth/email-otp/send-verification-otp`, { email, type: 'email-verification' }, H)
  }

  async function forgotPassword(email: string) {
    await axios.post(`${BASE_URL}/api/auth/email-otp/send-verification-otp`, {
      email,
      type: 'forget-password',
    }, H)
  }

  async function resetPasswordWithOTP(email: string, otp: string, password: string) {
    await axios.post(`${BASE_URL}/api/auth/email-otp/reset-password`, {
      email, otp, password,
    }, H)
  }

  async function changePassword(currentPassword: string, newPassword: string) {
    // better-auth needs the session token here (not the short-lived JWT)
    const session = await getSession()
    const res = await axios.post(`${BASE_URL}/api/auth/change-password`,
      { currentPassword, newPassword, revokeOtherSessions: true },
      { headers: { Origin: BASE_URL, Authorization: `Bearer ${session}` } },
    )
    // All old sessions (including this one) are revoked; keep the new one
    if (res.data?.token) await saveSession(res.data.token)
  }

  function updateUser(patch: Partial<User>) {
    setUser(prev => prev ? { ...prev, ...patch } : prev)
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, signIn, signUp, signInWithGoogle, signInWithApple, verifyEmail, resendOTP, signOut, forgotPassword, resetPasswordWithOTP, changePassword, updateUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
