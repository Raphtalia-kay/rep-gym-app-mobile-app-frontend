import { View } from 'react-native'
import { Image } from 'expo-image'

export type GymCatPose =
  | 'default'
  | 'workout'
  | 'protein'
  | 'steps'
  | 'breakfast'
  | 'lunch'
  | 'dinner'
  | 'snack'

// Dark mode — black boy cat
const BOY: Record<GymCatPose, ReturnType<typeof require>> = {
  default:   require('@/assets/images/cats/rep-cat-welcome.webp'),
  workout:   require('@/assets/images/cats/rep-cat-gym.webp'),
  protein:   require('@/assets/images/cats/rep-cat-protein.webp'),
  steps:     require('@/assets/images/cats/rep-cat-steps.webp'),
  breakfast: require('@/assets/images/cats/rep-cat-breakfast.webp'),
  lunch:     require('@/assets/images/cats/rep-cat-lunch.webp'),
  dinner:    require('@/assets/images/cats/rep-cat-dinner.webp'),
  snack:     require('@/assets/images/cats/rep-cat-snack.webp'),
}

// Light mode — white girl cat
const GIRL: Record<GymCatPose, ReturnType<typeof require>> = {
  default:   require('@/assets/images/cats/rep-cat-welcome-girl.webp'),
  workout:   require('@/assets/images/cats/rep-cat-gym-girl.webp'),
  protein:   require('@/assets/images/cats/rep-cat-protein-girl.webp'),
  steps:     require('@/assets/images/cats/rep-cat-steps-girl.webp'),
  breakfast: require('@/assets/images/cats/rep-cat-breakfast-girl.webp'),
  lunch:     require('@/assets/images/cats/rep-cat-lunch-girl.webp'),
  dinner:    require('@/assets/images/cats/rep-cat-dinner-girl.webp'),
  snack:     require('@/assets/images/cats/rep-cat-snack-girl.webp'),
}

type Props = {
  size?: number
  pose?: GymCatPose
  isDark?: boolean
}

export default function GymCat({ size = 120, pose = 'default', isDark = false }: Props) {
  const source = isDark ? GIRL[pose] : BOY[pose]
  return (
    <View style={{ width: size, height: size }}>
      <Image
        source={source}
        style={{ width: size, height: size }}
        contentFit="contain"
      />
    </View>
  )
}
