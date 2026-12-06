import { useEffect, useRef, useState } from 'react'
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio'
import * as Speech from 'expo-speech'
import i18n from '@/lib/i18n'

/**
 * Sounds + voice for the circuit / HIIT timer, like a real interval-timer app:
 *   tick   – 3-2-1 countdown at the end of every phase
 *   go     – work starts (high, long beep)
 *   rest   – rest starts (falling two-tone)
 *   finish – workout complete (rising notes)
 *   say()  – voice coach ("Push Ups", "Rest. Next up: Plank", "Halfway", ...)
 * Plays even when the iPhone silent switch is on, and lowers (ducks) the user's music instead of stopping it.
 */
const FILES = {
  tick: require('../../assets/sounds/tick.wav'),
  go: require('../../assets/sounds/go.wav'),
  rest: require('../../assets/sounds/rest.wav'),
  finish: require('../../assets/sounds/finish.wav'),
}
type SoundName = keyof typeof FILES

const SPEECH_LANG: Record<string, string> = { en: 'en-US', th: 'th-TH', zh: 'zh-CN' }

// Remembered for the whole app session (not reset each time the timer opens)
let mutedSetting = false

export function useCircuitSounds() {
  const players = useRef<Partial<Record<SoundName, AudioPlayer>>>({})
  const [muted, setMutedState] = useState(mutedSetting)

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers', shouldPlayInBackground: false }).catch(() => {})
    for (const name of Object.keys(FILES) as SoundName[]) {
      try { players.current[name] = createAudioPlayer(FILES[name]) } catch {}
    }
    return () => {
      Speech.stop().catch(() => {})
      for (const p of Object.values(players.current)) { try { p?.remove() } catch {} }
      players.current = {}
    }
  }, [])

  function play(name: SoundName) {
    if (mutedSetting) return
    const p = players.current[name]
    if (!p) return
    try {
      p.seekTo(0).catch(() => {})
      p.play()
    } catch {}
  }

  function say(text: string) {
    if (mutedSetting || !text) return
    Speech.stop().catch(() => {}) // never queue up behind an old announcement
    Speech.speak(text, { language: SPEECH_LANG[i18n.language?.slice(0, 2)] ?? 'en-US', rate: 1.0, pitch: 1.0 })
  }

  function setMuted(m: boolean) {
    mutedSetting = m
    setMutedState(m)
    if (m) Speech.stop().catch(() => {})
  }

  return {
    tick: () => play('tick'),
    go: () => play('go'),
    rest: () => play('rest'),
    finish: () => play('finish'),
    say,
    stopVoice: () => { Speech.stop().catch(() => {}) },
    muted,
    setMuted,
  }
}
