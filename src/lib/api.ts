import axios, { CanceledError, create, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios'
import { Platform } from 'react-native'
import * as SecureStore from 'expo-secure-store'

export const GYM_API_URL = process.env.EXPO_PUBLIC_GYM_API_URL ?? 'https://rep-gym-app.rep-gym-app.workers.dev'
const SESSION_KEY = 'session_token'

// In-memory JWT (not persisted — expires in 15min)
let jwtToken: string | null = null
let sessionVersion = 0

type AuthenticatedRequest = InternalAxiosRequestConfig & { sessionVersion?: number; retried?: boolean }

function checkSession(version: number) {
  if (version !== sessionVersion) throw new CanceledError('Session changed')
}

// SecureStore works on native only — use localStorage on web
const storage = {
  get: (key: string) =>
    Platform.OS === 'web'
      ? Promise.resolve(localStorage.getItem(key))
      : SecureStore.getItemAsync(key),
  set: (key: string, value: string) =>
    Platform.OS === 'web'
      ? Promise.resolve(localStorage.setItem(key, value))
      : SecureStore.setItemAsync(key, value),
  delete: (key: string) =>
    Platform.OS === 'web'
      ? Promise.resolve(localStorage.removeItem(key))
      : SecureStore.deleteItemAsync(key),
}

export const api = create({
  baseURL: GYM_API_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
})

async function getJwt(version: number): Promise<string | null> {
  const session = await storage.get(SESSION_KEY)
  checkSession(version)
  if (!session) return null

  const res = await axios.get(`${GYM_API_URL}/api/auth/token`, {
    headers: { Authorization: `Bearer ${session}` },
  })
  checkSession(version)
  jwtToken = res.data.token
  return jwtToken
}

function attachAuth(client: AxiosInstance) {
  client.interceptors.request.use(async (config: AuthenticatedRequest) => {
    const version = config.sessionVersion ?? sessionVersion
    checkSession(version)
    config.sessionVersion = version
    const token = jwtToken ?? await getJwt(version)
    checkSession(version)
    if (token) config.headers.Authorization = `Bearer ${token}`
    return config
  })

  client.interceptors.response.use(
    (response) => {
      const request = response.config as AuthenticatedRequest
      checkSession(request.sessionVersion ?? sessionVersion)
      return response
    },
    async (error) => {
      const original = error.config as AuthenticatedRequest | undefined
      if (error.response?.status !== 401 || !original || original.retried) throw error
      const version = original.sessionVersion ?? sessionVersion
      checkSession(version)
      original.retried = true
      jwtToken = null
      if (!await getJwt(version)) throw error
      return client(original)
    }
  )
}

attachAuth(api)

export const agentApi = create({
  baseURL: process.env.EXPO_PUBLIC_AGENT_URL,
  timeout: 60000,
})
attachAuth(agentApi)
agentApi.interceptors.request.use(config => {
  if (!config.baseURL) throw new Error('EXPO_PUBLIC_AGENT_URL is required')
  return config
})

export const saveSession = (token: string) => {
  sessionVersion++
  jwtToken = null
  return storage.set(SESSION_KEY, token)
}
export const clearSession = () => {
  sessionVersion++
  jwtToken = null
  return storage.delete(SESSION_KEY)
}
export const getSession = () => storage.get(SESSION_KEY)
