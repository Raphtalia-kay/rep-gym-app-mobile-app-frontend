import { useState, useEffect, useMemo } from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, ScrollView, Alert,
  Modal, TouchableWithoutFeedback,
} from 'react-native'
import PawLoader from '@/components/PawLoader'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChevronLeft, User, Scale, Ruler, Cake, Users, ChevronDown, Check } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { useAuth } from '@/context/auth'
import { api } from '@/lib/api'
import { getUnit, toDisplay, toKg, type WeightUnit } from '@/lib/unit'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import { checkPersonName, checkNumber, onlyDecimal, onlyInt, limitLength, NAME_MAX } from '@/lib/validation'

type FieldKey = 'name' | 'weight' | 'height' | 'age' | 'gender'

const FIELDS = [
  { key: 'name', labelKey: 'common.name', keyboardType: 'default', Icon: User },
  { key: 'weight', labelKey: 'profile.weightLabel', keyboardType: 'decimal-pad', Icon: Scale },
  { key: 'height', labelKey: 'profile.heightLabel', keyboardType: 'decimal-pad', Icon: Ruler },
  { key: 'age', labelKey: 'profile.ageLabel', keyboardType: 'number-pad', Icon: Cake },
] as const

const FIELD_ROWS = [[FIELDS[0]], [FIELDS[1], FIELDS[2]], [FIELDS[3]]] as const

const GENDER_OPTIONS = ['male', 'female', 'other']

function GenderDropdown({ value, onChange, colors, styles }: {
  value: string; onChange: (v: string) => void; colors: any; styles: any
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const insets = useSafeAreaInsets()
  const label = value ? value.charAt(0).toUpperCase() + value.slice(1) : ''

  return (
    <>
      <View style={styles.genderField}>
        <Text style={styles.fieldLabel}>{t('editProfile.gender')}</Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={t('editProfile.gender')}
          accessibilityState={{ expanded: open }}
          accessibilityValue={{ text: label }}
          style={[styles.inputWrap, open && styles.inputFocused]}
          onPress={() => setOpen(true)}
          activeOpacity={0.7}
        >
          <Users size={16} color={colors.accent} />
          <Text style={[styles.input, !value && { color: colors.textMuted }]}>
            {label || t('editProfile.selectGender')}
          </Text>
          <ChevronDown size={16} color={colors.textMuted} />
        </TouchableOpacity>
      </View>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <TouchableWithoutFeedback onPress={() => setOpen(false)}>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
            <TouchableWithoutFeedback>
              <View style={{
                backgroundColor: colors.surface,
                borderTopLeftRadius: 20, borderTopRightRadius: 20,
                paddingBottom: insets.bottom + 16, paddingTop: 8,
              }}>
                <View style={{ width: 36, height: 4, backgroundColor: colors.borderMuted, borderRadius: 2, alignSelf: 'center', marginBottom: 16 }} />
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textMuted, textAlign: 'center', marginBottom: 8 }}>{t('editProfile.selectGender')}</Text>
                {GENDER_OPTIONS.map(g => (
                  <TouchableOpacity
                    key={g}
                    style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 16, gap: 12 }}
                    onPress={() => { onChange(g); setOpen(false) }}
                    activeOpacity={0.7}
                  >
                    <Text style={{ flex: 1, fontSize: 16, color: colors.textPrimary }}>
                      {g.charAt(0).toUpperCase() + g.slice(1)}
                    </Text>
                    {value === g && <Check size={18} color={colors.accent} strokeWidth={3} />}
                  </TouchableOpacity>
                ))}
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </>
  )
}

