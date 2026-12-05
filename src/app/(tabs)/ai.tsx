import { useState, useRef, useCallback, useEffect, useMemo } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert, Animated, Easing, AccessibilityInfo,
} from 'react-native'
import type { ScrollViewInstance } from 'react-native'
import { Image } from 'expo-image'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Sparkles, Send } from 'lucide-react-native'
import { api } from '@/lib/api'
import { useTheme, ThemeColors, darkColors, lightColors } from '@/context/theme'
import TabHeader from '@/components/TabHeader'

/**
 * AI cat on the empty chat: one still frame + a slow, smooth float done in code.
 * (The old animated webp bobbed 2px every 3 frames and jumped 19px at the loop, so it looked shaky.)
 */
function FloatingCat({ isDark, style }: { isDark: boolean; style: { width: number; height: number } }) {
  const y = useRef(new Animated.Value(0)).current
  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null
    AccessibilityInfo.isReduceMotionEnabled().then(reduce => {
      if (reduce) return // respect the phone's "Reduce Motion" setting
      const ease = Easing.inOut(Easing.sin)
      loop = Animated.loop(Animated.sequence([
        Animated.timing(y, { toValue: -6, duration: 1600, easing: ease, useNativeDriver: true }),
        Animated.timing(y, { toValue: 0, duration: 1600, easing: ease, useNativeDriver: true }),
      ]))
      loop.start()
    }).catch(() => {})
    return () => loop?.stop()
  }, [y])
  return (
    <Animated.View style={{ transform: [{ translateY: y }] }}>
      <Image
        source={isDark
          ? require('@/assets/images/cats/rep-cat-ai-girl-still.webp')
          : require('@/assets/images/cats/rep-cat-ai-still.webp')}
        style={style}
        contentFit="contain"
        accessibilityLabel="REP AI coach cat"
      />
    </Animated.View>
  )
}

type Message = {
  id: string
  role: 'user' | 'assistant'
  content: string
  parsed?: ParsedExercise[]
  saved?: boolean
}

type ParsedExercise = {
  exercise: string
  sets: number
  reps: string
  weight: string
}

function getToday() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' })
}

function parseMsgId() {
  return Math.random().toString(36).slice(2)
}

function BotAvatar({ colors }: { colors: ThemeColors }) {
  return (
    <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.accentBg, alignItems: 'center', justifyContent: 'center' }}>
      <Sparkles size={18} color={colors.accent} />
    </View>
  )
}

function AILabel({ colors }: { colors: ThemeColors }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 6 }}>
      <Sparkles size={12} color={colors.accent} />
      <Text style={{ fontSize: 11, fontWeight: '600', color: colors.accent }}>REP AI</Text>
    </View>
  )
}

function ParsedTable({ exercises, saved, onSave, colors }: {
  exercises: ParsedExercise[]
  saved: boolean
  onSave: () => void
  colors: ThemeColors
}) {
  const styles = useMemo(() => makeTableStyles(colors), [colors])
  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={[styles.hCell, { flex: 1 }]}>Exercise</Text>
        <Text style={[styles.hCell, { width: 24, textAlign: 'center' }]}>Set</Text>
        <Text style={[styles.hCell, { width: 54, textAlign: 'center' }]}>Reps</Text>
        <Text style={[styles.hCell, { width: 36, textAlign: 'center' }]}>Weight</Text>
      </View>
      {exercises.map((ex, idx) => (
        <View key={idx}>
          {idx > 0 && <View style={styles.divider} />}
          <View style={styles.row}>
            <Text style={[styles.name, { flex: 1 }]}>{ex.exercise}</Text>
            <Text style={[styles.secondary, { width: 24, textAlign: 'center' }]}>{ex.sets}</Text>
            <Text style={[styles.reps, { width: 54, textAlign: 'center' }]}>{ex.reps}</Text>
            <Text style={[styles.secondary, { width: 36, textAlign: 'center' }]}>{ex.weight || '—'}</Text>
          </View>
        </View>
      ))}
      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.saveBtn, saved && styles.savedBtn]}
          onPress={onSave}
          disabled={saved}
          activeOpacity={0.85}
        >
          <Text style={[styles.saveTxt, saved && { color: colors.textMuted }]}>
            {saved ? 'Saved' : 'Save workout'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.editBtn} activeOpacity={0.85}>
          <Text style={styles.editTxt}>Edit</Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}

