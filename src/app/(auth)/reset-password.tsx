import { useState, useEffect, useRef, useMemo } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useAuth } from '@/context/auth'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'

function RepLogo() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, justifyContent: 'center' }}>
      <View style={{ width: 10, borderRadius: 3, backgroundColor: '#7A4D1D', height: 24 }} />
      <View style={{ width: 10, borderRadius: 3, backgroundColor: '#C8893E', height: 32 }} />
      <View style={{ width: 10, borderRadius: 3, backgroundColor: '#E4C26A', height: 20 }} />
    </View>
  )
}

function OTPBoxes({ value, colors }: { value: string; colors: ThemeColors }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center' }}>
      {Array.from({ length: 6 }).map((_, i) => {
        const char = value[i] ?? ''
        const isFilled = i < value.length
        return (
          <View
            key={i}
            style={{
              width: 44, height: 54, borderRadius: 10,
              borderWidth: 1.5,
              borderColor: isFilled ? colors.accent : colors.border,
              backgroundColor: colors.elevated,
              alignItems: 'center', justifyContent: 'center',
            }}
          >
            <Text style={{ fontSize: 22, fontWeight: '700', color: colors.textPrimary }}>
              {char}
            </Text>
          </View>
        )
      })}
    </View>
  )
}

export default function ResetPasswordScreen() {
  const { email } = useLocalSearchParams<{ email: string }>()
  const { resendOTP } = useAuth()
  const router = useRouter()
  const { colors } = useTheme()
  const { t } = useTranslation()
  const styles = useMemo(() => makeStyles(colors), [colors])

  const [otp, setOtp] = useState('')
  const [error, setError] = useState('')
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const otpInputRef = useRef<TextInput>(null)

  useEffect(() => {
    if (cooldown <= 0) return
    const id = setInterval(() => setCooldown(c => c - 1), 1000)
    return () => clearInterval(id)
  }, [cooldown])

  async function handleResend() {
    setResending(true)
    setError('')
    try {
      await resendOTP(email)
      setCooldown(60)
      setOtp('')
    } catch {
      setError(t('auth.failedToResend'))
    } finally {
      setResending(false)
    }
  }

  function handleContinue() {
    if (otp.length !== 6) { setError(t('auth.enterFullCode')); return }
    router.push(`/(auth)/new-password?email=${encodeURIComponent(email)}&otp=${otp}`)
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <RepLogo />
          <Text style={styles.title}>{t('auth.checkEmail')}</Text>
          <Text style={styles.subtitle}>{t('auth.sentCodeTo')}</Text>
          <Text style={styles.email}>{email}</Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.sectionLabel}>{t('auth.verificationCode')}</Text>
          <TouchableOpacity activeOpacity={1} onPress={() => otpInputRef.current?.focus()}>
            <OTPBoxes value={otp} colors={colors} />
            <TextInput
              ref={otpInputRef}
              value={otp}
              onChangeText={v => { setError(''); setOtp(v.replace(/[^0-9]/g, '').slice(0, 6)) }}
              keyboardType="number-pad"
              maxLength={6}
              style={{ position: 'absolute', opacity: 0, height: 1, width: 1 }}
              autoFocus
            />
          </TouchableOpacity>

          <View style={styles.resendRow}>
            <Text style={styles.resendLabel}>{t('auth.didntReceiveIt')}</Text>
            {cooldown > 0 ? (
              <Text style={styles.resendCooldown}>{t('auth.resendIn', { count: cooldown })}</Text>
            ) : (
              <TouchableOpacity onPress={handleResend} disabled={resending}>
                {resending
                  ? <ActivityIndicator size="small" color={colors.accent} />
                  : <Text style={styles.resendLink}>{t('auth.resendCode')}</Text>
                }
              </TouchableOpacity>
            )}
          </View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <TouchableOpacity
            style={[styles.button, otp.length !== 6 && styles.buttonDisabled]}
            onPress={handleContinue}
            disabled={otp.length !== 6}
          >
            <Text style={styles.buttonText}>{t('auth.continueBtn')}</Text>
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
    subtitle: { fontSize: 14, color: c.textSecondary },
    email: { fontSize: 14, fontWeight: '600', color: c.textPrimary },
    form: { gap: 12 },
    sectionLabel: { fontSize: 13, fontWeight: '500', color: c.textSecondary },
    errorText: { color: c.error, fontSize: 13 },
    button: { backgroundColor: c.accent, borderRadius: 10, padding: 15, alignItems: 'center', marginTop: 4 },
    buttonDisabled: { opacity: 0.4 },
    buttonText: { color: c.accentText, fontWeight: '700', fontSize: 15 },
    resendRow: { flexDirection: 'row', alignItems: 'center' },
    resendLabel: { fontSize: 13, color: c.textSecondary },
    resendLink: { fontSize: 13, fontWeight: '600', color: c.accent },
    resendCooldown: { fontSize: 13, color: c.textMuted },
  })
}
