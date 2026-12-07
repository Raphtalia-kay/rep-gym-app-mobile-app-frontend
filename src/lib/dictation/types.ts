export const dictationLanguages = ['en-US', 'th-TH', 'zh-CN'] as const
export type DictationLanguage = typeof dictationLanguages[number]

export type RecognitionEvents = {
  listening: () => void
  finishing: () => void
  transcript: (final: string, interim: string) => void
  level: (value: number) => void
  end: () => void
  error: (code: string) => void
}

export type Recognition = {
  start: (language: DictationLanguage) => void | Promise<void>
  stop: () => void
  dispose: (abort: boolean) => void
}

export function appendSpeech(draft: string, speech: string, maxLength = 1000) {
  const words = speech.trim()
  if (!words) return draft
  const needsSpace = draft && !/\s$/u.test(draft) &&
    !(/^\p{Script=Han}/u.test(words) && /\p{Script=Han}$/u.test(draft)) &&
    !/^[,.!?;:，。！？、；：]/u.test(words)
  // Preserve the composer's existing message limit, including at a surrogate boundary.
  const available = maxLength - draft.length
  const addition = (needsSpace ? ' ' + words : words).slice(0, Math.max(0, available))
  const complete = addition.replace(/[\uD800-\uDBFF]$/, '')
  return complete.trim() ? draft + complete : draft
}
