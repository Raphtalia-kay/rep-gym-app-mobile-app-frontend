import { useEffect, useId } from 'react'
import Svg, { Defs, RadialGradient, LinearGradient, Stop, Rect, Circle, Path, Ellipse } from 'react-native-svg'
import Animated, {
  useSharedValue, useAnimatedStyle,
  withRepeat, withSequence, withTiming,
} from 'react-native-reanimated'

export type GymCatPose = 'default' | 'workout' | 'protein' | 'steps'

const DARK_CAT = {
  bodyHi: '#525252', body: '#2C2C2E', bodyShadow: '#0A0A0C',
  bellyHi: '#606060', belly: '#383838', bellyShadow: '#181818',
  shadow: '#111111',
  earInner: '#FF9EB5',
  whisker: '#484848', mouth: '#3A3A3C',
}

const LIGHT_CAT = {
  bodyHi: '#FFFFFF', body: '#EFEFEF', bodyShadow: '#B0B0B8',
  bellyHi: '#FFFFFF', belly: '#FAFAFA', bellyShadow: '#CCCCCC',
  shadow: '#B8B8B8',
  earInner: '#FFB3C8',
  whisker: '#AAAAAA', mouth: '#888888',
}

type Props = {
  size?: number
  pose?: GymCatPose
  isDark?: boolean
}

