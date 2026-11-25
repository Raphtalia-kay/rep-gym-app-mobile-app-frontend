import { Image, View } from 'react-native'
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated'
import { useEffect } from 'react'

const GIF = 'https://media.giphy.com/media/igguFLp5uBGQWN0nE8/giphy_s.gif'
const OUTLINE_COLOR = '#5B8DC8'
const O = 2

const OUTLINE_DIRS: [number, number][] = [
  [-O, -O], [0, -O], [O, -O],
  [-O,  0],           [O,  0],
  [-O,  O], [0,  O], [O,  O],
]

type Props = { size?: number; fillProgress?: number }

export default function WaterCat({ size = 180, fillProgress = 0 }: Props) {
  const fillHeight = useSharedValue(fillProgress * size)

  useEffect(() => {
    fillHeight.value = withSpring(fillProgress * size, { damping: 20, stiffness: 100 })
  }, [fillProgress, size])

  const clipStyle = useAnimatedStyle(() => ({
    height: fillHeight.value,
  }))

  return (
    <View style={{ width: size, height: size }}>
      {/* Blue border — 8 tinted copies offset outward */}
      {OUTLINE_DIRS.map(([dx, dy]) => (
        <Image
          key={`${dx}-${dy}`}
          source={{ uri: GIF }}
          style={{
            width: size, height: size,
            position: 'absolute',
            left: dx, top: dy,
            tintColor: OUTLINE_COLOR,
            opacity: 1,
          }}
          resizeMode="contain"
        />
      ))}
      {/* Ghost body — accent color at low opacity, visible in both light and dark mode */}
      <Image
        source={{ uri: GIF }}
        style={{ width: size, height: size, position: 'absolute', tintColor: OUTLINE_COLOR, opacity: 0.18 }}
        resizeMode="contain"
      />
      {/* Water fill — full-color cat revealed from bottom up */}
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
