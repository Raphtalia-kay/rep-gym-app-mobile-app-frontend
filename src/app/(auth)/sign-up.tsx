import { useState, useMemo } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native'
import PawLoader from '@/components/PawLoader'
import { Image } from 'expo-image'
import { Link, useRouter } from 'expo-router'
import { Eye, EyeOff } from 'lucide-react-native'
import * as WebBrowser from 'expo-web-browser'
import * as Crypto from 'expo-crypto'
import { useAuth } from '@/context/auth'
import { usePasswordToggle } from '@/lib/usePasswordToggle'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'
import { checkPersonName, checkEmail, checkPassword, NAME_MAX, EMAIL_MAX, PASSWORD_MAX } from '@/lib/validation'

WebBrowser.maybeCompleteAuthSession()

const IOS_CLIENT_ID = '291467032812-puq72led37g81n7p3jfc5mu6rd7a92gs.apps.googleusercontent.com'
const REDIRECT_URI = 'com.googleusercontent.apps.291467032812-puq72led37g81n7p3jfc5mu6rd7a92gs:/oauth2redirect/google'

function b64url(b64: string) {
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}
async function makePKCE() {
  const bytes = await Crypto.getRandomBytesAsync(32)
  const verifier = b64url(btoa(Array.from(bytes, b => String.fromCharCode(b)).join('')))
  const hash = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256, verifier,
    { encoding: Crypto.CryptoEncoding.BASE64 }
  )
  return { verifier, challenge: b64url(hash) }
}

