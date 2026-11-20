import { useMemo } from 'react'
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { useTheme, ThemeColors } from '@/context/theme'

const VISIBLE_TABS = ['(home)', 'workout', 'ai', 'profile']
const HIDDEN_SCREENS = ['edit-profile', 'edit-targets', 'settings', 'protein', 'steps', 'templates', 'water', 'calories', 'history', 'my-exercises']

const TAB_ROUTES: Record<string, string> = {
  '(home)': '/(tabs)/(home)/',
  'workout': '/(tabs)/workout',
  'ai': '/(tabs)/ai',
  'profile': '/(tabs)/profile',
}

export default function FloatingTabBar({ state, descriptors, navigation }: any) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])

  const bottom = Platform.OS === 'web'
    ? 16
    : Platform.OS === 'android'
    ? Math.max(insets.bottom + 16, 24)
    : Math.max(insets.bottom + 8, 24)

  const currentRoute = state.routes[state.index]
  if (HIDDEN_SCREENS.includes(currentRoute?.name)) return null

  const currentKey = currentRoute?.key
  const visibleRoutes = state.routes.filter((r: any) => VISIBLE_TABS.includes(r.name))

  return (
    <View style={[styles.wrapper, { bottom }]} pointerEvents="box-none">
      <View style={styles.pill}>
        {visibleRoutes.map((route: any) => {
          const { options } = descriptors[route.key]
          const focused = route.key === currentKey
          const color = focused ? colors.textPrimary : colors.textMuted
          const icon = options.tabBarIcon?.({ color, size: 20, focused })
          const label = typeof options.title === 'string' ? options.title : route.name

          return (
            <TouchableOpacity
              key={route.key}
              style={[styles.tab, focused && styles.activeTab]}
              onPress={() => {
                if (navigation?.emit) {
                  const event = navigation.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  })
                  if (event.defaultPrevented) return
                }
                const path = TAB_ROUTES[route.name]
                if (path) router.navigate(path as any)
              }}
              activeOpacity={0.8}
            >
              {icon}
              <Text style={focused ? styles.activeLabel : styles.inactiveLabel}>
                {label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>
    </View>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    wrapper: {
      position: 'absolute',
      left: 20,
      right: 20,
    },
    pill: {
      flexDirection: 'row',
      backgroundColor: c.surface,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: c.border,
      padding: 6,
      gap: 2,
      alignItems: 'center',
    },
    tab: {
      flex: 1,
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      paddingTop: 6,
      paddingBottom: 4,
      borderRadius: 20,
      gap: 2,
    },
    activeTab: {
      flexDirection: 'row',
      backgroundColor: c.elevated,
      paddingTop: 8,
      paddingBottom: 8,
      paddingLeft: 14,
      paddingRight: 16,
      gap: 6,
      flex: 1,
    },
    activeLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: c.textPrimary,
    },
    inactiveLabel: {
      fontSize: 9,
      color: c.textMuted,
    },
  })
}
