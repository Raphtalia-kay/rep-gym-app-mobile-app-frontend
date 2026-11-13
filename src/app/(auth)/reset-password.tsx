import { useState, useEffect, useRef, useMemo } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Eye, EyeOff } from 'lucide-react-native'
import { useAuth } from '@/context/auth'
import { useTheme, ThemeColors } from '@/context/theme'

function RepLogo() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, justifyContent: 'center' }}>
      <View style={{ width: 10, borderRadius: 3, backgroundColor: '#65A30D', height: 24 }} />
      <View style={{ width: 10, borderRadius: 3, backgroundColor: '#84CC16', height: 32 }} />
      <View style={{ width: 10, borderRadius: 3, backgroundColor: '#A3E635', height: 20 }} />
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
  const { resetPasswordWithOTP, resendOTP } = useAuth()
  const router = useRouter()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])

  const [otp, setOtp] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const [success, setSuccess] = useState(false)
  const otpInputRef = useRef<TextInput>(null)

  useEffect(() => {
    if (cooldown <= 0) return
    const id = setInterval(() => setCooldown(c => c - 1), 1000)
    return () => clearInterval(id)
  }, [cooldown])

  async function handleReset() {
    setError('')
    if (otp.length !== 6) { setError('Enter the full 6-digit code'); return }
    if (password.length < 8) { setError('Password must be at least 8 characters'); return }
    if (password !== confirmPassword) { setError('Passwords do not match'); return }
    setLoading(true)
    try {
      await resetPasswordWithOTP(email, otp, password)
      setSuccess(true)
    } catch (e: any) {
      const msg = e?.response?.data?.message || e?.response?.data?.error || 'Invalid code or request expired'
      setError(msg)
      setOtp('')
    } finally {
      setLoading(false)
    }
  }

  async function handleResend() {
    setResending(true)
    setError('')
    try {
      await resendOTP(email)
      setCooldown(60)
      setOtp('')
    } catch {
      setError('Failed to resend. Try again.')
    } finally {
      setResending(false)
    }
  }

  if (success) {
    return (
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.inner}>
          <View style={styles.header}>
            <RepLogo />
            <Text style={styles.title}>Password reset!</Text>
            <Text style={styles.subtitle}>Your password has been updated. You can now log in.</Text>
          </View>
          <TouchableOpacity style={styles.button} onPress={() => router.replace('/(auth)/sign-in')}>
            <Text style={styles.buttonText}>Go to log in</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    )
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <RepLogo />
          <Text style={styles.title}>Reset password</Text>
          <Text style={styles.subtitle}>Enter the code sent to</Text>
          <Text style={styles.email}>{email}</Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.sectionLabel}>Verification code</Text>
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
            <Text style={styles.resendLabel}>Didn't receive it? </Text>
            {cooldown > 0 ? (
              <Text style={styles.resendCooldown}>Resend in {cooldown}s</Text>
            ) : (
              <TouchableOpacity onPress={handleResend} disabled={resending}>
                {resending
                  ? <ActivityIndicator size="small" color={colors.accent} />
                  : <Text style={styles.resendLink}>Resend code</Text>
                }
              </TouchableOpacity>
            )}
          </View>

          <Text style={styles.sectionLabel}>New password</Text>
          <View style={[styles.inputWrapper, error && password.length < 8 ? styles.inputError : null]}>
            <TextInput
              style={styles.inputFlex}
              placeholder="••••••••"
              placeholderTextColor={colors.textMuted}
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={v => { setError(''); setPassword(v) }}
            />
            <TouchableOpacity style={{ paddingHorizontal: 14 }} onPress={() => setShowPassword(v => !v)}>
              {showPassword ? <EyeOff size={18} color={colors.textMuted} /> : <Eye size={18} color={colors.textMuted} />}
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionLabel}>Confirm password</Text>
          <View style={[styles.inputWrapper, error && password !== confirmPassword ? styles.inputError : null]}>
            <TextInput
              style={styles.inputFlex}
              placeholder="••••••••"
              placeholderTextColor={colors.textMuted}
              secureTextEntry={!showConfirm}
              value={confirmPassword}
              onChangeText={v => { setError(''); setConfirmPassword(v) }}
            />
            <TouchableOpacity style={{ paddingHorizontal: 14 }} onPress={() => setShowConfirm(v => !v)}>
              {showConfirm ? <EyeOff size={18} color={colors.textMuted} /> : <Eye size={18} color={colors.textMuted} />}
            </TouchableOpacity>
          </View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <TouchableOpacity
            style={[styles.button, (otp.length !== 6 || !password || !confirmPassword) && styles.buttonDisabled]}
            onPress={handleReset}
            disabled={loading || otp.length !== 6 || !password || !confirmPassword}
          >
            {loading ? <ActivityIndicator color="#000" /> : <Text style={styles.buttonText}>Reset password</Text>}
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
    resendRow: { flexDirection: 'row', alignItems: 'center' },
    resendLabel: { fontSize: 13, color: c.textSecondary },
    resendLink: { fontSize: 13, fontWeight: '600', color: c.accent },
    resendCooldown: { fontSize: 13, color: c.textMuted },
  })
}
