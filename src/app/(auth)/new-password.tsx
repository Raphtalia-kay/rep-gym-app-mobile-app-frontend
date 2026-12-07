import { useState, useRef, useMemo, type ComponentRef } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native'
import PawLoader from '@/components/PawLoader'
import { Image } from 'expo-image'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Eye, EyeOff } from 'lucide-react-native'
import { useAuth } from '@/context/auth'
import { useTheme, ThemeColors } from '@/context/theme'
import { usePasswordToggle } from '@/lib/usePasswordToggle'
import { useTranslation } from 'react-i18next'
import { PASSWORD_MAX, checkPassword } from '@/lib/validation'

export default function NewPasswordScreen() {
  const { email, otp } = useLocalSearchParams<{ email: string; otp: string }>()
  const { resetPasswordWithOTP } = useAuth()
  const router = useRouter()
  const { colors, isDark } = useTheme()
  const { t } = useTranslation()
  const styles = useMemo(() => makeStyles(colors), [colors])

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const passwordEye = usePasswordToggle()
  const confirmEye = usePasswordToggle()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const confirmRef = useRef<ComponentRef<typeof TextInput>>(null)

  async function handleReset() {
    setError('')
    if (!otp || !/^\d{6}$/.test(otp)) { setError(t('auth.invalidOrMissingCode')); return }
    const pwErr = checkPassword(t, password)
    if (pwErr) { setError(pwErr); return }
    if (password !== confirmPassword) { setError(t('auth.passwordsDoNotMatch')); return }
    setLoading(true)
    try {
      await resetPasswordWithOTP(email, otp, password)
      setSuccess(true)
    } catch (e: any) {
      const msg = e?.response?.data?.message || e?.response?.data?.error || t('auth.invalidCodeExpired')
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.inner}>
          <View style={styles.header}>
            <Image
            source={isDark
              ? require('@/assets/images/logo/rep-tally-stacked-dark.png')
              : require('@/assets/images/logo/rep-tally-stacked-light.png')}
            style={{ width: 120, height: 60 }}
            contentFit="contain"
          />
            <Text style={styles.title}>{t('auth.passwordReset')}</Text>
            <Text style={styles.subtitle}>{t('auth.passwordUpdated')}</Text>
          </View>
          <TouchableOpacity style={styles.button} onPress={() => router.replace('/(auth)/sign-in')}>
            <Text style={styles.buttonText}>{t('auth.goToLogin')}</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    )
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Image
            source={isDark
              ? require('@/assets/images/logo/rep-tally-stacked-dark.png')
              : require('@/assets/images/logo/rep-tally-stacked-light.png')}
            style={{ width: 120, height: 60 }}
            contentFit="contain"
          />
          <Text style={styles.title}>{t('auth.newPassword')}</Text>
          <Text style={styles.subtitle}>{t('auth.newPasswordSubtitle')}</Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.sectionLabel}>{t('auth.newPassword')}</Text>
          <View style={[styles.inputWrapper, error && !!checkPassword(t, password) ? styles.inputError : null]}>
            <TextInput
              style={styles.inputFlex}
              placeholder="••••••••"
              placeholderTextColor={colors.textMuted}
              secureTextEntry={!passwordEye.visible}
              value={password}
              onChangeText={v => { setError(''); setPassword(v) }}
              maxLength={PASSWORD_MAX}
              autoFocus
              returnKeyType="next"
              onSubmitEditing={() => confirmRef.current?.focus()}
            />
            <TouchableOpacity style={{ paddingHorizontal: 14 }} {...passwordEye.buttonProps}>
              {passwordEye.visible ? <EyeOff size={18} color={colors.textMuted} /> : <Eye size={18} color={colors.textMuted} />}
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionLabel}>{t('auth.confirmPassword')}</Text>
          <View style={[styles.inputWrapper, error && password !== confirmPassword ? styles.inputError : null]}>
            <TextInput
              ref={confirmRef}
              style={styles.inputFlex}
              placeholder="••••••••"
              placeholderTextColor={colors.textMuted}
              secureTextEntry={!confirmEye.visible}
              value={confirmPassword}
              onChangeText={v => { setError(''); setConfirmPassword(v) }}
              maxLength={PASSWORD_MAX}
              returnKeyType="done"
              onSubmitEditing={handleReset}
            />
            <TouchableOpacity style={{ paddingHorizontal: 14 }} {...confirmEye.buttonProps}>
              {confirmEye.visible ? <EyeOff size={18} color={colors.textMuted} /> : <Eye size={18} color={colors.textMuted} />}
            </TouchableOpacity>
          </View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <TouchableOpacity
            style={[styles.button, (!password || !confirmPassword) && styles.buttonDisabled]}
            onPress={handleReset}
            disabled={loading || !password || !confirmPassword}
          >
            {loading ? <PawLoader color="#000" /> : <Text style={styles.buttonText}>{t('auth.resetPassword')}</Text>}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    inner: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 48, gap: 28 },
    header: { alignItems: 'center', gap: 8 },
    title: { fontSize: 26, fontWeight: '700', color: c.textPrimary, marginTop: 4 },
    subtitle: { fontSize: 14, color: c.textSecondary, textAlign: 'center' },
    form: { gap: 12 },
    sectionLabel: { fontSize: 13, fontWeight: '500', color: c.textSecondary },
    inputWrapper: {
      flexDirection: 'row', alignItems: 'center',
      backgroundColor: c.elevated, borderRadius: 10, borderWidth: 1, borderColor: c.border,
    },
    inputFlex: { flex: 1, padding: 14, color: c.textPrimary, fontSize: 15 },
    inputError: { borderColor: c.error },
    errorText: { color: c.error, fontSize: 13 },
    button: { backgroundColor: c.accent, borderRadius: 10, padding: 15, alignItems: 'center', marginTop: 4 },
    buttonDisabled: { opacity: 0.4 },
    buttonText: { color: c.accentText, fontWeight: '700', fontSize: 15 },
  })
}
