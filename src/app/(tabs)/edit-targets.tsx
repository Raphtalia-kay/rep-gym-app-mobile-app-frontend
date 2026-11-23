import { useState, useEffect, useMemo } from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator, Alert,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ChevronLeft, Beef, Footprints, Flame, Droplets } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'

export default function EditTargetsScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const [protein, setProtein] = useState('')
  const [steps, setSteps] = useState('')
  const [cals, setCals] = useState('')
  const [waterMl, setWaterMl] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api.get('/api/profile').then(res => {
      const t = res.data?.targets
      if (t?.proteinGoal) setProtein(String(t.proteinGoal))
      if (t?.stepsGoal) setSteps(String(t.stepsGoal))
      if (t?.caloriesGoal) setCals(String(t.caloriesGoal))
      if (t?.waterGoal) setWaterMl(String(t.waterGoal))
    }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  async function handleSave() {
    setSaving(true)
    try {
      await api.put('/api/profile/targets', {
        proteinGoal: parseInt(protein) || 120,
        stepsGoal: parseInt(steps) || 10000,
        caloriesGoal: parseInt(cals) || 2000,
        waterGoal: parseInt(waterMl) || 2000,
      })
      router.canGoBack() ? router.back() : router.replace('/(tabs)/profile')
    } catch {
      Alert.alert('Error', 'Failed to save targets')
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

          <Text style={styles.title}>Daily targets</Text>
          <Text style={styles.subtitle}>Set your daily goals</Text>
          <View style={{ height: 28 }} />

          {loading ? (
            <ActivityIndicator color={colors.textSecondary} />
          ) : (
            <View style={styles.form}>
              {/* Protein */}
              <View style={styles.inputGroup}>
                <View style={styles.labelRow}>
                  <View style={[styles.labelIcon, { backgroundColor: colors.warningBg }]}>
                    <Beef size={13} color={colors.warning} />
                  </View>
                  <Text style={[styles.label, { color: colors.warning }]}>Protein goal</Text>
                </View>
                <View style={[styles.inputRow, { borderColor: colors.warning + '33' }]}>
                  <TextInput
                    style={styles.input}
                    value={protein}
                    onChangeText={setProtein}
                    keyboardType="numeric"
                    placeholder="120"
                    placeholderTextColor={colors.textMuted}
                  />
                  <Text style={styles.unit}>grams / day</Text>
                </View>
              </View>

              {/* Steps */}
              <View style={styles.inputGroup}>
                <View style={styles.labelRow}>
                  <View style={[styles.labelIcon, { backgroundColor: '#0F2744' }]}>
                    <Footprints size={13} color="#60A5FA" />
                  </View>
                  <Text style={[styles.label, { color: '#60A5FA' }]}>Steps goal</Text>
                </View>
                <View style={[styles.inputRow, { borderColor: '#60A5FA33' }]}>
                  <TextInput
                    style={styles.input}
                    value={steps}
                    onChangeText={setSteps}
                    keyboardType="numeric"
                    placeholder="10000"
                    placeholderTextColor={colors.textMuted}
                  />
                  <Text style={styles.unit}>steps / day</Text>
                </View>
              </View>

              {/* Calories */}
              <View style={styles.inputGroup}>
                <View style={styles.labelRow}>
                  <View style={[styles.labelIcon, { backgroundColor: '#431407' }]}>
                    <Flame size={13} color="#F97316" />
                  </View>
                  <Text style={[styles.label, { color: '#F97316' }]}>Calories goal</Text>
                </View>
                <View style={[styles.inputRow, { borderColor: '#F9731633' }]}>
                  <TextInput
                    style={styles.input}
                    value={cals}
                    onChangeText={setCals}
                    keyboardType="numeric"
                    placeholder="2000"
                    placeholderTextColor={colors.textMuted}
                  />
                  <Text style={styles.unit}>kcal / day</Text>
                </View>
              </View>

              {/* Water */}
              <View style={styles.inputGroup}>
                <View style={styles.labelRow}>
                  <View style={[styles.labelIcon, { backgroundColor: '#172554' }]}>
                    <Droplets size={13} color="#60A5FA" />
                  </View>
                  <Text style={[styles.label, { color: '#60A5FA' }]}>Water goal</Text>
                </View>
                <View style={[styles.inputRow, { borderColor: '#60A5FA33' }]}>
                  <TextInput
                    style={styles.input}
                    value={waterMl}
                    onChangeText={setWaterMl}
                    keyboardType="numeric"
                    placeholder="2000"
                    placeholderTextColor={colors.textMuted}
                  />
                  <Text style={styles.unit}>ml / day</Text>
                </View>
              </View>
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
    form: { gap: 20 },
    inputGroup: { gap: 8 },
    labelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    labelIcon: { width: 24, height: 24, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
    label: { fontSize: 13, fontWeight: '600', color: c.textSecondary },
    inputRow: {
      flexDirection: 'row', alignItems: 'center',
      backgroundColor: c.surface,
      borderRadius: 12, borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 14,
    },
    input: { flex: 1, fontSize: 15, color: c.textPrimary, paddingVertical: 14 },
    unit: { fontSize: 13, color: c.textMuted },
    saveBtn: {
      backgroundColor: c.textPrimary, borderRadius: 12,
      paddingVertical: 15, alignItems: 'center',
    },
    saveTxt: { fontSize: 15, fontWeight: '600', color: c.bg },
  })
}
