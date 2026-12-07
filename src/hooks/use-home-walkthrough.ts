import { useEffect, useState } from 'react'
import { Platform } from 'react-native'
import * as SecureStore from 'expo-secure-store'

export const HOME_WALKTHROUGH_STEPS = ['workout', 'meal', 'steps'] as const

type Progress = { userId: string; index: number | null }

const finishedThisSession = new Set<string>()

function storageKey(userId: string) {
  const safeId = encodeURIComponent(userId).replaceAll('.', '%2E').replaceAll('%', '.')
  return `rep.home_walkthrough.v1.${safeId}`
}

export function useHomeWalkthrough(userId: string | undefined) {
  const [progress, setProgress] = useState<Progress | null>(null)
  const index = progress?.userId === userId ? progress?.index ?? null : null

  useEffect(() => {
    if (!userId) return
    const account = userId
    let active = true

    async function restore() {
      let seen = finishedThisSession.has(account)
      if (!seen) {
        try {
          const key = storageKey(account)
          const stored = Platform.OS === 'web' ? localStorage.getItem(key) : await SecureStore.getItemAsync(key)
          seen = stored === '1'
        } catch {
          // The tour still works for this session when local storage is unavailable.
        }
      }
      if (active) setProgress({ userId: account, index: seen ? null : 0 })
    }

    void Promise.resolve().then(restore)
    return () => { active = false }
  }, [userId])

  function finish() {
    if (!userId) return
    finishedThisSession.add(userId)
    setProgress({ userId, index: null })
    const key = storageKey(userId)
    if (Platform.OS === 'web') {
      try { localStorage.setItem(key, '1') } catch { /* Keep the in-memory completion flag. */ }
    } else {
      void SecureStore.setItemAsync(key, '1').catch(() => {})
    }
  }

  function moveTo(nextIndex: number) {
    if (!userId || nextIndex < 0 || nextIndex >= HOME_WALKTHROUGH_STEPS.length) return
    setProgress({ userId, index: nextIndex })
  }

  return { index, step: index === null ? null : HOME_WALKTHROUGH_STEPS[index], moveTo, finish }
}
