import { Image, View } from 'react-native'

const GIF = 'https://media.giphy.com/media/igguFLp5uBGQWN0nE8/giphy_s.gif'
const OUTLINE_COLOR = '#5B8DC8'
const O = 2

const OUTLINE_DIRS: [number, number][] = [
  [-O, -O], [0, -O], [O, -O],
  [-O,  0],           [O,  0],
  [-O,  O], [0,  O], [O,  O],
]

type Props = { size?: number; fillProgress?: number }

export default function WaterCat({ size = 180, fillProgress = 0 }: Props) {
  return (
    <View style={{ width: size, height: size }}>
      {/* Blue border — 8 tinted copies offset outward */}
      {OUTLINE_DIRS.map(([dx, dy]) => (
        <Image
          key={`${dx}-${dy}`}
          source={{ uri: GIF }}
          style={{
            width: size, height: size,
            position: 'absolute',
            left: dx, top: dy,
            tintColor: OUTLINE_COLOR,
            opacity: 1,
          }}
          resizeMode="contain"
        />
      ))}
      {/* Black-tinted cat on top — covers blue from body, leaving only the border ring */}
      <Image
        source={{ uri: GIF }}
        style={{ width: size, height: size, position: 'absolute', tintColor: '#000' }}
        resizeMode="contain"
      />
    </View>
  )
}