export default function EditProfileScreen() {
  const router = useRouter()
  const { user, updateUser } = useAuth()
  const { colors } = useTheme()
  const { t } = useTranslation()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const [values, setValues] = useState<Record<FieldKey, string>>({
    name: user?.name ?? '', weight: '', height: '', age: '', gender: '',
  })
  const [unit, setUnit] = useState<WeightUnit>('kg')
  const [initialWeight, setInitialWeight] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [focusedField, setFocusedField] = useState<FieldKey | null>(null)
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({})

  useEffect(() => {
    const unitRequest = getUnit().then(preference => {
      setUnit(preference)
      return preference
    })
    Promise.all([unitRequest, api.get('/api/profile')]).then(([preference, res]) => {
      const d = res.data ?? {}
      const p = d.profile ?? d
      const displayWeight = p.weight != null ? String(toDisplay(p.weight, preference)) : ''
      setInitialWeight(displayWeight)
      setValues(v => ({
        ...v,
        name:   d.name ?? v.name,
        weight: displayWeight,
        height: p.height != null ? String(p.height) : v.height,
        age:    p.age    != null ? String(p.age)    : v.age,
        gender: p.gender ?? v.gender,
      }))
    }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  function set(key: FieldKey, val: string) {
    const clean = key === 'weight' || key === 'height' ? onlyDecimal(val)
      : key === 'age' ? onlyInt(val)
      : val
    const max = key === 'name' ? NAME_MAX : key === 'age' ? 3 : 5
    setValues(v => ({ ...v, [key]: limitLength(clean, v[key], max) }))
    setErrors(e => ({ ...e, [key]: undefined }))
  }

  function checkField(key: FieldKey, v: string): string | undefined {
    switch (key) {
      case 'name':   return checkPersonName(t, v) ?? undefined
      case 'weight': {
        if (!v || v === initialWeight) return undefined
        return checkNumber(t, 'bodyWeight', v, { unit })
          ?? checkNumber(t, 'bodyWeight', String(toKg(Number(v), unit)))
          ?? undefined
      }
      case 'height': return checkNumber(t, 'height', v) ?? undefined
      case 'age':    return checkNumber(t, 'age', v, { integer: true }) ?? undefined
      default:       return undefined
    }
  }

  function validate(): boolean {
    const next: Partial<Record<FieldKey, string>> = {}
    for (const f of FIELDS) next[f.key] = checkField(f.key, values[f.key])
    setErrors(next)
    return !Object.values(next).some(Boolean)
  }

  async function handleSave() {
    if (!validate()) return
    setSaving(true)
    try {
      const body: Record<string, any> = {}
      if (values.name.trim()) body.name = values.name.trim().replace(/\s+/g, ' ')
      if (values.weight && values.weight !== initialWeight) body.weight = toKg(Number(values.weight), unit)
      if (values.height) body.height = parseFloat(values.height)
      if (values.age)    body.age    = parseInt(values.age)
      if (values.gender) body.gender = values.gender
      if (Object.keys(body).length) await api.put('/api/profile', body)
      if (body.name) updateUser({ name: body.name })
      router.replace('/(tabs)/profile')
    } catch {
      Alert.alert(t('common.error'), t('editProfile.failedToSave'))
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
          <View style={styles.header}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              onPress={() => router.replace('/(tabs)/profile')}
              hitSlop={8}
              style={styles.backBtn}
            >
              <ChevronLeft size={22} color={colors.textPrimary} />
            </TouchableOpacity>
            <View style={styles.headerCopy}>
              <Text accessibilityRole="header" style={styles.title}>{t('editProfile.title')}</Text>
              <Text style={styles.subtitle}>{t('editProfile.subtitle')}</Text>
            </View>
          </View>

          {loading ? (
            <PawLoader color={colors.accent} />
          ) : (
            <View style={styles.form}>
              {FIELD_ROWS.map(row => (
                <View key={row[0].key} style={styles.fieldRow}>
                  {row.map(({ key, labelKey, keyboardType, Icon }) => {
                    const label = t(labelKey)
                    const fieldUnit = key === 'weight' ? unit : key === 'height' ? 'cm' : undefined
                    const inputLabel = key === 'weight' ? t('editProfile.weightWithUnit', { unit })
                      : key === 'height' ? t('editProfile.heightCm') : label
                    return (
                      <View key={key} style={styles.field}>
                        <Text style={styles.fieldLabel}>{label}</Text>
                        <View style={[
                          styles.inputWrap,
                          focusedField === key && styles.inputFocused,
                          !!errors[key] && styles.inputError,
                        ]}>
                          <Icon size={16} color={errors[key] ? colors.error : colors.accent} />
                          <TextInput
                            accessibilityLabel={inputLabel}
                            style={styles.input}
                            value={values[key]}
                            onChangeText={value => set(key, value)}
                            onFocus={() => setFocusedField(key)}
                            onBlur={() => {
                              setFocusedField(null)
                              setErrors(current => ({ ...current, [key]: checkField(key, values[key]) }))
                            }}
                            keyboardType={keyboardType}
                          />
                          {fieldUnit && <Text style={styles.inputUnit}>{fieldUnit}</Text>}
                        </View>
                        {!!errors[key] && (
                          <Text accessibilityLiveRegion="polite" style={styles.errorTxt}>{errors[key]}</Text>
                        )}
                      </View>
                    )
                  })}
                </View>
              ))}
              <GenderDropdown value={values.gender} onChange={v => set('gender', v)} colors={colors} styles={styles} />
            </View>
          )}

          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.saveBtn, (loading || saving) && styles.saveBtnDisabled]}
            onPress={handleSave}
            disabled={loading || saving}
            activeOpacity={0.9}
          >
            {saving
              ? <PawLoader color={colors.btnPrimaryText} label={t('common.saving')} />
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
    scroll: {
      width: '100%', maxWidth: 520, alignSelf: 'center',
      paddingHorizontal: 20, paddingTop: 16, paddingBottom: 44, gap: 24,
    },
    header: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    backBtn: { marginTop: 4 },
    headerCopy: { flex: 1, minWidth: 0, gap: 4 },
    title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.45, color: c.textPrimary },
    subtitle: { fontSize: 13, color: c.textSecondary, lineHeight: 19 },
    form: { gap: 16 },
    fieldRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    field: { flex: 1, minWidth: 0, gap: 6 },
    genderField: { gap: 6 },
    fieldLabel: { color: c.textPrimary, fontSize: 13, fontWeight: '700' },
    errorTxt: { fontSize: 12, color: c.error },
    inputWrap: {
      minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 7,
      backgroundColor: c.surface, borderRadius: 12, borderWidth: 1, borderColor: c.borderMuted,
      paddingHorizontal: 9,
    },
    inputFocused: { borderColor: c.accent },
    inputError: { borderColor: c.error },
    inputUnit: {
      borderRadius: 6, backgroundColor: c.elevated, paddingHorizontal: 5, paddingVertical: 4,
      fontSize: 11, fontWeight: '600', color: c.textSecondary,
    },
    input: {
      flex: 1, minWidth: 0, paddingVertical: 10, paddingHorizontal: 0,
      fontSize: 16, color: c.textPrimary,
    },
    saveBtn: {
      minHeight: 48, backgroundColor: c.btnPrimary, borderRadius: 13,
      paddingVertical: 13, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center',
    },
    saveBtnDisabled: { opacity: 0.55 },
    saveTxt: { fontSize: 16, fontWeight: '700', color: c.btnPrimaryText },
  })
}