export default function SignUpScreen() {
  const { signUp, signInWithGoogle } = useAuth()
  const router = useRouter()
  const { colors, isDark } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nameError, setNameError] = useState('')
  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const passwordEye = usePasswordToggle()

  async function handleGoogleSignIn() {
    setGoogleLoading(true)
    try {
      const { verifier, challenge } = await makePKCE()
      const authUrl = 'https://accounts.google.com/o/oauth2/v2/auth?' + [
        `client_id=${encodeURIComponent(IOS_CLIENT_ID)}`,
        `redirect_uri=${encodeURIComponent(REDIRECT_URI)}`,
        `response_type=code`,
        `scope=${encodeURIComponent('openid profile email')}`,
        `code_challenge=${encodeURIComponent(challenge)}`,
        `code_challenge_method=S256`,
      ].join('&')
      const result = await WebBrowser.openAuthSessionAsync(authUrl, REDIRECT_URI)
      if (result.type !== 'success') return
      const codeMatch = result.url.match(/[?&]code=([^&]+)/)
      const code = codeMatch ? decodeURIComponent(codeMatch[1]) : null
      if (!code) throw new Error('No auth code received')
      const body = [
        'grant_type=authorization_code',
        `client_id=${encodeURIComponent(IOS_CLIENT_ID)}`,
        `code=${encodeURIComponent(code)}`,
        `redirect_uri=${encodeURIComponent(REDIRECT_URI)}`,
        `code_verifier=${encodeURIComponent(verifier)}`,
      ].join('&')
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      })
      const tokenData = await tokenRes.json()
      if (!tokenRes.ok) throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed')
      if (!tokenData.id_token) throw new Error('No id_token in response')
      await signInWithGoogle(tokenData.id_token)
    } catch (e: any) {
      setPasswordError(`Google sign-in failed: ${e?.message || String(e)}`)
    } finally {
      setGoogleLoading(false)
    }
  }

  async function handleSignUp() {
    const nErr = checkPersonName(t, name, true) ?? ''
    const eErr = checkEmail(t, email) ?? ''
    const pErr = checkPassword(t, password) ?? ''
    setNameError(nErr); setEmailError(eErr); setPasswordError(pErr)
    if (nErr || eErr || pErr) return
    const cleanName = name.trim().replace(/\s+/g, ' ')
    const cleanEmail = email.trim().toLowerCase()
    setLoading(true)
    try {
      await signUp(cleanName, cleanEmail, password)
      router.replace(`/(auth)/verify-email?email=${encodeURIComponent(cleanEmail)}`)
      return
    } catch (e: any) {
      const msg = e?.response?.data?.error || e?.response?.data?.message || ''
      if (msg.toLowerCase().includes('password')) setPasswordError(msg)
      else if (msg.toLowerCase().includes('email')) setEmailError(msg)
      else if (msg.toLowerCase().includes('name')) setNameError(msg)
      else setPasswordError(msg || t('auth.signUpFailed'))
    } finally {
      setLoading(false)
    }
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
          <Text style={styles.title}>{t('auth.createAccount')}</Text>
          <Text style={styles.subtitle}>{t('auth.startTrackingToday')}</Text>
        </View>

        <View style={styles.form}>
          <View>
            <Text style={styles.label}>{t('auth.name')}</Text>
            <TextInput
              style={[styles.input, nameError ? styles.inputError : null]}
              placeholder={t('auth.yourName')}
              placeholderTextColor={colors.textMuted}
              value={name}
              onChangeText={v => { setName(v); setNameError('') }}
              onBlur={() => name && setNameError(checkPersonName(t, name) ?? '')}
              maxLength={NAME_MAX}
            />
            {nameError ? <Text style={styles.errorText}>{nameError}</Text> : null}
          </View>

          <View>
            <Text style={styles.label}>{t('auth.email')}</Text>
            <TextInput
              style={[styles.input, emailError ? styles.inputError : null]}
              placeholder="you@example.com"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={v => { setEmail(v); setEmailError('') }}
              onBlur={() => email && setEmailError(checkEmail(t, email) ?? '')}
              maxLength={EMAIL_MAX}
            />
            {emailError ? <Text style={styles.errorText}>{emailError}</Text> : null}
          </View>

          <View>
            <Text style={styles.label}>{t('auth.password')}</Text>
            <View style={[styles.inputWrapper, passwordError ? styles.inputError : null]}>
              <TextInput
                style={styles.inputFlex}
                placeholder="••••••••"
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!passwordEye.visible}
                value={password}
                onChangeText={v => { setPassword(v); setPasswordError('') }}
                onBlur={() => password && setPasswordError(checkPassword(t, password) ?? '')}
                maxLength={PASSWORD_MAX}
              />
              <TouchableOpacity style={{ paddingHorizontal: 14 }} {...passwordEye.buttonProps}>
                {passwordEye.visible
                  ? <EyeOff size={18} color={colors.textMuted} />
                  : <Eye size={18} color={colors.textMuted} />
                }
              </TouchableOpacity>
            </View>
            {passwordError ? <Text style={styles.errorText}>{passwordError}</Text> : null}
          </View>

          <TouchableOpacity style={styles.button} onPress={handleSignUp} disabled={loading}>
            {loading ? <PawLoader color="#000" /> : <Text style={styles.buttonText}>{t('auth.createAccount')}</Text>}
          </TouchableOpacity>

          <View style={styles.dividerRow}>
            <View style={styles.divider} />
            <Text style={styles.dividerText}>{t('auth.or')}</Text>
            <View style={styles.divider} />
          </View>

          <View style={styles.socialRow}>
            <TouchableOpacity
              style={styles.socialButton}
              onPress={handleGoogleSignIn}
              disabled={googleLoading}
              activeOpacity={0.8}
            >
              {googleLoading
                ? <PawLoader color={colors.textPrimary} />
                : <Text style={styles.socialText}>{t('auth.continueWithGoogle')}</Text>
              }
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>{t('auth.alreadyHaveAccount')} </Text>
          <Link href="/(auth)/sign-in" style={styles.footerLink}>{t('auth.logIn')}</Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    inner: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 48, gap: 32 },
    header: { alignItems: 'center', gap: 12 },
    title: { fontSize: 28, fontWeight: '700', color: c.textPrimary },
    subtitle: { fontSize: 15, color: c.textSecondary },
    form: { gap: 16 },
    label: { fontSize: 14, fontWeight: '500', color: c.textPrimary, marginBottom: 6 },
    input: {
      backgroundColor: c.elevated, borderRadius: 10, padding: 14,
      color: c.textPrimary, fontSize: 15, borderWidth: 1, borderColor: c.border,
    },
    inputWrapper: {
      flexDirection: 'row', alignItems: 'center',
      backgroundColor: c.elevated, borderRadius: 10, borderWidth: 1, borderColor: c.border,
    },
    inputFlex: { flex: 1, padding: 14, color: c.textPrimary, fontSize: 15 },
    inputError: { borderColor: c.error },
    errorText: { color: c.error, fontSize: 13, marginTop: 4 },
    button: { backgroundColor: c.accent, borderRadius: 10, padding: 15, alignItems: 'center' },
    buttonText: { color: c.accentText, fontWeight: '700', fontSize: 15 },
    dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    divider: { flex: 1, height: 1, backgroundColor: c.border },
    dividerText: { color: c.textMuted, fontSize: 13 },
    socialRow: { flexDirection: 'column', gap: 12 },
    socialButton: {
      backgroundColor: c.surface, borderRadius: 10, padding: 14,
      alignItems: 'center', borderWidth: 1, borderColor: c.border,
    },
    socialText: { color: c.textPrimary, fontWeight: '500', fontSize: 15 },
    appleButton: { height: 48, width: '100%' },
    footer: { flexDirection: 'row', justifyContent: 'center' },
    footerText: { color: c.textSecondary, fontSize: 14 },
    footerLink: { color: c.accent, fontWeight: '600', fontSize: 14 },
  })
}
