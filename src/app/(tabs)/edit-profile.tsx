import { useState, useEffect, useMemo } from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator, Alert,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ChevronLeft } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { useAuth } from '@/context/auth'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'

const FIELDS = [
  { key: 'name',   label: 'Name',        placeholder: 'Your name', kbType: 'default'     },
  { key: 'weight', label: 'Weight (kg)', placeholder: '70',        kbType: 'numeric'     },
  { key: 'height', label: 'Height (cm)', placeholder: '170',       kbType: 'numeric'     },
  { key: 'age',    label: 'Age',         placeholder: '25',        kbType: 'number-pad'  },
  { key: 'gender', label: 'Gender',      placeholder: 'e.g. Male', kbType: 'default'     },
] as const

type FieldKey = typeof FIELDS[number]['key']

export default function EditProfileScreen() {
  const router = useRouter()
  const { user } = useAuth()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const [values, setValues] = useState<Record<FieldKey, string>>({
    name: '', weight: '', height: '', age: '', gender: '',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (user?.name) setValues(v => ({ ...v, name: user.name }))
    api.get('/api/profile').then(res => {
      const d = res.data ?? {}
      setValues(v => ({
        ...v,
        weight: d.weight != null ? String(d.weight) : v.weight,
        height: d.height != null ? String(d.height) : v.height,
        age:    d.age    != null ? String(d.age)    : v.age,
        gender: d.gender ?? v.gender,
      }))
    }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  function set(key: FieldKey, val: string) {
    setValues(v => ({ ...v, [key]: val }))
  }

  async function handleSave() {
    setSaving(true)
    try {
      const body: Record<string, any> = {}
      if (values.name)   body.name   = values.name
      if (values.weight) body.weight = parseFloat(values.weight)
      if (values.height) body.height = parseFloat(values.height)
      if (values.age)    body.age    = parseInt(values.age)
      if (values.gender) body.gender = values.gender
      await api.put('/api/profile', body)
      router.canGoBack() ? router.back() : router.replace('/(tabs)/profile')
    } catch {
      Alert.alert('Error', 'Failed to save profile')
    }
    setSaving(false)
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity
            onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/profile')}
            hitSlop={8}
            style={styles.backBtn}
          >
            <ChevronLeft size={22} color={colors.textPrimary} />
          </TouchableOpacity>

          <Text style={styles.title}>Edit profile</Text>
          <Text style={styles.subtitle}>Update your personal info</Text>
          <View style={{ height: 28 }} />

          {loading ? (
            <ActivityIndicator color={colors.textSecondary} />
          ) : (
            <View style={styles.form}>
              {FIELDS.map(f => (
                <View key={f.key} style={styles.inputGroup}>
                  <Text style={styles.label}>{f.label}</Text>
                  <TextInput
                    style={styles.input}
                    value={values[f.key]}
                    onChangeText={v => set(f.key, v)}
                    keyboardType={f.kbType as any}
                    placeholder={f.placeholder}
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
              ))}
            </View>
          )}

          <View style={{ height: 32 }} />
          <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving} activeOpacity={0.9}>
            {saving
              ? <ActivityIndicator color={colors.accentText} />
              : <Text style={styles.saveTxt}>Save</Text>
            }
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    scroll: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 100 },
    backBtn: { marginBottom: 24 },
    title: { fontSize: 24, fontWeight: '700', color: c.textPrimary },
    subtitle: { fontSize: 13, color: c.textSecondary, marginTop: 4 },
    form: { gap: 16 },
    inputGroup: { gap: 8 },
    label: { fontSize: 13, fontWeight: '500', color: c.textSecondary },
    input: {
      backgroundColor: c.surface,
      borderRadius: 12, borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 14, paddingVertical: 14,
      fontSize: 15, color: c.textPrimary,
    },
    saveBtn: {
      backgroundColor: c.textPrimary, borderRadius: 12,
      paddingVertical: 15, alignItems: 'center',
    },
    saveTxt: { fontSize: 15, fontWeight: '600', color: c.bg },
  })
}
