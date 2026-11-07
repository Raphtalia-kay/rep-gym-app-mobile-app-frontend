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
import { ArrowLeft } from 'lucide-react-native'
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

export default function ForgotPasswordScreen() {
  const { forgotPassword } = useAuth()
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit() {
    setError('')
    setLoading(true)
    try {
      await forgotPassword(email)
      setSuccess(true)
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Something went wrong')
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
        <TouchableOpacity style={styles.back} onPress={() => router.back()}>
          <ArrowLeft size={20} color="#FAFAF9" />
        </TouchableOpacity>

        <View style={styles.header}>
          <RepLogo />
          <Text style={styles.title}>Forgot password?</Text>
          <Text style={styles.subtitle}>
            Enter your email and we'll send you a reset link
          </Text>
        </View>

        {success ? (
          <View style={styles.successBox}>
            <Text style={styles.successText}>Check your email for the reset link.</Text>
          </View>
        ) : (
          <View style={styles.form}>
            <View>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={[styles.input, error ? styles.inputError : null]}
                placeholder="you@example.com"
                placeholderTextColor="#5C5C66"
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
              {error ? <Text style={styles.errorText}>{error}</Text> : null}
            </View>

            <TouchableOpacity style={styles.button} onPress={handleSubmit} disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#000" />
              ) : (
                <Text style={styles.buttonText}>Send reset link</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.footer}>
          <Text style={styles.footerText}>Remember your password? </Text>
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
  back: {
    position: 'absolute',
    top: 56,
    left: 24,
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
    textAlign: 'center',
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
  successBox: {
    backgroundColor: '#1E1E21',
    borderRadius: 10,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2A2A2E',
  },
  successText: {
    color: '#A3E635',
    textAlign: 'center',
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
