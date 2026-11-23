import { Image } from 'react-native'
import Animated, {
  useAnimatedStyle, useSharedValue,
  withSequence, withSpring,
} from 'react-native-reanimated'
import { useEffect, useRef } from 'react'

type Level = 'empty' | 'low' | 'full'

function getLevel(p: number): Level {
  if (p >= 1.0)  return 'full'
  if (p >= 0.4)  return 'low'
  return 'empty'
}

const LEVEL_GIFS: Record<Level, string> = {
  empty: 'https://media.giphy.com/media/fZ8UkdG2j4D0GAcls9/giphy.gif',
  low:   'https://media.giphy.com/media/jVT9J19MjxProTFt1l/giphy.gif',
  full:  'https://media.giphy.com/media/SY3HM4s969nJCm5QaU/giphy.gif',
}

type Props = { size?: number; fillProgress?: number }

export default function WaterCat({ size = 180, fillProgress = 0 }: Props) {
  const level = getLevel(fillProgress)
  const prevLevel = useRef<Level>(level)
  const scale = useSharedValue(1)

  useEffect(() => {
    if (prevLevel.current !== level) {
      prevLevel.current = level
      scale.value = withSequence(
        withSpring(1.13, { damping: 6, stiffness: 300 }),
        withSpring(1,    { damping: 10, stiffness: 200 }),
      )
    }
  }, [level])

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }))

  return (
    <Animated.View style={[animStyle, { width: size, height: size }]}>
      <Image
        source={{ uri: LEVEL_GIFS[level] }}
        style={{ width: size, height: size }}
        resizeMode="contain"
      />
    </Animated.View>
  )
}
