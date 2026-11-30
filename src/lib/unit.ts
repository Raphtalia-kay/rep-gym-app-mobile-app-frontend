import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

export type WeightUnit = 'kg' | 'lb'

const UNIT_KEY = 'weight_unit'

export async function getUnit(): Promise<WeightUnit> {
  try {
    const val = Platform.OS === 'web'
      ? localStorage.getItem(UNIT_KEY)
      : await SecureStore.getItemAsync(UNIT_KEY)
    return val === 'lb' ? 'lb' : 'kg'
  } catch { return 'kg' }
}

export async function saveUnit(unit: WeightUnit): Promise<void> {
  try {
    Platform.OS === 'web'
      ? localStorage.setItem(UNIT_KEY, unit)
      : await SecureStore.setItemAsync(UNIT_KEY, unit)
  } catch (e) { console.error(e) }
}

/** Convert stored kg value to display unit */
export function toDisplay(kg: number, unit: WeightUnit): number {
  if (unit === 'lb') return Math.round(kg * 2.20462 * 10) / 10
  return kg
}

/** Convert user-entered display value back to kg for storage */
export function toKg(val: number, unit: WeightUnit): number {
  if (unit === 'lb') return Math.round((val / 2.20462) * 100) / 100
  return val
}
