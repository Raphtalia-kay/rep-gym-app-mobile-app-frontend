import { useState, useMemo } from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, ScrollView, Alert,
} from 'react-native'
import PawLoader from '@/components/PawLoader'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ChevronLeft } from 'lucide-react-native'
import GymCat from '@/components/DumbbellCharacter'
import { useRouter } from 'expo-router'
import { useDailyTargets } from '@/context/daily-targets'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import { checkNumber, onlyInt, limitLength, type LimitKey } from '@/lib/validation'

export default function EditTargetsScreen() {
  const router = useRouter()
  const { colors, isDark } = useTheme()
  const { t } = useTranslation()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const { targets, targetsLoading, hasSavedTargets, saveTargets } = useDailyTargets()
  const [proteinInput, setProtein] = useState<string | null>(null)
  const [stepsInput, setSteps] = useState<string | null>(null)
  const [calsInput, setCals] = useState<string | null>(null)
  const [waterInput, setWaterMl] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<LimitKey, string>>>({})

  const protein = proteinInput ?? (hasSavedTargets ? String(targets.proteinGoal) : '')
  const steps = stepsInput ?? (hasSavedTargets ? String(targets.stepsGoal) : '')
  const cals = calsInput ?? (hasSavedTargets ? String(targets.caloriesGoal) : '')
  const waterMl = waterInput ?? (hasSavedTargets ? String(targets.waterGoal) : '')

  const blur = (key: LimitKey, v: string) => () =>
    setErrors(e => ({ ...e, [key]: checkNumber(t, key, v, { integer: true }) ?? undefined }))

  async function handleSave() {
    const next: Partial<Record<LimitKey, string>> = {
      proteinGoal:  checkNumber(t, 'proteinGoal', protein, { integer: true, required: true }) ?? undefined,
      stepsGoal:    checkNumber(t, 'stepsGoal', steps, { integer: true, required: true }) ?? undefined,
      caloriesGoal: checkNumber(t, 'caloriesGoal', cals, { integer: true, required: true }) ?? undefined,
      waterGoal:    checkNumber(t, 'waterGoal', waterMl, { integer: true, required: true }) ?? undefined,
    }
    setErrors(next)
    if (Object.values(next).some(Boolean)) return
    setSaving(true)
    try {
      await saveTargets({
        proteinGoal: parseInt(protein) || 120,
        stepsGoal: parseInt(steps) || 10000,
        caloriesGoal: parseInt(cals) || 2000,
        waterGoal: parseInt(waterMl) || 2000,
      })
      setProtein(null)
      setSteps(null)
      setCals(null)
      setWaterMl(null)
      router.replace('/(tabs)/profile')
    } catch {
      Alert.alert(t('common.error'), t('editTargets.failedToSave'))
    }
    setSaving(false)
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity
            onPress={() => router.replace('/(tabs)/profile')}
            hitSlop={8}
            style={styles.backBtn}
          >
            <ChevronLeft size={22} color={colors.textPrimary} />
          </TouchableOpacity>

          <Text style={styles.title}>{t('profile.dailyTargets')}</Text>
          <Text style={styles.subtitle}>{t('editTargets.subtitle')}</Text>
          <View style={{ height: 28 }} />

          {targetsLoading ? (
            <PawLoader color={colors.accent} />
          ) : (
            <View style={styles.form}>
              {/* Protein */}
              <View style={styles.inputGroup}>
                <View style={styles.labelRow}>
                  <GymCat size={28} pose="protein" isDark={isDark} />
                  <Text style={[styles.label, { color: colors.warning }]}>{t('editTargets.proteinGoal')}</Text>
                </View>
                <View style={[styles.inputRow, { borderColor: errors.proteinGoal ? colors.error : colors.warning + '33' }]}>
                  <TextInput
                    style={styles.input}
                    value={protein}
                    onChangeText={v => { setProtein(limitLength(onlyInt(v), protein, 3)); setErrors(e => ({ ...e, proteinGoal: undefined })) }}
                    onBlur={blur('proteinGoal', protein)}
                    keyboardType="number-pad"
                    placeholder="120"
                    placeholderTextColor={colors.textMuted}
                  />
                  <Text style={styles.unit}>{t('editTargets.gramsPerDay')}</Text>
                </View>
                {!!errors.proteinGoal && <Text style={styles.errorTxt}>{errors.proteinGoal}</Text>}
              </View>

              {/* Steps */}
              <View style={styles.inputGroup}>
                <View style={styles.labelRow}>
                  <GymCat size={28} pose="steps" isDark={isDark} />
                  <Text style={[styles.label, { color: '#C8893E' }]}>{t('editTargets.stepsGoal')}</Text>
                </View>
                <View style={[styles.inputRow, { borderColor: errors.stepsGoal ? colors.error : '#C8893E33' }]}>
                  <TextInput
                    style={styles.input}
                    value={steps}
                    onChangeText={v => { setSteps(limitLength(onlyInt(v), steps, 6)); setErrors(e => ({ ...e, stepsGoal: undefined })) }}
                    onBlur={blur('stepsGoal', steps)}
                    keyboardType="number-pad"
                    placeholder="10000"
                    placeholderTextColor={colors.textMuted}
                  />
                  <Text style={styles.unit}>{t('editTargets.stepsPerDay')}</Text>
                </View>
                {!!errors.stepsGoal && <Text style={styles.errorTxt}>{errors.stepsGoal}</Text>}
              </View>

              {/* Calories */}
              <View style={styles.inputGroup}>
                <View style={styles.labelRow}>
                  <GymCat size={28} pose="workout" isDark={isDark} />
                  <Text style={[styles.label, { color: '#C8893E' }]}>{t('editTargets.caloriesGoal')}</Text>
                </View>
                <View style={[styles.inputRow, { borderColor: errors.caloriesGoal ? colors.error : '#C8893E33' }]}>
                  <TextInput
                    style={styles.input}
                    value={cals}
                    onChangeText={v => { setCals(limitLength(onlyInt(v), cals, 4)); setErrors(e => ({ ...e, caloriesGoal: undefined })) }}
                    onBlur={blur('caloriesGoal', cals)}
                    keyboardType="number-pad"
                    placeholder="2000"
                    placeholderTextColor={colors.textMuted}
                  />
                  <Text style={styles.unit}>{t('editTargets.kcalPerDay')}</Text>
                </View>
                {!!errors.caloriesGoal && <Text style={styles.errorTxt}>{errors.caloriesGoal}</Text>}
              </View>

              {/* Water */}
              <View style={styles.inputGroup}>
                <View style={styles.labelRow}>
                  <GymCat size={28} pose="default" isDark={isDark} />
                  <Text style={[styles.label, { color: '#C8893E' }]}>{t('editTargets.waterGoal')}</Text>
                </View>
                <View style={[styles.inputRow, { borderColor: errors.waterGoal ? colors.error : '#C8893E33' }]}>
                  <TextInput
                    style={styles.input}
                    value={waterMl}
                    onChangeText={v => { setWaterMl(limitLength(onlyInt(v), waterMl, 4)); setErrors(e => ({ ...e, waterGoal: undefined })) }}
                    onBlur={blur('waterGoal', waterMl)}
                    keyboardType="number-pad"
                    placeholder="2000"
                    placeholderTextColor={colors.textMuted}
                  />
                  <Text style={styles.unit}>{t('editTargets.mlPerDay')}</Text>
                </View>
                {!!errors.waterGoal && <Text style={styles.errorTxt}>{errors.waterGoal}</Text>}
              </View>
            </View>
          )}

          <View style={{ height: 32 }} />
          <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving} activeOpacity={0.9}>
            {saving
              ? <PawLoader color={colors.accentText} label={t('common.saving')} />
              : <Text style={styles.saveTxt}>{t('common.save')}</Text>
            }
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    scroll: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 100 },
    backBtn: { marginBottom: 24 },
    title: { fontSize: 24, fontWeight: '700', color: c.textPrimary },
    subtitle: { fontSize: 13, color: c.textSecondary, marginTop: 4 },
    form: { gap: 20 },
    inputGroup: { gap: 8 },
    errorTxt: { fontSize: 12, color: c.error, marginLeft: 4 },
    labelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
label: { fontSize: 13, fontWeight: '600', color: c.textSecondary },
    inputRow: {
      flexDirection: 'row', alignItems: 'center',
      backgroundColor: c.surface,
      borderRadius: 12, borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 14,
    },
    input: { flex: 1, fontSize: 15, color: c.textPrimary, paddingVertical: 14 },
    unit: { fontSize: 13, color: c.textMuted },
    saveBtn: {
      backgroundColor: c.textPrimary, borderRadius: 12,
      paddingVertical: 15, alignItems: 'center',
    },
    saveTxt: { fontSize: 15, fontWeight: '600', color: c.bg },
  })
}
