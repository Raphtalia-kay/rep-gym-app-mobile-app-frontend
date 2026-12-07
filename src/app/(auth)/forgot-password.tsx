import { useState, useMemo } from 'react'
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native'
import PawLoader from '@/components/PawLoader'
import { Image } from 'expo-image'
import { Link, useRouter } from 'expo-router'
import { ArrowLeft } from 'lucide-react-native'
import { useAuth } from '@/context/auth'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import { checkEmail, EMAIL_MAX } from '@/lib/validation'

export default function ForgotPasswordScreen() {
  const { forgotPassword } = useAuth()
  const router = useRouter()
  const { colors, isDark } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit() {
    const err = checkEmail(t, email)
    setError(err ?? '')
    if (err) return
    const cleanEmail = email.trim().toLowerCase()
    setLoading(true)
    try {
      await forgotPassword(cleanEmail)
      router.push(`/(auth)/reset-password?email=${encodeURIComponent(cleanEmail)}`)
    } catch (e: any) {
      setError(e?.response?.data?.error || t('auth.somethingWentWrong'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <TouchableOpacity
          style={styles.back}
          onPress={() => router.canGoBack() ? router.back() : router.replace('/(auth)/sign-in')}
        >
          <ArrowLeft size={20} color={colors.textPrimary} />
        </TouchableOpacity>

        <View style={styles.header}>
          <Image
            source={isDark
              ? require('@/assets/images/logo/rep-tally-stacked-dark.png')
              : require('@/assets/images/logo/rep-tally-stacked-light.png')}
            style={{ width: 120, height: 60 }}
            contentFit="contain"
          />
          <Text style={styles.title}>{t('auth.forgotPasswordTitle')}</Text>
          <Text style={styles.subtitle}>{t('auth.forgotPasswordSubtitle')}</Text>
        </View>

        <View style={styles.form}>
          <View>
            <Text style={styles.label}>{t('auth.email')}</Text>
            <TextInput
              style={[styles.input, error ? styles.inputError : null]}
              placeholder="you@example.com"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              maxLength={EMAIL_MAX}
              onChangeText={setEmail}
            />
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
          </View>

          <TouchableOpacity style={styles.button} onPress={handleSubmit} disabled={loading}>
            {loading ? (
              <PawLoader color={colors.bg} />
            ) : (
              <Text style={styles.buttonText}>{t('auth.sendResetCode')}</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>{t('auth.rememberPassword')} </Text>
          <Link href="/(auth)/sign-in" style={styles.footerLink}>
            {t('auth.logIn')}
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    inner: {
      flexGrow: 1, justifyContent: 'center',
      paddingHorizontal: 24, paddingVertical: 48, gap: 32,
    },
    back: { position: 'absolute', top: 56, left: 24 },
    header: { alignItems: 'center', gap: 12 },
    title: { fontSize: 28, fontWeight: '700', color: c.textPrimary },
    subtitle: { fontSize: 15, color: c.textSecondary, textAlign: 'center' },
    form: { gap: 16 },
    label: { fontSize: 14, fontWeight: '500', color: c.textPrimary, marginBottom: 6 },
    input: {
      backgroundColor: c.elevated, borderRadius: 10, padding: 14,
      color: c.textPrimary, fontSize: 15, borderWidth: 1, borderColor: c.border,
    },
    inputError: { borderColor: c.error },
    errorText: { color: c.error, fontSize: 13, marginTop: 4 },
    button: { backgroundColor: c.accent, borderRadius: 10, padding: 15, alignItems: 'center' },
    buttonText: { color: c.accentText, fontWeight: '700', fontSize: 15 },
    footer: { flexDirection: 'row', justifyContent: 'center' },
    footerText: { color: c.textSecondary, fontSize: 14 },
    footerLink: { color: c.accent, fontWeight: '600', fontSize: 14 },
  })
}
