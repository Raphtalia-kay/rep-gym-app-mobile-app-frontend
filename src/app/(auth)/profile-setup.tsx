import { useState, useMemo, useRef, type ComponentRef } from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native'
import PawLoader from '@/components/PawLoader'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Image } from 'expo-image'
import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, ChevronRight, Target, UserRound } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { useAuth } from '@/context/auth'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import { checkPersonName, checkNumber, onlyDecimal, onlyInt, LIMITS, NAME_MAX } from '@/lib/validation'

type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active'
type GoalType = 'lose' | 'maintain' | 'gain'

const ACTIVITY_OPTIONS: { key: ActivityLevel; labelKey: string; descKey: string; multiplier: number }[] = [
  { key: 'sedentary',   labelKey: 'profileSetup.sedentary',  descKey: 'profileSetup.sedentaryDesc',  multiplier: 1.2 },
  { key: 'light',       labelKey: 'profileSetup.light',      descKey: 'profileSetup.lightDesc',      multiplier: 1.375 },
  { key: 'moderate',    labelKey: 'profileSetup.moderate',   descKey: 'profileSetup.moderateDesc',   multiplier: 1.55 },
  { key: 'active',      labelKey: 'profileSetup.active',     descKey: 'profileSetup.activeDesc',     multiplier: 1.725 },
  { key: 'very_active', labelKey: 'profileSetup.veryActive', descKey: 'profileSetup.veryActiveDesc', multiplier: 1.9 },
]

const GOAL_OPTIONS: { key: GoalType; labelKey: string; descKey: string; calAdj: number; proteinMultiplier: number }[] = [
  { key: 'lose',     labelKey: 'profileSetup.loseWeight',  descKey: 'profileSetup.loseWeightDesc',  calAdj: -500, proteinMultiplier: 2.0 },
  { key: 'maintain', labelKey: 'profileSetup.maintain',    descKey: 'profileSetup.maintainDesc',    calAdj: 0,    proteinMultiplier: 1.6 },
  { key: 'gain',     labelKey: 'profileSetup.gainMuscle',  descKey: 'profileSetup.gainMuscleDesc',  calAdj: 300,  proteinMultiplier: 2.2 },
]

const GOAL_ICONS = { lose: ArrowDownRight, maintain: ArrowRight, gain: ArrowUpRight }

function calcBMR(weight: number, height: number, age: number, gender: string): number {
  // Mifflin-St Jeor
  const base = 10 * weight + 6.25 * height - 5 * age
  return gender === 'female' ? base - 161 : base + 5
}

