import { View, Image } from 'react-native'

const AVATARS = [
  { uri: 'https://media.giphy.com/media/IbTZFV8eOja2zumvq4/giphy_s.gif', bg: '#1A2E1A' },
  { uri: 'https://media.giphy.com/media/dWNVnp3doxjqJhSzLg/giphy_s.gif', bg: '#2E1A0A' },
  { uri: 'https://media.giphy.com/media/SY3HM4s969nJCm5QaU/giphy_s.gif', bg: '#1A0A2E' },
  { uri: 'https://media.giphy.com/media/Mc7zDJ5Kfacvz2fan7/giphy_s.gif', bg: '#0A1A2E' },
  { uri: 'https://media.giphy.com/media/VJNTGoSIlkApd65bmy/giphy_s.gif', bg: '#2E1A1A' },
  { uri: 'https://media.giphy.com/media/lkdfGw5Jl85r1p9Dga/giphy_s.gif', bg: '#2E0A1A' },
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
  const { uri, bg } = AVATARS[idx]

  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: bg }}>
      <Image
        source={{ uri }}
        style={{ width: size, height: size }}
        resizeMode="contain"
      />
    </View>
  )
}
