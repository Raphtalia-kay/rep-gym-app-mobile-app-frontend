import { useEffect } from 'react'
import Svg, { Defs, RadialGradient, LinearGradient, Stop, Rect, Circle, Path, Ellipse } from 'react-native-svg'
import Animated, {
  useSharedValue, useAnimatedStyle,
  withRepeat, withSequence, withTiming,
} from 'react-native-reanimated'

export type GymCatPose = 'default' | 'workout' | 'protein' | 'steps'

const DARK_CAT = {
  bodyHi: '#525252', body: '#2C2C2E', bodyShadow: '#0A0A0C',
  bellyHi: '#606060', belly: '#383838', bellyShadow: '#181818',
  shadow: '#111111', earInner: '#FF9EB5',
  whisker: '#484848', mouth: '#3A3A3C',
  collar: '#A3E635', collarDark: '#65A30D',
}

const LIGHT_CAT = {
  bodyHi: '#FFFFFF', body: '#EFEFEF', bodyShadow: '#B0B0B8',
  bellyHi: '#FFFFFF', belly: '#FAFAFA', bellyShadow: '#CCCCCC',
  shadow: '#B8B8B8', earInner: '#FFB3C8',
  whisker: '#CCCCCC', mouth: '#AAAAAA',
  collar: '#A3E635', collarDark: '#65A30D',
}

type Props = {
  size?: number
  pose?: GymCatPose
  isDark?: boolean
}

