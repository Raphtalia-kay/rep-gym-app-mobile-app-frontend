import { appendSpeech, type DictationLanguage, type Recognition, type RecognitionEvents } from './types'

type Status = 'starting' | 'listening' | 'finishing'
export type DictationUpdate =
  | { status: Status; preview: string }
  | { status: 'idle'; draft: string; error?: string }

export function createDictationSession(
  draft: string,
  create: (events: RecognitionEvents) => Recognition | null,
  update: (change: DictationUpdate) => void,
  level: (value: number) => void,
) {
  let active = true
  let status: Status = 'starting'
  let timer: ReturnType<typeof setTimeout>
  let final = ''
  let interim = ''
  let recognition: Recognition | null = null

  function publish() {
    if (active) update({ status, preview: appendSpeech(appendSpeech(draft, final), interim) })
  }

  function complete(keep: boolean, abort: boolean, error?: string) {
    if (!active) return
    active = false
    clearTimeout(timer)
    try {
      recognition?.dispose(abort)
    } finally {
      const nextDraft = keep ? appendSpeech(draft, final) : draft
      const truncated = keep && nextDraft !== appendSpeech(draft, final, Infinity)
      update({ status: 'idle', draft: nextDraft, error: error ?? (truncated ? 'limit' : undefined) })
    }
  }

  function finishing() {
    if (!active || status === 'finishing') return
    status = 'finishing'
    clearTimeout(timer)
    timer = setTimeout(() => complete(true, true, interim.trim() || !final.trim() ? 'incomplete' : undefined), 2000)
    publish()
  }

  function finish() {
    if (!active || status !== 'listening') return
    finishing()
    try {
      recognition?.stop()
    } catch {
      complete(true, true, 'incomplete')
    }
  }

  return {
    async start(language: DictationLanguage) {
      publish()
      try {
        recognition = create({
          listening() {
            if (!active || status !== 'starting') return
            status = 'listening'
            clearTimeout(timer)
            timer = setTimeout(finish, 60_000)
            publish()
          },
          finishing,
          transcript(nextFinal, nextInterim) {
            if (!active) return
            final = nextFinal
            interim = nextInterim
            publish()
          },
          level(value) {
            if (active && status === 'listening') level(value)
          },
          end: () => complete(true, false, interim.trim() ? 'incomplete' : final.trim() ? undefined : 'no-speech'),
          error: code => complete(true, true, code),
        })
        if (!recognition) {
          complete(false, false, 'service-unavailable')
          return
        }
        timer = setTimeout(() => complete(false, true, 'start-timeout'), 30_000)
        await recognition.start(language)
      } catch {
        complete(true, true, 'unknown')
      }
    },
    finish,
    cancel: () => complete(false, true),
  }
}
