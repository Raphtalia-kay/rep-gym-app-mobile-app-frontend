import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'
import { api } from './api'

const CATALOG_KEY = 'exercise_catalog'
const MIGRATION_OWNER = 'exercise_catalog_migration_owner'
const MIGRATION_DONE = 'exercise_catalog_migration_done'
let migration: Promise<void> | undefined

function readFlag(key: string) {
  return Platform.OS === 'web' ? Promise.resolve(localStorage.getItem(key)) : SecureStore.getItemAsync(key)
}

function writeFlag(key: string, value: string) {
  if (Platform.OS === 'web') {
    localStorage.setItem(key, value)
    return Promise.resolve()
  }
  return SecureStore.setItemAsync(key, value)
}

async function importLegacy(ownerId: string) {
  if (await readFlag(MIGRATION_DONE)) return
  const claimed = await readFlag(MIGRATION_OWNER)
  if (claimed && claimed !== ownerId) return
  await writeFlag(MIGRATION_OWNER, ownerId)
  const names = (await readRaw()).filter(name => typeof name === 'string' && name.trim().length > 0)
  for (let index = 0; index < names.length; index += 50) {
    await api.post('/api/exercises/import', { ownerId, names: names.slice(index, index + 50).map(name => name.trim().slice(0, 50)) })
  }
  await writeFlag(MIGRATION_DONE, ownerId)
}

export function syncCatalog(ownerId: string) {
  migration ??= importLegacy(ownerId).finally(() => { migration = undefined })
  return migration
}

export async function getCatalogState(ownerId?: string) {
  if (!ownerId) return { names: await readRaw(), archived: [] as string[] }
  await syncCatalog(ownerId)
  const { data } = await api.get<{ name: string; archived: number }[]>('/api/exercises')
  return {
    names: data.filter(item => !item.archived).map(item => item.name),
    archived: data.filter(item => item.archived).map(item => item.name),
  }
}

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
    if (Platform.OS === 'web') localStorage.setItem(CATALOG_KEY, val)
    else await SecureStore.setItemAsync(CATALOG_KEY, val)
  } catch (e) { console.error(e) }
}

export async function getCatalog(): Promise<string[]> {
  return readRaw()
}

export async function addToCatalog(name: string, ownerId?: string): Promise<void> {
  if (ownerId) {
    await syncCatalog(ownerId)
    await api.post('/api/exercises', { name })
    return
  }
  const list = await readRaw()
  const normalized = name.trim()
  if (!list.some(e => e.toLowerCase() === normalized.toLowerCase())) {
    await writeRaw([...list, normalized].sort((a, b) => a.localeCompare(b)))
  }
}

export async function removeFromCatalog(name: string, ownerId?: string): Promise<void> {
  if (ownerId) {
    await syncCatalog(ownerId)
    await api.post('/api/exercises/archive', { name })
    return
  }
  const list = await readRaw()
  await writeRaw(list.filter(e => e.toLowerCase() !== name.toLowerCase()))
}
