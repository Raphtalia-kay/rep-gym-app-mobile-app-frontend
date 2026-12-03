import { useState, useEffect, useRef, type ComponentRef } from 'react'
import {
  View, Text, TouchableOpacity, TextInput,
  Modal, Animated, TouchableWithoutFeedback,
  KeyboardAvoidingView, Platform, StyleSheet,
} from 'react-native'
import { autoFocus } from '@/lib/focus'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { X } from 'lucide-react-native'
import GymCat, { GymCatPose } from './DumbbellCharacter'
import { ThemeColors, useTheme } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import { checkName, checkNumber, onlyInt, NAME_MAX } from '@/lib/validation'

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export const MEAL_TYPES: { key: MealType; label: string; pose: GymCatPose }[] = [
  { key: 'breakfast', label: 'Breakfast', pose: 'breakfast' },
  { key: 'lunch',     label: 'Lunch',     pose: 'lunch'     },
  { key: 'dinner',    label: 'Dinner',    pose: 'dinner'    },
  { key: 'snack',     label: 'Snack',     pose: 'snack'     },
]

export function getDefaultMealType(): MealType {
  const h = new Date().getHours()
  if (h >= 5 && h < 11) return 'breakfast'
  if (h >= 11 && h < 15) return 'lunch'
  if (h >= 15 && h < 18) return 'snack'
  return 'dinner'
}

type Initial = { mealName?: string; calories?: string; protein?: string }

type Props = {
  visible: boolean
  onClose: () => void
  onAdd: (mealName: string, calories: number, protein: number, mealType: MealType) => void
  colors: ThemeColors
  initial?: Initial
}

export default function AddMealSheet({ visible, onClose, onAdd, colors, initial }: Props) {
  const { t } = useTranslation()
  const { isDark } = useTheme()
  const insets = useSafeAreaInsets()
  const translateY = useRef(new Animated.Value(600)).current
  const [mealType, setMealType] = useState<MealType>(getDefaultMealType())
  const [mealName, setMealName] = useState('')
  const [calories, setCalories] = useState('')
  const [protein, setProtein] = useState('')
  const [error, setError] = useState('')
  const nameRef = useRef<ComponentRef<typeof TextInput>>(null)

  useEffect(() => {
    if (visible) {
      setMealType(getDefaultMealType())
      setMealName(initial?.mealName ?? '')
      setCalories(initial?.calories ?? '')
      setProtein(initial?.protein ?? '')
      setError('')
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start(
        () => { if (!initial?.mealName) autoFocus(nameRef) }
      )
    } else {
      Animated.timing(translateY, { toValue: 600, duration: 220, useNativeDriver: true }).start()
    }
  }, [visible])

  async function handleAdd() {
    if (!mealName.trim()) { setError(t('nutrition.enterMealName')); return }
    const invalid = checkName(t, mealName)
      ?? checkNumber(t, 'mealCalories', calories, { integer: true })
      ?? checkNumber(t, 'mealProtein', protein, { integer: true })
    if (invalid) { setError(invalid); return }
    const cal = parseInt(calories) || 0
    const prot = parseInt(protein) || 0
    if (cal === 0 && prot === 0) { setError(t('nutrition.enterCaloriesOrProtein')); return }
    try {
      await onAdd(mealName.trim(), cal, prot, mealType)
      onClose()
    } catch (e: any) {
      setError(e?.response?.data?.error ?? e?.message ?? t('common.error'))
    }
  }

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={{ ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.6)' }} />
      </TouchableWithoutFeedback>

      {/* KAV wraps the whole sheet so it lifts when keyboard opens */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.kavWrapper}
        pointerEvents="box-none"
      >
        <Animated.View style={[styles.sheet, {
          backgroundColor: colors.surface,
          paddingBottom: insets.bottom + 16,
          transform: [{ translateY }],
        }]}>
          {/* Handle */}
          <View style={[styles.handle, { backgroundColor: colors.borderMuted }]} />

          {/* Header */}
          <View style={styles.headerRow}>
            <Text style={[styles.headerTxt, { color: colors.textPrimary }]}>{t('nutrition.addMeal')}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={8}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Meal type pills */}
          <View style={styles.pillsRow}>
            {MEAL_TYPES.map(({ key, label, pose }) => (
              <TouchableOpacity
                key={key}
                onPress={() => setMealType(key)}
                style={[styles.pill, {
                  borderColor: mealType === key ? colors.textPrimary : colors.border,
                  backgroundColor: mealType === key ? colors.elevated : colors.elevated,
                  borderWidth: mealType === key ? 2 : 1,
                }]}
                activeOpacity={0.7}
              >
                <GymCat size={80} pose={pose} isDark={isDark} />
                <Text
                  style={[styles.pillTxt, {
                    color: mealType === key ? colors.textPrimary : colors.textMuted,
                    fontWeight: mealType === key ? '700' : '500',
                  }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {t(`nutrition.${key}`)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Meal name */}
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t('nutrition.mealName')}</Text>
          <TextInput
            ref={nameRef}
            style={[styles.input, {
              backgroundColor: colors.elevated,
              borderColor: error && !mealName.trim() ? colors.error : colors.border,
              color: colors.textPrimary,
            }]}
            value={mealName}
            onChangeText={v => { setMealName(v); setError('') }}
            maxLength={NAME_MAX}
            placeholder="e.g. Chicken breast"
            placeholderTextColor={colors.textMuted}
            returnKeyType="next"
          />

          {/* Calories + Protein side by side */}
          <View style={styles.macroRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                {t('nutrition.calories')} {''}
                <Text style={{ color: colors.textMuted, fontWeight: '400' }}>(kcal)</Text>
              </Text>
              <TextInput
                style={[styles.input, {
                  backgroundColor: colors.elevated,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                }]}
                value={calories}
                onChangeText={v => { setCalories(onlyInt(v)); setError('') }}
                placeholder="300"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                maxLength={4}
                returnKeyType="next"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                {t('nutrition.protein')} {''}
                <Text style={{ color: colors.textMuted, fontWeight: '400' }}>(g)</Text>
              </Text>
              <TextInput
                style={[styles.input, {
                  backgroundColor: colors.elevated,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                }]}
                value={protein}
                onChangeText={v => { setProtein(onlyInt(v)); setError('') }}
                placeholder="30"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                maxLength={3}
                returnKeyType="done"
                onSubmitEditing={handleAdd}
              />
            </View>
          </View>

          {!!error && (
            <Text style={[styles.errorTxt, { color: colors.error }]}>{error}</Text>
          )}

          <TouchableOpacity
            style={[styles.addBtn, { backgroundColor: colors.textPrimary }]}
            onPress={handleAdd}
            activeOpacity={0.85}
          >
            <Text style={[styles.addBtnTxt, { color: colors.bg }]}>{t('nutrition.addMeal')}</Text>
          </TouchableOpacity>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  kavWrapper: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 20, paddingTop: 12,
  },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 20 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  headerTxt: { fontSize: 18, fontWeight: '700' },
  pillsRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  pill: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 12 },
  pillTxt: { fontSize: 10, marginTop: 2 },
  fieldLabel: { fontSize: 13, fontWeight: '500', marginBottom: 6 },
  input: { borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, marginBottom: 12 },
  macroRow: { flexDirection: 'row', gap: 10 },
  errorTxt: { fontSize: 12, marginBottom: 10, marginTop: -4 },
  addBtn: { borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginTop: 4 },
  addBtnTxt: { fontSize: 15, fontWeight: '700' },
})
