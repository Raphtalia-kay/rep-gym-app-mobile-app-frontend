import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState, Platform } from 'react-native'
import { useFocusEffect } from 'expo-router'
import * as SecureStore from 'expo-secure-store'
import { createRecognition, recognitionAvailable } from '@/lib/dictation/recognition'
import { createDictationSession, type DictationUpdate } from '@/lib/dictation/session'
import { dictationLanguages, type DictationLanguage } from '@/lib/dictation/types'

function load(key: string) {
  return Platform.OS === 'web' ? localStorage.getItem(key) : SecureStore.getItemAsync(key)
}

async function save(key: string, value: string) {
  try {
    if (Platform.OS === 'web') localStorage.setItem(key, value)
    else await SecureStore.setItemAsync(key, value)
  } catch {
    // Dictation still works when device storage is unavailable.
  }
}

export function useDictation(userId: string, appLanguage: string, onDraft: (draft: string) => void) {
  const key = 'rep_dictation_' + encodeURIComponent(userId).replace(/%/g, '.')
  const [available, setAvailable] = useState(false)
  const [notice, setNotice] = useState(false)
  const [acknowledged, setAcknowledged] = useState(false)
  const [preferred, setPreferred] = useState<DictationLanguage>()
  const [capture, setCapture] = useState<Exclude<DictationUpdate, { status: 'idle' }>>()
  const [error, setError] = useState<string>()
  const [level, setLevel] = useState(0)
  const session = useRef<ReturnType<typeof createDictationSession> | null>(null)
  const phase = useRef<DictationUpdate['status']>('idle')
  const defaultLanguage = dictationLanguages.find(code => code.split('-')[0] === appLanguage.split('-')[0]) ?? 'en-US'
  const language = preferred ?? defaultLanguage

  useEffect(() => {
    let live = true
    async function restore() {
      try {
        const value = await load(key)
        if (!live || !value) return
        setAcknowledged(true)
        const saved = dictationLanguages.find(code => code === value)
        if (saved) setPreferred(current => current ?? saved)
      } catch {
        // The first-use disclosure remains available when storage is unavailable.
      }
    }
    void restore().finally(() => { if (live) setAvailable(recognitionAvailable()) })
    return () => { live = false }
  }, [key])

  const cancel = useCallback(() => {
    session.current?.cancel()
    setNotice(false)
  }, [])

  useFocusEffect(useCallback(() => {
    const state = AppState.addEventListener('change', next => {
      // An iOS permission prompt can make the app inactive before capture starts.
      if (next === 'background' || (next === 'inactive' && phase.current !== 'starting')) cancel()
    })
    const onVisibility = () => { if (document.hidden) cancel() }
    if (Platform.OS === 'web') document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancel()
      state.remove()
      if (Platform.OS === 'web') document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [cancel]))

  function start(draft: string, accept = false) {
    if (!available || session.current) return
    if (!acknowledged && !accept) {
      setNotice(true)
      return
    }
    if (accept) {
      setAcknowledged(true)
      setNotice(false)
      void save(key, preferred ?? 'default')
    }
    setError(undefined)
    setLevel(0)
    session.current = createDictationSession(draft, createRecognition, change => {
      phase.current = change.status
      if (change.status === 'idle') {
        session.current = null
        setCapture(undefined)
        setError(change.error)
        onDraft(change.draft)
      } else {
        setCapture(change)
      }
    }, setLevel)
    void session.current.start(language)
  }

  function selectLanguage(next: DictationLanguage) {
    if (next === language) return
    session.current?.finish()
    setPreferred(next)
    if (acknowledged) void save(key, next)
  }

  return {
    available, capture, notice, error, language, level, start, cancel, selectLanguage,
    dismissError: () => setError(undefined),
    finish: () => session.current?.finish(),
    isCapturing: () => session.current !== null,
  }
}
