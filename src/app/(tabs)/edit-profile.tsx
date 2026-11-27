import { useState, useEffect, useMemo, useRef } from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator, Alert,
  Modal, TouchableWithoutFeedback, Animated,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChevronLeft, User, Scale, Ruler, Cake, Users, ChevronDown, Check } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { useAuth } from '@/context/auth'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'

type FieldKey = 'name' | 'weight' | 'height' | 'age' | 'gender'

const FIELDS: { key: FieldKey; placeholder: string; kbType: string; Icon: any }[] = [
  { key: 'name',   placeholder: 'Your name',   kbType: 'default',    Icon: User  },
  { key: 'weight', placeholder: 'Weight (kg)', kbType: 'numeric',    Icon: Scale },
  { key: 'height', placeholder: 'Height (cm)', kbType: 'numeric',    Icon: Ruler },
  { key: 'age',    placeholder: 'Age',         kbType: 'number-pad', Icon: Cake  },
]

const GENDER_OPTIONS = ['male', 'female', 'other']

function GenderDropdown({ value, onChange, colors, styles }: {
  value: string; onChange: (v: string) => void; colors: any; styles: any
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const insets = useSafeAreaInsets()
  const label = value ? value.charAt(0).toUpperCase() + value.slice(1) : ''

  return (
    <>
      <TouchableOpacity style={styles.inputWrap} onPress={() => setOpen(true)} activeOpacity={0.7}>
        <Users size={18} color={colors.textMuted} style={styles.inputIcon} />
        <Text style={[styles.input, { paddingVertical: 15 }, !value && { color: colors.textMuted }]}>
          {label || t('editProfile.gender')}
        </Text>
        <ChevronDown size={16} color={colors.textMuted} />
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <TouchableWithoutFeedback onPress={() => setOpen(false)}>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
            <TouchableWithoutFeedback>
              <View style={{
                backgroundColor: colors.surface,
                borderTopLeftRadius: 20, borderTopRightRadius: 20,
                paddingBottom: insets.bottom + 16, paddingTop: 8,
              }}>
                <View style={{ width: 36, height: 4, backgroundColor: colors.borderMuted, borderRadius: 2, alignSelf: 'center', marginBottom: 16 }} />
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textMuted, textAlign: 'center', marginBottom: 8 }}>{t('editProfile.selectGender')}</Text>
                {GENDER_OPTIONS.map(g => (
                  <TouchableOpacity
                    key={g}
                    style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 16, gap: 12 }}
                    onPress={() => { onChange(g); setOpen(false) }}
                    activeOpacity={0.7}
                  >
                    <Text style={{ flex: 1, fontSize: 16, color: colors.textPrimary }}>
                      {g.charAt(0).toUpperCase() + g.slice(1)}
                    </Text>
                    {value === g && <Check size={18} color={colors.accent} strokeWidth={3} />}
                  </TouchableOpacity>
                ))}
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </>
  )
}

export default function EditProfileScreen() {
  const router = useRouter()
  const { user } = useAuth()
  const { colors } = useTheme()
  const { t } = useTranslation()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const [values, setValues] = useState<Record<FieldKey, string>>({
    name: '', weight: '', height: '', age: '', gender: '',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const toastOpacity = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (user?.name) setValues(v => ({ ...v, name: user.name }))
    api.get('/api/profile').then(res => {
      const d = res.data ?? {}
      const p = d.profile ?? d
      setValues(v => ({
        ...v,
        weight: p.weight != null ? String(p.weight) : v.weight,
        height: p.height != null ? String(p.height) : v.height,
        age:    p.age    != null ? String(p.age)    : v.age,
        gender: p.gender ?? v.gender,
      }))
    }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  function set(key: FieldKey, val: string) {
    setValues(v => ({ ...v, [key]: val }))
  }

  function showToast() {
    Animated.sequence([
      Animated.timing(toastOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.delay(1500),
      Animated.timing(toastOpacity, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]).start()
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
      showToast()
      setTimeout(() => {
        router.canGoBack() ? router.back() : router.navigate('/(tabs)/profile')
      }, 2000)
    } catch {
      Alert.alert(t('common.error'), t('editProfile.failedToSave'))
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

          <Text style={styles.title}>{t('editProfile.title')}</Text>
          <Text style={styles.subtitle}>{t('editProfile.subtitle')}</Text>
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
                    placeholder={
                      f.key === 'name'   ? t('editProfile.yourName') :
                      f.key === 'weight' ? t('editProfile.weightKg') :
                      f.key === 'height' ? t('editProfile.heightCm') :
                      t('editProfile.age')
                    }
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
              ))}
              <GenderDropdown value={values.gender} onChange={v => set('gender', v)} colors={colors} styles={styles} />
            </View>
          )}

          <View style={{ height: 32 }} />
          <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving} activeOpacity={0.9}>
            {saving
              ? <ActivityIndicator color={colors.btnPrimaryText} />
              : <Text style={styles.saveTxt}>{t('common.save')}</Text>
            }
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      <Animated.View style={[styles.toast, { opacity: toastOpacity }]} pointerEvents="none">
        <Check size={16} color="#fff" strokeWidth={3} />
        <Text style={styles.toastTxt}>{t('editProfile.saved')}</Text>
      </Animated.View>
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
    saveBtn: {
      backgroundColor: c.btnPrimary, borderRadius: 12,
      paddingVertical: 16, alignItems: 'center',
    },
    saveTxt: { fontSize: 15, fontWeight: '700', color: c.btnPrimaryText },
    toast: {
      position: 'absolute', bottom: 40, alignSelf: 'center',
      flexDirection: 'row', alignItems: 'center', gap: 8,
      backgroundColor: '#16a34a', borderRadius: 24,
      paddingHorizontal: 20, paddingVertical: 12,
    },
    toastTxt: { fontSize: 14, fontWeight: '600', color: '#fff' },
  })
}
