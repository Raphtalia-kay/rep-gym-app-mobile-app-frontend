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

// 4 muscle stages based on protein progress
type Stage = 0 | 1 | 2 | 3

function getStage(p: number): Stage {
  if (p >= 0.75) return 3  // pumped — both arms full flex
  if (p >= 0.50) return 2  // confident — one arm flexing
  if (p >= 0.25) return 1  // determined — normal arms
  return 0                  // hungry — tiny baby arms
}

type Props = { size?: number; fillProgress?: number }

export default function ProteinCat({ size = 180, fillProgress = 0 }: Props) {
  const uid = useId().replace(/:/g, '')
  const stage = getStage(fillProgress)
  const prevStage = useRef<Stage>(stage)

  // Green fill from bottom
  const fill = useSharedValue(fillProgress)
  useEffect(() => {
    fill.value = withSpring(Math.min(fillProgress, 1), { damping: 18, stiffness: 80 })
  }, [fillProgress])

  // Bounce pop on stage change
  const scale = useSharedValue(1)
  useEffect(() => {
    if (prevStage.current !== stage) {
      prevStage.current = stage
      scale.value = withSequence(
        withSpring(1.14, { damping: 5, stiffness: 320 }),
        withSpring(1, { damping: 10, stiffness: 200 }),
      )
    }
  }, [stage])

  // Gentle bob (faster & bouncier when pumped)
  const bobY = useSharedValue(0)
  useEffect(() => {
    const dur = stage === 3 ? 700 : 1300
    bobY.value = withRepeat(
      withSequence(
        withTiming(stage === 3 ? -10 : -6, { duration: dur }),
        withTiming(0, { duration: dur }),
      ),
      -1, false,
    )
  }, [stage])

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

  // ── Green palette (protein/muscle) ──
  const MGHI  = '#BEF264'
  const MGBOD = '#4D7C0F'
  const MGSH  = '#1A2E05'
  const MGBL  = '#65A30D'

  // Arms drawn for BOTH gray and green layers
  function Arms({ stroke }: { stroke: string }) {
    if (stage === 0) {
      // Tiny baby arms — small ellipses
      return (
        <>
          <Ellipse cx="27" cy="90" rx="6.5" ry="4.5" fill={stroke} />
          <Ellipse cx="73" cy="90" rx="6.5" ry="4.5" fill={stroke} />
        </>
      )
    }
    if (stage === 1) {
      // Normal hanging arms
      return (
        <>
          <Path d="M 33 83 Q 24 92 27 103" stroke={stroke} strokeWidth="9" strokeLinecap="round" fill="none" />
          <Path d="M 67 83 Q 76 92 73 103" stroke={stroke} strokeWidth="9" strokeLinecap="round" fill="none" />
        </>
      )
    }
    if (stage === 2) {
      // Left arm normal, right arm flexing
      return (
        <>
          <Path d="M 33 83 Q 24 92 27 103" stroke={stroke} strokeWidth="9" strokeLinecap="round" fill="none" />
          <Path d="M 67 83 Q 81 70 84 55" stroke={stroke} strokeWidth="10" strokeLinecap="round" fill="none" />
          <Circle cx="84" cy="60" r="9" fill={stroke} />
          <Ellipse cx="81" cy="56" rx="2.5" ry="1.8" fill="white" opacity="0.25" />
        </>
      )
    }
    // Stage 3: both arms flexing
    return (
      <>
        <Path d="M 33 83 Q 19 70 16 55" stroke={stroke} strokeWidth="10" strokeLinecap="round" fill="none" />
        <Circle cx="16" cy="60" r="9" fill={stroke} />
        <Ellipse cx="13" cy="56" rx="2.5" ry="1.8" fill="white" opacity="0.25" />
        <Path d="M 67 83 Q 81 70 84 55" stroke={stroke} strokeWidth="10" strokeLinecap="round" fill="none" />
        <Circle cx="84" cy="60" r="9" fill={stroke} />
        <Ellipse cx="81" cy="56" rx="2.5" ry="1.8" fill="white" opacity="0.25" />
      </>
    )
  }

  return (
    <Animated.View style={[wrapStyle, { width: size, height: h }]}>
      <Svg width={size} height={h} viewBox="0 0 100 120">
        <Defs>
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

          {/* ── Green / muscle gradients ── */}
          <RadialGradient id={`${uid}mhG`} cx="36" cy="37" r="34" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={MGHI} /><Stop offset="0.55" stopColor={MGBOD} /><Stop offset="1" stopColor={MGSH} />
          </RadialGradient>
          <RadialGradient id={`${uid}mbG`} cx="38" cy="77" r="26" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={MGHI} /><Stop offset="0.5" stopColor={MGBOD} /><Stop offset="1" stopColor={MGSH} />
          </RadialGradient>
          <RadialGradient id={`${uid}mblG`} cx="43" cy="83" r="17" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={MGBL} /><Stop offset="1" stopColor={MGBOD} />
          </RadialGradient>
          <RadialGradient id={`${uid}mpLG`} cx="35" cy="100" r="12" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={MGHI} /><Stop offset="1" stopColor={MGSH} />
          </RadialGradient>
          <RadialGradient id={`${uid}mpRG`} cx="55" cy="100" r="12" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={MGHI} /><Stop offset="1" stopColor={MGSH} />
          </RadialGradient>
          <LinearGradient id={`${uid}meLG`} x1="18" y1="17" x2="40" y2="44" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={MGHI} /><Stop offset="1" stopColor={MGSH} />
          </LinearGradient>
          <LinearGradient id={`${uid}meRG`} x1="82" y1="17" x2="60" y2="44" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={MGHI} /><Stop offset="1" stopColor={MGSH} />
          </LinearGradient>
        </Defs>

        {/* ════════ BASE GRAY CAT ════════ */}
        {/* Tail */}
        <Path d="M 66 93 Q 86 80 83 62 Q 80 48 88 44" stroke={GSH} strokeWidth="8" strokeLinecap="round" fill="none" />
        {/* Arms (gray) */}
        <Arms stroke={GBOD} />
        {/* Body */}
        <Ellipse cx="50" cy="90" rx="20" ry="18" fill={`url(#${uid}bG)`} />
        <Ellipse cx="42" cy="82" rx="7" ry="5" fill="white" opacity="0.18" />
        {/* Belly */}
        <Ellipse cx="50" cy="91" rx="12" ry="11" fill={`url(#${uid}blG)`} />
        {/* Head */}
        <Circle cx="50" cy="52" r="25" fill={`url(#${uid}hG)`} />
        <Ellipse cx="39" cy="41" rx="9" ry="6.5" fill="white" opacity="0.22" />
        {/* Collar + tag */}
        <Path d="M 29 76 Q 50 83 71 76" stroke="#A3E635" strokeWidth="9" strokeLinecap="round" fill="none" />
        <Path d="M 29 76 Q 50 83 71 76" stroke="#65A30D" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.5" />
        <Circle cx="50" cy="80" r="5" fill={`url(#${uid}tG)`} />
        <Circle cx="51.5" cy="78.5" r="1.3" fill="white" opacity="0.7" />
        {/* Ears */}
        <Path d="M 26 42 L 18 17 L 43 34 Z" fill={`url(#${uid}eLG)`} />
        <Path d="M 74 42 L 82 17 L 57 34 Z" fill={`url(#${uid}eRG)`} />
        <Path d="M 29 40 L 23 22 L 41 33 Z" fill={`url(#${uid}eiLG)`} />
        <Path d="M 71 40 L 77 22 L 59 33 Z" fill={`url(#${uid}eiRG)`} />
        {/* Paws */}
        {(stage === 1) && (
          <>
            <Ellipse cx="27" cy="104" rx="8" ry="5" fill={`url(#${uid}pLG)`} />
            <Ellipse cx="73" cy="104" rx="8" ry="5" fill={`url(#${uid}pRG)`} />
          </>
        )}
        {(stage === 0 || stage === 2) && (
          <>
            <Ellipse cx="40" cy="104" rx="9" ry="6" fill={`url(#${uid}pLG)`} />
            <Ellipse cx="60" cy="104" rx="9" ry="6" fill={`url(#${uid}pRG)`} />
          </>
        )}
        {stage === 3 && (
          <>
            <Ellipse cx="40" cy="104" rx="9" ry="6" fill={`url(#${uid}pLG)`} />
            <Ellipse cx="60" cy="104" rx="9" ry="6" fill={`url(#${uid}pRG)`} />
          </>
        )}

        {/* ════════ GREEN MUSCLE FILL (clipped) ════════ */}
        <G clipPath={`url(#${uid}fc)`}>
          <Path d="M 66 93 Q 86 80 83 62 Q 80 48 88 44" stroke={MGSH} strokeWidth="8" strokeLinecap="round" fill="none" />
          <Arms stroke={MGBOD} />
          <Ellipse cx="50" cy="90" rx="20" ry="18" fill={`url(#${uid}mbG)`} />
          <Ellipse cx="42" cy="82" rx="7" ry="5" fill="white" opacity="0.15" />
          <Ellipse cx="50" cy="91" rx="12" ry="11" fill={`url(#${uid}mblG)`} />
          <Circle cx="50" cy="52" r="25" fill={`url(#${uid}mhG)`} />
          <Ellipse cx="39" cy="41" rx="9" ry="6.5" fill="white" opacity="0.15" />
          <Path d="M 29 76 Q 50 83 71 76" stroke="#A3E635" strokeWidth="9" strokeLinecap="round" fill="none" />
          <Path d="M 29 76 Q 50 83 71 76" stroke="#65A30D" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.5" />
          <Circle cx="50" cy="80" r="5" fill={`url(#${uid}tG)`} />
          <Circle cx="51.5" cy="78.5" r="1.3" fill="white" opacity="0.7" />
          <Path d="M 26 42 L 18 17 L 43 34 Z" fill={`url(#${uid}meLG)`} />
          <Path d="M 74 42 L 82 17 L 57 34 Z" fill={`url(#${uid}meRG)`} />
          <Path d="M 29 40 L 23 22 L 41 33 Z" fill={MGHI} opacity="0.45" />
          <Path d="M 71 40 L 77 22 L 59 33 Z" fill={MGHI} opacity="0.45" />
          {(stage === 1) && (
            <>
              <Ellipse cx="27" cy="104" rx="8" ry="5" fill={`url(#${uid}mpLG)`} />
              <Ellipse cx="73" cy="104" rx="8" ry="5" fill={`url(#${uid}mpRG)`} />
            </>
          )}
          {(stage !== 1) && (
            <>
              <Ellipse cx="40" cy="104" rx="9" ry="6" fill={`url(#${uid}mpLG)`} />
              <Ellipse cx="60" cy="104" rx="9" ry="6" fill={`url(#${uid}mpRG)`} />
            </>
          )}
        </G>

        {/* ════════ SPARKLE LINES — stage 3 only ════════ */}
        {stage === 3 && (
          <>
            {/* Left bicep sparks */}
            <Path d="M 10 51 L 6 47" stroke="#A3E635" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
            <Path d="M 5 60 L 1 60"  stroke="#A3E635" strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
            <Path d="M 10 70 L 6 74" stroke="#A3E635" strokeWidth="1.8" strokeLinecap="round" opacity="0.5" />
            {/* Right bicep sparks */}
            <Path d="M 90 51 L 94 47" stroke="#A3E635" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
            <Path d="M 95 60 L 99 60" stroke="#A3E635" strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
            <Path d="M 90 70 L 94 74" stroke="#A3E635" strokeWidth="1.8" strokeLinecap="round" opacity="0.5" />
          </>
        )}

        {/* ════════ FACE (always on top) ════════ */}

        {/* ── EYES ── */}
        {stage === 0 ? (
          <>
            {/* Hungry: wide round eyes (wanting food) */}
            <Circle cx="40" cy="49" r="8" fill="white" />
            <Circle cx="40" cy="49" r="6" fill={`url(#${uid}iLG)`} />
            <Ellipse cx="40.5" cy="50" rx="2.2" ry="4.8" fill="#1C1C1E" />
            <Circle cx="43.5" cy="46" r="2" fill="white" />
            <Circle cx="60" cy="49" r="8" fill="white" />
            <Circle cx="60" cy="49" r="6" fill={`url(#${uid}iRG)`} />
            <Ellipse cx="60.5" cy="50" rx="2.2" ry="4.8" fill="#1C1C1E" />
            <Circle cx="63.5" cy="46" r="2" fill="white" />
            {/* Sweat/hunger drop */}
            <Path d="M 68 24 Q 70 18 72 24 Q 72 29 70 29 Q 68 29 68 24 Z" fill="#93C5FD" opacity="0.85" />
          </>
        ) : stage === 1 ? (
          <>
            {/* Determined: furrowed brows, focused eyes */}
            <Circle cx="40" cy="49" r="7.5" fill="white" />
            <Circle cx="40" cy="49" r="5.5" fill={`url(#${uid}iLG)`} />
            <Ellipse cx="40.5" cy="49" rx="2" ry="4.5" fill="#1C1C1E" />
            <Circle cx="43" cy="46" r="1.5" fill="white" />
            <Circle cx="60" cy="49" r="7.5" fill="white" />
            <Circle cx="60" cy="49" r="5.5" fill={`url(#${uid}iRG)`} />
            <Ellipse cx="60.5" cy="49" rx="2" ry="4.5" fill="#1C1C1E" />
            <Circle cx="63" cy="46" r="1.5" fill="white" />
            {/* Determined furrowed brows — angled inward */}
            <Path d="M 33 41 L 47 44" stroke={GSH} strokeWidth="2.2" strokeLinecap="round" />
            <Path d="M 53 44 L 67 41" stroke={GSH} strokeWidth="2.2" strokeLinecap="round" />
          </>
        ) : stage === 2 ? (
          <>
            {/* Confident: normal eyes, slight raised brow */}
            <Circle cx="40" cy="49" r="7.5" fill="white" />
            <Circle cx="40" cy="49" r="5.5" fill={`url(#${uid}iLG)`} />
            <Ellipse cx="40.5" cy="49" rx="2" ry="4.5" fill="#1C1C1E" />
            <Circle cx="43" cy="46" r="1.5" fill="white" />
            <Circle cx="60" cy="49" r="7.5" fill="white" />
            <Circle cx="60" cy="49" r="5.5" fill={`url(#${uid}iRG)`} />
            <Ellipse cx="60.5" cy="49" rx="2" ry="4.5" fill="#1C1C1E" />
            <Circle cx="63" cy="46" r="1.5" fill="white" />
            {/* One raised brow (right side) — cocky */}
            <Path d="M 53 42 Q 60 40 67 43" stroke={GSH} strokeWidth="2" strokeLinecap="round" fill="none" />
          </>
        ) : (
          <>
            {/* Pumped: big bright eyes + blush */}
            <Circle cx="40" cy="49" r="8.5" fill="white" />
            <Circle cx="40" cy="49" r="6.5" fill={`url(#${uid}iLG)`} />
            <Ellipse cx="40.5" cy="49" rx="2.5" ry="5.5" fill="#1C1C1E" />
            <Circle cx="44" cy="45" r="2.2" fill="white" />
            <Circle cx="60" cy="49" r="8.5" fill="white" />
            <Circle cx="60" cy="49" r="6.5" fill={`url(#${uid}iRG)`} />
            <Ellipse cx="60.5" cy="49" rx="2.5" ry="5.5" fill="#1C1C1E" />
            <Circle cx="64" cy="45" r="2.2" fill="white" />
            {/* Blush */}
            <Ellipse cx="30" cy="58" rx="5.5" ry="3" fill="#FDA4AF" opacity="0.5" />
            <Ellipse cx="70" cy="58" rx="5.5" ry="3" fill="#FDA4AF" opacity="0.5" />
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

        {/* ── MOUTH — changes by stage ── */}
        {stage === 0 && (
          // Hungry open O mouth
          <>
            <Ellipse cx="50" cy="69" rx="4" ry="3" fill={GSH} opacity="0.7" />
            <Ellipse cx="50" cy="69" rx="2.5" ry="1.8" fill="white" opacity="0.25" />
          </>
        )}
        {stage === 1 && (
          // Determined flat line
          <Path d="M 44 68 L 56 68" stroke={GBOD} strokeWidth="2" strokeLinecap="round" />
        )}
        {stage === 2 && (
          // Confident slight smirk (right side only curls up)
          <Path d="M 44 68 Q 50 70 56 67" stroke={GBOD} strokeWidth="1.8" strokeLinecap="round" fill="none" />
        )}
        {stage === 3 && (
          // Pumped huge grin
          <Path d="M 40 67 Q 50 76 60 67" stroke={GBOD} strokeWidth="2.5" strokeLinecap="round" fill="none" />
        )}
      </Svg>
    </Animated.View>
  )
}
