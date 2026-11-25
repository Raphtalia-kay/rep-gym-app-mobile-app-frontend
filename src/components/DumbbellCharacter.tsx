import { Image, View } from 'react-native'

export type GymCatPose = 'default' | 'workout' | 'protein' | 'steps'

const POSE_GIFS: Record<GymCatPose, string> = {
  default: 'https://media.giphy.com/media/XZNidMVhsXv6K88uZZ/giphy.gif',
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
  return (
    <View style={{ width: size, height: size }}>
      <Image
        source={{ uri: POSE_GIFS[pose] }}
        style={{ width: size, height: size }}
        resizeMode="contain"
      />
    </View>
  )
}
