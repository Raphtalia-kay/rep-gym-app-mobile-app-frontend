import { useState, useCallback, useEffect, useRef, useMemo, type ComponentRef } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, RefreshControl, Modal,
  TextInput, Animated, TouchableWithoutFeedback, KeyboardAvoidingView, Platform,
} from 'react-native'
import PawLoader from '@/components/PawLoader'
import { autoFocus } from '@/lib/focus'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChevronLeft, Plus, Pencil, Trash2, LayoutList, X } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { api } from '@/lib/api'
import { useTheme, ThemeColors } from '@/context/theme'
import { useTranslation } from 'react-i18next'

type Split = { id: string; name: string; createdAt: string }

function SplitNameSheet({
  visible, onClose, onSave, initialName, existingNames, colors,
}: {
  visible: boolean
  onClose: () => void
  onSave: (name: string) => Promise<void>
  initialName: string
  existingNames: string[]
  colors: ThemeColors
}) {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const translateY = useRef(new Animated.Value(400)).current
  const [name, setName] = useState(initialName)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null)

  useEffect(() => {
    if (visible) {
      setName(initialName)
      setError('')
      setSaving(false)
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start(() => {
        autoFocus(inputRef)
      })
    } else {
      Animated.timing(translateY, { toValue: 400, duration: 200, useNativeDriver: true }).start()
    }
  }, [visible])

  async function handleSave() {
    if (!name.trim()) { setError(t('splits.enterName')); return }
    // Same name as another split (ignore case and extra spaces): show it, don't save
    const key = name.trim().replace(/\s+/g, ' ').toLowerCase()
    const dup = existingNames.find(n => n.trim().replace(/\s+/g, ' ').toLowerCase() === key)
    if (dup) { setError(t('splits.alreadyExists', { name: dup })); return }
    setSaving(true)
    try {
      await onSave(name.trim())
      onClose()
    } catch {
      setError(t('splits.failedToSave'))
      setSaving(false)
    }
  }

  if (!visible) return null

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={{ ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.6)' }} />
      </TouchableWithoutFeedback>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1, justifyContent: 'flex-end' }}
        pointerEvents="box-none"
      >
        <Animated.View style={{
          backgroundColor: colors.surface,
          borderTopLeftRadius: 20, borderTopRightRadius: 20,
          paddingHorizontal: 20, paddingTop: 12,
          paddingBottom: insets.bottom + 16,
          transform: [{ translateY }],
        }}>
          <View style={{ width: 36, height: 4, backgroundColor: colors.borderMuted, borderRadius: 2, alignSelf: 'center', marginBottom: 20 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: colors.textPrimary }}>
              {initialName ? t('splits.renameSplit') : t('splits.newSplit')}
            </Text>
            <TouchableOpacity onPress={onClose} hitSlop={8}><X size={20} color={colors.textMuted} /></TouchableOpacity>
          </View>

          <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500', marginBottom: 8 }}>{t('common.name')}</Text>
          <TextInput
            ref={inputRef}
            style={{
              backgroundColor: colors.elevated, borderRadius: 10,
              borderWidth: 1, borderColor: error ? colors.error : colors.border,
              paddingHorizontal: 14, paddingVertical: 13,
              fontSize: 15, color: colors.textPrimary, marginBottom: 16,
            }}
            value={name}
            onChangeText={v => { setName(v.replace(/\b\w/g, c => c.toUpperCase())); setError('') }}
            placeholder="e.g. Push Day"
            placeholderTextColor={colors.borderMuted}
            maxLength={50}
            returnKeyType="done"
            onSubmitEditing={handleSave}
          />

          {!!error && <Text style={{ fontSize: 12, color: colors.error, marginBottom: 12 }}>{error}</Text>}

          <TouchableOpacity
            style={[{ backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 15, alignItems: 'center' }, saving && { opacity: 0.6 }]}
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.85}
          >
            {saving
              ? <PawLoader color={colors.accentText} size="small" label={t('common.saving')} />
              : <Text style={{ fontSize: 15, fontWeight: '700', color: colors.accentText }}>{t('common.save')}</Text>
            }
          </TouchableOpacity>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

