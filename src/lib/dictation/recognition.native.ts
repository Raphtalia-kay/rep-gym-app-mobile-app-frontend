import { requireOptionalNativeModule } from 'expo'
import type { ExpoSpeechRecognitionModule } from 'expo-speech-recognition'
import type { Recognition, RecognitionEvents } from './types'

const nativeSpeech = requireOptionalNativeModule<typeof ExpoSpeechRecognitionModule>('ExpoSpeechRecognition')
let draining: Promise<void> | undefined

export const recognitionAvailable = () => !!nativeSpeech

export function createRecognition(events: RecognitionEvents): Recognition | null {
  if (!nativeSpeech) return null
  const speech = nativeSpeech
  let disposed = false
  let started = false
  const subscriptions: { remove: () => void }[] = []

  return {
    async start(language) {
      if (draining) await draining
      if (disposed) return
      if (!speech.isRecognitionAvailable()) {
        events.error('service-unavailable')
        return
      }
      const permission = await speech.requestPermissionsAsync()
      if (disposed) return
      if (!permission.granted) {
        events.error(permission.canAskAgain ? 'not-allowed' : 'settings')
        return
      }

      let final = ''
      subscriptions.push(
        speech.addListener('audiostart', events.listening),
        speech.addListener('audioend', events.finishing),
        speech.addListener('end', events.end),
        speech.addListener('error', ({ error }) => events.error(error)),
        speech.addListener('nomatch', () => events.error('no-speech')),
        speech.addListener('volumechange', ({ value }) => events.level(value)),
        speech.addListener('result', ({ isFinal, results }) => {
          const transcript = results[0]?.transcript ?? ''
          // A non-continuous native request returns one transcription, with interim updates.
          if (isFinal) final = transcript
          events.transcript(final, isFinal ? '' : transcript)
        }),
      )
      started = true
      speech.start({
        lang: language,
        interimResults: true,
        maxAlternatives: 1,
        addsPunctuation: true,
        volumeChangeEventOptions: { enabled: true, intervalMillis: 150 },
      })
    },
    stop: () => speech.stop(),
    dispose(abort) {
      disposed = true
      subscriptions.forEach(subscription => subscription.remove())
      if (!started || !abort) return

      // Native events are shared. Let cancellation finish before subscribing for a new request.
      draining = new Promise<void>(resolve => {
        const release = () => {
          clearTimeout(timer)
          subscription.remove()
          resolve()
        }
        const subscription = speech.addListener('end', release)
        const timer = setTimeout(release, 2000)
      })
      void draining.then(() => { draining = undefined })
      speech.abort()
    },
  }
}
