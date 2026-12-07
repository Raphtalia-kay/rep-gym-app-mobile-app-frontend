import { useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react'
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native'
import { Image } from 'expo-image'
import { ArrowRight, Check, ChevronLeft } from 'lucide-react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/context/theme'
import { HOME_WALKTHROUGH_STEPS } from '@/hooks/use-home-walkthrough'

const titles = { workout: 'home.logWorkout', meal: 'nutrition.addMeal', steps: 'home.steps' }
const cats = {
  workout: require('@/assets/images/cats/rep-walkthrough-workout.png'),
  meal: require('@/assets/images/cats/rep-walkthrough-lunch.png'),
  steps: require('@/assets/images/cats/rep-walkthrough-steps.png'),
}

type Target = Pick<ComponentRef<typeof View>, 'measureInWindow'>
type Bounds = { x: number; y: number; width: number; height: number }

type Props = {
  index: number
  target: RefObject<Target | null>
  layoutKey: string
  onReposition: (delta: number) => boolean
  onMove: (index: number) => void
  onFinish: () => void
}

export default function HomeWalkthrough({ index, target, layoutKey, onReposition, onMove, onFinish }: Props) {
  const { t } = useTranslation()
  const { colors, isDark } = useTheme()
  const { width, height, fontScale } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const overlay = useRef<ComponentRef<typeof View>>(null)
  const [viewport, setViewport] = useState({ width: 0, height: 0 })
  const [panelTop, setPanelTop] = useState<number | null>(null)
  const [spotlight, setSpotlight] = useState<{ index: number; bounds: Bounds } | null>(null)
  const step = HOME_WALKTHROUGH_STEPS[index]
  const isLast = index === HOME_WALKTHROUGH_STEPS.length - 1
  const artSize = width < 370 || fontScale >= 1.4 ? 80 : 106
  const outline = isDark ? '#F4B869' : colors.accent
  const bodyColor = isDark ? '#DDD0C5' : colors.textSecondary
  const panelInset = Math.max(18, ((viewport.width || width) - 460) / 2)

  useEffect(() => {
    if (!viewport.width || panelTop === null) return
    let active = true
    let frame = 0
    const availableBottom = panelTop - 8

    function measure(canReposition: boolean) {
      overlay.current?.measureInWindow((left, top) => {
        target.current?.measureInWindow((targetLeft, targetTop, targetWidth, targetHeight) => {
          if (!active || targetWidth <= 0 || targetHeight <= 0) return
          const padding = 4
          const y = targetTop - top - padding
          const bottom = y + targetHeight + padding * 2
          const minY = insets.top + 4
          const delta = bottom > availableBottom ? bottom - availableBottom : Math.min(0, y - minY)
          if (canReposition && Math.abs(delta) > 1 && onReposition(delta)) {
            frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => measure(false)) })
            return
          }

          const x = Math.max(0, targetLeft - left - padding)
          const right = Math.min(viewport.width, targetLeft - left + targetWidth + padding)
          const visibleY = Math.max(minY, y)
          const visibleBottom = Math.min(availableBottom, bottom)
          setSpotlight(right > x && visibleBottom > visibleY
            ? { index, bounds: { x, y: visibleY, width: right - x, height: visibleBottom - visibleY } }
            : null)
        })
      })
    }

    frame = requestAnimationFrame(() => measure(true))
    return () => { active = false; cancelAnimationFrame(frame) }
  }, [index, target, viewport.width, viewport.height, panelTop, insets.top, layoutKey, onReposition])

  const cutout = spotlight?.index === index ? spotlight.bounds : null
  const sideBottom = cutout ? cutout.y + cutout.height : insets.top

  return (
    <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={onFinish}>
      <View
        ref={overlay}
        collapsable={false}
        onLayout={({ nativeEvent: { layout } }) => setViewport({ width: layout.width, height: layout.height })}
        style={styles.overlay}
      >
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {cutout ? (
            <>
              <View style={[styles.shade, { top: insets.top, left: 0, right: 0, height: cutout.y - insets.top }]} />
              <View style={[styles.shade, { top: cutout.y, left: 0, width: cutout.x, height: cutout.height }]} />
              <View style={[styles.shade, { top: cutout.y, left: cutout.x + cutout.width, right: 0, height: cutout.height }]} />
              <View style={[styles.shade, { top: sideBottom, left: 0, right: 0, bottom: 0 }]} />
              <View testID="home-walkthrough-spotlight" style={[styles.outline, { left: cutout.x, top: cutout.y, width: cutout.width, height: cutout.height, borderColor: outline }]} />
            </>
          ) : <View style={[styles.shade, { top: insets.top, left: 0, right: 0, bottom: 0 }]} />}
        </View>

        <View
          accessibilityViewIsModal
          onLayout={event => setPanelTop(event.nativeEvent.layout.y)}
          style={[
            styles.panel,
            {
              left: panelInset,
              right: panelInset,
              bottom: insets.bottom + 14,
              maxHeight: Math.min((viewport.height || height) * 0.68, 420),
              backgroundColor: isDark ? '#1C1714' : '#FBF3E8',
              borderColor: isDark ? '#735130' : '#D7AB78',
            },
          ]}
        >
          <View style={styles.top}>
            <View style={[styles.badge, { backgroundColor: isDark ? '#342519' : '#EFD8B9' }]}>
              <Text style={[styles.progressLabel, { color: isDark ? '#F4C588' : '#65401F' }]}>
                {t('homeWalkthrough.progress', { current: index + 1, total: HOME_WALKTHROUGH_STEPS.length })}
              </Text>
            </View>
            <TouchableOpacity accessibilityRole="button" onPress={onFinish} style={styles.skip}>
              <Text style={[styles.actionText, { color: bodyColor }]}>{t('onboarding.skip')}</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.bodyScroll} keyboardShouldPersistTaps="handled">
            <View style={styles.body} accessibilityLiveRegion="polite">
              <View style={styles.copy}>
                <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>{t(titles[step])}</Text>
                <Text style={[styles.description, { color: bodyColor }]}>{t(`homeWalkthrough.${step}`)}</Text>
              </View>
              <View style={[styles.cat, { width: artSize, height: artSize }]}>
                <View style={[styles.catBackdrop, { backgroundColor: isDark ? '#3E2A1A' : '#EBD3B1' }]} />
                <Image source={cats[step]} style={StyleSheet.absoluteFill} contentFit="contain" accessible={false} />
              </View>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            {index > 0 && (
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => onMove(index - 1)}
                style={[styles.action, styles.back, { borderColor: isDark ? '#684A32' : '#C59A69' }]}
              >
                <ChevronLeft size={16} color={colors.textPrimary} />
                <Text style={[styles.actionText, { color: colors.textPrimary }]}>{t('common.back')}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              accessibilityRole="button"
              onPress={isLast ? onFinish : () => onMove(index + 1)}
              style={[styles.action, styles.primaryAction, { backgroundColor: colors.btnPrimary }]}
            >
              <Text style={[styles.actionText, { color: colors.btnPrimaryText }]}>{t(isLast ? 'common.done' : 'onboarding.next')}</Text>
              {isLast ? <Check size={16} color={colors.btnPrimaryText} /> : <ArrowRight size={16} color={colors.btnPrimaryText} />}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  overlay: { flex: 1 },
  shade: { position: 'absolute', backgroundColor: '#000000AF' },
  outline: { position: 'absolute', borderWidth: 2, borderRadius: 16 },
  panel: { position: 'absolute', padding: 16, gap: 10, borderRadius: 22, borderWidth: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  badge: { flexShrink: 1, borderRadius: 20, paddingHorizontal: 11, paddingVertical: 6 },
  progressLabel: { fontSize: 12, fontWeight: '700' },
  bodyScroll: { flexGrow: 0, flexShrink: 1 },
  body: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  copy: { flex: 1, gap: 6 },
  title: { fontSize: 24, fontWeight: '800' },
  description: { fontSize: 14, lineHeight: 20 },
  cat: { flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  catBackdrop: { width: '86%', height: '86%', borderRadius: 100 },
  footer: { flexDirection: 'row', gap: 8, marginTop: 4 },
  skip: { minHeight: 44, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  action: { minHeight: 48, flexDirection: 'row', gap: 6, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  back: { borderWidth: 1, borderRadius: 12 },
  primaryAction: { flex: 1, borderRadius: 12 },
  actionText: { fontSize: 14, fontWeight: '700' },
})