function makeTableStyles(c: ThemeColors) {
  return StyleSheet.create({
    wrap: { marginTop: 10, backgroundColor: c.bg, borderRadius: 8, borderWidth: 1, borderColor: c.border, overflow: 'hidden' },
    header: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.elevated, paddingHorizontal: 10, paddingVertical: 6 },
    hCell: { fontSize: 9, fontWeight: '600', color: c.textMuted },
    row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 8 },
    divider: { height: 1, backgroundColor: c.border, marginHorizontal: 10 },
    name: { fontSize: 11, fontWeight: '500', color: c.textPrimary },
    reps: { fontSize: 11, color: c.textPrimary },
    secondary: { fontSize: 11, color: c.textSecondary },
    actions: { flexDirection: 'row', gap: 8, padding: 10, paddingTop: 8 },
    saveBtn: { flex: 1, backgroundColor: c.accent, borderRadius: 8, paddingVertical: 8, alignItems: 'center' },
    savedBtn: { backgroundColor: c.elevated, borderWidth: 1, borderColor: c.border },
    saveTxt: { fontSize: 12, fontWeight: '600', color: c.accentText },
    editBtn: { flex: 1, borderWidth: 1, borderColor: c.border, borderRadius: 8, paddingVertical: 8, alignItems: 'center' },
    editTxt: { fontSize: 12, fontWeight: '500', color: c.textSecondary },
  })
}

function UserBubble({ content, colors }: { content: string; colors: ThemeColors }) {
  return (
    <View style={{ alignItems: 'flex-end', marginBottom: 14 }}>
      <View style={{ backgroundColor: colors.elevated, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, maxWidth: '80%' }}>
        <Text style={{ fontSize: 13, color: colors.textPrimary, lineHeight: 18 }}>{content}</Text>
      </View>
    </View>
  )
}

function AIBubble({ message, onSave, colors }: { message: Message; onSave: () => void; colors: ThemeColors }) {
  return (
    <View style={{ alignItems: 'flex-start', marginBottom: 14 }}>
      <AILabel colors={colors} />
      <View style={{ backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 12, maxWidth: '90%' }}>
        <Text style={{ fontSize: 14, color: colors.textPrimary, lineHeight: 20 }}>{message.content}</Text>
        {message.parsed && message.parsed.length > 0 && (
          <ParsedTable
            exercises={message.parsed}
            saved={!!message.saved}
            onSave={onSave}
            colors={colors}
          />
        )}
      </View>
    </View>
  )
}

const WELCOME: Message = {
  id: 'welcome',
  role: 'assistant',
  content: "Hey! Paste your workout notes here and I'll log them for you. You can also ask me about nutrition or your progress.",
}

