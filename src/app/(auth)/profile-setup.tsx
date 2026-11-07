import { useState } from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { User, Scale, Ruler, Calendar, Users } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { api } from '@/lib/api'

function RepLogoSmall() {
  return (
    <View style={logo.row}>
      <View style={logo.mark}>
        <View style={logo.bars}>
          <View style={[logo.bar, { backgroundColor: '#65A30D', height: 14 }]} />
          <View style={[logo.bar, { backgroundColor: '#84CC16', height: 10 }]} />
          <View style={[logo.bar, { backgroundColor: '#A3E635', height: 16 }]} />
        </View>
      </View>
      <Text style={logo.text}>REP</Text>
    </View>
  )
}

const logo = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mark: {
    width: 36, height: 36, borderRadius: 12,
    backgroundColor: '#1C1C1E',
    alignItems: 'center', justifyContent: 'center',
  },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 1.5 },
  bar: { width: 4.5, borderRadius: 1 },
  text: { fontSize: 20, fontWeight: '800', color: '#FAFAF9' },
})

function InputRow({
  icon, placeholder, value, onChangeText, keyboardType = 'default',
}: {
  icon: React.ReactNode
  placeholder: string
  value: string
  onChangeText: (v: string) => void
  keyboardType?: 'default' | 'numeric' | 'number-pad'
}) {
  return (
    <View style={input.wrap}>
      {icon}
      <TextInput
        style={input.text}
        placeholder={placeholder}
        placeholderTextColor="#5C5C66"
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
      />
    </View>
  )
}

const input = StyleSheet.create({
  wrap: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#161618',
    borderRadius: 10, borderWidth: 1, borderColor: '#2A2A2E',
    padding: 14,
  },
  text: { flex: 1, fontSize: 14, color: '#FAFAF9' },
})

export default function ProfileSetupScreen() {
  const router = useRouter()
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

  function handleSkip() {
    router.replace('/(tabs)')
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.spacer} />

          <RepLogoSmall />
          <View style={{ height: 20 }} />
          <Text style={styles.title}>Set up your profile</Text>
          <View style={{ height: 6 }} />
          <Text style={styles.subtitle}>Tell us a bit about yourself</Text>
          <View style={{ height: 28 }} />

          <View style={styles.form}>
            <InputRow
              icon={<User size={18} color="#5C5C66" />}
              placeholder="Full name"
              value={name}
              onChangeText={setName}
            />
            <InputRow
              icon={<Scale size={18} color="#5C5C66" />}
              placeholder="Weight (kg)"
              value={weight}
              onChangeText={setWeight}
              keyboardType="numeric"
            />
            <InputRow
              icon={<Ruler size={18} color="#5C5C66" />}
              placeholder="Height (cm)"
              value={height}
              onChangeText={setHeight}
              keyboardType="numeric"
            />
            <InputRow
              icon={<Calendar size={18} color="#5C5C66" />}
              placeholder="Age"
              value={age}
              onChangeText={setAge}
              keyboardType="number-pad"
            />
            <InputRow
              icon={<Users size={18} color="#5C5C66" />}
              placeholder="Gender"
              value={gender}
              onChangeText={setGender}
            />
          </View>

          <View style={{ height: 8 }} />
          <TouchableOpacity style={styles.btn} onPress={handleContinue} disabled={loading} activeOpacity={0.9}>
            {loading
              ? <ActivityIndicator color="#0C0C0E" />
              : <Text style={styles.btnTxt}>Continue</Text>
            }
          </TouchableOpacity>

          <View style={styles.spacer} />

          <TouchableOpacity onPress={handleSkip} activeOpacity={0.7}>
            <Text style={styles.skipTxt}>Skip for now</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0C0C0E' },
  scroll: {
    flexGrow: 1, paddingHorizontal: 28, paddingBottom: 32,
    alignItems: 'center',
  },
  spacer: { flex: 1 },
  title: { fontSize: 24, fontWeight: '700', color: '#FAFAF9' },
  subtitle: { fontSize: 13, color: '#94949C' },
  form: { width: '100%', gap: 12 },
  btn: {
    width: '100%', backgroundColor: '#FAFAF9',
    borderRadius: 12, paddingVertical: 15,
    alignItems: 'center', marginTop: 8,
  },
  btnTxt: { fontSize: 15, fontWeight: '600', color: '#0C0C0E' },
  skipTxt: { fontSize: 13, fontWeight: '600', color: '#A3E635' },
})
