import { useEffect, useId } from 'react'
import Svg, {
  Defs, ClipPath, Rect, Circle, Path, Ellipse,
  RadialGradient, LinearGradient, Stop, G,
} from 'react-native-svg'
import Animated, {
  useSharedValue, useAnimatedStyle, useAnimatedProps,
  withRepeat, withSequence, withTiming, withSpring,
} from 'react-native-reanimated'

const AnimatedRect = Animated.createAnimatedComponent(Rect)

type Props = {
  size?: number
  fillProgress?: number // 0–1
}

export default function WaterCat({ size = 180, fillProgress = 0 }: Props) {
  const uid = useId().replace(/:/g, '')

  // Animated fill level
  const fill = useSharedValue(fillProgress)
  useEffect(() => {
    fill.value = withSpring(fillProgress, { damping: 18, stiffness: 80 })
  }, [fillProgress])

  // Gentle bob
  const bobY = useSharedValue(0)
  useEffect(() => {
    bobY.value = withRepeat(
      withSequence(
        withTiming(-7, { duration: 1400 }),
        withTiming(0, { duration: 1400 }),
      ),
      -1, false,
    )
  }, [])

  const wrapStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: bobY.value }],
  }))

  // The clip rect's y animates from 120 (empty) → 0 (full)
  const clipProps = useAnimatedProps(() => ({
    y: (1 - fill.value) * 120,
  }))

  const h = Math.round(size * 1.2)

  // ── Gray palette (base cat) ──
  const GHI  = '#525252'
  const GBOD = '#3A3A3C'
  const GSH  = '#1C1C1E'
  const GBL  = '#484848'
  const GWH  = '#484848'

  // ── Blue palette (water fill) ──
  const BHI = '#93C5FD'
  const B   = '#2563EB'
  const BSH = '#1E3A8A'
  const BBL = '#3B82F6'

  return (
    <Animated.View style={[wrapStyle, { width: size, height: h }]}>
      <Svg width={size} height={h} viewBox="0 0 100 120">
        <Defs>
          {/* Animated clip mask – rises from bottom */}
          <ClipPath id={`${uid}fc`}>
            <AnimatedRect animatedProps={clipProps} x="0" width="100" height="120" />
          </ClipPath>

          {/* ── Gray gradients ── */}
          <RadialGradient id={`${uid}hG`} cx="36" cy="37" r="34" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={GHI} /><Stop offset="0.55" stopColor={GBOD} /><Stop offset="1" stopColor={GSH} />
          </RadialGradient>
          <RadialGradient id={`${uid}bG`} cx="38" cy="77" r="26" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={GHI} /><Stop offset="0.5" stopColor={GBOD} /><Stop offset="1" stopColor={GSH} />
          </RadialGradient>
          <RadialGradient id={`${uid}blG`} cx="43" cy="83" r="17" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={GBL} /><Stop offset="1" stopColor={GBOD} />
          </RadialGradient>
          <RadialGradient id={`${uid}pLG`} cx="35" cy="100" r="12" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={GHI} /><Stop offset="1" stopColor={GSH} />
          </RadialGradient>
          <RadialGradient id={`${uid}pRG`} cx="55" cy="100" r="12" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={GHI} /><Stop offset="1" stopColor={GSH} />
          </RadialGradient>
          <LinearGradient id={`${uid}eLG`} x1="18" y1="17" x2="40" y2="44" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={GHI} /><Stop offset="1" stopColor={GSH} />
          </LinearGradient>
          <LinearGradient id={`${uid}eRG`} x1="82" y1="17" x2="60" y2="44" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={GHI} /><Stop offset="1" stopColor={GSH} />
          </LinearGradient>
          <LinearGradient id={`${uid}eiLG`} x1="23" y1="22" x2="38" y2="40" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFDDE6" /><Stop offset="1" stopColor="#FF9EB5" />
          </LinearGradient>
          <LinearGradient id={`${uid}eiRG`} x1="77" y1="22" x2="62" y2="40" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFDDE6" /><Stop offset="1" stopColor="#FF9EB5" />
          </LinearGradient>
          <RadialGradient id={`${uid}iLG`} cx="38" cy="47" r="7" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FDE68A" /><Stop offset="1" stopColor="#D97706" />
          </RadialGradient>
          <RadialGradient id={`${uid}iRG`} cx="58" cy="47" r="7" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FDE68A" /><Stop offset="1" stopColor="#D97706" />
          </RadialGradient>
          <RadialGradient id={`${uid}nG`} cx="49" cy="60" r="4" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFCECE" /><Stop offset="1" stopColor="#FF7B7B" />
          </RadialGradient>
          <RadialGradient id={`${uid}tG`} cx="48" cy="78" r="7" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#C8FF50" /><Stop offset="1" stopColor="#3F6212" />
          </RadialGradient>

          {/* ── Blue gradients ── */}
          <RadialGradient id={`${uid}bhG`} cx="36" cy="37" r="34" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={BHI} /><Stop offset="0.55" stopColor={B} /><Stop offset="1" stopColor={BSH} />
          </RadialGradient>
          <RadialGradient id={`${uid}bbG`} cx="38" cy="77" r="26" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={BHI} /><Stop offset="0.5" stopColor={B} /><Stop offset="1" stopColor={BSH} />
          </RadialGradient>
          <RadialGradient id={`${uid}bblG`} cx="43" cy="83" r="17" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={BBL} /><Stop offset="1" stopColor={B} />
          </RadialGradient>
          <RadialGradient id={`${uid}bpLG`} cx="35" cy="100" r="12" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={BHI} /><Stop offset="1" stopColor={BSH} />
          </RadialGradient>
          <RadialGradient id={`${uid}bpRG`} cx="55" cy="100" r="12" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={BHI} /><Stop offset="1" stopColor={BSH} />
          </RadialGradient>
          <LinearGradient id={`${uid}beLG`} x1="18" y1="17" x2="40" y2="44" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={BHI} /><Stop offset="1" stopColor={BSH} />
          </LinearGradient>
          <LinearGradient id={`${uid}beRG`} x1="82" y1="17" x2="60" y2="44" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={BHI} /><Stop offset="1" stopColor={BSH} />
          </LinearGradient>
        </Defs>

        {/* ════════════ BASE GRAY CAT ════════════ */}
        {/* tail */}
        <Path d="M 66 93 Q 86 80 83 62 Q 80 48 88 44" stroke={GSH} strokeWidth="8" strokeLinecap="round" fill="none" />
        {/* body */}
        <Ellipse cx="50" cy="90" rx="20" ry="18" fill={`url(#${uid}bG)`} />
        <Ellipse cx="42" cy="82" rx="7" ry="5" fill="white" opacity="0.18" />
        {/* belly */}
        <Ellipse cx="50" cy="91" rx="12" ry="11" fill={`url(#${uid}blG)`} />
        {/* head */}
        <Circle cx="50" cy="52" r="25" fill={`url(#${uid}hG)`} />
        <Ellipse cx="39" cy="41" rx="9" ry="6.5" fill="white" opacity="0.22" />
        {/* collar + tag */}
        <Path d="M 29 76 Q 50 83 71 76" stroke="#A3E635" strokeWidth="9" strokeLinecap="round" fill="none" />
        <Path d="M 29 76 Q 50 83 71 76" stroke="#65A30D" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.5" />
        <Circle cx="50" cy="80" r="5" fill={`url(#${uid}tG)`} />
        <Circle cx="51.5" cy="78.5" r="1.3" fill="white" opacity="0.7" />
        {/* ears */}
        <Path d="M 26 42 L 18 17 L 43 34 Z" fill={`url(#${uid}eLG)`} />
        <Path d="M 74 42 L 82 17 L 57 34 Z" fill={`url(#${uid}eRG)`} />
        <Path d="M 29 40 L 23 22 L 41 33 Z" fill={`url(#${uid}eiLG)`} />
        <Path d="M 71 40 L 77 22 L 59 33 Z" fill={`url(#${uid}eiRG)`} />
        {/* eyes */}
        <Circle cx="40" cy="49" r="7.5" fill="white" />
        <Circle cx="40" cy="49" r="5.5" fill={`url(#${uid}iLG)`} />
        <Ellipse cx="40.5" cy="49" rx="2" ry="4.5" fill="#1C1C1E" />
        <Circle cx="43" cy="46" r="1.5" fill="white" />
        <Circle cx="60" cy="49" r="7.5" fill="white" />
        <Circle cx="60" cy="49" r="5.5" fill={`url(#${uid}iRG)`} />
        <Ellipse cx="60.5" cy="49" rx="2" ry="4.5" fill="#1C1C1E" />
        <Circle cx="63" cy="46" r="1.5" fill="white" />
        {/* whiskers */}
        <Path d="M 36 59 L 19 55" stroke={GWH} strokeWidth="1" strokeLinecap="round" />
        <Path d="M 36 62 L 19 62" stroke={GWH} strokeWidth="1" strokeLinecap="round" />
        <Path d="M 36 65 L 19 70" stroke={GWH} strokeWidth="1" strokeLinecap="round" />
        <Path d="M 64 59 L 81 55" stroke={GWH} strokeWidth="1" strokeLinecap="round" />
        <Path d="M 64 62 L 81 62" stroke={GWH} strokeWidth="1" strokeLinecap="round" />
        <Path d="M 64 65 L 81 70" stroke={GWH} strokeWidth="1" strokeLinecap="round" />
        {/* nose */}
        <Ellipse cx="50" cy="61" rx="3" ry="2.5" fill={`url(#${uid}nG)`} />
        {/* mouth */}
        <Path d="M 44 67 Q 47 71 50 68 Q 53 71 56 67" stroke={GBOD} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        {/* paws */}
        <Ellipse cx="40" cy="104" rx="9" ry="6" fill={`url(#${uid}pLG)`} />
        <Ellipse cx="60" cy="104" rx="9" ry="6" fill={`url(#${uid}pRG)`} />
        <Path d="M 37 107 Q 40 109 43 107" stroke={GSH} strokeWidth="0.8" strokeLinecap="round" fill="none" opacity="0.5" />
        <Path d="M 57 107 Q 60 109 63 107" stroke={GSH} strokeWidth="0.8" strokeLinecap="round" fill="none" opacity="0.5" />

        {/* ════════════ BLUE WATER FILL (animated clip) ════════════ */}
        <G clipPath={`url(#${uid}fc)`}>
          {/* tail */}
          <Path d="M 66 93 Q 86 80 83 62 Q 80 48 88 44" stroke={BSH} strokeWidth="8" strokeLinecap="round" fill="none" />
          {/* body */}
          <Ellipse cx="50" cy="90" rx="20" ry="18" fill={`url(#${uid}bbG)`} />
          <Ellipse cx="42" cy="82" rx="7" ry="5" fill="white" opacity="0.15" />
          {/* belly */}
          <Ellipse cx="50" cy="91" rx="12" ry="11" fill={`url(#${uid}bblG)`} />
          {/* head */}
          <Circle cx="50" cy="52" r="25" fill={`url(#${uid}bhG)`} />
          <Ellipse cx="39" cy="41" rx="9" ry="6.5" fill="white" opacity="0.15" />
          {/* collar + tag (keep green) */}
          <Path d="M 29 76 Q 50 83 71 76" stroke="#A3E635" strokeWidth="9" strokeLinecap="round" fill="none" />
          <Path d="M 29 76 Q 50 83 71 76" stroke="#65A30D" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.5" />
          <Circle cx="50" cy="80" r="5" fill={`url(#${uid}tG)`} />
          <Circle cx="51.5" cy="78.5" r="1.3" fill="white" opacity="0.7" />
          {/* ears blue */}
          <Path d="M 26 42 L 18 17 L 43 34 Z" fill={`url(#${uid}beLG)`} />
          <Path d="M 74 42 L 82 17 L 57 34 Z" fill={`url(#${uid}beRG)`} />
          <Path d="M 29 40 L 23 22 L 41 33 Z" fill={BHI} opacity="0.45" />
          <Path d="M 71 40 L 77 22 L 59 33 Z" fill={BHI} opacity="0.45" />
          {/* eyes unchanged */}
          <Circle cx="40" cy="49" r="7.5" fill="white" />
          <Circle cx="40" cy="49" r="5.5" fill={`url(#${uid}iLG)`} />
          <Ellipse cx="40.5" cy="49" rx="2" ry="4.5" fill="#1C1C1E" />
          <Circle cx="43" cy="46" r="1.5" fill="white" />
          <Circle cx="60" cy="49" r="7.5" fill="white" />
          <Circle cx="60" cy="49" r="5.5" fill={`url(#${uid}iRG)`} />
          <Ellipse cx="60.5" cy="49" rx="2" ry="4.5" fill="#1C1C1E" />
          <Circle cx="63" cy="46" r="1.5" fill="white" />
          {/* whiskers blue */}
          <Path d="M 36 59 L 19 55" stroke={BHI} strokeWidth="1" strokeLinecap="round" />
          <Path d="M 36 62 L 19 62" stroke={BHI} strokeWidth="1" strokeLinecap="round" />
          <Path d="M 36 65 L 19 70" stroke={BHI} strokeWidth="1" strokeLinecap="round" />
          <Path d="M 64 59 L 81 55" stroke={BHI} strokeWidth="1" strokeLinecap="round" />
          <Path d="M 64 62 L 81 62" stroke={BHI} strokeWidth="1" strokeLinecap="round" />
          <Path d="M 64 65 L 81 70" stroke={BHI} strokeWidth="1" strokeLinecap="round" />
          {/* nose */}
          <Ellipse cx="50" cy="61" rx="3" ry="2.5" fill={`url(#${uid}nG)`} />
          {/* mouth */}
          <Path d="M 44 67 Q 47 71 50 68 Q 53 71 56 67" stroke={BHI} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          {/* paws blue */}
          <Ellipse cx="40" cy="104" rx="9" ry="6" fill={`url(#${uid}bpLG)`} />
          <Ellipse cx="60" cy="104" rx="9" ry="6" fill={`url(#${uid}bpRG)`} />
          <Path d="M 37 107 Q 40 109 43 107" stroke={BSH} strokeWidth="0.8" strokeLinecap="round" fill="none" opacity="0.5" />
          <Path d="M 57 107 Q 60 109 63 107" stroke={BSH} strokeWidth="0.8" strokeLinecap="round" fill="none" opacity="0.5" />
        </G>
      </Svg>
    </Animated.View>
  )
}
