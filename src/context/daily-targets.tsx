import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { useFocusEffect } from 'expo-router'
import { api } from '@/lib/api'

const DEFAULT_TARGETS = {
  proteinGoal: 120,
  stepsGoal: 10000,
  caloriesGoal: 2000,
  waterGoal: 2000,
}

type DailyTargets = typeof DEFAULT_TARGETS

type DailyTargetsContextValue = {
  targets: DailyTargets
  hasSavedTargets: boolean
  targetsLoading: boolean
  refreshTargets: () => Promise<void>
  saveTargets: (targets: DailyTargets) => Promise<void>
}

const DailyTargetsContext = createContext<DailyTargetsContextValue | null>(null)

export function DailyTargetsProvider({ children, userId }: { children: ReactNode; userId?: string }) {
  const [savedTargets, setSavedTargets] = useState<DailyTargets | null>()
  const revision = useRef(0)

  const refreshTargets = useCallback(async () => {
    if (!userId) return
    const readRevision = ++revision.current
    try {
      const { data } = await api.get<{ targets: DailyTargets | null }>('/api/profile')
      if (readRevision === revision.current) setSavedTargets(data.targets ?? null)
    } catch {
      if (readRevision === revision.current) setSavedTargets(previous => previous ?? null)
    }
  }, [userId])

  const saveTargets = useCallback(async (targets: DailyTargets) => {
    const { data } = await api.put<DailyTargets>('/api/profile/targets', targets)
    // A profile read started before this save finished may still contain the old goals.
    revision.current += 1
    setSavedTargets(data)
  }, [])

  return (
    <DailyTargetsContext.Provider value={{
      targets: savedTargets ?? DEFAULT_TARGETS,
      hasSavedTargets: savedTargets != null,
      targetsLoading: savedTargets === undefined,
      refreshTargets,
      saveTargets,
    }}>
      {children}
    </DailyTargetsContext.Provider>
  )
}

export function useDailyTargets() {
  const context = useContext(DailyTargetsContext)
  if (!context) throw new Error('useDailyTargets must be used inside DailyTargetsProvider')
  const { refreshTargets } = context

  useFocusEffect(useCallback(() => {
    void refreshTargets()
  }, [refreshTargets]))

  return context
}
