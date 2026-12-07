import type { Recognition, RecognitionEvents } from './types'

type SpeechResult = { isFinal: boolean; 0: { transcript: string } }

interface BrowserRecognition {
  lang: string
  interimResults: boolean
  continuous: boolean
  onaudiostart: (() => void) | null
  onaudioend: (() => void) | null
  onend: (() => void) | null
  onerror: ((event: { error: string }) => void) | null
  onnomatch: (() => void) | null
  onresult: ((event: { results: ArrayLike<SpeechResult> }) => void) | null
  start(): void
  stop(): void
  abort(): void
}

function getConstructor() {
  if (typeof window === 'undefined' || !window.isSecureContext) return undefined
  const browser = window as Window & {
    SpeechRecognition?: new () => BrowserRecognition
    webkitSpeechRecognition?: new () => BrowserRecognition
  }
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition
}

export const recognitionAvailable = () => !!getConstructor()

export function createRecognition(events: RecognitionEvents): Recognition | null {
  const Constructor = getConstructor()
  if (!Constructor) return null
  const speech = new Constructor()
  speech.onaudiostart = events.listening
  speech.onaudioend = events.finishing
  speech.onend = events.end
  speech.onerror = ({ error }) => events.error(error)
  speech.onnomatch = () => events.error('no-speech')
  speech.onresult = ({ results }) => {
    // The browser sends the full result list, including previously finalized segments.
    const segments = Array.from(results)
    const read = (final: boolean) => segments.filter(result => result.isFinal === final)
      .map(result => result[0].transcript).join('').trim()
    events.transcript(read(true), read(false))
  }

  return {
    start(language) {
      speech.lang = language
      speech.interimResults = true
      speech.continuous = false
      speech.start()
    },
    stop: () => speech.stop(),
    dispose(abort) {
      speech.onaudiostart = null
      speech.onaudioend = null
      speech.onend = null
      speech.onerror = null
      speech.onnomatch = null
      speech.onresult = null
      if (abort) speech.abort()
    },
  }
}
