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
  | 'splash'
  | 'getStarted'
  | 'hello'
  | 'push'
  | 'pull'
  | 'leg'

// Dark mode — black boy cat
const BOY: Record<GymCatPose, number> = {
  default:   require('@/assets/images/cats/rep-cat-welcome.webp'),
  workout:   require('@/assets/images/cats/rep-cat-gym.webp'),
  protein:   require('@/assets/images/cats/rep-cat-protein.webp'),
  steps:     require('@/assets/images/cats/rep-cat-steps.webp'),
  breakfast: require('@/assets/images/cats/rep-cat-breakfast.webp'),
  lunch:     require('@/assets/images/cats/rep-cat-lunch.webp'),
  dinner:    require('@/assets/images/cats/rep-cat-dinner.webp'),
  snack:     require('@/assets/images/cats/rep-cat-snack.webp'),
  splash:    require('@/assets/images/cats/rep-cat-splash.webp'),
  getStarted: require('@/assets/images/cats/rep-cat-get-started.webp'),
  hello:     require('@/assets/images/cats/rep-cat-welcome.webp'), // no boy hello animation yet
  push:      require('@/assets/images/cats/rep-cat-push.webp'),
  pull:      require('@/assets/images/cats/rep-cat-pull.webp'),
  leg:       require('@/assets/images/cats/rep-cat-leg.webp'),
}

// Light mode — white girl cat
const GIRL: Record<GymCatPose, number> = {
  default:   require('@/assets/images/cats/rep-cat-welcome-girl.webp'),
  workout:   require('@/assets/images/cats/rep-cat-gym-girl.webp'),
  protein:   require('@/assets/images/cats/rep-cat-protein-girl.webp'),
  steps:     require('@/assets/images/cats/rep-cat-steps-girl.webp'),
  breakfast: require('@/assets/images/cats/rep-cat-breakfast-girl.webp'),
  lunch:     require('@/assets/images/cats/rep-cat-lunch-girl.webp'),
  dinner:    require('@/assets/images/cats/rep-cat-dinner-girl.webp'),
  snack:     require('@/assets/images/cats/rep-cat-snack-girl.webp'),
  splash:    require('@/assets/images/cats/rep-cat-splash-girl.webp'),
  getStarted: require('@/assets/images/cats/rep-cat-get-started-girl.webp'),
  hello:     require('@/assets/images/cats/rep-cat-girl-hello.webp'),
  push:      require('@/assets/images/cats/rep-cat-push-girl.webp'),
  pull:      require('@/assets/images/cats/rep-cat-pull-girl.webp'),
  leg:       require('@/assets/images/cats/rep-cat-leg-girl.webp'),
}

type Props = {
  size?: number
  pose?: GymCatPose
  isDark?: boolean
  /** Screen-reader / web alt text */
  label?: string
}

export default function GymCat({ size = 120, pose = 'default', isDark = false, label = 'REP cat mascot' }: Props) {
  const source = isDark ? GIRL[pose] : BOY[pose]
  return (
    <View style={{ width: size, height: size }}>
      <Image
        source={source}
        style={{ width: size, height: size }}
        contentFit="contain"
        accessible
        accessibilityLabel={label}
      />
    </View>
  )
}
