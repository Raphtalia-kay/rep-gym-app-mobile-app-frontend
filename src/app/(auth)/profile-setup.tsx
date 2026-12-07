import { useState, useMemo } from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native'
import PawLoader from '@/components/PawLoader'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Image } from 'expo-image'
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
  const preview = useMemo(() => {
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
  }, [weight, height, age, gender, activity, goal])

  async function handleContinue() {
    const errs = getErrors()
    setErrors(errs)
    if (Object.values(errs).some(Boolean)) return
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

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Image
            source={isDark
              ? require('@/assets/images/logo/rep-tally-stacked-dark.png')
              : require('@/assets/images/logo/rep-tally-stacked-light.png')}
            style={{ width: 120, height: 60 }}
            contentFit="contain"
          />
          <View style={{ height: 20 }} />
          <Text style={styles.title}>{t('profileSetup.title')}</Text>
          <Text style={styles.subtitle}>{t('profileSetup.subtitle')}</Text>
          <View style={{ height: 24 }} />

          {/* Basic info */}
          <Text style={styles.sectionLabel}>{t('profileSetup.basicInfo')}</Text>
          <View style={styles.form}>
            <TextInput
              style={[styles.input, errors.name && styles.inputError]}
              placeholder={t('profileSetup.fullName')}
              placeholderTextColor={colors.textMuted}
              value={name}
              onChangeText={v => { setName(v); setErrors(e => ({ ...e, name: undefined })) }}
              onBlur={() => setErrors(e => ({ ...e, name: getErrors().name }))}
              maxLength={NAME_MAX}
            />
            {!!errors.name && <Text style={styles.errorTxt}>{errors.name}</Text>}
            <View style={styles.row}>
              <TextInput
                style={[styles.input, { flex: 1 }, errors.weight && styles.inputError]}
                placeholder={t('profileSetup.weightPlaceholder')}
                placeholderTextColor={colors.textMuted}
                value={weight}
                onChangeText={v => { setWeight(onlyDecimal(v)); setErrors(e => ({ ...e, weight: undefined })) }}
              onBlur={() => setErrors(e => ({ ...e, weight: getErrors().weight }))}
                keyboardType="decimal-pad"
                maxLength={5}
              />
              <TextInput
                style={[styles.input, { flex: 1 }, errors.height && styles.inputError]}
                placeholder={t('profileSetup.heightPlaceholder')}
                placeholderTextColor={colors.textMuted}
                value={height}
                onChangeText={v => { setHeight(onlyDecimal(v)); setErrors(e => ({ ...e, height: undefined })) }}
              onBlur={() => setErrors(e => ({ ...e, height: getErrors().height }))}
                keyboardType="decimal-pad"
                maxLength={5}
              />
            </View>
            {!!errors.weight && <Text style={styles.errorTxt}>{errors.weight}</Text>}
            {!!errors.height && <Text style={styles.errorTxt}>{errors.height}</Text>}
            <TextInput
              style={[styles.input, errors.age && styles.inputError]}
              placeholder={t('profileSetup.agePlaceholder')}
              placeholderTextColor={colors.textMuted}
              value={age}
              onChangeText={v => { setAge(onlyInt(v)); setErrors(e => ({ ...e, age: undefined })) }}
              onBlur={() => setErrors(e => ({ ...e, age: getErrors().age }))}
              keyboardType="number-pad"
              maxLength={3}
            />
            {!!errors.age && <Text style={styles.errorTxt}>{errors.age}</Text>}

            {/* Gender */}
            <View style={styles.pillRow}>
              {(['male', 'female'] as const).map(g => (
                <TouchableOpacity
                  key={g}
                  style={[styles.pill, gender === g && styles.pillActive]}
                  onPress={() => setGender(g)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.pillTxt, gender === g && styles.pillTxtActive]} numberOfLines={1} adjustsFontSizeToFit>
                    {g === 'male' ? t('profileSetup.male') : t('profileSetup.female')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={{ height: 24 }} />

          {/* Activity level */}
          <Text style={styles.sectionLabel}>{t('profileSetup.activityLevel')}</Text>
          <View style={styles.optionList}>
            {ACTIVITY_OPTIONS.map(opt => (
              <TouchableOpacity
                key={opt.key}
                style={[styles.optionRow, activity === opt.key && styles.optionRowActive]}
                onPress={() => setActivity(opt.key)}
                activeOpacity={0.7}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.optionLabel, activity === opt.key && { color: colors.accent }]} numberOfLines={1} adjustsFontSizeToFit>{t(opt.labelKey)}</Text>
                  <Text style={styles.optionDesc} numberOfLines={1} adjustsFontSizeToFit>{t(opt.descKey)}</Text>
                </View>
                <View style={[styles.radio, activity === opt.key && styles.radioActive]}>
                  {activity === opt.key && <View style={styles.radioDot} />}
                </View>
              </TouchableOpacity>
            ))}
          </View>

          <View style={{ height: 24 }} />

          {/* Goal */}
          <Text style={styles.sectionLabel}>{t('profileSetup.yourGoal')}</Text>
          <View style={styles.pillRow}>
            {GOAL_OPTIONS.map(opt => (
              <TouchableOpacity
                key={opt.key}
                style={[styles.goalPill, goal === opt.key && styles.goalPillActive]}
                onPress={() => setGoal(opt.key)}
                activeOpacity={0.7}
              >
                <Text style={[styles.goalPillTxt, goal === opt.key && styles.goalPillTxtActive]} numberOfLines={1} adjustsFontSizeToFit>{t(opt.labelKey)}</Text>
                <Text style={[styles.goalPillDesc, goal === opt.key && { color: colors.accent }]} numberOfLines={2} adjustsFontSizeToFit>{t(opt.descKey)}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* BMR preview */}
          {preview && (
            <View style={styles.previewCard}>
              <Text style={styles.previewTitle}>{t('profileSetup.calculatedTargets')}</Text>
              <View style={styles.previewRow}>
                <View style={styles.previewItem}>
                  <Text style={[styles.previewValue, { color: '#C8893E' }]}>{preview.caloriesGoal.toLocaleString()}</Text>
                  <Text style={styles.previewLabel}>{t('profileSetup.kcalPerDay')}</Text>
                </View>
                <View style={styles.previewDivider} />
                <View style={styles.previewItem}>
                  <Text style={[styles.previewValue, { color: colors.warning }]}>{preview.proteinGoal}g</Text>
                  <Text style={styles.previewLabel}>{t('profileSetup.proteinPerDay')}</Text>
                </View>
                <View style={styles.previewDivider} />
                <View style={styles.previewItem}>
                  <Text style={[styles.previewValue, { color: colors.textSecondary }]}>{preview.tdee.toLocaleString()}</Text>
                  <Text style={styles.previewLabel}>{t('profileSetup.tdee')}</Text>
                </View>
              </View>
            </View>
          )}

          <View style={{ height: 24 }} />

          <TouchableOpacity style={styles.btn} onPress={handleContinue} disabled={loading} activeOpacity={0.9}>
            {loading ? <PawLoader color={colors.bg} /> : <Text style={styles.btnTxt}>{t('profileSetup.continueBtn')}</Text>}
          </TouchableOpacity>

          <View style={{ height: 16 }} />
          <TouchableOpacity onPress={() => router.replace('/(tabs)/(home)')} activeOpacity={0.7} style={{ alignItems: 'center' }}>
            <Text style={styles.skipTxt}>{t('profileSetup.skipForNow')}</Text>
          </TouchableOpacity>
          <View style={{ height: 16 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    scroll: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 32 },
    title: { fontSize: 24, fontWeight: '700', color: c.textPrimary },
    subtitle: { fontSize: 13, color: c.textSecondary, marginTop: 4, lineHeight: 18 },
    sectionLabel: { fontSize: 11, fontWeight: '700', color: c.textMuted, letterSpacing: 1.2, marginBottom: 10 },
    form: { gap: 10 },
    row: { flexDirection: 'row', gap: 10 },
    inputError: { borderColor: c.error },
    errorTxt: { fontSize: 12, color: c.error, marginTop: -4, marginLeft: 4 },
    input: {
      backgroundColor: c.surface, borderRadius: 10, borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 14, paddingVertical: 13, fontSize: 14, color: c.textPrimary,
    },
    pillRow: { flexDirection: 'row', gap: 10 },
    pill: {
      flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center',
      backgroundColor: c.surface, borderWidth: 1, borderColor: c.border,
    },
    pillActive: { borderColor: c.accent, backgroundColor: c.accentBg },
    pillTxt: { fontSize: 14, fontWeight: '600', color: c.textSecondary },
    pillTxtActive: { color: c.accent },
    optionList: { gap: 8 },
    optionRow: {
      flexDirection: 'row', alignItems: 'center',
      backgroundColor: c.surface, borderRadius: 12, borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 14, paddingVertical: 12,
    },
    optionRowActive: { borderColor: c.accent, backgroundColor: c.accentBg },
    optionLabel: { fontSize: 14, fontWeight: '600', color: c.textPrimary },
    optionDesc: { fontSize: 12, color: c.textMuted, marginTop: 2 },
    radio: {
      width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: c.border,
      alignItems: 'center', justifyContent: 'center',
    },
    radioActive: { borderColor: c.accent },
    radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: c.accent },
    goalPill: {
      flex: 1, paddingVertical: 12, paddingHorizontal: 10, borderRadius: 12,
      alignItems: 'center', backgroundColor: c.surface, borderWidth: 1, borderColor: c.border,
    },
    goalPillActive: { borderColor: c.accent, backgroundColor: c.accentBg },
    goalPillTxt: { fontSize: 13, fontWeight: '700', color: c.textSecondary },
    goalPillTxtActive: { color: c.accent },
    goalPillDesc: { fontSize: 10, color: c.textMuted, marginTop: 3, textAlign: 'center' },
    previewCard: {
      backgroundColor: c.surface, borderRadius: 16, borderWidth: 1, borderColor: c.border,
      padding: 16, marginTop: 20, gap: 10,
    },
    previewTitle: { fontSize: 12, fontWeight: '600', color: c.textSecondary, textAlign: 'center' },
    previewRow: { flexDirection: 'row', alignItems: 'center' },
    previewItem: { flex: 1, alignItems: 'center', gap: 2 },
    previewValue: { fontSize: 22, fontWeight: '800' },
    previewLabel: { fontSize: 11, color: c.textMuted },
    previewDivider: { width: 1, height: 36, backgroundColor: c.border },
    btn: {
      backgroundColor: c.textPrimary, borderRadius: 12, paddingVertical: 15, alignItems: 'center',
    },
    btnTxt: { fontSize: 15, fontWeight: '600', color: c.bg },
    skipTxt: { fontSize: 13, fontWeight: '600', color: c.accent },
  })
}
