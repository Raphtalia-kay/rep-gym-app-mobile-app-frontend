// Integration of lib helpers with device storage (SecureStore mocked in memory)
const store: Record<string, string> = {}
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (k: string) => store[k] ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => { store[k] = v }),
}))

import { getCatalog, addToCatalog, removeFromCatalog } from '../lib/exerciseCatalog'
import { getUnit, saveUnit } from '../lib/unit'

beforeEach(() => { for (const k of Object.keys(store)) delete store[k] })

describe('exercise catalog', () => {
  it('starts empty', async () => {
    expect(await getCatalog()).toEqual([])
  })
  it('adds, trims, sorts and ignores case-duplicates', async () => {
    await addToCatalog('  Squat ')
    await addToCatalog('bench press')
    await addToCatalog('SQUAT')
    expect(await getCatalog()).toEqual(['bench press', 'Squat'])
  })
  it('removes case-insensitively', async () => {
    await addToCatalog('Deadlift')
    await removeFromCatalog('deadlift')
    expect(await getCatalog()).toEqual([])
  })
  it('survives corrupted storage', async () => {
    store['exercise_catalog'] = '{not json'
    expect(await getCatalog()).toEqual([])
  })
})

describe('weight unit setting', () => {
  it('defaults to kg and remembers lb', async () => {
    expect(await getUnit()).toBe('kg')
    await saveUnit('lb')
    expect(await getUnit()).toBe('lb')
  })
})
