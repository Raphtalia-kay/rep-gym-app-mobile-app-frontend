import { useEffect, useId, useRef } from 'react'
import Svg, {
  Defs, ClipPath, Rect, Circle, Path, Ellipse,
  RadialGradient, LinearGradient, Stop, G,
} from 'react-native-svg'
import Animated, {
  useSharedValue, useAnimatedStyle, useAnimatedProps,
  withRepeat, withSequence, withTiming, withSpring,
} from 'react-native-reanimated'

const AnimatedRect = Animated.createAnimatedComponent(Rect)

type Mood = 'sad' | 'neutral' | 'happy' | 'over'

function getMood(p: number): Mood {
  if (p > 1.0) return 'over'
  if (p >= 0.65) return 'happy'
  if (p >= 0.2) return 'neutral'
  return 'sad'
}

type Props = { size?: number; fillProgress?: number }

export default function CalorieCat({ size = 180, fillProgress = 0 }: Props) {
  const uid = useId().replace(/:/g, '')
  const mood = getMood(fillProgress)
  const prevMood = useRef<Mood>(mood)

  // Fill level (orange, capped at 1)
  const fill = useSharedValue(fillProgress)
  useEffect(() => {
    fill.value = withSpring(Math.min(fillProgress, 1), { damping: 18, stiffness: 80 })
  }, [fillProgress])

  // Bounce pop when mood changes
  const scale = useSharedValue(1)
  useEffect(() => {
    if (prevMood.current !== mood) {
      prevMood.current = mood
      scale.value = withSequence(
        withSpring(1.13, { damping: 6, stiffness: 300 }),
        withSpring(1, { damping: 10, stiffness: 200 }),
      )
    }
  }, [mood])

  // Gentle bob
  const bobY = useSharedValue(0)
  useEffect(() => {
    bobY.value = withRepeat(
      withSequence(
        withTiming(-6, { duration: 1300 }),
        withTiming(0, { duration: 1300 }),
      ),
      -1, false,
    )
  }, [])

  const wrapStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: bobY.value }, { scale: scale.value }],
  }))

  const clipProps = useAnimatedProps(() => ({
    y: (1 - fill.value) * 120,
  }))

  const h = Math.round(size * 1.2)

  // ── Gray palette ──
  const GHI  = '#525252'
  const GBOD = '#3A3A3C'
  const GSH  = '#1C1C1E'
  const GBL  = '#484848'
  const GWH  = '#484848'

  // ── Orange palette ──
  const OHI  = '#FED7AA'
  const OBOD = '#EA580C'
  const OSH  = '#7C2D12'
  const OBL  = '#F97316'

  return (
    <Animated.View style={[wrapStyle, { width: size, height: h }]}>
      <Svg width={size} height={h} viewBox="0 0 100 120">
        <Defs>
          {/* Animated clip mask */}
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

          {/* ── Orange gradients ── */}
          <RadialGradient id={`${uid}ohG`} cx="36" cy="37" r="34" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={OHI} /><Stop offset="0.55" stopColor={OBOD} /><Stop offset="1" stopColor={OSH} />
          </RadialGradient>
          <RadialGradient id={`${uid}obG`} cx="38" cy="77" r="26" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={OHI} /><Stop offset="0.5" stopColor={OBOD} /><Stop offset="1" stopColor={OSH} />
          </RadialGradient>
          <RadialGradient id={`${uid}oblG`} cx="43" cy="83" r="17" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={OBL} /><Stop offset="1" stopColor={OBOD} />
          </RadialGradient>
          <RadialGradient id={`${uid}opLG`} cx="35" cy="100" r="12" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={OHI} /><Stop offset="1" stopColor={OSH} />
          </RadialGradient>
          <RadialGradient id={`${uid}opRG`} cx="55" cy="100" r="12" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={OHI} /><Stop offset="1" stopColor={OSH} />
          </RadialGradient>
          <LinearGradient id={`${uid}oeLG`} x1="18" y1="17" x2="40" y2="44" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={OHI} /><Stop offset="1" stopColor={OSH} />
          </LinearGradient>
          <LinearGradient id={`${uid}oeRG`} x1="82" y1="17" x2="60" y2="44" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={OHI} /><Stop offset="1" stopColor={OSH} />
          </LinearGradient>
        </Defs>

        {/* ════════ BASE GRAY CAT (body only, no face) ════════ */}
        <Path d="M 66 93 Q 86 80 83 62 Q 80 48 88 44" stroke={GSH} strokeWidth="8" strokeLinecap="round" fill="none" />
        <Ellipse cx="50" cy="90" rx="20" ry="18" fill={`url(#${uid}bG)`} />
        <Ellipse cx="42" cy="82" rx="7" ry="5" fill="white" opacity="0.18" />
        <Ellipse cx="50" cy="91" rx="12" ry="11" fill={`url(#${uid}blG)`} />
        <Circle cx="50" cy="52" r="25" fill={`url(#${uid}hG)`} />
        <Ellipse cx="39" cy="41" rx="9" ry="6.5" fill="white" opacity="0.22" />
        <Path d="M 29 76 Q 50 83 71 76" stroke="#A3E635" strokeWidth="9" strokeLinecap="round" fill="none" />
        <Path d="M 29 76 Q 50 83 71 76" stroke="#65A30D" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.5" />
        <Circle cx="50" cy="80" r="5" fill={`url(#${uid}tG)`} />
        <Circle cx="51.5" cy="78.5" r="1.3" fill="white" opacity="0.7" />
        <Path d="M 26 42 L 18 17 L 43 34 Z" fill={`url(#${uid}eLG)`} />
        <Path d="M 74 42 L 82 17 L 57 34 Z" fill={`url(#${uid}eRG)`} />
        <Path d="M 29 40 L 23 22 L 41 33 Z" fill={`url(#${uid}eiLG)`} />
        <Path d="M 71 40 L 77 22 L 59 33 Z" fill={`url(#${uid}eiRG)`} />
        <Ellipse cx="40" cy="104" rx="9" ry="6" fill={`url(#${uid}pLG)`} />
        <Ellipse cx="60" cy="104" rx="9" ry="6" fill={`url(#${uid}pRG)`} />
        <Path d="M 37 107 Q 40 109 43 107" stroke={GSH} strokeWidth="0.8" strokeLinecap="round" fill="none" opacity="0.5" />
        <Path d="M 57 107 Q 60 109 63 107" stroke={GSH} strokeWidth="0.8" strokeLinecap="round" fill="none" opacity="0.5" />

        {/* ════════ ORANGE CALORIE FILL ════════ */}
        <G clipPath={`url(#${uid}fc)`}>
          <Path d="M 66 93 Q 86 80 83 62 Q 80 48 88 44" stroke={OSH} strokeWidth="8" strokeLinecap="round" fill="none" />
          <Ellipse cx="50" cy="90" rx="20" ry="18" fill={`url(#${uid}obG)`} />
          <Ellipse cx="42" cy="82" rx="7" ry="5" fill="white" opacity="0.15" />
          <Ellipse cx="50" cy="91" rx="12" ry="11" fill={`url(#${uid}oblG)`} />
          <Circle cx="50" cy="52" r="25" fill={`url(#${uid}ohG)`} />
          <Ellipse cx="39" cy="41" rx="9" ry="6.5" fill="white" opacity="0.15" />
          <Path d="M 29 76 Q 50 83 71 76" stroke="#A3E635" strokeWidth="9" strokeLinecap="round" fill="none" />
          <Path d="M 29 76 Q 50 83 71 76" stroke="#65A30D" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.5" />
          <Circle cx="50" cy="80" r="5" fill={`url(#${uid}tG)`} />
          <Circle cx="51.5" cy="78.5" r="1.3" fill="white" opacity="0.7" />
          <Path d="M 26 42 L 18 17 L 43 34 Z" fill={`url(#${uid}oeLG)`} />
          <Path d="M 74 42 L 82 17 L 57 34 Z" fill={`url(#${uid}oeRG)`} />
          <Path d="M 29 40 L 23 22 L 41 33 Z" fill={OHI} opacity="0.4" />
          <Path d="M 71 40 L 77 22 L 59 33 Z" fill={OHI} opacity="0.4" />
          <Ellipse cx="40" cy="104" rx="9" ry="6" fill={`url(#${uid}opLG)`} />
          <Ellipse cx="60" cy="104" rx="9" ry="6" fill={`url(#${uid}opRG)`} />
          <Path d="M 37 107 Q 40 109 43 107" stroke={OSH} strokeWidth="0.8" strokeLinecap="round" fill="none" opacity="0.5" />
          <Path d="M 57 107 Q 60 109 63 107" stroke={OSH} strokeWidth="0.8" strokeLinecap="round" fill="none" opacity="0.5" />
        </G>

        {/* ════════ FACE LAYER (always on top, expression-driven) ════════ */}

        {/* ── EYES ── */}
        {mood === 'sad' ? (
          <>
            {/* Sad: open eyes with droopy brows */}
            <Circle cx="40" cy="49" r="7.5" fill="white" />
            <Circle cx="40" cy="49" r="5.5" fill={`url(#${uid}iLG)`} />
            <Ellipse cx="40.5" cy="51" rx="2" ry="4" fill="#1C1C1E" />
            <Circle cx="43" cy="47" r="1.5" fill="white" />
            <Circle cx="60" cy="49" r="7.5" fill="white" />
            <Circle cx="60" cy="49" r="5.5" fill={`url(#${uid}iRG)`} />
            <Ellipse cx="60.5" cy="51" rx="2" ry="4" fill="#1C1C1E" />
            <Circle cx="63" cy="47" r="1.5" fill="white" />
            {/* Droopy brows: outer corners lower than inner */}
            <Path d="M 33 40 L 47 43" stroke={GSH} strokeWidth="2.2" strokeLinecap="round" />
            <Path d="M 53 43 L 67 40" stroke={GSH} strokeWidth="2.2" strokeLinecap="round" />
            {/* Teardrop */}
            <Path d="M 35 57 Q 33 62 35 63 Q 37 62 35 57 Z" fill="#93C5FD" opacity="0.85" />
          </>
        ) : mood === 'over' ? (
          <>
            {/* Over 100%: wide shocked eyes */}
            <Circle cx="40" cy="49" r="8.5" fill="white" />
            <Circle cx="40" cy="49" r="6.5" fill={`url(#${uid}iLG)`} />
            <Ellipse cx="40.5" cy="49" rx="2.5" ry="5.5" fill="#1C1C1E" />
            <Circle cx="43" cy="45" r="2" fill="white" />
            <Circle cx="60" cy="49" r="8.5" fill="white" />
            <Circle cx="60" cy="49" r="6.5" fill={`url(#${uid}iRG)`} />
            <Ellipse cx="60.5" cy="49" rx="2.5" ry="5.5" fill="#1C1C1E" />
            <Circle cx="63" cy="45" r="2" fill="white" />
            {/* Sweat drop */}
            <Path d="M 73 22 Q 75 16 77 22 Q 77 27 75 27 Q 73 27 73 22 Z" fill="#93C5FD" opacity="0.9" />
          </>
        ) : mood === 'happy' ? (
          <>
            {/* Happy: big bright eyes + blush */}
            <Circle cx="40" cy="49" r="8" fill="white" />
            <Circle cx="40" cy="49" r="6" fill={`url(#${uid}iLG)`} />
            <Ellipse cx="40.5" cy="49" rx="2.2" ry="5" fill="#1C1C1E" />
            <Circle cx="43.5" cy="45.5" r="2" fill="white" />
            <Circle cx="60" cy="49" r="8" fill="white" />
            <Circle cx="60" cy="49" r="6" fill={`url(#${uid}iRG)`} />
            <Ellipse cx="60.5" cy="49" rx="2.2" ry="5" fill="#1C1C1E" />
            <Circle cx="63.5" cy="45.5" r="2" fill="white" />
            {/* Blush dots */}
            <Ellipse cx="30" cy="58" rx="5.5" ry="3" fill="#FDA4AF" opacity="0.45" />
            <Ellipse cx="70" cy="58" rx="5.5" ry="3" fill="#FDA4AF" opacity="0.45" />
          </>
        ) : (
          <>
            {/* Neutral: standard eyes */}
            <Circle cx="40" cy="49" r="7.5" fill="white" />
            <Circle cx="40" cy="49" r="5.5" fill={`url(#${uid}iLG)`} />
            <Ellipse cx="40.5" cy="49" rx="2" ry="4.5" fill="#1C1C1E" />
            <Circle cx="43" cy="46" r="1.5" fill="white" />
            <Circle cx="60" cy="49" r="7.5" fill="white" />
            <Circle cx="60" cy="49" r="5.5" fill={`url(#${uid}iRG)`} />
            <Ellipse cx="60.5" cy="49" rx="2" ry="4.5" fill="#1C1C1E" />
            <Circle cx="63" cy="46" r="1.5" fill="white" />
          </>
        )}

        {/* ── WHISKERS ── */}
        <Path d="M 36 59 L 19 55" stroke={GWH} strokeWidth="1" strokeLinecap="round" />
        <Path d="M 36 62 L 19 62" stroke={GWH} strokeWidth="1" strokeLinecap="round" />
        <Path d="M 36 65 L 19 70" stroke={GWH} strokeWidth="1" strokeLinecap="round" />
        <Path d="M 64 59 L 81 55" stroke={GWH} strokeWidth="1" strokeLinecap="round" />
        <Path d="M 64 62 L 81 62" stroke={GWH} strokeWidth="1" strokeLinecap="round" />
        <Path d="M 64 65 L 81 70" stroke={GWH} strokeWidth="1" strokeLinecap="round" />

        {/* ── NOSE ── */}
        <Ellipse cx="50" cy="61" rx="3" ry="2.5" fill={`url(#${uid}nG)`} />

        {/* ── MOUTH — changes with mood ── */}
        {mood === 'sad' && (
          // Frown: corners point down, center arches up
          <Path d="M 44 70 Q 47 66 50 68 Q 53 66 56 70"
            stroke={GSH} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        )}
        {mood === 'neutral' && (
          // Slight smile
          <Path d="M 44 68 Q 47 70 50 69 Q 53 70 56 68"
            stroke={GBOD} strokeWidth="1.8" strokeLinecap="round" fill="none" />
        )}
        {mood === 'happy' && (
          // Big wide grin
          <Path d="M 40 67 Q 50 76 60 67"
            stroke={GBOD} strokeWidth="2.5" strokeLinecap="round" fill="none" />
        )}
        {mood === 'over' && (
          // Wavy nervous mouth
          <Path d="M 42 68 Q 46 64 50 68 Q 54 72 58 68"
            stroke="#DC2626" strokeWidth="2" strokeLinecap="round" fill="none" />
        )}
      </Svg>
    </Animated.View>
  )
}
