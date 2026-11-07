import { Platform } from 'react-native'
import { Tabs } from 'expo-router'
import { Home, Clock, Sparkles, User } from 'lucide-react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

export default function TabsLayout() {
  const insets = useSafeAreaInsets()
  const tabBarBottom = Platform.OS === 'web'
    ? 16
    : Platform.OS === 'android'
    ? Math.max(insets.bottom + 16, 24)
    : Math.max(insets.bottom + 8, 24)

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#FAFAF9',
        tabBarInactiveTintColor: '#5C5C66',
        tabBarStyle: {
          backgroundColor: '#161618',
          borderTopWidth: 0,
          borderRadius: 24,
          borderWidth: 1,
          borderColor: '#2A2A2E',
          position: 'absolute',
          left: 20,
          right: 20,
          bottom: tabBarBottom,
          height: 68,
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarItemStyle: {
          borderRadius: 20,
          marginVertical: 2,
          paddingBottom: 4,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '500',
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="(home)"
        options={{
          title: 'Home',
          tabBarIcon: ({ color }) => <Home color={color} size={20} />,
        }}
        listeners={({ navigation }) => ({
          tabPress: () => {
            navigation.navigate('(home)', { screen: 'index' })
          },
        })}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'History',
          tabBarIcon: ({ color }) => <Clock color={color} size={20} />,
        }}
      />
      <Tabs.Screen
        name="ai"
        options={{
          title: 'AI',
          tabBarIcon: ({ color }) => <Sparkles color={color} size={20} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color }) => <User color={color} size={20} />,
        }}
      />
      <Tabs.Screen name="protein" options={{ href: null }} />
      <Tabs.Screen name="steps" options={{ href: null }} />
    </Tabs>
  )
}
