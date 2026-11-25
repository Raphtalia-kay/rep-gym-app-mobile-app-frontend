import axios from 'axios'
import { Platform } from 'react-native'
import * as SecureStore from 'expo-secure-store'

const BASE_URL = 'https://rep-gym-app.rep-gym-app.workers.dev'
const SESSION_KEY = 'session_token'

// In-memory JWT (not persisted — expires in 15min)
let jwtToken: string | null = null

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

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
})

async function getJwt(): Promise<string | null> {
  const session = await storage.get(SESSION_KEY)
  if (!session) return null

  const res = await axios.get(`${BASE_URL}/api/auth/token`, {
    headers: { Authorization: `Bearer ${session}` },
  })
  jwtToken = res.data.token
  return jwtToken
}

// Attach JWT to every request
api.interceptors.request.use(async (config) => {
  if (!jwtToken) {
    jwtToken = await getJwt()
  }
  if (jwtToken) {
    config.headers.Authorization = `Bearer ${jwtToken}`
  }
  return config
})

// If JWT expired (401), refresh and retry once
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true
      jwtToken = null
      jwtToken = await getJwt()
      if (jwtToken) {
        original.headers.Authorization = `Bearer ${jwtToken}`
        return api(original)
      }
    }
    return Promise.reject(error)
  }
)

export const saveSession = (token: string) => storage.set(SESSION_KEY, token)
export const clearSession = () => {
  jwtToken = null
  return storage.delete(SESSION_KEY)
}
export const getSession = () => storage.get(SESSION_KEY)