export default function AIScreen() {
  const tabBarHeight = Platform.select({ web: 88, ios: 110, android: 96, default: 88 })!
  const { colors, isDark } = useTheme()
  const styles = isDark ? darkStyles : lightStyles
  const [messages, setMessages] = useState<Message[]>([WELCOME])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const scrollRef = useRef<ScrollViewInstance>(null)

  const scrollToBottom = useCallback(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100)
  }, [])

  useEffect(() => { scrollToBottom() }, [messages])

  async function send() {
    const text = input.trim()
    if (!text || sending) return
    setInput('')

    const userMsg: Message = { id: parseMsgId(), role: 'user', content: text }
    setMessages(prev => [...prev, userMsg])
    setSending(true)

    try {
      const history = messages
        .filter(m => m.id !== 'welcome')
        .map(m => ({ role: m.role, content: m.content }))

      const res = await api.post('/api/ai/chat', {
        message: text,
        messages: history,
      })

      const aiMsg: Message = {
        id: parseMsgId(),
        role: 'assistant',
        content: res.data.reply ?? res.data.message ?? '',
        parsed: res.data.exercises ?? undefined,
      }
      setMessages(prev => [...prev, aiMsg])
    } catch {
      setMessages(prev => [...prev, {
        id: parseMsgId(),
        role: 'assistant',
        content: "Sorry, I couldn't process that. Please try again.",
      }])
    }
    setSending(false)
  }

  async function saveWorkout(msgId: string, exercises: ParsedExercise[]) {
    const today = getToday()
    try {
      for (const ex of exercises) {
        const repsArr = ex.reps.split(/[,\s]+/).map(r => parseInt(r.trim())).filter(Boolean)
        const reps = repsArr[0] ?? 10
        const weight = parseFloat(ex.weight) || 0
        await api.post('/api/workouts', {
          date: today,
          exerciseName: ex.exercise,
          sets: ex.sets,
          reps,
          weight,
        })
      }
      setMessages(prev =>
        prev.map(m => m.id === msgId ? { ...m, saved: true } : m)
      )
    } catch {
      Alert.alert('Error', 'Failed to save workout')
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <TabHeader
        title="REP AI"
        subtitle="Workout parser & fitness assistant"
      />

      <KeyboardAvoidingView
        style={{ flex: 1, marginBottom: tabBarHeight }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.chatArea}
          contentContainerStyle={styles.chatContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {messages.map(m =>
            m.role === 'user'
              ? <UserBubble key={m.id} content={m.content} colors={colors} />
              : <AIBubble
                  key={m.id}
                  message={m}
                  onSave={() => m.parsed && saveWorkout(m.id, m.parsed)}
                  colors={colors}
                />
          )}
          {messages.length === 1 && (
            <View style={styles.emptyState}>
              <FloatingCat isDark={isDark} style={styles.emptyCat} />
              <Text style={styles.emptyText}>Ask me anything...</Text>
            </View>
          )}
          {sending && (
            <View style={{ alignItems: 'flex-start', marginBottom: 14 }}>
              <AILabel colors={colors} />
              <View style={styles.typingBubble}>
                <ActivityIndicator size="small" color={colors.accent} />
              </View>
            </View>
          )}
        </ScrollView>

        <View style={styles.inputBar}>
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.inputField}
              value={input}
              onChangeText={setInput}
              placeholder="Paste workout notes or ask anything..."
              placeholderTextColor={colors.textMuted}
              multiline
              maxLength={1000}
              returnKeyType="send"
              onSubmitEditing={send}
            />
          </View>
          <TouchableOpacity
            style={[styles.sendBtn, (!input.trim() || sending) && styles.sendBtnDisabled]}
            onPress={send}
            disabled={!input.trim() || sending}
            activeOpacity={0.85}
          >
            <Send size={18} color={colors.accentText} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    header: {
      flexDirection: 'row', alignItems: 'center', gap: 10,
      backgroundColor: c.surface,
      borderBottomWidth: 1, borderBottomColor: c.border,
      paddingHorizontal: 20, paddingVertical: 12,
    },
    headerInfo: { gap: 1 },
    headerTitle: { fontSize: 15, fontWeight: '600', color: c.textPrimary },
    headerSub: { fontSize: 11, color: c.textSecondary },
    chatArea: { flex: 1 },
    chatContent: { paddingHorizontal: 20, paddingVertical: 16, flexGrow: 1 },
    typingBubble: {
      backgroundColor: c.surface, borderRadius: 16,
      borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 20, paddingVertical: 14,
    },
    inputBar: {
      flexDirection: 'row', alignItems: 'center', gap: 10,
      backgroundColor: c.surface,
      borderTopWidth: 1, borderTopColor: c.border,
      paddingHorizontal: 16, paddingVertical: 10,
    },
    inputWrap: {
      flex: 1, backgroundColor: c.elevated,
      borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10,
    },
    inputField: { fontSize: 12, color: c.textPrimary, maxHeight: 80 },
    sendBtn: {
      width: 38, height: 38, borderRadius: 19,
      backgroundColor: c.accent,
      alignItems: 'center', justifyContent: 'center',
    },
    sendBtnDisabled: { opacity: 0.4 },
    emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
    emptyCat: { width: 120, height: 120 },
    emptyText: { fontSize: 12, color: c.textMuted, marginTop: 10 },
  })
}

const darkStyles = makeStyles(darkColors)
const lightStyles = makeStyles(lightColors)