export default function GymCat({ size = 120, pose = 'default', isDark = true }: Props) {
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
          withTiming(-12, { duration: 450 }),
          withTiming(0, { duration: 450 }),
        ),
        -1, false
      )
    } else if (pose === 'steps') {
      bounceY.value = withRepeat(
        withSequence(
          withTiming(-5, { duration: 380 }),
          withTiming(-2, { duration: 380 }),
        ),
        -1, false
      )
      rotate.value = withRepeat(
        withSequence(
          withTiming(-4, { duration: 380 }),
          withTiming(4, { duration: 380 }),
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

        <Defs>
          {/* Head */}
          <RadialGradient id="headGrad" cx="35" cy="34" r="36" fx="35" fy="34" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={c.bodyHi} />
            <Stop offset="0.55" stopColor={c.body} />
            <Stop offset="1" stopColor={c.bodyShadow} />
          </RadialGradient>
          {/* Body */}
          <RadialGradient id="bodyGrad" cx="36" cy="76" r="30" fx="36" fy="76" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={c.bodyHi} />
            <Stop offset="0.5" stopColor={c.body} />
            <Stop offset="1" stopColor={c.bodyShadow} />
          </RadialGradient>
          {/* Belly */}
          <RadialGradient id="bellyGrad" cx="42" cy="85" r="20" fx="42" fy="85" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={c.bellyHi} />
            <Stop offset="0.5" stopColor={c.belly} />
            <Stop offset="1" stopColor={c.bellyShadow} />
          </RadialGradient>
          {/* Left paw */}
          <RadialGradient id="pawLGrad" cx="34" cy="100" r="13" fx="34" fy="100" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={c.bodyHi} />
            <Stop offset="1" stopColor={c.bodyShadow} />
          </RadialGradient>
          {/* Right paw */}
          <RadialGradient id="pawRGrad" cx="56" cy="100" r="13" fx="56" fy="100" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={c.bodyHi} />
            <Stop offset="1" stopColor={c.bodyShadow} />
          </RadialGradient>
          {/* Left ear */}
          <LinearGradient id="earLGrad" x1="17" y1="14" x2="40" y2="38" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={c.bodyHi} />
            <Stop offset="1" stopColor={c.bodyShadow} />
          </LinearGradient>
          {/* Right ear */}
          <LinearGradient id="earRGrad" x1="83" y1="14" x2="60" y2="38" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={c.bodyHi} />
            <Stop offset="1" stopColor={c.bodyShadow} />
          </LinearGradient>
          {/* Ear inner */}
          <LinearGradient id="earInnerLGrad" x1="22" y1="18" x2="38" y2="36" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFE0EA" />
            <Stop offset="1" stopColor={c.earInner} />
          </LinearGradient>
          <LinearGradient id="earInnerRGrad" x1="78" y1="18" x2="62" y2="36" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFE0EA" />
            <Stop offset="1" stopColor={c.earInner} />
          </LinearGradient>
          {/* Nose */}
          <RadialGradient id="noseGrad" cx="49" cy="62" r="4" fx="49" fy="62" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFCECE" />
            <Stop offset="1" stopColor="#FF7B7B" />
          </RadialGradient>
          {/* Collar tag */}
          <RadialGradient id="tagGrad" cx="48" cy="80" r="7" fx="48" fy="80" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={c.collar} />
            <Stop offset="1" stopColor={c.collarDark} />
          </RadialGradient>
          {/* Barbell weights */}
          <RadialGradient id="weightLGrad" cx="7" cy="11" r="9" fx="7" fy="11" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={c.bodyHi} />
            <Stop offset="1" stopColor={c.bodyShadow} />
          </RadialGradient>
          <RadialGradient id="weightRGrad" cx="87" cy="11" r="9" fx="87" fy="11" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={c.bodyHi} />
            <Stop offset="1" stopColor={c.bodyShadow} />
          </RadialGradient>
          {/* Shaker */}
          <LinearGradient id="shakerGrad" x1="84" y1="68" x2="97" y2="68" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#BEF264" />
            <Stop offset="0.45" stopColor="#84CC16" />
            <Stop offset="1" stopColor="#365314" />
          </LinearGradient>
          <LinearGradient id="shakerLidGrad" x1="85" y1="54" x2="96" y2="54" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#A3E635" />
            <Stop offset="1" stopColor="#365314" />
          </LinearGradient>
        </Defs>

        {/* ── GROUND SHADOW ── */}
        {(pose === 'default' || pose === 'protein') && (
          <Ellipse cx="50" cy="117" rx="24" ry="4" fill="#000000" opacity="0.1" />
        )}

        {/* ── TAIL ── */}
        {pose === 'steps' ? (
          <Path d="M 66 90 Q 76 74 70 58" stroke={c.bodyShadow} strokeWidth="8" strokeLinecap="round" fill="none" />
        ) : (
          <Path d="M 67 91 Q 85 78 82 60 Q 79 46 87 42" stroke={c.bodyShadow} strokeWidth="8" strokeLinecap="round" fill="none" />
        )}

        {/* ── STEP LEGS ── */}
        {pose === 'steps' && (
          <>
            <Path d="M 42 100 Q 34 110 28 116" stroke={c.shadow} strokeWidth="10" strokeLinecap="round" fill="none" />
            <Ellipse cx="27" cy="117" rx="8" ry="4.5" fill={c.shadow} />
            <Path d="M 58 100 Q 66 110 72 116" stroke={c.shadow} strokeWidth="10" strokeLinecap="round" fill="none" />
            <Ellipse cx="73" cy="117" rx="8" ry="4.5" fill={c.shadow} />
          </>
        )}

        {/* ── WORKOUT ARMS ── */}
        {pose === 'workout' && (
          <>
            <Path d="M 30 82 Q 15 62 11 20" stroke={c.body} strokeWidth="10" strokeLinecap="round" fill="none" />
            <Path d="M 70 82 Q 85 62 89 20" stroke={c.body} strokeWidth="10" strokeLinecap="round" fill="none" />
          </>
        )}

        {/* ── BODY ── */}
        <Ellipse cx="50" cy="89" rx="23" ry="20" fill="url(#bodyGrad)" />
        <Ellipse cx="41" cy="81" rx="8" ry="5.5" fill="white" opacity="0.17" />

        {/* ── BELLY ── */}
        <Ellipse cx="50" cy="91" rx="14" ry="13" fill="url(#bellyGrad)" />

        {/* ── HEAD (bigger, rounder) ── */}
        <Circle cx="50" cy="46" r="28" fill="url(#headGrad)" />
        <Ellipse cx="38" cy="35" rx="10" ry="7" fill="white" opacity="0.2" />

        {/* ── COLLAR ── */}
        <Path d="M 28 76 Q 50 84 72 76" stroke={c.collar} strokeWidth="10" strokeLinecap="round" fill="none" />
        <Path d="M 28 76 Q 50 84 72 76" stroke={c.collarDark} strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.4" />
        <Circle cx="50" cy="81" r="5.5" fill="url(#tagGrad)" />
        <Circle cx="51.5" cy="79.5" r="1.4" fill="white" opacity="0.75" />

        {/* ── EARS ── */}
        <Path d="M 24 36 L 17 12 L 42 28 Z" fill="url(#earLGrad)" />
        <Path d="M 76 36 L 83 12 L 58 28 Z" fill="url(#earRGrad)" />
        <Path d="M 27 34 L 21 16 L 39 27 Z" fill="url(#earInnerLGrad)" />
        <Path d="M 73 34 L 79 16 L 61 27 Z" fill="url(#earInnerRGrad)" />

        {/* ── EYES — cute simple dots ── */}
        {pose === 'protein' ? (
          // happy closed crescents
          <>
            <Path d="M 33 46 Q 40 39 47 46" stroke={c.mouth} strokeWidth="2.5" strokeLinecap="round" fill="none" />
            <Path d="M 53 46 Q 60 39 67 46" stroke={c.mouth} strokeWidth="2.5" strokeLinecap="round" fill="none" />
          </>
        ) : (
          <>
            {/* left eye */}
            <Circle cx="40" cy="45" r={pose === 'workout' ? 5 : 4.5} fill="#1C1C1E" />
            <Circle cx="42" cy="42.5" r="1.5" fill="white" />
            {/* right eye */}
            <Circle cx="60" cy="45" r={pose === 'workout' ? 5 : 4.5} fill="#1C1C1E" />
            <Circle cx="62" cy="42.5" r="1.5" fill="white" />
          </>
        )}

        {/* ── BLUSH (inspired by reference) ── */}
        <Ellipse cx="27" cy="54" rx="9" ry="5.5" fill="#FF9B9B" opacity="0.38" />
        <Ellipse cx="73" cy="54" rx="9" ry="5.5" fill="#FF9B9B" opacity="0.38" />

        {/* ── WHISKERS ── */}
        <Path d="M 36 56 L 18 52" stroke={c.whisker} strokeWidth="1.1" strokeLinecap="round" />
        <Path d="M 36 59 L 18 59" stroke={c.whisker} strokeWidth="1.1" strokeLinecap="round" />
        <Path d="M 36 62 L 18 67" stroke={c.whisker} strokeWidth="1.1" strokeLinecap="round" />
        <Path d="M 64 56 L 82 52" stroke={c.whisker} strokeWidth="1.1" strokeLinecap="round" />
        <Path d="M 64 59 L 82 59" stroke={c.whisker} strokeWidth="1.1" strokeLinecap="round" />
        <Path d="M 64 62 L 82 67" stroke={c.whisker} strokeWidth="1.1" strokeLinecap="round" />

        {/* ── NOSE ── */}
        <Path d="M 47 61 L 50 65 L 53 61 Z" fill="url(#noseGrad)" />

        {/* ── MOUTH ── */}
        {(pose === 'default' || pose === 'steps') && (
          <Path d="M 44 67 Q 47 71 50 68 Q 53 71 56 67" stroke={c.mouth} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        )}
        {pose === 'workout' && (
          <Path d="M 38 67 Q 50 77 62 67" stroke={c.mouth} strokeWidth="2.5" strokeLinecap="round" fill="none" />
        )}
        {pose === 'protein' && (
          <Path d="M 37 67 Q 50 78 63 67" stroke={c.mouth} strokeWidth="2.5" strokeLinecap="round" fill="none" />
        )}

        {/* ── FRONT PAWS with toe pads ── */}
        {(pose === 'default' || pose === 'protein') && (
          <>
            {/* left paw */}
            <Ellipse cx="39" cy="105" rx="10" ry="7" fill="url(#pawLGrad)" />
            <Circle cx="34" cy="101" r="2.2" fill={c.earInner} opacity="0.7" />
            <Circle cx="39" cy="100" r="2.2" fill={c.earInner} opacity="0.7" />
            <Circle cx="44" cy="101" r="2.2" fill={c.earInner} opacity="0.7" />
            {/* right paw */}
            <Ellipse cx="61" cy="105" rx="10" ry="7" fill="url(#pawRGrad)" />
            <Circle cx="56" cy="101" r="2.2" fill={c.earInner} opacity="0.7" />
            <Circle cx="61" cy="100" r="2.2" fill={c.earInner} opacity="0.7" />
            <Circle cx="66" cy="101" r="2.2" fill={c.earInner} opacity="0.7" />
          </>
        )}

        {/* ── BARBELL ── */}
        {pose === 'workout' && (
          <>
            <Path d="M 14 14 L 86 14" stroke={c.mouth} strokeWidth="4" strokeLinecap="round" />
            <Circle cx="10" cy="14" r="8" fill={c.shadow} />
            <Circle cx="10" cy="14" r="5.5" fill="url(#weightLGrad)" />
            <Ellipse cx="8" cy="11" rx="2" ry="1.5" fill="white" opacity="0.3" />
            <Circle cx="90" cy="14" r="8" fill={c.shadow} />
            <Circle cx="90" cy="14" r="5.5" fill="url(#weightRGrad)" />
            <Ellipse cx="88" cy="11" rx="2" ry="1.5" fill="white" opacity="0.3" />
            {/* gripping paws */}
            <Circle cx="14" cy="21" r="6.5" fill="url(#pawLGrad)" />
            <Circle cx="86" cy="21" r="6.5" fill="url(#pawRGrad)" />
          </>
        )}

        {/* ── PROTEIN SHAKER ── */}
        {pose === 'protein' && (
          <>
            <Path d="M 68 83 Q 83 76 88 68" stroke={c.body} strokeWidth="10" strokeLinecap="round" fill="none" />
            <Rect x="84" y="57" width="13" height="24" rx="4" fill="url(#shakerGrad)" />
            <Rect x="86" y="59" width="3" height="18" rx="1.5" fill="white" opacity="0.25" />
            <Rect x="85" y="52" width="11" height="7" rx="3" fill="url(#shakerLidGrad)" />
            <Path d="M 91 52 L 95 42" stroke="#374151" strokeWidth="2" strokeLinecap="round" />
          </>
        )}

        {/* ── MOTION LINES ── */}
        {pose === 'steps' && (
          <>
            <Path d="M 4 56 L 17 56" stroke="#A3E635" strokeWidth="2.5" strokeLinecap="round" opacity="0.65" />
            <Path d="M 2 64 L 15 64" stroke="#A3E635" strokeWidth="2.5" strokeLinecap="round" opacity="0.45" />
            <Path d="M 6 72 L 19 72" stroke="#A3E635" strokeWidth="2.5" strokeLinecap="round" opacity="0.3" />
          </>
        )}

      </Svg>
    </Animated.View>
  )
}
