import { Image } from 'react-native'
import Animated, {
  useAnimatedStyle, useSharedValue,
  withSequence, withSpring,
} from 'react-native-reanimated'
import { useEffect, useRef } from 'react'

type Mood = 'sad' | 'neutral' | 'happy' | 'over'

function getMood(p: number): Mood {
  if (p > 1.0)  return 'over'
  if (p >= 0.65) return 'happy'
  if (p >= 0.2)  return 'neutral'
  return 'sad'
}

const MOOD_GIFS: Record<Mood, string> = {
  sad:     'https://media.giphy.com/media/fZ8UkdG2j4D0GAcls9/giphy.gif',
  neutral: 'https://media.giphy.com/media/ckfVk8zo1Iykli3Qfz/giphy.gif',
  happy:   'https://media.giphy.com/media/IbTZFV8eOja2zumvq4/giphy.gif',
  over:    'https://media.giphy.com/media/SY3HM4s969nJCm5QaU/giphy.gif',
}

type Props = { size?: number; fillProgress?: number }

export default function CalorieCat({ size = 180, fillProgress = 0 }: Props) {
  const mood = getMood(fillProgress)
  const prevMood = useRef<Mood>(mood)
  const scale = useSharedValue(1)

  useEffect(() => {
    if (prevMood.current !== mood) {
      prevMood.current = mood
      scale.value = withSequence(
        withSpring(1.13, { damping: 6, stiffness: 300 }),
        withSpring(1,    { damping: 10, stiffness: 200 }),
      )
    }
  }, [mood])

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }))

  return (
    <Animated.View style={[animStyle, { width: size, height: size }]}>
      <Image
        source={{ uri: MOOD_GIFS[mood] }}
        style={{ width: size, height: size }}
        resizeMode="contain"
      />
    </Animated.View>
  )
}
