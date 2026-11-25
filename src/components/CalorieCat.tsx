import { Image, View } from 'react-native'
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated'
import { useEffect } from 'react'

const GIF = 'https://media.giphy.com/media/fZ8UkdG2j4D0GAcls9/giphy_s.gif'

type Props = { size?: number; fillProgress?: number }

export default function CalorieCat({ size = 180, fillProgress = 0 }: Props) {
  const fillHeight = useSharedValue(fillProgress * size)

  useEffect(() => {
    fillHeight.value = withSpring(fillProgress * size, { damping: 20, stiffness: 100 })
  }, [fillProgress, size])

  const clipStyle = useAnimatedStyle(() => ({
    height: fillHeight.value,
  }))

  return (
    <View style={{ width: size, height: size }}>
      {/* Ghost — original GIF at low opacity */}
      <Image
        source={{ uri: GIF }}
        style={{ width: size, height: size, position: 'absolute', opacity: 0.25 }}
        resizeMode="contain"
      />
      {/* Calorie fill — full-color cat revealed from bottom up */}
      <Animated.View
        style={[{ position: 'absolute', bottom: 0, left: 0, right: 0, overflow: 'hidden' }, clipStyle]}
      >
        <Image
          source={{ uri: GIF }}
          style={{ width: size, height: size, position: 'absolute', bottom: 0 }}
          resizeMode="contain"
        />
      </Animated.View>
    </View>
  )
}
