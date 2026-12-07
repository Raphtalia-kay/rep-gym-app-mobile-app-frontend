import { useEffect, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { PawPrint } from 'lucide-react-native'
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
    const pulse = Animated.loop(Animated.timing(phase, {
      toValue: 1,
      duration: 1200,
      easing: Easing.linear,
      useNativeDriver: true,
      isInteraction: false,
    }))
    pulse.start()
    return () => { pulse.stop(); phase.setValue(0) }
  }, [phase, reduceMotion])

  const keyframes = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1]
  const motionStyle = reduceMotion ? undefined : {
    transform: [{ scale: phase.interpolate({ inputRange: keyframes, outputRange: [0.92, 0.938, 0.98, 1.022, 1.04, 1.022, 0.98, 0.938, 0.92] }) }],
    opacity: phase.interpolate({ inputRange: keyframes, outputRange: [0.82, 0.846, 0.91, 0.974, 1, 0.974, 0.91, 0.846, 0.82] }),
  }

  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label ?? t('common.loading', { defaultValue: 'Loading…' })} style={[styles.row, style]}>
      <Animated.View style={[styles.icon, { width: boxSize, height: boxSize }, motionStyle]}>
        <PawPrint size={boxSize * 0.75} color={color} />
      </Animated.View>
      {label && <Text style={[styles.label, { color: labelColor }]}>{label}</Text>}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  icon: { alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 14, fontWeight: '600' },
})
