import { View } from 'react-native'
import { Image } from 'expo-image'

const AVATARS: { source: ReturnType<typeof require>; bg: string }[] = [
  { source: require('@/assets/images/cats/avatars/cat-avatar-gym.png'),     bg: '#1A2E1A' },
  { source: require('@/assets/images/cats/avatars/cat-avatar-head.png'),    bg: '#2E1A0A' },
  { source: require('@/assets/images/cats/avatars/cat-avatar-flex.png'),    bg: '#1A0A2E' },
  { source: require('@/assets/images/cats/avatars/cat-avatar-steps.png'),   bg: '#0A1A2E' },
  { source: require('@/assets/images/cats/avatars/cat-avatar-protein.png'), bg: '#2E1A1A' },
  { source: require('@/assets/images/cats/avatars/cat-avatar-kettle.png'),  bg: '#2E0A1A' },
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
  const idx = variantIndex !== undefined ? variantIndex % AVATARS.length : getVariantIndex(seed)
  const { source, bg } = AVATARS[idx]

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
