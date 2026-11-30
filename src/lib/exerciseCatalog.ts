import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

const CATALOG_KEY = 'exercise_catalog'

async function readRaw(): Promise<string[]> {
  try {
    const val = Platform.OS === 'web'
      ? localStorage.getItem(CATALOG_KEY)
      : await SecureStore.getItemAsync(CATALOG_KEY)
    return val ? JSON.parse(val) : []
  } catch { return [] }
}

async function writeRaw(list: string[]): Promise<void> {
  try {
    const val = JSON.stringify(list)
    Platform.OS === 'web'
      ? localStorage.setItem(CATALOG_KEY, val)
      : await SecureStore.setItemAsync(CATALOG_KEY, val)
  } catch (e) { console.error(e) }
}

export async function getCatalog(): Promise<string[]> {
  return readRaw()
}

export async function addToCatalog(name: string): Promise<void> {
  const list = await readRaw()
  const normalized = name.trim()
  if (!list.some(e => e.toLowerCase() === normalized.toLowerCase())) {
    await writeRaw([...list, normalized].sort((a, b) => a.localeCompare(b)))
  }
}

export async function removeFromCatalog(name: string): Promise<void> {
  const list = await readRaw()
  await writeRaw(list.filter(e => e.toLowerCase() !== name.toLowerCase()))
}
