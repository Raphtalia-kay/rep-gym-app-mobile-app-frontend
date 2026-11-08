import { useState, useMemo } from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { User, Scale, Ruler, Calendar, Users } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'

function RepLogoSmall({ colors }: { colors: ThemeColors }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 1.5 }}>
          <View style={{ width: 4.5, borderRadius: 1, backgroundColor: '#65A30D', height: 14 }} />
          <View style={{ width: 4.5, borderRadius: 1, backgroundColor: '#84CC16', height: 10 }} />
          <View style={{ width: 4.5, borderRadius: 1, backgroundColor: '#A3E635', height: 16 }} />
        </View>
      </View>
      <Text style={{ fontSize: 20, fontWeight: '800', color: colors.textPrimary }}>REP</Text>
    </View>
  )
}

export default function ProfileSetupScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const [name, setName] = useState('')
  const [weight, setWeight] = useState('')
  const [height, setHeight] = useState('')
  const [age, setAge] = useState('')
  const [gender, setGender] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleContinue() {
    setLoading(true)
    try {
      const body: Record<string, any> = {}
      if (name) body.name = name
      if (weight) body.weight = parseFloat(weight)
      if (height) body.height = parseFloat(height)
      if (age) body.age = parseInt(age)
      if (gender) body.gender = gender
      if (Object.keys(body).length > 0) {
        await api.put('/api/profile', body)
      }
    } catch {}
    setLoading(false)
    router.replace('/(tabs)')
  }

  const fields = [
    { icon: <User size={18} color={colors.textMuted} />, placeholder: 'Full name', value: name, onChange: setName, kbType: 'default' as const },
    { icon: <Scale size={18} color={colors.textMuted} />, placeholder: 'Weight (kg)', value: weight, onChange: setWeight, kbType: 'numeric' as const },
    { icon: <Ruler size={18} color={colors.textMuted} />, placeholder: 'Height (cm)', value: height, onChange: setHeight, kbType: 'numeric' as const },
    { icon: <Calendar size={18} color={colors.textMuted} />, placeholder: 'Age', value: age, onChange: setAge, kbType: 'number-pad' as const },
    { icon: <Users size={18} color={colors.textMuted} />, placeholder: 'Gender', value: gender, onChange: setGender, kbType: 'default' as const },
  ]

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.spacer} />
          <RepLogoSmall colors={colors} />
          <View style={{ height: 20 }} />
          <Text style={styles.title}>Set up your profile</Text>
          <View style={{ height: 6 }} />
          <Text style={styles.subtitle}>Tell us a bit about yourself</Text>
          <View style={{ height: 28 }} />

          <View style={styles.form}>
            {fields.map((f, i) => (
              <View key={i} style={styles.inputWrap}>
                {f.icon}
                <TextInput
                  style={styles.inputText}
                  placeholder={f.placeholder}
                  placeholderTextColor={colors.textMuted}
                  value={f.value}
                  onChangeText={f.onChange}
                  keyboardType={f.kbType}
                />
              </View>
            ))}
          </View>

          <View style={{ height: 8 }} />
          <TouchableOpacity style={styles.btn} onPress={handleContinue} disabled={loading} activeOpacity={0.9}>
            {loading ? <ActivityIndicator color={colors.bg} /> : <Text style={styles.btnTxt}>Continue</Text>}
          </TouchableOpacity>

          <View style={styles.spacer} />
          <TouchableOpacity onPress={() => router.replace('/(tabs)')} activeOpacity={0.7}>
            <Text style={styles.skipTxt}>Skip for now</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    scroll: { flexGrow: 1, paddingHorizontal: 28, paddingBottom: 32, alignItems: 'center' },
    spacer: { flex: 1 },
    title: { fontSize: 24, fontWeight: '700', color: c.textPrimary },
    subtitle: { fontSize: 13, color: c.textSecondary },
    form: { width: '100%', gap: 12 },
    inputWrap: {
      flexDirection: 'row', alignItems: 'center', gap: 10,
      backgroundColor: c.surface,
      borderRadius: 10, borderWidth: 1, borderColor: c.border,
      padding: 14,
    },
    inputText: { flex: 1, fontSize: 14, color: c.textPrimary },
    btn: {
      width: '100%', backgroundColor: c.textPrimary,
      borderRadius: 12, paddingVertical: 15,
      alignItems: 'center', marginTop: 8,
    },
    btnTxt: { fontSize: 15, fontWeight: '600', color: c.bg },
    skipTxt: { fontSize: 13, fontWeight: '600', color: c.accent },
  })
}
