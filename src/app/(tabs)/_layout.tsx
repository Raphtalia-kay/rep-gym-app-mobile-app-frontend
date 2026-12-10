import { Tabs } from 'expo-router'
import { Home, Dumbbell, Sparkles, User } from 'lucide-react-native'
import FloatingTabBar from '@/components/floating-tab-bar'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth'
import { DailyTargetsProvider } from '@/context/daily-targets'

export default function TabsLayout() {
  const { user } = useAuth()
  return (
    <DailyTargetsProvider key={user?.id} userId={user?.id}>
      <AppTabs />
    </DailyTargetsProvider>
  )
}

function AppTabs() {
  const { t } = useTranslation()
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen
        name="(home)"
        options={{
          title: t('tabs.home'),
          tabBarIcon: ({ color }) => <Home color={color} size={20} />,
        }}
      />
      <Tabs.Screen
        name="workout"
        options={{
          title: t('tabs.workout'),
          tabBarIcon: ({ color }) => <Dumbbell color={color} size={20} />,
        }}
      />
      <Tabs.Screen
        name="ai"
        options={{
          title: t('tabs.ai'),
          tabBarIcon: ({ color }) => <Sparkles color={color} size={20} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('tabs.profile'),
          tabBarIcon: ({ color }) => <User color={color} size={20} />,
        }}
      />
      <Tabs.Screen name="history" />
      <Tabs.Screen name="protein" />
      <Tabs.Screen name="steps" />
      <Tabs.Screen name="calories" />
      <Tabs.Screen name="water" />
      <Tabs.Screen name="settings" />
      <Tabs.Screen name="edit-profile" />
      <Tabs.Screen name="edit-targets" />
      <Tabs.Screen name="change-password" />
      <Tabs.Screen name="templates" />
      <Tabs.Screen name="my-exercises" />
      <Tabs.Screen name="splits" />
      <Tabs.Screen name="circuit" />
      <Tabs.Screen name="weight" />
      <Tabs.Screen name="progress" />
    </Tabs>
  )
}
