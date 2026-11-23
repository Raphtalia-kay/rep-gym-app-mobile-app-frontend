import { Image } from 'react-native'
import Animated, {
  useAnimatedStyle, useSharedValue,
  withSequence, withSpring,
} from 'react-native-reanimated'
import { useEffect, useRef } from 'react'

type Stage = 0 | 1 | 2 | 3

function getStage(p: number): Stage {
  if (p >= 0.75) return 3
  if (p >= 0.50) return 2
  if (p >= 0.25) return 1
  return 0
}

const STAGE_GIFS: Record<Stage, string> = {
  0: 'https://media.giphy.com/media/fZ8UkdG2j4D0GAcls9/giphy.gif',
  1: 'https://media.giphy.com/media/igguFLp5uBGQWN0nE8/giphy.gif',
  2: 'https://media.giphy.com/media/Mc7zDJ5Kfacvz2fan7/giphy.gif',
  3: 'https://media.giphy.com/media/IbTZFV8eOja2zumvq4/giphy.gif',
}

type Props = { size?: number; fillProgress?: number }

export default function ProteinCat({ size = 180, fillProgress = 0 }: Props) {
  const stage = getStage(fillProgress)
  const prevStage = useRef<Stage>(stage)
  const scale = useSharedValue(1)

  useEffect(() => {
    if (prevStage.current !== stage) {
      prevStage.current = stage
      scale.value = withSequence(
        withSpring(1.14, { damping: 5, stiffness: 320 }),
        withSpring(1,    { damping: 10, stiffness: 200 }),
      )
    }
  }, [stage])

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }))

  return (
    <Animated.View style={[animStyle, { width: size, height: size }]}>
      <Image
        source={{ uri: STAGE_GIFS[stage] }}
        style={{ width: size, height: size }}
        resizeMode="contain"
      />
    </Animated.View>
  )
}
