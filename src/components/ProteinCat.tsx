import { View } from 'react-native'
import { Image } from 'expo-image'
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated'
import { useEffect } from 'react'
import { useTheme } from '@/context/theme'

const BOY  = require('@/assets/images/cats/rep-cat-protein-fill.webp')
const GIRL = require('@/assets/images/cats/rep-cat-protein-fill-girl.webp')

type Props = { size?: number; fillProgress?: number }

export default function ProteinCat({ size = 180, fillProgress = 0 }: Props) {
  const { isDark } = useTheme()
  const source = isDark ? GIRL : BOY
  const fillHeight = useSharedValue(fillProgress * size)

  useEffect(() => {
    fillHeight.value = withSpring(fillProgress * size, { damping: 20, stiffness: 100 })
  }, [fillProgress, size])

  const clipStyle = useAnimatedStyle(() => ({
    height: fillHeight.value,
  }))

  return (
    <View style={{ width: size, height: size }}>
      {/* Ghost — faint cat outline */}
      <Image
        source={source}
        style={{ width: size, height: size, position: 'absolute', opacity: 0.25 }}
        contentFit="contain"
      />
      {/* Protein fill — full-color cat revealed from bottom up */}
      <Animated.View
        style={[{ position: 'absolute', bottom: 0, left: 0, right: 0, overflow: 'hidden' }, clipStyle]}
      >
        <Image
          source={source}
          style={{ width: size, height: size, position: 'absolute', bottom: 0 }}
          contentFit="contain"
        />
      </Animated.View>
    </View>
  )
}
