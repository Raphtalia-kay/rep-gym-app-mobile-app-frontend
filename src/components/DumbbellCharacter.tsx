import { Image } from 'react-native'
import Animated, {
  useAnimatedStyle, useSharedValue,
  withSequence, withSpring,
} from 'react-native-reanimated'
import { useEffect, useRef } from 'react'

export type GymCatPose = 'default' | 'workout' | 'protein' | 'steps'

const POSE_GIFS: Record<GymCatPose, string> = {
  default: 'https://media.giphy.com/media/VJNTGoSIlkApd65bmy/giphy.gif',
  workout: 'https://media.giphy.com/media/IbTZFV8eOja2zumvq4/giphy.gif',
  protein: 'https://media.giphy.com/media/Mc7zDJ5Kfacvz2fan7/giphy.gif',
  steps:   'https://media.giphy.com/media/dWNVnp3doxjqJhSzLg/giphy.gif',
}

type Props = {
  size?: number
  pose?: GymCatPose
  isDark?: boolean  // kept for API compatibility
}

export default function GymCat({ size = 120, pose = 'default' }: Props) {
  const scale = useSharedValue(1)
  const prevPose = useRef<GymCatPose>(pose)

  useEffect(() => {
    if (prevPose.current !== pose) {
      prevPose.current = pose
      scale.value = withSequence(
        withSpring(1.2, { damping: 5, stiffness: 300 }),
        withSpring(1,   { damping: 10, stiffness: 200 }),
      )
    }
  }, [pose])

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }))

  return (
    <Animated.View style={[animStyle, { width: size, height: size }]}>
      <Image
        source={{ uri: POSE_GIFS[pose] }}
        style={{ width: size, height: size }}
        resizeMode="contain"
      />
    </Animated.View>
  )
}
