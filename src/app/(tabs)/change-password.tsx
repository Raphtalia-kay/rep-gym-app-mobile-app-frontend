import { useState, useMemo } from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native'
import PawLoader from '@/components/PawLoader'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ChevronLeft, Eye, EyeOff, Lock, KeyRound, CircleCheck } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { useAuth } from '@/context/auth'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import { checkPassword, PASSWORD_MAX } from '@/lib/validation'

type Field = 'current' | 'next' | 'confirm'

export default function ChangePasswordScreen() {
  const router = useRouter()
  const { changePassword } = useAuth()
  const { colors } = useTheme()
  const { t } = useTranslation()
  const styles = useMemo(() => makeStyles(colors), [colors])

  const [values, setValues] = useState<Record<Field, string>>({ current: '', next: '', confirm: '' })
  const [show, setShow] = useState<Record<Field, boolean>>({ current: false, next: false, confirm: false })
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)

  const back = () => router.replace('/(tabs)/settings')

  function check(key: Field, v: Record<Field, string> = values): string | undefined {
    if (key === 'current') return v.current ? undefined : t('auth.passwordRequired')
    if (key === 'next') {
      const e = checkPassword(t, v.next)
      if (e) return e
      if (v.current && v.next === v.current) return t('changePassword.sameAsCurrent')
      return undefined
    }
    if (!v.confirm) return t('auth.passwordRequired')
    return v.confirm === v.next ? undefined : t('auth.passwordsDoNotMatch')
  }

  function set(key: Field, val: string) {
    setValues(v => ({ ...v, [key]: val }))
    setErrors(e => ({ ...e, [key]: undefined }))
  }

  async function handleSave() {
    const next = { current: check('current'), next: check('next'), confirm: check('confirm') }
    setErrors(next)
    if (Object.values(next).some(Boolean)) return
    setSaving(true)
    try {
      await changePassword(values.current, values.next)
      setDone(true)
    } catch (e: any) {
      const code = e?.response?.data?.code
      if (code === 'INVALID_PASSWORD') setErrors({ current: t('changePassword.wrongCurrent') })
      else if (code === 'WEAK_PASSWORD') setErrors({ next: t('validation.passwordRules') })
      else if (code === 'CREDENTIAL_ACCOUNT_NOT_FOUND') setErrors({ current: t('changePassword.noPassword') })
      else setErrors({ confirm: t('changePassword.failed') })
    }
    setSaving(false)
  }

  if (done) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.doneWrap}>
          <CircleCheck size={56} color={colors.accent} strokeWidth={1.75} />
          <Text style={styles.title}>{t('changePassword.doneTitle')}</Text>
          <Text style={styles.subtitle}>{t('changePassword.doneSubtitle')}</Text>
          <View style={{ height: 24 }} />
          <TouchableOpacity style={[styles.saveBtn, { alignSelf: 'stretch' }]} onPress={back} activeOpacity={0.9}>
            <Text style={styles.saveTxt}>{t('common.done')}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    )
  }

  const FIELDS: { key: Field; label: string; Icon: any }[] = [
    { key: 'current', label: t('changePassword.current'), Icon: Lock },
    { key: 'next', label: t('auth.newPassword'), Icon: KeyRound },
    { key: 'confirm', label: t('auth.confirmPassword'), Icon: KeyRound },
  ]

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <TouchableOpacity onPress={back} hitSlop={8} style={styles.backBtn}>
            <ChevronLeft size={22} color={colors.textPrimary} />
          </TouchableOpacity>

          <Text style={styles.title}>{t('changePassword.title')}</Text>
          <Text style={styles.subtitle}>{t('changePassword.subtitle')}</Text>
          <View style={{ height: 32 }} />

          <View style={styles.form}>
            {FIELDS.map(f => (
              <View key={f.key} style={{ gap: 6 }}>
                <Text style={styles.label}>{f.label}</Text>
                <View style={[styles.inputWrap, errors[f.key] && { borderColor: colors.error }]}>
                  <f.Icon size={18} color={errors[f.key] ? colors.error : colors.textMuted} style={{ marginRight: 10 }} />
                  <TextInput
                    style={styles.input}
                    value={values[f.key]}
                    onChangeText={v => set(f.key, v)}
                    onBlur={() => values[f.key] && setErrors(e => ({ ...e, [f.key]: check(f.key) }))}
                    secureTextEntry={!show[f.key]}
                    maxLength={PASSWORD_MAX}
                    autoCapitalize="none"
                    autoCorrect={false}
                    textContentType={f.key === 'current' ? 'password' : 'newPassword'}
                    placeholder="••••••••"
                    placeholderTextColor={colors.textMuted}
                    returnKeyType={f.key === 'confirm' ? 'done' : 'next'}
                    onSubmitEditing={f.key === 'confirm' ? handleSave : undefined}
                  />
                  <TouchableOpacity onPress={() => setShow(s => ({ ...s, [f.key]: !s[f.key] }))} hitSlop={8}>
                    {show[f.key] ? <EyeOff size={18} color={colors.textMuted} /> : <Eye size={18} color={colors.textMuted} />}
                  </TouchableOpacity>
                </View>
                {!!errors[f.key] && <Text style={styles.errorTxt}>{errors[f.key]}</Text>}
              </View>
            ))}
            <Text style={styles.hint}>{t('changePassword.hint')}</Text>
          </View>

          <View style={{ height: 32 }} />
          <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving} activeOpacity={0.9}>
            {saving
              ? <PawLoader color={colors.btnPrimaryText} label={t('common.saving')} />
              : <Text style={styles.saveTxt}>{t('changePassword.save')}</Text>}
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
    backBtn: { marginBottom: 32 },
    title: { fontSize: 28, fontWeight: '700', color: c.textPrimary, textAlign: 'center' },
    subtitle: { fontSize: 13, color: c.textSecondary, marginTop: 6, textAlign: 'center' },
    form: { gap: 16 },
    label: { fontSize: 13, fontWeight: '500', color: c.textSecondary, marginLeft: 4 },
    inputWrap: {
      flexDirection: 'row', alignItems: 'center',
      backgroundColor: c.surface, borderRadius: 12, borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 14,
    },
    input: { flex: 1, paddingVertical: 15, fontSize: 15, color: c.textPrimary },
    errorTxt: { fontSize: 12, color: c.error, marginLeft: 4 },
    hint: { fontSize: 12, color: c.textMuted, marginLeft: 4 },
    saveBtn: { backgroundColor: c.btnPrimary, borderRadius: 12, paddingVertical: 16, alignItems: 'center' },
    saveTxt: { fontSize: 15, fontWeight: '700', color: c.btnPrimaryText },
    doneWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, gap: 8 },
  })
}
