import { createDictationSession, type DictationUpdate } from '../lib/dictation/session'
import { appendSpeech, type RecognitionEvents } from '../lib/dictation/types'

function setup(draft = 'Log') {
  let events!: RecognitionEvents
  const changes: DictationUpdate[] = []
  const recognition = { start: jest.fn(), stop: jest.fn(), dispose: jest.fn() }
  const session = createDictationSession(draft, listeners => {
    events = listeners
    return recognition
  }, change => changes.push(change), jest.fn())
  void session.start('th-TH')
  return { session, events, recognition, last: () => changes.at(-1) }
}

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

test('updates the preview without duplicating final segments and commits only at end', () => {
  const { session, events, recognition, last } = setup()
  expect(recognition.start).toHaveBeenCalledWith('th-TH')
  events.listening()
  events.transcript('', 'bench')
  events.transcript('', 'bench press')
  expect(last()).toEqual({ status: 'listening', preview: 'Log bench press' })
  events.transcript('bench press', 'five')
  events.transcript('bench press', 'five reps')
  session.finish()
  session.finish()
  expect(recognition.stop).toHaveBeenCalledTimes(1)
  expect(last()).toEqual({ status: 'finishing', preview: 'Log bench press five reps' })
  events.transcript('bench press five reps', '')
  events.end()
  expect(last()).toEqual({ status: 'idle', draft: 'Log bench press five reps' })
  expect(recognition.dispose).toHaveBeenCalledWith(false)
})

test('cancel during startup or after speech keeps the exact draft and ignores late events', () => {
  for (const running of [false, true]) {
    const { session, events, recognition, last } = setup('  Log ')
    if (running) {
      events.listening()
      events.transcript('bench press', 'five')
    }
    session.cancel()
    events.listening()
    events.transcript('late text', '')
    events.end()
    jest.advanceTimersByTime(60_000)
    expect(last()).toEqual({ status: 'idle', draft: '  Log ' })
    expect(recognition.dispose).toHaveBeenCalledTimes(1)
    expect(recognition.dispose).toHaveBeenCalledWith(true)
  }
})

test('capture and finalization time limits stop the mic and keep only finalized text', () => {
  const { events, recognition, last } = setup()
  events.listening()
  events.transcript('bench press', 'unclear audio')
  jest.advanceTimersByTime(60_000)
  expect(recognition.stop).toHaveBeenCalledTimes(1)
  expect(last()).toMatchObject({ status: 'finishing' })
  jest.advanceTimersByTime(2000)
  expect(last()).toEqual({ status: 'idle', draft: 'Log bench press', error: 'incomplete' })
  expect(recognition.dispose).toHaveBeenCalledWith(true)
})

test('silence, denied permission, and startup timeout preserve the draft', () => {
  const silent = setup()
  silent.events.end()
  expect(silent.last()).toEqual({ status: 'idle', draft: 'Log', error: 'no-speech' })
  const blocked = setup()
  blocked.events.error('not-allowed')
  expect(blocked.last()).toEqual({ status: 'idle', draft: 'Log', error: 'not-allowed' })
  const unavailable = setup()
  jest.advanceTimersByTime(30_000)
  expect(unavailable.last()).toEqual({ status: 'idle', draft: 'Log', error: 'start-timeout' })
})

test('speech preserves existing whitespace, local punctuation, and the draft limit', () => {
  expect(appendSpeech('Log  ', 'bench press')).toBe('Log  bench press')
  expect(appendSpeech('记录', '卧推')).toBe('记录卧推')
  expect(appendSpeech('卧推', '，五次')).toBe('卧推，五次')
  expect(appendSpeech('a'.repeat(998) + ' ', '𠀀')).toBe('a'.repeat(998) + ' ')
})

test('a full draft reports that the finalized speech could not be added', () => {
  const draft = 'a'.repeat(999)
  const { events, last } = setup(draft)
  events.listening()
  events.transcript('bench press', '')
  events.end()
  expect(last()).toEqual({ status: 'idle', draft, error: 'limit' })
})
