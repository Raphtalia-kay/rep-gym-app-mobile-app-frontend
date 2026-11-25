import { useState, useMemo, useEffect } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native'
import { Link } from 'expo-router'
import { Eye, EyeOff } from 'lucide-react-native'
import * as Google from 'expo-auth-session/providers/google'
import * as WebBrowser from 'expo-web-browser'
import { ResponseType, exchangeCodeAsync } from 'expo-auth-session'
import * as AppleAuthentication from 'expo-apple-authentication'
import { useAuth } from '@/context/auth'
import { useTheme, ThemeColors } from '@/context/theme'

WebBrowser.maybeCompleteAuthSession()

const IOS_CLIENT_ID = '291467032812-puq72led37g81n7p3jfc5mu6rd7a92gs.apps.googleusercontent.com'
// Native iOS redirect scheme — automatically allowed by Google for iOS client type, no registration needed
const REDIRECT_URI = 'com.googleusercontent.apps.291467032812-puq72led37g81n7p3jfc5mu6rd7a92gs:/oauth2redirect/google'

function RepLogo() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, justifyContent: 'center' }}>
      <View style={{ width: 10, borderRadius: 3, backgroundColor: '#7A4D1D', height: 24 }} />
      <View style={{ width: 10, borderRadius: 3, backgroundColor: '#C8893E', height: 32 }} />
      <View style={{ width: 10, borderRadius: 3, backgroundColor: '#E4C26A', height: 20 }} />
    </View>
  )
}

export default function SignInScreen() {
  const { signIn, signInWithGoogle, signInWithApple } = useAuth()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const [request, googleResponse, promptGoogleAsync] = Google.useAuthRequest({
    clientId: IOS_CLIENT_ID,
    redirectUri: REDIRECT_URI,
    responseType: ResponseType.Code,
    usePKCE: true,
    scopes: ['openid', 'profile', 'email'],
  })

  useEffect(() => {
    async function handleGoogleResponse() {
      if (googleResponse?.type !== 'success') return
      const code = googleResponse.params?.code
      if (!code || !request?.codeVerifier) return
      setGoogleLoading(true)
      try {
        const tokenRes = await exchangeCodeAsync(
          {
            clientId: IOS_CLIENT_ID,
            code,
            redirectUri: REDIRECT_URI,
            extraParams: { code_verifier: request.codeVerifier ?? '' },
          },
          { tokenEndpoint: 'https://oauth2.googleapis.com/token' }
        )
        if (!tokenRes.idToken) throw new Error('no id token')
        await signInWithGoogle(tokenRes.idToken)
      } catch (e: any) {
        const msg = e?.response?.data?.message || e?.message || String(e)
        setPasswordError(`Google sign-in failed: ${msg}`)
      } finally {
        setGoogleLoading(false)
      }
    }
    handleGoogleResponse()
  }, [googleResponse])

  async function handleSignIn() {
    setEmailError('')
    setPasswordError('')

    const trimmedEmail = email.trim()
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    let valid = true

    if (!trimmedEmail) {
      setEmailError('Email is required')
      valid = false
    } else if (!emailRegex.test(trimmedEmail)) {
      setEmailError('Enter a valid email address')
      valid = false
    }

    if (!password) {
      setPasswordError('Password is required')
      valid = false
    }

    if (!valid) return

    setLoading(true)
    try {
      await signIn(trimmedEmail, password)
    } catch (e: any) {
      const msg = e?.response?.data?.error || e?.response?.data?.message || ''
      if (msg.toLowerCase().includes('email')) {
        setEmailError(msg)
      } else {
        setPasswordError(msg || 'Invalid email or password')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <RepLogo />
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.subtitle}>Sign in to your account</Text>
        </View>

        <View style={styles.form}>
          <View>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={[styles.input, emailError ? styles.inputError : null]}
              placeholder="you@example.com"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />
            {emailError ? <Text style={styles.errorText}>{emailError}</Text> : null}
          </View>

          <View>
            <Text style={styles.label}>Password</Text>
            <View style={[styles.inputWrapper, passwordError ? styles.inputError : null]}>
              <TextInput
                style={styles.inputFlex}
                placeholder="••••••••"
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity style={{ paddingHorizontal: 14 }} onPress={() => setShowPassword(v => !v)}>
                {showPassword
                  ? <EyeOff size={18} color={colors.textMuted} />
                  : <Eye size={18} color={colors.textMuted} />
                }
              </TouchableOpacity>
            </View>
            {passwordError ? <Text style={styles.errorText}>{passwordError}</Text> : null}
          </View>

          <Link href="/(auth)/forgot-password" style={styles.forgot}>Forgot password?</Link>

          <TouchableOpacity style={styles.button} onPress={handleSignIn} disabled={loading}>
            {loading ? <ActivityIndicator color="#000" /> : <Text style={styles.buttonText}>Log in</Text>}
          </TouchableOpacity>

          <View style={styles.dividerRow}>
            <View style={styles.divider} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.divider} />
          </View>

          <View style={styles.socialRow}>
            <TouchableOpacity
              style={styles.socialButton}
              onPress={() => promptGoogleAsync()}
              disabled={googleLoading}
              activeOpacity={0.8}
            >
              {googleLoading
                ? <ActivityIndicator color={colors.textPrimary} />
                : <Text style={styles.socialText}>Continue with Google</Text>
              }
            </TouchableOpacity>
            {Platform.OS === 'ios' && (
              <AppleAuthentication.AppleAuthenticationButton
                buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                cornerRadius={10}
                style={styles.appleButton}
                onPress={async () => {
                  try {
                    const credential = await AppleAuthentication.signInAsync({
                      requestedScopes: [
                        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
                        AppleAuthentication.AppleAuthenticationScope.EMAIL,
                      ],
                    })
                    if (!credential.identityToken) throw new Error('no identity token')
                    await signInWithApple(credential.identityToken)
                  } catch (e: any) {
                    if (e.code !== 'ERR_REQUEST_CANCELED') {
                      setPasswordError('Apple sign-in failed')
                    }
                  }
                }}
              />
            )}
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Don't have an account? </Text>
          <Link href="/(auth)/sign-up" style={styles.footerLink}>Sign up</Link>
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
    forgot: { color: c.accent, fontSize: 14, textAlign: 'right' },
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
