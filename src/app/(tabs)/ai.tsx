import { useState, useRef, useCallback, useEffect } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Sparkles, Send } from 'lucide-react-native'
import { api } from '@/lib/api'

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
  return new Date().toISOString().split('T')[0]
}

function parseMsgId() {
  return Math.random().toString(36).slice(2)
}

function BotAvatar() {
  return (
    <View style={avatar.wrap}>
      <Sparkles size={18} color="#A3E635" />
    </View>
  )
}
const avatar = StyleSheet.create({
  wrap: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: '#1A2E0A',
    alignItems: 'center', justifyContent: 'center',
  },
})

function AILabel() {
  return (
    <View style={label.row}>
      <Sparkles size={12} color="#A3E635" />
      <Text style={label.txt}>REP AI</Text>
    </View>
  )
}
const label = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 6 },
  txt: { fontSize: 11, fontWeight: '600', color: '#A3E635' },
})

function ParsedTable({ exercises, saved, onSave }: {
  exercises: ParsedExercise[]
  saved: boolean
  onSave: () => void
}) {
  return (
    <View style={table.wrap}>
      {/* Header */}
      <View style={table.header}>
        <Text style={[table.hCell, { flex: 1 }]}>Exercise</Text>
        <Text style={[table.hCell, { width: 24, textAlign: 'center' }]}>Set</Text>
        <Text style={[table.hCell, { width: 54, textAlign: 'center' }]}>Reps</Text>
        <Text style={[table.hCell, { width: 36, textAlign: 'center' }]}>Weight</Text>
      </View>
      {exercises.map((ex, idx) => (
        <View key={idx}>
          {idx > 0 && <View style={table.divider} />}
          <View style={table.row}>
            <Text style={[table.name, { flex: 1 }]}>{ex.exercise}</Text>
            <Text style={[table.secondary, { width: 24, textAlign: 'center' }]}>{ex.sets}</Text>
            <Text style={[table.reps, { width: 54, textAlign: 'center' }]}>{ex.reps}</Text>
            <Text style={[table.secondary, { width: 36, textAlign: 'center' }]}>{ex.weight || '—'}</Text>
          </View>
        </View>
      ))}
      <View style={table.actions}>
        <TouchableOpacity
          style={[table.saveBtn, saved && table.savedBtn]}
          onPress={onSave}
          disabled={saved}
          activeOpacity={0.85}
        >
          <Text style={[table.saveTxt, saved && { color: '#5C5C66' }]}>
            {saved ? 'Saved' : 'Save workout'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={table.editBtn} activeOpacity={0.85}>
          <Text style={table.editTxt}>Edit</Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}

const table = StyleSheet.create({
  wrap: {
    marginTop: 10,
    backgroundColor: '#0C0C0E',
    borderRadius: 8, borderWidth: 1, borderColor: '#2A2A2E',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#1E1E21',
    paddingHorizontal: 10, paddingVertical: 6,
  },
  hCell: { fontSize: 9, fontWeight: '600', color: '#5C5C66' },
  row: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 10, paddingVertical: 8,
  },
  divider: { height: 1, backgroundColor: '#2A2A2E', marginHorizontal: 10 },
  name: { fontSize: 11, fontWeight: '500', color: '#FAFAF9' },
  reps: { fontSize: 11, color: '#FAFAF9' },
  secondary: { fontSize: 11, color: '#94949C' },
  actions: { flexDirection: 'row', gap: 8, padding: 10, paddingTop: 8 },
  saveBtn: {
    flex: 1, backgroundColor: '#A3E635',
    borderRadius: 8, paddingVertical: 8, alignItems: 'center',
  },
  savedBtn: { backgroundColor: '#1E1E21', borderWidth: 1, borderColor: '#2A2A2E' },
  saveTxt: { fontSize: 12, fontWeight: '600', color: '#000' },
  editBtn: {
    flex: 1, borderWidth: 1, borderColor: '#2A2A2E',
    borderRadius: 8, paddingVertical: 8, alignItems: 'center',
  },
  editTxt: { fontSize: 12, fontWeight: '500', color: '#94949C' },
})

function UserBubble({ content }: { content: string }) {
  return (
    <View style={msg.userWrap}>
      <View style={msg.userBubble}>
        <Text style={msg.userTxt}>{content}</Text>
      </View>
    </View>
  )
}

function AIBubble({ message, onSave }: { message: Message; onSave: () => void }) {
  return (
    <View style={msg.aiWrap}>
      <AILabel />
      <View style={msg.aiBubble}>
        <Text style={msg.aiTxt}>{message.content}</Text>
        {message.parsed && message.parsed.length > 0 && (
          <ParsedTable
            exercises={message.parsed}
            saved={!!message.saved}
            onSave={onSave}
          />
        )}
      </View>
    </View>
  )
}

const msg = StyleSheet.create({
  userWrap: { alignItems: 'flex-end', marginBottom: 14 },
  userBubble: {
    backgroundColor: '#1E1E21',
    borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10,
    maxWidth: '80%',
  },
  userTxt: { fontSize: 13, color: '#FAFAF9', lineHeight: 18 },
  aiWrap: { alignItems: 'flex-start', marginBottom: 14 },
  aiBubble: {
    backgroundColor: '#161618', borderRadius: 16,
    borderWidth: 1, borderColor: '#2A2A2E',
    paddingHorizontal: 14, paddingVertical: 12,
    maxWidth: '90%',
  },
  aiTxt: { fontSize: 14, color: '#FAFAF9', lineHeight: 20 },
})

const WELCOME: Message = {
  id: 'welcome',
  role: 'assistant',
  content: "Hey! Paste your workout notes here and I'll log them for you. You can also ask me about nutrition or your progress.",
}

export default function AIScreen() {
  // floating tab bar: height 68 + bottom offset (matches _layout.tsx tabBarBottom)
  // Static to avoid SSR hydration mismatch
  const tabBarHeight = Platform.select({ web: 96, ios: 110, android: 92, default: 96 })!
  const [messages, setMessages] = useState<Message[]>([WELCOME])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const scrollRef = useRef<ScrollView>(null)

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
      {/* Header */}
      <View style={styles.header}>
        <BotAvatar />
        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle}>REP AI</Text>
          <Text style={styles.headerSub}>Workout parser & fitness assistant</Text>
        </View>
      </View>

      {/* Chat */}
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
              ? <UserBubble key={m.id} content={m.content} />
              : <AIBubble
                  key={m.id}
                  message={m}
                  onSave={() => m.parsed && saveWorkout(m.id, m.parsed)}
                />
          )}
          {sending && (
            <View style={styles.typingWrap}>
              <AILabel />
              <View style={styles.typingBubble}>
                <ActivityIndicator size="small" color="#A3E635" />
              </View>
            </View>
          )}
        </ScrollView>

        {/* Input bar */}
        <View style={styles.inputBar}>
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.inputField}
              value={input}
              onChangeText={setInput}
              placeholder="Paste workout notes or ask anything..."
              placeholderTextColor="#5C5C66"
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
            <Send size={18} color="#000" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0C0C0E' },

  header: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#161618',
    borderBottomWidth: 1, borderBottomColor: '#2A2A2E',
    paddingHorizontal: 20, paddingVertical: 12,
  },
  headerInfo: { gap: 1 },
  headerTitle: { fontSize: 15, fontWeight: '600', color: '#FAFAF9' },
  headerSub: { fontSize: 11, color: '#94949C' },

  chatArea: { flex: 1 },
  chatContent: { paddingHorizontal: 20, paddingVertical: 16, flexGrow: 1 },

  typingWrap: { alignItems: 'flex-start', marginBottom: 14 },
  typingBubble: {
    backgroundColor: '#161618', borderRadius: 16,
    borderWidth: 1, borderColor: '#2A2A2E',
    paddingHorizontal: 20, paddingVertical: 14,
  },

  inputBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#161618',
    borderTopWidth: 1, borderTopColor: '#2A2A2E',
    paddingHorizontal: 16, paddingVertical: 10,
  },
  inputWrap: {
    flex: 1, backgroundColor: '#1E1E21',
    borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10,
  },
  inputField: { fontSize: 12, color: '#FAFAF9', maxHeight: 80 },
  sendBtn: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: '#A3E635',
    alignItems: 'center', justifyContent: 'center',
  },
  sendBtnDisabled: { opacity: 0.4 },
})
