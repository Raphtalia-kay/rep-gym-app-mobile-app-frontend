import { useMemo, useRef, useEffect } from 'react'
import { View, Text, TouchableOpacity, StyleSheet, Platform, Animated } from 'react-native'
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

  const pillX = useRef(new Animated.Value(0)).current
  const pillWidth = useRef(new Animated.Value(0)).current
  const tabLayouts = useRef<{ x: number; width: number }[]>([])
  const measured = useRef(false)

  const currentRoute = state.routes[state.index]
  const isHidden = HIDDEN_SCREENS.includes(currentRoute?.name)
  const visibleRoutes = state.routes.filter((r: any) => VISIBLE_TABS.includes(r.name))
  const activeIndex = visibleRoutes.findIndex((r: any) => r.key === currentRoute?.key)

  function movePillTo(index: number, animate: boolean) {
    const layout = tabLayouts.current[index]
    if (!layout) return
    if (animate) {
      Animated.parallel([
        Animated.spring(pillX, {
          toValue: layout.x,
          useNativeDriver: false,
          damping: 22,
          stiffness: 220,
          mass: 0.7,
        }),
        Animated.spring(pillWidth, {
          toValue: layout.width,
          useNativeDriver: false,
          damping: 22,
          stiffness: 220,
          mass: 0.7,
        }),
      ]).start()
    } else {
      pillX.setValue(layout.x)
      pillWidth.setValue(layout.width)
    }
  }

  useEffect(() => {
    if (!isHidden && measured.current) movePillTo(activeIndex, true)
  }, [activeIndex, isHidden])

  if (isHidden) return null

  return (
    <View style={[styles.wrapper, { bottom }]} pointerEvents="box-none">
      <View style={styles.pill}>
        {/* Sliding background pill */}
        <Animated.View style={[styles.slidingPill, { left: pillX, width: pillWidth }]} />

        {visibleRoutes.map((route: any, index: number) => {
          const { options } = descriptors[route.key]
          const focused = route.key === currentRoute?.key
          const color = focused ? colors.accent : colors.textMuted
          const icon = options.tabBarIcon?.({ color, size: 20, focused })
          const label = typeof options.title === 'string' ? options.title : route.name

          return (
            <TouchableOpacity
              key={route.key}
              style={styles.tab}
              onLayout={(e) => {
                const { x, width } = e.nativeEvent.layout
                tabLayouts.current[index] = { x, width }
                // Once all tabs measured, snap pill to active tab
                if (tabLayouts.current.filter(Boolean).length === visibleRoutes.length && !measured.current) {
                  measured.current = true
                  movePillTo(activeIndex, false)
                }
              }}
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
              <Text
                style={focused ? styles.activeLabel : styles.inactiveLabel}
                numberOfLines={1}
              >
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
    slidingPill: {
      position: 'absolute',
      top: 6,
      bottom: 6,
      borderRadius: 20,
      backgroundColor: c.accentBg,
      borderWidth: 1,
      borderColor: c.accent + '33',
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
    activeLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: c.accent,
      flexShrink: 1,
    },
    inactiveLabel: {
      fontSize: 9,
      color: c.textMuted,
      flexShrink: 1,
    },
  })
}
