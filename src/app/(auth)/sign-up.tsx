import { useState } from 'react'
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native'
import { Link, useRouter } from 'expo-router'
import { Eye, EyeOff } from 'lucide-react-native'
import { useAuth } from '@/context/auth'

function RepLogo() {
  return (
    <View style={logo.container}>
      <View style={[logo.bar, { backgroundColor: '#65A30D', height: 24 }]} />
      <View style={[logo.bar, { backgroundColor: '#84CC16', height: 32 }]} />
      <View style={[logo.bar, { backgroundColor: '#A3E635', height: 20 }]} />
    </View>
  )
}

export default function SignUpScreen() {
  const { signUp } = useAuth()
  const router = useRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nameError, setNameError] = useState('')
  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  async function handleSignUp() {
    setNameError('')
    setEmailError('')
    setPasswordError('')
    setLoading(true)
    try {
      await signUp(name, email, password)
      router.replace('/(auth)/profile-setup')
      return
    } catch (e: any) {
      const msg = e?.response?.data?.error || e?.response?.data?.message || ''
      if (msg.toLowerCase().includes('password')) {
        setPasswordError(msg)
      } else if (msg.toLowerCase().includes('email')) {
        setEmailError(msg)
      } else if (msg.toLowerCase().includes('name')) {
        setNameError(msg)
      } else {
        setPasswordError(msg || 'Sign up failed')
      }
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
        <View style={styles.header}>
          <RepLogo />
          <Text style={styles.title}>Create account</Text>
          <Text style={styles.subtitle}>Start tracking today</Text>
        </View>

        <View style={styles.form}>
          <View>
            <Text style={styles.label}>Name</Text>
            <TextInput
              style={[styles.input, nameError ? styles.inputError : null]}
              placeholder="Your name"
              placeholderTextColor="#5C5C66"
              value={name}
              onChangeText={setName}
            />
            {nameError ? <Text style={styles.errorText}>{nameError}</Text> : null}
          </View>

          <View>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={[styles.input, emailError ? styles.inputError : null]}
              placeholder="you@example.com"
              placeholderTextColor="#5C5C66"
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
                placeholderTextColor="#5C5C66"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity style={styles.eyeIcon} onPress={() => setShowPassword(v => !v)}>
                {showPassword
                  ? <EyeOff size={18} color="#5C5C66" />
                  : <Eye size={18} color="#5C5C66" />
                }
              </TouchableOpacity>
            </View>
            {passwordError ? <Text style={styles.errorText}>{passwordError}</Text> : null}
          </View>

          <TouchableOpacity style={styles.button} onPress={handleSignUp} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#000" />
            ) : (
              <Text style={styles.buttonText}>Create account</Text>
            )}
          </TouchableOpacity>

          <View style={styles.dividerRow}>
            <View style={styles.divider} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.divider} />
          </View>

          <View style={styles.socialRow}>
            <TouchableOpacity style={styles.socialButton}>
              <Text style={styles.socialText}>Continue with Google</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.socialButton}>
              <Text style={styles.socialText}>Continue with Apple</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Already have an account? </Text>
          <Link href="/(auth)/sign-in" style={styles.footerLink}>
            Log in
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const logo = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    justifyContent: 'center',
  },
  bar: {
    width: 10,
    borderRadius: 3,
  },
})

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0C0C0E',
  },
  inner: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 48,
    gap: 32,
  },
  header: {
    alignItems: 'center',
    gap: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FAFAF9',
  },
  subtitle: {
    fontSize: 15,
    color: '#94949C',
  },
  form: {
    gap: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#FAFAF9',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#1E1E21',
    borderRadius: 10,
    padding: 14,
    color: '#FAFAF9',
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#2A2A2E',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1E21',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2A2A2E',
  },
  inputFlex: {
    flex: 1,
    padding: 14,
    color: '#FAFAF9',
    fontSize: 15,
  },
  eyeIcon: {
    paddingHorizontal: 14,
  },
  inputError: {
    borderColor: '#EF4444',
  },
  errorText: {
    color: '#EF4444',
    fontSize: 13,
    marginTop: 4,
  },
  button: {
    backgroundColor: '#A3E635',
    borderRadius: 10,
    padding: 15,
    alignItems: 'center',
  },
  buttonText: {
    color: '#000',
    fontWeight: '700',
    fontSize: 15,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: '#2A2A2E',
  },
  dividerText: {
    color: '#5C5C66',
    fontSize: 13,
  },
  socialRow: {
    flexDirection: 'column',
    gap: 12,
  },
  socialButton: {
    backgroundColor: '#161618',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2A2A2E',
  },
  socialText: {
    color: '#FAFAF9',
    fontWeight: '500',
    fontSize: 15,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  footerText: {
    color: '#94949C',
    fontSize: 14,
  },
  footerLink: {
    color: '#A3E635',
    fontWeight: '600',
    fontSize: 14,
  },
})
