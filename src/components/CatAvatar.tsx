import { View } from 'react-native'
import Svg, { Circle, Path, Ellipse } from 'react-native-svg'

type Expression = 'happy' | 'wink' | 'sleepy' | 'surprised' | 'grumpy' | 'shy'

const VARIANTS: { bg: string; expression: Expression }[] = [
  { bg: '#A3E635', expression: 'happy' },
  { bg: '#FBBF24', expression: 'wink' },
  { bg: '#A78BFA', expression: 'sleepy' },
  { bg: '#60A5FA', expression: 'surprised' },
  { bg: '#FB923C', expression: 'grumpy' },
  { bg: '#F472B6', expression: 'shy' },
]

function getVariantIndex(seed: string): number {
  let h = 0
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) & 0xfffffff
  }
  return h % VARIANTS.length
}

function Eyes({ expression }: { expression: Expression }) {
  if (expression === 'wink') return (
    <>
      {/* left — open */}
      <Circle cx="38" cy="52" r="6.5" fill="white" />
      <Circle cx="38" cy="52" r="4.5" fill="#FBBF24" />
      <Ellipse cx="38.5" cy="52" rx="1.8" ry="4" fill="#1C1C1E" />
      <Circle cx="40.5" cy="50" r="1.2" fill="white" />
      {/* right — wink */}
      <Path d="M 56 52 Q 62 46 68 52" stroke="#BBBBBB" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </>
  )

  if (expression === 'sleepy') return (
    <>
      {/* left droopy */}
      <Ellipse cx="38" cy="54" rx="6" ry="4" fill="white" />
      <Ellipse cx="38" cy="55" rx="4" ry="3" fill="#FBBF24" />
      <Ellipse cx="38.5" cy="55" rx="1.5" ry="2.5" fill="#1C1C1E" />
      <Path d="M 32 52 Q 38 49 44 52" stroke="#BBBBBB" strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* right droopy */}
      <Ellipse cx="62" cy="54" rx="6" ry="4" fill="white" />
      <Ellipse cx="62" cy="55" rx="4" ry="3" fill="#FBBF24" />
      <Ellipse cx="62.5" cy="55" rx="1.5" ry="2.5" fill="#1C1C1E" />
      <Path d="M 56 52 Q 62 49 68 52" stroke="#BBBBBB" strokeWidth="2" fill="none" strokeLinecap="round" />
    </>
  )

  if (expression === 'surprised') return (
    <>
      {/* left — big round */}
      <Circle cx="38" cy="52" r="8" fill="white" />
      <Circle cx="38" cy="52" r="5.5" fill="#FBBF24" />
      <Circle cx="38" cy="52" r="3.5" fill="#1C1C1E" />
      <Circle cx="40" cy="50" r="1.3" fill="white" />
      {/* right — big round */}
      <Circle cx="62" cy="52" r="8" fill="white" />
      <Circle cx="62" cy="52" r="5.5" fill="#FBBF24" />
      <Circle cx="62" cy="52" r="3.5" fill="#1C1C1E" />
      <Circle cx="64" cy="50" r="1.3" fill="white" />
    </>
  )

  if (expression === 'grumpy') return (
    <>
      {/* left with brow */}
      <Circle cx="38" cy="53" r="6.5" fill="white" />
      <Circle cx="38" cy="53" r="4.5" fill="#FBBF24" />
      <Ellipse cx="38.5" cy="53" rx="1.8" ry="4" fill="#1C1C1E" />
      <Path d="M 32 43 L 44 46" stroke="#AAAAAA" strokeWidth="2.5" strokeLinecap="round" />
      {/* right with brow */}
      <Circle cx="62" cy="53" r="6.5" fill="white" />
      <Circle cx="62" cy="53" r="4.5" fill="#FBBF24" />
      <Ellipse cx="62.5" cy="53" rx="1.8" ry="4" fill="#1C1C1E" />
      <Path d="M 56 46 L 68 43" stroke="#AAAAAA" strokeWidth="2.5" strokeLinecap="round" />
    </>
  )

  // happy / shy — normal eyes
  return (
    <>
      <Circle cx="38" cy="52" r="6.5" fill="white" />
      <Circle cx="38" cy="52" r="4.5" fill="#FBBF24" />
      <Ellipse cx="38.5" cy="52" rx="1.8" ry="4" fill="#1C1C1E" />
      <Circle cx="40.5" cy="50" r="1.2" fill="white" />

      <Circle cx="62" cy="52" r="6.5" fill="white" />
      <Circle cx="62" cy="52" r="4.5" fill="#FBBF24" />
      <Ellipse cx="62.5" cy="52" rx="1.8" ry="4" fill="#1C1C1E" />
      <Circle cx="64.5" cy="50" r="1.2" fill="white" />
    </>
  )
}

