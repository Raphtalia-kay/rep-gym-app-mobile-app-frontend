import { useEffect, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { PawPrint } from 'lucide-react-native'
import Svg, { Circle } from 'react-native-svg'
import { useTranslation } from 'react-i18next'

type Props = {
  color?: string
  size?: number | 'small' | 'large'
  label?: string
  labelColor?: string
  style?: StyleProp<ViewStyle>
}

export default function PawLoader({ color = '#C8893E', size = 24, label, labelColor = color, style }: Props) {
  const { t } = useTranslation()
  const [reduceMotion, setReduceMotion] = useState(true)
  const [phase] = useState(() => new Animated.Value(0))
  const boxSize = size === 'small' ? 20 : size === 'large' ? 36 : size
  const center = boxSize / 2
  const strokeWidth = boxSize >= 28 ? 2.5 : 2
  const radius = center - strokeWidth / 2
  const circumference = 2 * Math.PI * radius
  const arc = circumference * 0.27

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
      const update = () => setReduceMotion(preference.matches)
      preference.addEventListener('change', update)
      update()
      return () => preference.removeEventListener('change', update)
    }

    let active = true
    let preferenceChanged = false
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', enabled => {
      preferenceChanged = true
      setReduceMotion(enabled)
    })
    void AccessibilityInfo.isReduceMotionEnabled().then(enabled => {
      if (active && !preferenceChanged) setReduceMotion(enabled)
    }).catch(() => {})
    return () => { active = false; subscription.remove() }
  }, [])

  useEffect(() => {
    if (reduceMotion) return
    const spin = Animated.loop(Animated.timing(phase, {
      toValue: 1,
      duration: 900,
      easing: Easing.linear,
      useNativeDriver: true,
      isInteraction: false,
    }))
    spin.start()
    return () => { spin.stop(); phase.setValue(0) }
  }, [phase, reduceMotion])

  const rotate = phase.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] })

  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label ?? t('common.loading', { defaultValue: 'Loading…' })} style={[styles.row, style]}>
      <View style={[styles.icon, { width: boxSize, height: boxSize }]}>
        <Animated.View style={[StyleSheet.absoluteFill, !reduceMotion && { transform: [{ rotate }] }]}>
          <Svg width={boxSize} height={boxSize}>
            <Circle cx={center} cy={center} r={radius} fill="none" stroke={color} strokeWidth={strokeWidth} opacity={0.23} />
            <Circle
              cx={center} cy={center} r={radius} fill="none"
              stroke={color} strokeWidth={strokeWidth} strokeLinecap="round"
              strokeDasharray={[arc, circumference - arc]}
            />
          </Svg>
        </Animated.View>
        <PawPrint size={boxSize * 0.5} color={color} />
      </View>
      {label && <Text style={[styles.label, { color: labelColor }]}>{label}</Text>}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  icon: { alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 14, fontWeight: '600' },
})
