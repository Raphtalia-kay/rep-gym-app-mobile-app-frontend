import { useState, useEffect, useMemo } from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator, Alert,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ChevronLeft, User, Scale, Ruler, Cake, Users } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { useAuth } from '@/context/auth'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'

type FieldKey = 'name' | 'weight' | 'height' | 'age' | 'gender'

const FIELDS: { key: FieldKey; placeholder: string; kbType: string; Icon: any }[] = [
  { key: 'name',   placeholder: 'Your name',   kbType: 'default',    Icon: User  },
  { key: 'weight', placeholder: 'Weight (kg)', kbType: 'numeric',    Icon: Scale },
  { key: 'height', placeholder: 'Height (cm)', kbType: 'numeric',    Icon: Ruler },
  { key: 'age',    placeholder: 'Age',         kbType: 'number-pad', Icon: Cake  },
]

const GENDER_OPTIONS = ['male', 'female', 'other']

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
      router.canGoBack() ? router.back() : router.navigate('/(tabs)/profile')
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
            onPress={() => router.canGoBack() ? router.back() : router.navigate('/(tabs)/profile')}
            hitSlop={8}
            style={styles.backBtn}
          >
            <ChevronLeft size={22} color={colors.textPrimary} />
          </TouchableOpacity>

          <Text style={styles.title}>Edit profile</Text>
          <Text style={styles.subtitle}>Update your personal info</Text>
          <View style={{ height: 32 }} />

          {loading ? (
            <ActivityIndicator color={colors.textSecondary} />
          ) : (
            <View style={styles.form}>
              {FIELDS.map(f => (
                <View key={f.key} style={styles.inputWrap}>
                  <f.Icon size={18} color={colors.textMuted} style={styles.inputIcon} />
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
              <View style={styles.inputWrap}>
                <Users size={18} color={colors.textMuted} style={styles.inputIcon} />
                <View style={styles.genderRow}>
                  {GENDER_OPTIONS.map(g => (
                    <TouchableOpacity
                      key={g}
                      style={[styles.genderBtn, values.gender === g && styles.genderBtnActive]}
                      onPress={() => set('gender', g)}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.genderTxt, values.gender === g && styles.genderTxtActive]}>
                        {g.charAt(0).toUpperCase() + g.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>
          )}

          <View style={{ height: 32 }} />
          <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving} activeOpacity={0.9}>
            {saving
              ? <ActivityIndicator color={colors.btnPrimaryText} />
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
    backBtn: { marginBottom: 32 },
    title: { fontSize: 28, fontWeight: '700', color: c.textPrimary, textAlign: 'center' },
    subtitle: { fontSize: 13, color: c.textSecondary, marginTop: 6, textAlign: 'center' },
    form: { gap: 12 },
    inputWrap: {
      flexDirection: 'row', alignItems: 'center',
      backgroundColor: c.surface,
      borderRadius: 12, borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 14,
    },
    inputIcon: { marginRight: 10 },
    input: {
      flex: 1, paddingVertical: 15,
      fontSize: 15, color: c.textPrimary,
    },
    genderRow: { flex: 1, flexDirection: 'row', gap: 8, paddingVertical: 10 },
    genderBtn: {
      flex: 1, alignItems: 'center', paddingVertical: 8,
      borderRadius: 8, borderWidth: 1, borderColor: c.border,
      backgroundColor: c.elevated,
    },
    genderBtnActive: { backgroundColor: c.btnPrimary, borderColor: c.btnPrimary },
    genderTxt: { fontSize: 13, fontWeight: '500', color: c.textSecondary },
    genderTxtActive: { color: c.btnPrimaryText },
    saveBtn: {
      backgroundColor: c.btnPrimary, borderRadius: 12,
      paddingVertical: 16, alignItems: 'center',
    },
    saveTxt: { fontSize: 15, fontWeight: '700', color: c.btnPrimaryText },
  })
}