function Mouth({ expression }: { expression: Expression }) {
  if (expression === 'happy' || expression === 'shy')
    return <Path d="M 44 70 Q 47 74 50 71 Q 53 74 56 70" stroke="#CCCCCC" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  if (expression === 'wink')
    return <Path d="M 42 70 Q 50 76 58 70" stroke="#CCCCCC" strokeWidth="1.8" strokeLinecap="round" fill="none" />
  if (expression === 'sleepy')
    return <Path d="M 45 70 Q 50 73 55 70" stroke="#CCCCCC" strokeWidth="1.5" strokeLinecap="round" fill="none" />
  if (expression === 'surprised')
    return <Ellipse cx="50" cy="71" rx="4" ry="3.5" fill="#FFB3C8" />
  if (expression === 'grumpy')
    return <Path d="M 44 73 Q 50 68 56 73" stroke="#CCCCCC" strokeWidth="1.8" strokeLinecap="round" fill="none" />
  return null
}

export const VARIANT_COUNT = VARIANTS.length

type Props = {
  seed: string
  size?: number
  variantIndex?: number
}

export default function CatAvatar({ seed, size = 64, variantIndex }: Props) {
  const variant = VARIANTS[variantIndex !== undefined ? variantIndex % VARIANTS.length : getVariantIndex(seed)]

  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden' }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">

        {/* Background */}
        <Circle cx="50" cy="50" r="50" fill={variant.bg} />

        {/* Ears (behind head) */}
        <Path d="M 22 44 L 15 20 L 38 34 Z" fill="white" />
        <Path d="M 78 44 L 85 20 L 62 34 Z" fill="white" />
        <Path d="M 25 42 L 20 24 L 36 33 Z" fill="#FFB3C8" />
        <Path d="M 75 42 L 80 24 L 64 33 Z" fill="#FFB3C8" />

        {/* Head */}
        <Circle cx="50" cy="58" r="36" fill="white" />

        {/* Blush for shy */}
        {variant.expression === 'shy' && (
          <>
            <Ellipse cx="29" cy="66" rx="8" ry="5" fill="#FF9B9B" opacity="0.55" />
            <Ellipse cx="71" cy="66" rx="8" ry="5" fill="#FF9B9B" opacity="0.55" />
          </>
        )}

        {/* Eyes */}
        <Eyes expression={variant.expression} />

        {/* Whiskers */}
        <Path d="M 36 62 L 20 58" stroke="#D4D4D4" strokeWidth="1.2" strokeLinecap="round" />
        <Path d="M 36 65 L 20 65" stroke="#D4D4D4" strokeWidth="1.2" strokeLinecap="round" />
        <Path d="M 64 62 L 80 58" stroke="#D4D4D4" strokeWidth="1.2" strokeLinecap="round" />
        <Path d="M 64 65 L 80 65" stroke="#D4D4D4" strokeWidth="1.2" strokeLinecap="round" />

        {/* Nose */}
        <Ellipse cx="50" cy="63" rx="3" ry="2.5" fill="#FF9B9B" />

        {/* Mouth */}
        <Mouth expression={variant.expression} />

        {/* Collar */}
        <Path d="M 22 88 Q 50 95 78 88" stroke="white" strokeWidth="7" strokeLinecap="round" fill="none" />
        <Circle cx="50" cy="92" r="4" fill="#A3E635" />
        <Circle cx="51.5" cy="90.5" r="1.3" fill="white" />

      </Svg>
    </View>
  )
}
