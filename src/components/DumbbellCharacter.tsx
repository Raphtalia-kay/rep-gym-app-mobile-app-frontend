import { useEffect } from 'react'
import Svg, { Rect, Circle, Path, Ellipse } from 'react-native-svg'
import Animated, {
  useSharedValue, useAnimatedStyle,
  withRepeat, withSequence, withTiming,
} from 'react-native-reanimated'

export type GymCatPose = 'default' | 'workout' | 'protein' | 'steps'

type Props = {
  size?: number
  pose?: GymCatPose
}

export default function GymCat({ size = 120, pose = 'default' }: Props) {
  const bounceY = useSharedValue(0)
  const rotate = useSharedValue(0)

  useEffect(() => {
    bounceY.value = 0
    rotate.value = 0

    if (pose === 'workout') {
      bounceY.value = withRepeat(
        withSequence(
          withTiming(-14, { duration: 500 }),
          withTiming(0, { duration: 500 }),
        ),
        -1, false
      )
    } else if (pose === 'steps') {
      bounceY.value = withRepeat(
        withSequence(
          withTiming(-5, { duration: 400 }),
          withTiming(-2, { duration: 400 }),
        ),
        -1, false
      )
      rotate.value = withRepeat(
        withSequence(
          withTiming(-5, { duration: 400 }),
          withTiming(5, { duration: 400 }),
        ),
        -1, false
      )
    } else {
      bounceY.value = withRepeat(
        withSequence(
          withTiming(-8, { duration: 900 }),
          withTiming(0, { duration: 900 }),
        ),
        -1, false
      )
    }
  }, [pose])

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: bounceY.value },
      { rotate: `${rotate.value}deg` },
    ],
  }))

  const h = Math.round(size * 1.2)

  return (
    <Animated.View style={[animStyle, { width: size, height: h }]}>
      <Svg width={size} height={h} viewBox="0 0 100 120">

        {/* ── 1. TAIL ── */}
        {pose === 'steps' ? (
          <Path d="M 65 92 Q 76 76 70 60" stroke="#222" strokeWidth="8" strokeLinecap="round" fill="none" />
        ) : (
          <Path d="M 66 93 Q 86 80 83 62 Q 80 48 88 44" stroke="#222" strokeWidth="8" strokeLinecap="round" fill="none" />
        )}

        {/* ── 2. STEP LEGS (behind body) ── */}
        {pose === 'steps' && (
          <>
            <Path d="M 42 100 Q 35 110 29 116" stroke="#222" strokeWidth="9" strokeLinecap="round" fill="none" />
            <Ellipse cx="28" cy="117" rx="7" ry="4" fill="#222" />
            <Path d="M 58 100 Q 65 110 71 116" stroke="#222" strokeWidth="9" strokeLinecap="round" fill="none" />
            <Ellipse cx="72" cy="117" rx="7" ry="4" fill="#222" />
          </>
        )}

        {/* ── 3. WORKOUT ARMS (behind head) ── */}
        {pose === 'workout' && (
          <>
            <Path d="M 32 80 Q 18 60 13 22" stroke="#2C2C2E" strokeWidth="9" strokeLinecap="round" fill="none" />
            <Path d="M 68 80 Q 82 60 87 22" stroke="#2C2C2E" strokeWidth="9" strokeLinecap="round" fill="none" />
          </>
        )}

        {/* ── 4. BODY ── */}
        <Ellipse cx="50" cy="90" rx="20" ry="18" fill="#2C2C2E" />
        {/* belly patch */}
        <Ellipse cx="50" cy="91" rx="12" ry="11" fill="#383838" />

        {/* ── 5. HEAD ── */}
        <Circle cx="50" cy="52" r="25" fill="#2C2C2E" />

        {/* ── 6. COLLAR ── */}
        <Path d="M 29 76 Q 50 83 71 76" stroke="#A3E635" strokeWidth="9" strokeLinecap="round" fill="none" />
        {/* tag */}
        <Circle cx="50" cy="80" r="5" fill="#65A30D" />
        <Circle cx="51.5" cy="78.5" r="1.5" fill="#A3E635" />

        {/* ── 7. EARS (outer + inner) ── */}
        <Path d="M 26 42 L 18 17 L 43 34 Z" fill="#2C2C2E" />
        <Path d="M 74 42 L 82 17 L 57 34 Z" fill="#2C2C2E" />
        <Path d="M 29 40 L 23 22 L 41 33 Z" fill="#FF9EB5" />
        <Path d="M 71 40 L 77 22 L 59 33 Z" fill="#FF9EB5" />

        {/* ── 8. EYES ── */}
        {pose === 'protein' ? (
          // closed happy crescents
          <>
            <Path d="M 33 49 Q 40 42 47 49" stroke="#3A3A3C" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            <Path d="M 53 49 Q 60 42 67 49" stroke="#3A3A3C" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          </>
        ) : (
          // open amber eyes with slit pupils
          <>
            <Circle cx="40" cy="49" r={pose === 'workout' ? 8 : 7.5} fill="white" />
            <Circle cx="40" cy="49" r={pose === 'workout' ? 6 : 5.5} fill="#FBBF24" />
            <Ellipse cx="40.5" cy="49" rx={pose === 'workout' ? 2.5 : 2} ry={pose === 'workout' ? 5 : 4.5} fill="#1C1C1E" />
            <Circle cx="43" cy="46" r="1.5" fill="white" />

            <Circle cx="60" cy="49" r={pose === 'workout' ? 8 : 7.5} fill="white" />
            <Circle cx="60" cy="49" r={pose === 'workout' ? 6 : 5.5} fill="#FBBF24" />
            <Ellipse cx="60.5" cy="49" rx={pose === 'workout' ? 2.5 : 2} ry={pose === 'workout' ? 5 : 4.5} fill="#1C1C1E" />
            <Circle cx="63" cy="46" r="1.5" fill="white" />
          </>
        )}

        {/* ── 9. WHISKERS ── */}
        <Path d="M 36 59 L 19 55" stroke="#484848" strokeWidth="1" strokeLinecap="round" />
        <Path d="M 36 62 L 19 62" stroke="#484848" strokeWidth="1" strokeLinecap="round" />
        <Path d="M 36 65 L 19 70" stroke="#484848" strokeWidth="1" strokeLinecap="round" />
        <Path d="M 64 59 L 81 55" stroke="#484848" strokeWidth="1" strokeLinecap="round" />
        <Path d="M 64 62 L 81 62" stroke="#484848" strokeWidth="1" strokeLinecap="round" />
        <Path d="M 64 65 L 81 70" stroke="#484848" strokeWidth="1" strokeLinecap="round" />

        {/* ── 10. NOSE ── */}
        <Ellipse cx="50" cy="61" rx="3" ry="2.5" fill="#FF9B9B" />

        {/* ── 11. MOUTH ── */}
        {(pose === 'default' || pose === 'steps') && (
          <Path d="M 44 67 Q 47 71 50 68 Q 53 71 56 67" stroke="#3A3A3C" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        )}
        {pose === 'workout' && (
          <Path d="M 38 66 Q 50 76 62 66" stroke="#3A3A3C" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        )}
        {pose === 'protein' && (
          <Path d="M 37 66 Q 50 77 63 66" stroke="#3A3A3C" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        )}

        {/* ── 12. FRONT PAWS (sitting) ── */}
        {(pose === 'default' || pose === 'protein') && (
          <>
            <Ellipse cx="40" cy="104" rx="9" ry="6" fill="#2C2C2E" />
            <Ellipse cx="60" cy="104" rx="9" ry="6" fill="#2C2C2E" />
          </>
        )}

        {/* ── 13. BARBELL (workout) — rendered last so paws are over weights ── */}
        {pose === 'workout' && (
          <>
            <Path d="M 14 15 L 86 15" stroke="#3A3A3C" strokeWidth="4" strokeLinecap="round" />
            {/* left weight */}
            <Circle cx="10" cy="15" r="8" fill="#1C1C1E" />
            <Circle cx="10" cy="15" r="5.5" fill="#2C2C2E" />
            {/* right weight */}
            <Circle cx="90" cy="15" r="8" fill="#1C1C1E" />
            <Circle cx="90" cy="15" r="5.5" fill="#2C2C2E" />
            {/* paws gripping bar */}
            <Circle cx="14" cy="21" r="6" fill="#2C2C2E" />
            <Circle cx="86" cy="21" r="6" fill="#2C2C2E" />
          </>
        )}

        {/* ── 14. PROTEIN SHAKER ── */}
        {pose === 'protein' && (
          <>
            {/* arm */}
            <Path d="M 68 82 Q 82 75 87 67" stroke="#2C2C2E" strokeWidth="9" strokeLinecap="round" fill="none" />
            {/* shaker body */}
            <Rect x="84" y="56" width="13" height="24" rx="4" fill="#84CC16" />
            {/* lid */}
            <Rect x="85" y="51" width="11" height="7" rx="3" fill="#65A30D" />
            {/* straw */}
            <Path d="M 91 51 L 95 41" stroke="#374151" strokeWidth="2" strokeLinecap="round" />
          </>
        )}

        {/* ── 15. MOTION LINES (steps) ── */}
        {pose === 'steps' && (
          <>
            <Path d="M 5 57 L 18 57" stroke="#A3E635" strokeWidth="2.5" strokeLinecap="round" opacity="0.65" />
            <Path d="M 3 65 L 16 65" stroke="#A3E635" strokeWidth="2.5" strokeLinecap="round" opacity="0.45" />
            <Path d="M 7 73 L 20 73" stroke="#A3E635" strokeWidth="2.5" strokeLinecap="round" opacity="0.3" />
          </>
        )}

      </Svg>
    </Animated.View>
  )
}
