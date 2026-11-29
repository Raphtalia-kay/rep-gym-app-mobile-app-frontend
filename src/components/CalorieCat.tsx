import { View } from 'react-native'
import { Image } from 'expo-image'
import { useTheme } from '@/context/theme'

const BOY  = require('@/assets/images/cats/rep-cat-calories.webp')
const GIRL = require('@/assets/images/cats/rep-cat-calories-girl.webp')

type Props = { size?: number; fillProgress?: number }

export default function CalorieCat({ size = 180 }: Props) {
  const { isDark } = useTheme()
  return (
    <View style={{ width: size, height: size }}>
      <Image
        source={isDark ? GIRL : BOY}
        style={{ width: size, height: size }}
        contentFit="contain"
      />
    </View>
  )
}
