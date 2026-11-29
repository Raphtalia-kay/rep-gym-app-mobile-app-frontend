import { View } from 'react-native'
import { Image } from 'expo-image'
import { useTheme } from '@/context/theme'

const AVATARS: { boy: ReturnType<typeof require>; girl: ReturnType<typeof require>; bg: string }[] = [
  { boy: require('@/assets/images/cats/avatars/cat-avatar-gym.png'),     girl: require('@/assets/images/cats/avatars/cat-avatar-gym-girl.png'),     bg: '#1A2E1A' },
  { boy: require('@/assets/images/cats/avatars/cat-avatar-head.png'),    girl: require('@/assets/images/cats/avatars/cat-avatar-head-girl.png'),    bg: '#2E1A0A' },
  { boy: require('@/assets/images/cats/avatars/cat-avatar-flex.png'),    girl: require('@/assets/images/cats/avatars/cat-avatar-flex-girl.png'),    bg: '#1A0A2E' },
  { boy: require('@/assets/images/cats/avatars/cat-avatar-steps.png'),   girl: require('@/assets/images/cats/avatars/cat-avatar-steps-girl.png'),   bg: '#0A1A2E' },
  { boy: require('@/assets/images/cats/avatars/cat-avatar-protein.png'), girl: require('@/assets/images/cats/avatars/cat-avatar-protein-girl.png'), bg: '#2E1A1A' },
  { boy: require('@/assets/images/cats/avatars/cat-avatar-kettle.png'),  girl: require('@/assets/images/cats/avatars/cat-avatar-kettle-girl.png'),  bg: '#2E0A1A' },
]

export const VARIANT_COUNT = AVATARS.length

function getVariantIndex(seed: string): number {
  let h = 0
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) & 0xfffffff
  }
  return h % AVATARS.length
}

type Props = {
  seed: string
  size?: number
  variantIndex?: number
}

export default function CatAvatar({ seed, size = 64, variantIndex }: Props) {
  const { isDark } = useTheme()
  const idx = variantIndex !== undefined ? variantIndex % AVATARS.length : getVariantIndex(seed)
  const { boy, girl, bg } = AVATARS[idx]
  const source = isDark ? girl : boy

  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: bg }}>
      <Image
        source={source}
        style={{ width: size, height: size }}
        contentFit="contain"
      />
    </View>
  )
}