export default function GymCat({ size = 120, pose = 'default', isDark = true }: Props) {
  const uid = useId().replace(/:/g, '')
  const c = isDark ? LIGHT_CAT : DARK_CAT
  const bounceY = useSharedValue(0)
  const bounceX = useSharedValue(0)
  const rotate = useSharedValue(0)

  useEffect(() => {
    bounceY.value = 0
    bounceX.value = 0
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
          withTiming(-5, { duration: 1400 }),
          withTiming(0, { duration: 1400 }),
        ),
        -1, false
      )
      rotate.value = withRepeat(
        withSequence(
          withTiming(0, { duration: 600 }),
          withTiming(-3, { duration: 1100 }),
          withTiming(0, { duration: 700 }),
          withTiming(2.5, { duration: 1000 }),
          withTiming(0, { duration: 700 }),
          withTiming(0, { duration: 1800 }),
        ),
        -1, false
      )
      bounceX.value = withRepeat(
        withSequence(
          withTiming(-3, { duration: 2200 }),
          withTiming(2, { duration: 2400 }),
          withTiming(0, { duration: 1800 }),
        ),
        -1, false
      )
    }
  }, [pose])

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: bounceY.value },
      { translateX: bounceX.value },
      { rotate: `${rotate.value}deg` },
    ],
  }))

  const h = Math.round(size * 1.2)

  return (
    <Animated.View style={[animStyle, { width: size, height: h }]}>
      <Svg width={size} height={h} viewBox="0 0 100 120">

        {/* ── GRADIENTS ── */}
        <Defs>
          {/* Head — radial, light source top-left */}
          <RadialGradient id={`${uid}headGrad`} cx="36" cy="37" r="34" fx="36" fy="37" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={c.bodyHi} />
            <Stop offset="0.55" stopColor={c.body} />
            <Stop offset="1" stopColor={c.bodyShadow} />
          </RadialGradient>
          {/* Body */}
          <RadialGradient id={`${uid}bodyGrad`} cx="38" cy="77" r="26" fx="38" fy="77" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={c.bodyHi} />
            <Stop offset="0.5" stopColor={c.body} />
            <Stop offset="1" stopColor={c.bodyShadow} />
          </RadialGradient>
          {/* Belly */}
          <RadialGradient id={`${uid}bellyGrad`} cx="43" cy="83" r="17" fx="43" fy="83" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={c.bellyHi} />
            <Stop offset="0.5" stopColor={c.belly} />
            <Stop offset="1" stopColor={c.bellyShadow} />
          </RadialGradient>
          {/* Left paw */}
          <RadialGradient id={`${uid}pawLGrad`} cx="35" cy="100" r="12" fx="35" fy="100" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={c.bodyHi} />
            <Stop offset="1" stopColor={c.bodyShadow} />
          </RadialGradient>
          {/* Right paw */}
          <RadialGradient id={`${uid}pawRGrad`} cx="55" cy="100" r="12" fx="55" fy="100" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={c.bodyHi} />
            <Stop offset="1" stopColor={c.bodyShadow} />
          </RadialGradient>
          {/* Left ear */}
          <LinearGradient id={`${uid}earLGrad`} x1="18" y1="17" x2="40" y2="44" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={c.bodyHi} />
            <Stop offset="1" stopColor={c.bodyShadow} />
          </LinearGradient>
          {/* Right ear */}
          <LinearGradient id={`${uid}earRGrad`} x1="82" y1="17" x2="60" y2="44" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={c.bodyHi} />
            <Stop offset="1" stopColor={c.bodyShadow} />
          </LinearGradient>
          {/* Left ear inner */}
          <LinearGradient id={`${uid}earInnerLGrad`} x1="23" y1="22" x2="38" y2="40" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFDDE6" />
            <Stop offset="1" stopColor={c.earInner} />
          </LinearGradient>
          {/* Right ear inner */}
          <LinearGradient id={`${uid}earInnerRGrad`} x1="77" y1="22" x2="62" y2="40" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFDDE6" />
            <Stop offset="1" stopColor={c.earInner} />
          </LinearGradient>
          {/* Left iris */}
          <RadialGradient id={`${uid}irisLGrad`} cx="38" cy="47" r="7" fx="38" fy="47" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FDE68A" />
            <Stop offset="1" stopColor="#D97706" />
          </RadialGradient>
          {/* Right iris */}
          <RadialGradient id={`${uid}irisRGrad`} cx="58" cy="47" r="7" fx="58" fy="47" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FDE68A" />
            <Stop offset="1" stopColor="#D97706" />
          </RadialGradient>
          {/* Nose */}
          <RadialGradient id={`${uid}noseGrad`} cx="49" cy="60" r="4" fx="49" fy="60" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFCECE" />
            <Stop offset="1" stopColor="#FF7B7B" />
          </RadialGradient>
          {/* Collar tag */}
          <RadialGradient id={`${uid}tagGrad`} cx="48" cy="78" r="7" fx="48" fy="78" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#C8FF50" />
            <Stop offset="1" stopColor="#3F6212" />
          </RadialGradient>
          {/* Left barbell weight */}
          <RadialGradient id={`${uid}weightLGrad`} cx="7" cy="11" r="9" fx="7" fy="11" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={c.bodyHi} />
            <Stop offset="1" stopColor={c.bodyShadow} />
          </RadialGradient>
          {/* Right barbell weight */}
          <RadialGradient id={`${uid}weightRGrad`} cx="87" cy="11" r="9" fx="87" fy="11" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={c.bodyHi} />
            <Stop offset="1" stopColor={c.bodyShadow} />
          </RadialGradient>
          {/* Protein shaker */}
          <LinearGradient id={`${uid}shakerGrad`} x1="84" y1="68" x2="97" y2="68" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#BEF264" />
            <Stop offset="0.45" stopColor="#84CC16" />
            <Stop offset="1" stopColor="#365314" />
          </LinearGradient>
          <LinearGradient id={`${uid}shakerLidGrad`} x1="85" y1="54" x2="96" y2="54" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#A3E635" />
            <Stop offset="1" stopColor="#365314" />
          </LinearGradient>
        </Defs>

        {/* ── 1. GROUND SHADOW (sitting poses) ── */}
        {(pose === 'default' || pose === 'protein') && (
          <Ellipse cx="50" cy="116" rx="22" ry="4" fill="#000000" opacity="0.1" />
        )}

        {/* ── 2. TAIL ── */}
        {pose === 'steps' ? (
          <Path d="M 65 92 Q 76 76 70 60" stroke={c.bodyShadow} strokeWidth="8" strokeLinecap="round" fill="none" />
        ) : (
          <Path d="M 66 93 Q 86 80 83 62 Q 80 48 88 44" stroke={c.bodyShadow} strokeWidth="8" strokeLinecap="round" fill="none" />
        )}

        {/* ── 3. STEP LEGS ── */}
        {pose === 'steps' && (
          <>
            <Path d="M 42 100 Q 35 110 29 116" stroke={c.shadow} strokeWidth="9" strokeLinecap="round" fill="none" />
            <Ellipse cx="28" cy="117" rx="7" ry="4" fill={c.shadow} />
            <Path d="M 58 100 Q 65 110 71 116" stroke={c.shadow} strokeWidth="9" strokeLinecap="round" fill="none" />
            <Ellipse cx="72" cy="117" rx="7" ry="4" fill={c.shadow} />
          </>
        )}

        {/* ── 4. WORKOUT ARMS ── */}
        {pose === 'workout' && (
          <>
            <Path d="M 32 80 Q 18 60 13 22" stroke={c.body} strokeWidth="9" strokeLinecap="round" fill="none" />
            <Path d="M 68 80 Q 82 60 87 22" stroke={c.body} strokeWidth="9" strokeLinecap="round" fill="none" />
          </>
        )}

        {/* ── 5. BODY ── */}
        <Ellipse cx="50" cy="90" rx="20" ry="18" fill={`url(#${uid}bodyGrad)`} />
        {/* body highlight */}
        <Ellipse cx="42" cy="82" rx="7" ry="5" fill="white" opacity="0.18" />

        {/* ── 6. BELLY ── */}
        <Ellipse cx="50" cy="91" rx="12" ry="11" fill={`url(#${uid}bellyGrad)`} />

        {/* ── 7. HEAD ── */}
        <Circle cx="50" cy="52" r="25" fill={`url(#${uid}headGrad)`} />
        {/* head highlight */}
        <Ellipse cx="39" cy="41" rx="9" ry="6.5" fill="white" opacity="0.22" />

        {/* ── 8. COLLAR ── */}
        <Path d="M 29 76 Q 50 83 71 76" stroke="#A3E635" strokeWidth="9" strokeLinecap="round" fill="none" />
        <Path d="M 29 76 Q 50 83 71 76" stroke="#65A30D" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.5" />
        {/* tag */}
        <Circle cx="50" cy="80" r="5" fill={`url(#${uid}tagGrad)`} />
        <Circle cx="51.5" cy="78.5" r="1.3" fill="white" opacity="0.7" />

        {/* ── 9. EARS ── */}
        <Path d="M 26 42 L 18 17 L 43 34 Z" fill={`url(#${uid}earLGrad)`} />
        <Path d="M 74 42 L 82 17 L 57 34 Z" fill={`url(#${uid}earRGrad)`} />
        <Path d="M 29 40 L 23 22 L 41 33 Z" fill={`url(#${uid}earInnerLGrad)`} />
        <Path d="M 71 40 L 77 22 L 59 33 Z" fill={`url(#${uid}earInnerRGrad)`} />

        {/* ── 10. EYES ── */}
        {pose === 'protein' ? (
          <>
            <Path d="M 33 49 Q 40 42 47 49" stroke={c.mouth} strokeWidth="2.5" strokeLinecap="round" fill="none" />
            <Path d="M 53 49 Q 60 42 67 49" stroke={c.mouth} strokeWidth="2.5" strokeLinecap="round" fill="none" />
          </>
        ) : (
          <>
            {/* left eye */}
            <Circle cx="40" cy="49" r={pose === 'workout' ? 8 : 7.5} fill="white" />
            <Circle cx="40" cy="49" r={pose === 'workout' ? 6 : 5.5} fill={`url(#${uid}irisLGrad)`} />
            <Ellipse cx="40.5" cy="49" rx={pose === 'workout' ? 2.5 : 2} ry={pose === 'workout' ? 5 : 4.5} fill="#1C1C1E" />
            <Circle cx="43" cy="46" r="1.5" fill="white" />
            {/* right eye */}
            <Circle cx="60" cy="49" r={pose === 'workout' ? 8 : 7.5} fill="white" />
            <Circle cx="60" cy="49" r={pose === 'workout' ? 6 : 5.5} fill={`url(#${uid}irisRGrad)`} />
            <Ellipse cx="60.5" cy="49" rx={pose === 'workout' ? 2.5 : 2} ry={pose === 'workout' ? 5 : 4.5} fill="#1C1C1E" />
            <Circle cx="63" cy="46" r="1.5" fill="white" />
          </>
        )}

        {/* ── 11. WHISKERS ── */}
        <Path d="M 36 59 L 19 55" stroke={c.whisker} strokeWidth="1" strokeLinecap="round" />
        <Path d="M 36 62 L 19 62" stroke={c.whisker} strokeWidth="1" strokeLinecap="round" />
        <Path d="M 36 65 L 19 70" stroke={c.whisker} strokeWidth="1" strokeLinecap="round" />
        <Path d="M 64 59 L 81 55" stroke={c.whisker} strokeWidth="1" strokeLinecap="round" />
        <Path d="M 64 62 L 81 62" stroke={c.whisker} strokeWidth="1" strokeLinecap="round" />
        <Path d="M 64 65 L 81 70" stroke={c.whisker} strokeWidth="1" strokeLinecap="round" />

        {/* ── 12. NOSE ── */}
        <Ellipse cx="50" cy="61" rx="3" ry="2.5" fill={`url(#${uid}noseGrad)`} />

        {/* ── 13. MOUTH ── */}
        {(pose === 'default' || pose === 'steps') && (
          <Path d="M 44 67 Q 47 71 50 68 Q 53 71 56 67" stroke={c.mouth} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        )}
        {pose === 'workout' && (
          <Path d="M 38 66 Q 50 76 62 66" stroke={c.mouth} strokeWidth="2.5" strokeLinecap="round" fill="none" />
        )}
        {pose === 'protein' && (
          <Path d="M 37 66 Q 50 77 63 66" stroke={c.mouth} strokeWidth="2.5" strokeLinecap="round" fill="none" />
        )}

        {/* ── 14. FRONT PAWS ── */}
        {(pose === 'default' || pose === 'protein') && (
          <>
            <Ellipse cx="40" cy="104" rx="9" ry="6" fill={`url(#${uid}pawLGrad)`} />
            <Ellipse cx="60" cy="104" rx="9" ry="6" fill={`url(#${uid}pawRGrad)`} />
            {/* paw toe lines */}
            <Path d="M 37 107 Q 40 109 43 107" stroke={c.bodyShadow} strokeWidth="0.8" strokeLinecap="round" fill="none" opacity="0.5" />
            <Path d="M 57 107 Q 60 109 63 107" stroke={c.bodyShadow} strokeWidth="0.8" strokeLinecap="round" fill="none" opacity="0.5" />
          </>
        )}

        {/* ── 15. BARBELL ── */}
        {pose === 'workout' && (
          <>
            <Path d="M 14 15 L 86 15" stroke={c.mouth} strokeWidth="4" strokeLinecap="round" />
            {/* left weight */}
            <Circle cx="10" cy="15" r="8" fill={c.shadow} />
            <Circle cx="10" cy="15" r="5.5" fill={`url(#${uid}weightLGrad)`} />
            <Ellipse cx="8" cy="12" rx="2" ry="1.5" fill="white" opacity="0.3" />
            {/* right weight */}
            <Circle cx="90" cy="15" r="8" fill={c.shadow} />
            <Circle cx="90" cy="15" r="5.5" fill={`url(#${uid}weightRGrad)`} />
            <Ellipse cx="88" cy="12" rx="2" ry="1.5" fill="white" opacity="0.3" />
            {/* paws */}
            <Circle cx="14" cy="21" r="6" fill={`url(#${uid}pawLGrad)`} />
            <Circle cx="86" cy="21" r="6" fill={`url(#${uid}pawRGrad)`} />
          </>
        )}

        {/* ── 16. PROTEIN SHAKER ── */}
        {pose === 'protein' && (
          <>
            <Path d="M 68 82 Q 82 75 87 67" stroke={c.body} strokeWidth="9" strokeLinecap="round" fill="none" />
            <Rect x="84" y="56" width="13" height="24" rx="4" fill={`url(#${uid}shakerGrad)`} />
            {/* shaker shine */}
            <Rect x="86" y="58" width="3" height="18" rx="1.5" fill="white" opacity="0.25" />
            <Rect x="85" y="51" width="11" height="7" rx="3" fill={`url(#${uid}shakerLidGrad)`} />
            <Path d="M 91 51 L 95 41" stroke="#374151" strokeWidth="2" strokeLinecap="round" />
          </>
        )}

        {/* ── 17. MOTION LINES (steps) ── */}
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
