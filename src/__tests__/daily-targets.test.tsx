import { act, useEffect } from 'react'
import { createRoot } from 'test-renderer'
import { DailyTargetsProvider, useDailyTargets } from '../context/daily-targets'
import { api } from '../lib/api'

jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }))
jest.mock('../lib/api', () => ({ api: { get: jest.fn(), put: jest.fn() } }))

it('updates mounted goal readers after a save and ignores an older profile response', async () => {
  const oldTargets = { proteinGoal: 100, stepsGoal: 15000, caloriesGoal: 2000, waterGoal: 2000 }
  const newTargets = { ...oldTargets, stepsGoal: 20000 }
  const get = jest.mocked(api.get)
  get.mockResolvedValueOnce({ data: { targets: oldTargets } })
  jest.mocked(api.put).mockResolvedValueOnce({ data: newTargets })

  let finishOldRead!: (response: { data: { targets: typeof oldTargets } }) => void
  get.mockReturnValueOnce(new Promise(resolve => { finishOldRead = resolve }))

  type TargetState = ReturnType<typeof useDailyTargets>
  const screens = new Map<string, TargetState>()
  function Screen({ name }: { name: string }) {
    const state = useDailyTargets()
    useEffect(() => { screens.set(name, state) }, [name, state])
    return null
  }

  const root = createRoot()
  await act(async () => {
    root.render(
      <DailyTargetsProvider userId="test-user">
        <Screen name="Home" />
        <Screen name="Steps" />
      </DailyTargetsProvider>,
    )
  })

  const home = screens.get('Home')!
  await act(async () => { await home.refreshTargets() })
  expect(screens.get('Home')?.targets.stepsGoal).toBe(15000)
  expect(screens.get('Steps')?.targets.stepsGoal).toBe(15000)

  const oldRead = home.refreshTargets()
  await act(async () => { await home.saveTargets(newTargets) })
  expect(screens.get('Home')?.targets.stepsGoal).toBe(20000)
  expect(screens.get('Steps')?.targets.stepsGoal).toBe(20000)

  await act(async () => {
    finishOldRead({ data: { targets: oldTargets } })
    await oldRead
  })
  expect(screens.get('Steps')?.targets.stepsGoal).toBe(20000)
  expect(api.put).toHaveBeenCalledWith('/api/profile/targets', newTargets)
  await act(async () => { root.unmount() })
})
