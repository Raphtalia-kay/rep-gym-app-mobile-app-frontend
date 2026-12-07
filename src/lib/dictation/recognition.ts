import type { Recognition, RecognitionEvents } from './types'

export const recognitionAvailable = () => false
export function createRecognition(_events: RecognitionEvents): Recognition | null {
  return null
}
