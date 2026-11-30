import { useState, useMemo, useRef, useEffect } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Modal, Animated, TouchableWithoutFeedback,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChevronLeft, Dumbbell, X, ChevronRight } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import { WORKOUT_TEMPLATES, WorkoutTemplate, templateSelection } from '@/data/templates'

function ExercisePreviewSheet({
  template,
  onClose,
  onUse,
  colors,
}: {
  template: WorkoutTemplate | null
  onClose: () => void
  onUse: () => void
  colors: ThemeColors
}) {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const translateY = useRef(new Animated.Value(600)).current

  useEffect(() => {
    Animated.spring(translateY, {
      toValue: template ? 0 : 600,
      useNativeDriver: true,
      bounciness: 3,
    }).start()
  }, [template])

  if (!template) return null

  const totalSets = template.exercises.reduce((sum, e) => sum + e.sets, 0)

  return (
    <Modal visible={!!template} transparent animationType="none" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={{ ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.6)' }} />
      </TouchableWithoutFeedback>
      <Animated.View style={[{
        position: 'absolute', bottom: 0, left: 0, right: 0,
        backgroundColor: colors.surface,
        borderTopLeftRadius: 24, borderTopRightRadius: 24,
        paddingHorizontal: 20, paddingTop: 12,
        paddingBottom: insets.bottom + 20,
      }, { transform: [{ translateY }] }]}>
        {/* Handle */}
        <View style={{ width: 36, height: 4, backgroundColor: colors.borderMuted, borderRadius: 2, alignSelf: 'center', marginBottom: 20 }} />

        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: template.color + '22', alignItems: 'center', justifyContent: 'center' }}>
              <Dumbbell size={18} color={template.color} />
            </View>
            <View>
              <Text style={{ fontSize: 18, fontWeight: '700', color: colors.textPrimary }}>{template.name}</Text>
              <Text style={{ fontSize: 13, color: colors.textMuted }}>{template.desc}</Text>
            </View>
          </View>
          <TouchableOpacity onPress={onClose} hitSlop={8}>
            <X size={20} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Stats row */}
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16, marginBottom: 16 }}>
          <View style={{ flex: 1, backgroundColor: colors.elevated, borderRadius: 10, padding: 12, borderWidth: 1, borderColor: colors.border, alignItems: 'center' }}>
            <Text style={{ fontSize: 20, fontWeight: '700', color: colors.textPrimary }}>{template.exercises.length}</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>{t('templates.exercises')}</Text>
          </View>
          <View style={{ flex: 1, backgroundColor: colors.elevated, borderRadius: 10, padding: 12, borderWidth: 1, borderColor: colors.border, alignItems: 'center' }}>
            <Text style={{ fontSize: 20, fontWeight: '700', color: colors.textPrimary }}>{totalSets}</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>{t('templates.totalSets')}</Text>
          </View>
        </View>

        {/* Exercise list */}
        <View style={{ backgroundColor: colors.elevated, borderRadius: 12, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', marginBottom: 20 }}>
          {template.exercises.map((ex, idx) => (
            <View key={idx}>
              {idx > 0 && <View style={{ height: 1, backgroundColor: colors.border }} />}
              <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12 }}>
                <View style={{ width: 24, height: 24, borderRadius: 6, backgroundColor: template.color + '22', alignItems: 'center', justifyContent: 'center', marginRight: 10 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: template.color }}>{idx + 1}</Text>
                </View>
                <Text style={{ flex: 1, fontSize: 14, fontWeight: '500', color: colors.textPrimary }}>{ex.exerciseName}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  {ex.sets} × {ex.reps}{ex.weight > 0 ? ` @ ${ex.weight}kg` : ''}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* CTA */}
        <TouchableOpacity
          style={{ backgroundColor: template.color, borderRadius: 14, paddingVertical: 16, alignItems: 'center' }}
          onPress={onUse}
          activeOpacity={0.85}
        >
          <Text style={{ fontSize: 15, fontWeight: '700', color: '#000' }}>{t('templates.useTemplate')}</Text>
        </TouchableOpacity>
      </Animated.View>
    </Modal>
  )
}

export default function TemplatesScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const { t } = useTranslation()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const [preview, setPreview] = useState<WorkoutTemplate | null>(null)

  function handleUse() {
    if (!preview) return
    const id = preview.id
    setPreview(null)
    setTimeout(() => {
      templateSelection.pending = id
      router.navigate('/(tabs)/workout')
    }, 150)
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/(home)')}
          hitSlop={8}
        >
          <ChevronLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('templates.title')}</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionLabel}>{t('templates.quickStart')}</Text>

        {WORKOUT_TEMPLATES.map(template => {
          const totalSets = template.exercises.reduce((s, e) => s + e.sets, 0)
          return (
            <TouchableOpacity
              key={template.id}
              style={styles.card}
              onPress={() => setPreview(template)}
              activeOpacity={0.75}
            >
              <View style={[styles.cardIcon, { backgroundColor: template.color + '22' }]}>
                <Dumbbell size={22} color={template.color} />
              </View>
              <View style={styles.cardBody}>
                <Text style={styles.cardName}>{template.name}</Text>
                <Text style={styles.cardDesc}>{template.desc}</Text>
                <View style={styles.cardMeta}>
                  <Text style={styles.cardMetaTxt}>{template.exercises.length} {t('history.exercises')}</Text>
                  <View style={styles.dot} />
                  <Text style={styles.cardMetaTxt}>{totalSets} {t('history.sets')}</Text>
                </View>
              </View>
              <ChevronRight size={16} color={colors.borderMuted} />
            </TouchableOpacity>
          )
        })}
      </ScrollView>

      <ExercisePreviewSheet
        template={preview}
        onClose={() => setPreview(null)}
        onUse={handleUse}
        colors={colors}
      />
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    header: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12,
    },
    title: { fontSize: 18, fontWeight: '700', color: c.textPrimary },
    scroll: { paddingHorizontal: 20, paddingBottom: 120, gap: 10 },
    sectionLabel: {
      fontSize: 12, fontWeight: '600', color: c.textMuted,
      textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4,
    },
    card: {
      flexDirection: 'row', alignItems: 'center', gap: 14,
      backgroundColor: c.surface, borderRadius: 14,
      borderWidth: 1, borderColor: c.border,
      padding: 16,
    },
    cardIcon: {
      width: 48, height: 48, borderRadius: 12,
      alignItems: 'center', justifyContent: 'center',
    },
    cardBody: { flex: 1, gap: 2 },
    cardName: { fontSize: 16, fontWeight: '700', color: c.textPrimary },
    cardDesc: { fontSize: 13, color: c.textMuted },
    cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
    cardMetaTxt: { fontSize: 12, color: c.borderMuted },
    dot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: c.borderMuted },
  })
}