export default function ProfileSetupScreen() {
  const router = useRouter()
  const { updateUser } = useAuth()
  const { colors, isDark } = useTheme()
  const { t } = useTranslation()
  const styles = useMemo(() => makeStyles(colors), [colors])

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const basicInfoY = useRef(0)
  const [focusedField, setFocusedField] = useState<'name' | 'weight' | 'height' | 'age' | null>(null)
  const [name, setName] = useState('')
  const [weight, setWeight] = useState('')
  const [height, setHeight] = useState('')
  const [age, setAge] = useState('')
  const [gender, setGender] = useState<'male' | 'female' | ''>('')
  const [activity, setActivity] = useState<ActivityLevel | ''>('')
  const [goal, setGoal] = useState<GoalType | ''>('')
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<{ name?: string; weight?: string; height?: string; age?: string }>({})

  function getErrors() {
    return {
      name:   checkPersonName(t, name) ?? undefined,
      weight: checkNumber(t, 'bodyWeight', weight) ?? undefined,
      height: checkNumber(t, 'height', height) ?? undefined,
      age:    checkNumber(t, 'age', age, { integer: true }) ?? undefined,
    }
  }

  // Live BMR/TDEE preview
  function getPreview() {
    const w = parseFloat(weight)
    const h = parseFloat(height)
    const a = parseInt(age)
    if (!w || !h || !a || !gender || !activity || !goal) return null
    // Don't preview targets from out-of-range body info
    if (Object.values(getErrors()).some(Boolean)) return null

    const bmr = calcBMR(w, h, a, gender)
    const actOpt = ACTIVITY_OPTIONS.find(o => o.key === activity)!
    const goalOpt = GOAL_OPTIONS.find(o => o.key === goal)!
    const tdee = Math.round(bmr * actOpt.multiplier)
    const caloriesGoal = Math.min(LIMITS.caloriesGoal.max, Math.max(1200, tdee + goalOpt.calAdj))
    const proteinGoal = Math.min(LIMITS.proteinGoal.max, Math.round(w * goalOpt.proteinMultiplier))
    return { tdee, caloriesGoal, proteinGoal }
  }

  const preview = getPreview()

  async function handleContinue() {
    const errs = getErrors()
    setErrors(errs)
    if (Object.values(errs).some(Boolean)) {
      scrollRef.current?.scrollTo({ y: basicInfoY.current, animated: true })
      return
    }
    setLoading(true)
    try {
      const profileBody: Record<string, any> = {}
      if (name.trim()) profileBody.name = name.trim().replace(/\s+/g, ' ')
      if (weight) profileBody.weight = parseFloat(weight)
      if (height) profileBody.height = parseFloat(height)
      if (age) profileBody.age = parseInt(age)
      if (gender) profileBody.gender = gender
      if (activity) profileBody.activityLevel = activity
      if (goal) profileBody.goalType = goal

      if (Object.keys(profileBody).length > 0) {
        await api.put('/api/profile', profileBody)
        if (profileBody.name) updateUser({ name: profileBody.name })
      }

      if (preview) {
        await api.put('/api/profile/targets', {
          caloriesGoal: preview.caloriesGoal,
          proteinGoal: preview.proteinGoal,
        })
      }
    } catch (e) { console.error(e) }
    setLoading(false)
    router.replace('/(tabs)/(home)')
  }

  const fields = {
    name: { label: 'fullName', value: name, setValue: setName, maxLength: NAME_MAX, keyboardType: 'default' },
    weight: { label: 'weightPlaceholder', value: weight, setValue: setWeight, maxLength: 5, keyboardType: 'decimal-pad', sanitize: onlyDecimal },
    height: { label: 'heightPlaceholder', value: height, setValue: setHeight, maxLength: 5, keyboardType: 'decimal-pad', sanitize: onlyDecimal },
    age: { label: 'agePlaceholder', value: age, setValue: setAge, maxLength: 3, keyboardType: 'number-pad', sanitize: onlyInt },
  } as const

  function renderField(key: keyof typeof fields, inRow = false) {
    const { label, value, setValue, maxLength, keyboardType } = fields[key]
    const error = errors[key]

    return (
      <View key={key} style={[styles.field, inRow && styles.fieldInRow]}>
        <Text style={styles.fieldLabel}>{t(`profileSetup.${label}`)}</Text>
        <TextInput
          accessibilityLabel={t(`profileSetup.${label}`)}
          style={[styles.input, focusedField === key && styles.inputFocused, !!error && styles.inputError]}
          value={value}
          onChangeText={text => {
            const field = fields[key]
            setValue('sanitize' in field ? field.sanitize(text) : text)
            setErrors(current => ({ ...current, [key]: undefined }))
          }}
          onFocus={() => setFocusedField(key)}
          onBlur={() => {
            setFocusedField(null)
            setErrors(current => ({ ...current, [key]: getErrors()[key] }))
          }}
          keyboardType={keyboardType}
          maxLength={maxLength}
        />
        {!!error && <Text accessibilityLiveRegion="polite" style={styles.errorTxt}>{error}</Text>}
      </View>
    )
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.frame, styles.toolbar]}>
          <Image
            source={isDark
              ? require('@/assets/images/logo/rep-tally-stacked-dark.png')
              : require('@/assets/images/logo/rep-tally-stacked-light.png')}
            style={styles.logo}
            contentFit="contain"
            accessible
            accessibilityLabel="REP"
          />
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => router.replace('/(tabs)/(home)')}
            disabled={loading}
            style={styles.skip}
          >
            <Text style={styles.skipTxt}>{t('profileSetup.skipForNow')}</Text>
            <ChevronRight size={16} color={colors.accent} />
          </TouchableOpacity>
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.body}
          contentContainerStyle={[styles.frame, styles.scroll]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.hero}>
            <View style={styles.heroCopy}>
              <Text accessibilityRole="header" style={styles.title}>{t('profileSetup.title')}</Text>
              <Text style={styles.subtitle}>{t('profileSetup.subtitle')}</Text>
            </View>
            <View style={styles.mascotBackdrop} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Image
                source={require('@/assets/images/cats/rep-walkthrough-workout.png')}
                style={styles.mascot}
                contentFit="contain"
                accessible={false}
              />
            </View>
          </View>

          <View onLayout={event => { basicInfoY.current = event.nativeEvent.layout.y }} style={styles.section}>
            <View style={styles.heading}>
              <UserRound size={18} color={colors.accent} />
              <Text accessibilityRole="header" style={styles.sectionTitle}>{t('profileSetup.basicInfo')}</Text>
            </View>
            <View style={styles.form}>
              {renderField('name')}
              <View style={styles.row}>
                {renderField('weight', true)}
                {renderField('height', true)}
              </View>
              {renderField('age')}
              <View style={styles.row}>
                {(['male', 'female'] as const).map(option => (
                  <TouchableOpacity
                    key={option}
                    accessibilityRole="button"
                    accessibilityState={{ selected: gender === option }}
                    style={[styles.pill, gender === option && styles.selected]}
                    onPress={() => setGender(option)}
                  >
                    <Text style={[styles.optionLabel, gender === option && styles.selectedText]}>
                      {t(`profileSetup.${option}`)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <View style={styles.heading}>
              <Activity size={18} color={colors.accent} />
              <Text accessibilityRole="header" style={styles.sectionTitle}>{t('profileSetup.activityLevel')}</Text>
            </View>
            <View style={styles.optionList}>
              {ACTIVITY_OPTIONS.map((option, index) => {
                const selected = activity === option.key
                return (
                  <TouchableOpacity
                    key={option.key}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    style={[styles.optionRow, selected && styles.selected]}
                    onPress={() => setActivity(option.key)}
                  >
                    <View style={styles.iconTile} accessible={false}>
                      <View style={styles.bars}>
                        {ACTIVITY_OPTIONS.map((level, bar) => (
                          <View
                            key={level.key}
                            style={[styles.bar, { height: 5 + bar * 3 }, bar <= index && styles.barFilled]}
                          />
                        ))}
                      </View>
                    </View>
                    <View style={styles.optionCopy}>
                      <Text style={[styles.optionLabel, selected && styles.selectedText]}>{t(option.labelKey)}</Text>
                      <Text style={styles.optionDesc}>{t(option.descKey)}</Text>
                    </View>
                    <View style={[styles.radio, selected && styles.radioActive]} accessible={false}>
                      {selected && <View style={styles.radioDot} />}
                    </View>
                  </TouchableOpacity>
                )
              })}
            </View>
          </View>

          <View style={styles.section}>
            <View style={styles.heading}>
              <Target size={18} color={colors.accent} />
              <Text accessibilityRole="header" style={styles.sectionTitle}>{t('profileSetup.yourGoal')}</Text>
            </View>
            <View style={styles.optionList}>
              {GOAL_OPTIONS.map(option => {
                const selected = goal === option.key
                const Icon = GOAL_ICONS[option.key]
                return (
                  <TouchableOpacity
                    key={option.key}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    style={[styles.optionRow, selected && styles.selected]}
                    onPress={() => setGoal(option.key)}
                  >
                    <View style={styles.iconTile}>
                      <Icon size={18} color={colors.accent} />
                    </View>
                    <View style={styles.optionCopy}>
                      <Text style={[styles.optionLabel, selected && styles.selectedText]}>{t(option.labelKey)}</Text>
                      <Text style={styles.optionDesc}>{t(option.descKey)}</Text>
                    </View>
                    <View style={[styles.radio, selected && styles.radioActive]} accessible={false}>
                      {selected && <View style={styles.radioDot} />}
                    </View>
                  </TouchableOpacity>
                )
              })}
            </View>
          </View>

          {preview && (
            <View style={styles.previewCard}>
              <Text accessibilityRole="header" style={styles.previewTitle}>{t('profileSetup.calculatedTargets')}</Text>
              <View style={styles.previewRow}>
                <View style={styles.previewItem}>
                  <Text style={styles.previewValue}>{preview.caloriesGoal.toLocaleString()}</Text>
                  <Text style={styles.previewLabel}>{t('profileSetup.kcalPerDay')}</Text>
                </View>
                <View style={styles.previewDivider} />
                <View style={styles.previewItem}>
                  <Text style={styles.previewValue}>{preview.proteinGoal} g</Text>
                  <Text style={styles.previewLabel}>{t('profileSetup.proteinPerDay')}</Text>
                </View>
                <View style={styles.previewDivider} />
                <View style={styles.previewItem}>
                  <Text style={styles.previewValue}>{preview.tdee.toLocaleString()}</Text>
                  <Text style={styles.previewLabel}>{t('profileSetup.tdee')}</Text>
                </View>
              </View>
            </View>
          )}
        </ScrollView>

        <View style={styles.footer}>
          <View style={[styles.frame, styles.footerInner]}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={t('profileSetup.continueBtn')}
              accessibilityState={{ busy: loading, disabled: loading }}
              style={styles.btn}
              onPress={handleContinue}
              disabled={loading}
            >
              {loading ? <PawLoader color={colors.btnPrimaryText} /> : (
                <>
                  <Text style={styles.btnTxt}>{t('profileSetup.continueBtn')}</Text>
                  <ArrowRight size={18} color={colors.btnPrimaryText} />
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    frame: { width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 20 },
    toolbar: {
      flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
      paddingTop: 6, paddingBottom: 8,
    },
    logo: { width: 42, height: 44 },
    skip: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 3, paddingLeft: 10 },
    skipTxt: { fontSize: 13, fontWeight: '700', color: c.accent },
    body: { flex: 1 },
    scroll: { paddingTop: 4, paddingBottom: 24, gap: 26 },
    hero: {
      minHeight: 148, flexDirection: 'row', alignItems: 'center', gap: 8,
      backgroundColor: c.accentBg, borderRadius: 22, borderWidth: 1, borderColor: c.borderMuted,
      paddingHorizontal: 17, paddingVertical: 18, overflow: 'hidden',
    },
    heroCopy: { flex: 1, minWidth: 0, gap: 8 },
    title: { fontSize: 28, fontWeight: '800', letterSpacing: -0.7, color: c.textPrimary },
    subtitle: { fontSize: 13, lineHeight: 19, color: c.textSecondary },
    mascotBackdrop: {
      width: 86, height: 86, borderRadius: 43, alignItems: 'center', justifyContent: 'center',
      backgroundColor: c.warningBg, borderWidth: 1, borderColor: c.borderMuted,
    },
    mascot: { width: 94, height: 94 },
    section: { gap: 10 },
    heading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    sectionTitle: { flexShrink: 1, fontSize: 13, fontWeight: '800', letterSpacing: 0.65, color: c.textPrimary },
    form: { gap: 12, padding: 14, borderRadius: 18, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border },
    row: { flexDirection: 'row', gap: 10 },
    field: { minWidth: 0, gap: 5 },
    fieldInRow: { flex: 1 },
    fieldLabel: { fontSize: 13, fontWeight: '600', color: c.textSecondary },
    input: {
      width: '100%', minWidth: 0, minHeight: 44, backgroundColor: c.bg,
      borderRadius: 10, borderWidth: 1, borderColor: c.borderMuted,
      paddingHorizontal: 12, paddingVertical: 9, fontSize: 16, color: c.textPrimary,
    },
    inputFocused: { borderColor: c.accent },
    inputError: { borderColor: c.error },
    errorTxt: { fontSize: 12, color: c.error },
    pill: {
      flex: 1, minWidth: 0, minHeight: 44, borderRadius: 10, padding: 8,
      alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.borderMuted,
      backgroundColor: c.bg,
    },
    optionList: { gap: 8 },
    optionRow: {
      minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 11,
      paddingHorizontal: 12, paddingVertical: 9, borderRadius: 14,
      borderWidth: 1, borderColor: c.border, backgroundColor: c.surface,
    },
    optionCopy: { flex: 1, minWidth: 0, gap: 2 },
    optionLabel: { fontSize: 14, fontWeight: '700', color: c.textPrimary },
    optionDesc: { fontSize: 12, color: c.textSecondary },
    selected: { borderColor: c.accent, backgroundColor: c.accentBg },
    selectedText: { color: c.accent },
    iconTile: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: c.elevated },
    bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
    bar: { width: 3, borderRadius: 2, backgroundColor: c.borderMuted },
    barFilled: { backgroundColor: c.accent },
    radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: c.textMuted, alignItems: 'center', justifyContent: 'center' },
    radioActive: { borderColor: c.accent },
    radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: c.accent },
    previewCard: {
      backgroundColor: c.accentBg, borderRadius: 16, borderWidth: 1, borderColor: c.accent,
      padding: 13, gap: 12,
    },
    previewTitle: { fontSize: 14, fontWeight: '700', color: c.textPrimary },
    previewRow: { flexDirection: 'row', alignItems: 'center' },
    previewItem: { flex: 1, minWidth: 0, alignItems: 'center', gap: 3, paddingHorizontal: 3 },
    previewValue: { fontSize: 20, fontWeight: '800', color: c.accent, textAlign: 'center' },
    previewLabel: { fontSize: 11, color: c.textSecondary, textAlign: 'center' },
    previewDivider: { width: 1, height: 34, backgroundColor: c.borderMuted },
    footer: { borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.bg },
    footerInner: { paddingTop: 10, paddingBottom: 10 },
    btn: {
      minHeight: 50, flexDirection: 'row', gap: 9, justifyContent: 'center', alignItems: 'center',
      backgroundColor: c.btnPrimary, borderRadius: 13, paddingVertical: 11, paddingHorizontal: 14,
    },
    btnTxt: { fontSize: 15, fontWeight: '800', color: c.btnPrimaryText, flexShrink: 1, textAlign: 'center' },
  })
}
