import * as Notifications from 'expo-notifications'
import * as Device from 'expo-device'
import Constants from 'expo-constants'
import { Platform } from 'react-native'
import { api } from './api'
import i18n from './i18n'

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
})

export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false
  const { status: existing } = await Notifications.getPermissionsAsync()
  if (existing === 'granted') return true
  const { status } = await Notifications.requestPermissionsAsync()
  return status === 'granted'
}

export async function registerPushToken() {
  if (Platform.OS === 'web') return
  if (!Device.isDevice) return // won't work on simulator

  const { status } = await Notifications.getPermissionsAsync()
  if (status !== 'granted') return

  const projectId = Constants.expoConfig?.extra?.eas?.projectId
    ?? Constants.easConfig?.projectId

  if (!projectId) return // EAS not configured yet

  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId })
    await api.post('/api/notifications/register', {
      token,
      platform: Platform.OS,
    })
  } catch (e) { console.error(e) }
}

export type DailyData = {
  proteinTotal: number
  proteinGoal: number
  steps: number
  stepsGoal: number
  workoutLogged: boolean
}

function todayAt(hour: number): Date {
  const d = new Date()
  d.setHours(hour, 0, 0, 0)
  return d
}

export async function scheduleDailyNotifications(data: DailyData) {
  if (Platform.OS === 'web') return

  const { proteinTotal, proteinGoal, steps, stepsGoal, workoutLogged } = data
  const now = new Date()

  await Notifications.cancelAllScheduledNotificationsAsync()

  const t = i18n.t.bind(i18n)

  // 6pm — workout reminder (skip if already done)
  const sixPm = todayAt(18)
  if (!workoutLogged && now < sixPm) {
    await Notifications.scheduleNotificationAsync({
      identifier: 'workout-reminder',
      content: {
        title: t('notifications.workoutTitle'),
        body: t('notifications.workoutBody'),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: sixPm,
      },
    })
  }

  // 7pm — protein check-in
  const sevenPm = todayAt(19)
  if (now < sevenPm) {
    const remaining = Math.max(0, proteinGoal - proteinTotal)
    const body = remaining === 0
      ? t('notifications.proteinDone', { total: proteinTotal })
      : t('notifications.proteinRemaining', { total: proteinTotal, goal: proteinGoal, remaining })
    await Notifications.scheduleNotificationAsync({
      identifier: 'protein-reminder',
      content: { title: t('notifications.proteinTitle'), body },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: sevenPm,
      },
    })
  }

  // 9pm — daily summary
  const ninePm = todayAt(21)
  if (now < ninePm) {
    const workoutStr = workoutLogged
      ? t('notifications.summaryWorkoutDone')
      : t('notifications.summaryNoWorkout')
    const stepsStr = steps >= stepsGoal
      ? t('notifications.summaryStepsDone', { steps: steps.toLocaleString() })
      : t('notifications.summaryStepsProgress', { steps: steps.toLocaleString(), goal: stepsGoal.toLocaleString() })
    await Notifications.scheduleNotificationAsync({
      identifier: 'daily-summary',
      content: {
        title: t('notifications.summaryTitle'),
        body: `${proteinTotal}g protein · ${stepsStr} · ${workoutStr}`,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: ninePm,
      },
    })
  }
}