export default function SplitsScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const { t } = useTranslation()
  const styles = useMemo(() => makeStyles(colors), [colors])
  const [splits, setSplits] = useState<Split[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [sheet, setSheet] = useState<{ visible: boolean; split: Split | null }>({ visible: false, split: null })

  const load = useCallback(async () => {
    try {
      const res = await api.get('/api/splits')
      setSplits(res.data)
    } catch (e) { console.error(e) }
  }, [])

  useEffect(() => {
    setLoading(true)
    load().finally(() => setLoading(false))
  }, [load])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await load()
    setRefreshing(false)
  }, [load])

  async function handleSave(name: string) {
    if (sheet.split) {
      // Rename
      const res = await api.put(`/api/splits/${sheet.split.id}`, { name })
      setSplits(prev => prev.map(s => s.id === sheet.split!.id ? res.data : s))
    } else {
      // Create
      const res = await api.post('/api/splits', { name })
      setSplits(prev => [...prev, res.data])
    }
  }

  function handleDelete(split: Split) {
    Alert.alert(t('splits.deleteTitle'), `"${split.name}"? ${t('splits.deleteMessageSuffix')}`, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'), style: 'destructive', onPress: async () => {
          try {
            await api.delete(`/api/splits/${split.id}`)
            setSplits(prev => prev.filter(s => s.id !== split.id))
          } catch {
            Alert.alert(t('common.error'), t('splits.failedToDelete'))
          }
        },
      },
    ])
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.replace('/(tabs)/profile')} hitSlop={8}>
          <ChevronLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.title}>{t('profile.splits')}</Text>
          {!loading && <Text style={styles.headerSub}>{splits.length} {splits.length !== 1 ? t('splits.splits') : t('splits.split')}</Text>}
        </View>
        <TouchableOpacity onPress={() => setSheet({ visible: true, split: null })} hitSlop={8}>
          <Plus size={22} color={colors.accent} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <PawLoader color={colors.accent} style={{ marginTop: 48 }} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
        >
          {splits.length === 0 ? (
            <View style={styles.empty}>
              <LayoutList size={44} color={colors.border} />
              <Text style={styles.emptyTxt}>{t('splits.noSplits')}</Text>
              <Text style={styles.emptyHint}>{t('splits.hint')}</Text>
              <TouchableOpacity
                style={styles.emptyBtn}
                onPress={() => setSheet({ visible: true, split: null })}
                activeOpacity={0.85}
              >
                <Plus size={16} color={colors.accentText} />
                <Text style={styles.emptyBtnTxt}>{t('splits.createSplit')}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.list}>
              {splits.map((split, idx) => (
                <View key={split.id}>
                  {idx > 0 && <View style={styles.divider} />}
                  <View style={styles.row}>
                    <View style={styles.iconBox}>
                      <LayoutList size={15} color={colors.accent} />
                    </View>
                    <Text style={styles.splitName} numberOfLines={1}>{split.name}</Text>
                    <TouchableOpacity
                      onPress={() => setSheet({ visible: true, split })}
                      hitSlop={8}
                      style={styles.actionBtn}
                      activeOpacity={0.6}
                    >
                      <Pencil size={15} color={colors.textMuted} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleDelete(split)}
                      hitSlop={8}
                      style={styles.actionBtn}
                      activeOpacity={0.6}
                    >
                      <Trash2 size={15} color={colors.textMuted} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}

      <SplitNameSheet
        visible={sheet.visible}
        onClose={() => setSheet({ visible: false, split: null })}
        onSave={handleSave}
        existingNames={splits.filter(s => s.id !== sheet.split?.id).map(s => s.name)}
        initialName={sheet.split?.name ?? ''}
        colors={colors}
      />
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    header: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 20, paddingTop: 8, paddingBottom: 14,
    },
    headerCenter: { alignItems: 'center', gap: 1 },
    title: { fontSize: 17, fontWeight: '700', color: c.textPrimary },
    headerSub: { fontSize: 11, color: c.textMuted },
    scroll: { paddingHorizontal: 20, paddingBottom: 120 },
    empty: { alignItems: 'center', paddingTop: 80, gap: 10 },
    emptyTxt: { fontSize: 15, fontWeight: '600', color: c.textMuted },
    emptyHint: { fontSize: 13, color: c.borderMuted, textAlign: 'center' },
    emptyBtn: {
      flexDirection: 'row', alignItems: 'center', gap: 8,
      backgroundColor: c.accent, borderRadius: 12,
      paddingHorizontal: 24, paddingVertical: 13, marginTop: 8,
    },
    emptyBtnTxt: { fontSize: 14, fontWeight: '700', color: c.accentText },
    list: {
      backgroundColor: c.surface, borderRadius: 16,
      borderWidth: 1, borderColor: c.border, overflow: 'hidden',
    },
    divider: { height: 1, backgroundColor: c.border, marginHorizontal: 16 },
    row: {
      flexDirection: 'row', alignItems: 'center',
      paddingHorizontal: 14, paddingVertical: 14, gap: 10,
    },
    iconBox: {
      width: 32, height: 32, borderRadius: 8,
      backgroundColor: c.accent + '18',
      alignItems: 'center', justifyContent: 'center',
    },
    splitName: { flex: 1, fontSize: 14, fontWeight: '600', color: c.textPrimary },
    actionBtn: { padding: 4 },
  })
}
