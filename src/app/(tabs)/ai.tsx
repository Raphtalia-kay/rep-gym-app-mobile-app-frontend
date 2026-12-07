import { useState, useRef, useCallback, useEffect, type ComponentRef } from 'react'
import {
  View, Text, StyleSheet, FlatList, ScrollView, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, Animated, Easing, AccessibilityInfo, AppState,
} from 'react-native'
import { Image } from 'expo-image'
import { useNavigation } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Sparkles, Send, Mic } from 'lucide-react-native'
import { isAxiosError } from 'axios'
import { randomUUID } from 'expo-crypto'
import { useTranslation } from 'react-i18next'
import { agentApi } from '@/lib/api'
import { syncCatalog } from '@/lib/exerciseCatalog'
import { getUnit } from '@/lib/unit'
import { useAuth } from '@/context/auth'
import { useTheme, ThemeColors, darkColors, lightColors } from '@/context/theme'
import TabHeader from '@/components/TabHeader'
import { DictationControls } from '@/components/DictationControls'
import { useDictation } from '@/hooks/use-dictation'

const STARTER_PROMPTS = ['proteinToday', 'lastWorkout', 'logSet'] as const

/**
 * AI cat on the empty chat: one still frame + a slow, smooth float done in code.
 * (The old animated webp bobbed 2px every 3 frames and jumped 19px at the loop, so it looked shaky.)
 */
function FloatingCat({ isDark, style }: { isDark: boolean; style: { width: number; height: number } }) {
  const [y] = useState(() => new Animated.Value(0))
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

type Turn = {
  id: string
  text: string
  reply: string | null
  pending: { id: string; label: string; expiresAt: number } | null
  decision: 'confirmed' | 'canceled' | null
  decisionReply?: string
}

type History = { turns: Turn[]; nextCursor: string | null }

function getToday() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

function AILabel({ colors }: { colors: ThemeColors }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 6 }}>
      <Sparkles size={12} color={colors.accent} />
      <Text style={{ fontSize: 11, fontWeight: '600', color: colors.accent }}>REP AI</Text>
    </View>
  )
}

function TypingIndicator({ colors }: { colors: ThemeColors }) {
  const { t } = useTranslation()
  const [phase] = useState(() => new Animated.Value(0))

  useEffect(() => {
    let active = true
    const loop = Animated.loop(Animated.timing(phase, {
      toValue: 1,
      duration: 1200,
      easing: Easing.linear,
      useNativeDriver: true,
      isInteraction: false,
    }))
    function updateMotion(reduce: boolean) {
      if (!active) return
      loop.reset()
      if (!reduce) loop.start()
    }
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', updateMotion)
    AccessibilityInfo.isReduceMotionEnabled().then(updateMotion).catch(() => {})
    return () => {
      active = false
      subscription.remove()
      loop.stop()
    }
  }, [phase])

  return (
    <View style={typingStyles.container}>
      <AILabel colors={colors} />
      <View accessible accessibilityRole="progressbar" accessibilityLabel={t('coach.thinking')} style={typingStyles.dots}>
        {[0.12, 0.32, 0.52].map(start => (
          <Animated.View key={start} style={[typingStyles.dot, {
            backgroundColor: colors.textSecondary,
            opacity: phase.interpolate({
              inputRange: [0, start, start + 0.14, start + 0.32, 1],
              outputRange: [0.45, 0.45, 1, 0.45, 0.45],
            }),
          }]} />
        ))}
      </View>
    </View>
  )
}

const typingStyles = StyleSheet.create({
  container: { alignItems: 'flex-start', marginBottom: 14 },
  dots: { flexDirection: 'row', gap: 5, alignItems: 'center', height: 30 },
  dot: { width: 6, height: 6, borderRadius: 3 },
})

function UserBubble({ content, colors }: { content: string; colors: ThemeColors }) {
  return (
    <View style={{ alignItems: 'flex-end', marginBottom: 14 }}>
      <View style={{ backgroundColor: colors.elevated, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, maxWidth: '80%' }}>
        <Text style={{ fontSize: 13, color: colors.textPrimary, lineHeight: 18 }}>{content}</Text>
      </View>
    </View>
  )
}

function AIBubble({ turn, onDecision, disabled, updating, colors }: {
  turn: Turn
  onDecision: (confirm: boolean) => void
  disabled: boolean
  updating: boolean
  colors: ThemeColors
}) {
  const { t } = useTranslation()
  const [expiredId, setExpiredId] = useState<string>()
  const pending = turn.decision ? null : turn.pending
  const content = turn.decision ? turn.decisionReply ?? t(`coach.${turn.decision}`) : turn.reply
  useEffect(() => {
    if (!pending) return
    const timer = setTimeout(() => setExpiredId(pending.id), Math.max(0, pending.expiresAt - Date.now()))
    return () => clearTimeout(timer)
  }, [pending])
  return (
    <View style={{ alignItems: 'flex-start', marginBottom: 14 }}>
      <AILabel colors={colors} />
      <View style={{ backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 12, maxWidth: '90%' }}>
        <Text style={{ fontSize: 14, color: colors.textPrimary, lineHeight: 20 }}>{content}</Text>
        {pending && pending.id !== expiredId && (
          <View>
            <Text style={{ color: colors.textPrimary }}>{pending.label}</Text>
            {updating ? (
              <Text accessibilityLiveRegion="polite" style={{ color: colors.textSecondary, paddingVertical: 12 }}>
                {t('coach.updating')}
              </Text>
            ) : <View style={{ flexDirection: 'row', gap: 16 }}>
              <TouchableOpacity disabled={disabled} onPress={() => onDecision(true)}>
                <Text style={{ color: colors.accent, paddingVertical: 12 }}>{t('coach.confirmDelete')}</Text>
              </TouchableOpacity>
              <TouchableOpacity disabled={disabled} onPress={() => onDecision(false)}>
                <Text style={{ color: colors.textSecondary, paddingVertical: 12 }}>{t('coach.cancel')}</Text>
              </TouchableOpacity>
            </View>}
          </View>
        )}
      </View>
    </View>
  )
}

export default function AIScreen() {
  const { user } = useAuth()
  return user ? <CoachChat key={user.id} userId={user.id} /> : null
}

function CoachChat({ userId }: { userId: string }) {
  const { t, i18n } = useTranslation()
  const tabBarHeight = Platform.select({ web: 88, ios: 110, android: 96, default: 88 })!
  const { colors, isDark } = useTheme()
  const styles = isDark ? darkStyles : lightStyles
  const [turns, setTurns] = useState<Turn[]>([])
  const [input, setInput] = useState('')
  const inputField = useRef<ComponentRef<typeof TextInput>>(null)
  const wasEditing = useRef(false)
  const navigation = useNavigation()
  const dictation = useDictation(userId, i18n.language, draft => {
    setInput(draft)
    if (!wasEditing.current) return
    wasEditing.current = false
    requestAnimationFrame(() => {
      const foreground = Platform.OS === 'web' ? !document.hidden : AppState.currentState === 'active'
      if (foreground && navigation.isFocused()) inputField.current?.focus()
    })
  })
  const capturing = !!dictation.capture
  const [activeTurn, setActiveTurn] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [writeError, setWriteError] = useState(false)
  const [cursor, setCursor] = useState<string | null>(null)
  const [retry, setRetry] = useState<Turn | null>(null)
  const [retryAfter, setRetryAfter] = useState<number | null>(null)
  const loadingPage = useRef(false)
  const writing = useRef(false)
  const sending = activeTurn !== null

  const load = useCallback(async (before?: string) => {
    if (loadingPage.current) return
    loadingPage.current = true
    setLoading(true)
    setFailed(false)
    try {
      const { data } = await agentApi.get<History>('/rep-chat/messages', { params: { before } })
      setTurns(previous => {
        const merged = new Map(previous.map(turn => [turn.id, turn]))
        for (const turn of data.turns) merged.set(turn.id, turn)
        return before ? [...data.turns.filter(turn => !previous.some(old => old.id === turn.id)), ...previous] : [...merged.values()]
      })
      setCursor(data.nextCursor)
    } catch {
      setFailed(true)
    } finally {
      loadingPage.current = false
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0)
    return () => clearTimeout(timer)
  }, [load])

  useEffect(() => {
    if (retryAfter === null) return
    const timer = setTimeout(() => setRetryAfter(null), Math.max(0, retryAfter - Date.now()))
    return () => clearTimeout(timer)
  }, [retryAfter])

  function updateTurn(turn: Turn) {
    setTurns(previous => previous.some(old => old.id === turn.id)
      ? previous.map(old => old.id === turn.id ? turn : old)
      : [...previous, turn])
  }

  async function send(existing?: Turn) {
    const text = existing?.text ?? input.trim()
    if (!text || dictation.isCapturing() || writing.current || (retryAfter !== null && retryAfter > Date.now()) || (!existing && retry)) return
    const turn = existing ?? { id: randomUUID(), text, reply: null, pending: null, decision: null }
    writing.current = true
    setActiveTurn(turn.id)
    setRetry(null)
    setWriteError(false)
    if (!existing) setInput('')
    updateTurn(turn)
    try {
      await syncCatalog(userId)
      const { data } = await agentApi.post<Turn>('/rep-chat/messages', {
        id: turn.id, text, today: getToday(),
        language: i18n.language.split('-')[0],
        unit: await getUnit(),
      })
      updateTurn(data)
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 422) {
        updateTurn({ ...turn, reply: t('coach.actionFailed') })
      } else {
        if (isAxiosError(error) && error.response?.status === 429) {
          const seconds = error.response.data?.retryAfter
          const delay = Number.isInteger(seconds) && seconds > 0 && seconds <= 86400 ? seconds : 60
          setRetryAfter(Date.now() + delay * 1000)
        }
        setRetry(turn)
      }
    } finally {
      writing.current = false
      setActiveTurn(null)
    }
  }

  async function decide(turn: Turn, confirm: boolean) {
    if (!turn.pending || dictation.isCapturing() || writing.current) return
    writing.current = true
    setActiveTurn(turn.id)
    setWriteError(false)
    try {
      const { data } = await agentApi.post<Turn>(`/rep-chat/delete-confirmations/${turn.pending.id}`, { confirm })
      updateTurn(data)
    } catch (error) {
      if (isAxiosError(error) && [404, 409, 410].includes(error.response?.status ?? 0)) {
        updateTurn({ ...turn, pending: null, reply: t('coach.confirmationChanged') })
      } else {
        setWriteError(true)
      }
    } finally {
      writing.current = false
      setActiveTurn(null)
    }
  }

  const canSend = !!input.trim() && !sending && !retry && !capturing && !dictation.notice
  const retryTime = retryAfter === null ? null : new Date(retryAfter).toLocaleTimeString(i18n.language)

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <TabHeader title="REP AI" subtitle={t('coach.subtitle')} />
      <KeyboardAvoidingView
        style={{ flex: 1, marginBottom: tabBarHeight }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {!turns.length && !loading && !failed ? (
          <ScrollView
            style={styles.emptyScroll}
            contentContainerStyle={styles.emptyState}
            keyboardShouldPersistTaps="handled"
          >
            <FloatingCat isDark={isDark} style={styles.emptyCat} />
            <Text style={styles.emptyText}>{t('coach.empty')}</Text>
            {!input.trim() && !capturing && !dictation.notice && (
              <View style={styles.starterPrompts}>
                {STARTER_PROMPTS.map(key => {
                  const prompt = t(`coach.prompts.${key}`)
                  return (
                    <TouchableOpacity
                      key={key}
                      accessibilityRole="button"
                      activeOpacity={0.75}
                      style={styles.starterButton}
                      onPress={() => {
                        if (dictation.isCapturing()) return
                        setInput(prompt)
                        inputField.current?.focus()
                      }}
                    >
                      <Text style={styles.starterText}>{prompt}</Text>
                    </TouchableOpacity>
                  )
                })}
              </View>
            )}
          </ScrollView>
        ) : (
          <FlatList
            inverted
            data={[...turns].reverse()}
            keyExtractor={turn => turn.id}
            maintainVisibleContentPosition={{ minIndexForVisible: 0, autoscrollToTopThreshold: 48 }}
            contentContainerStyle={styles.chatContent}
            keyboardShouldPersistTaps="handled"
            onEndReached={() => { if (cursor && !failed) void load(cursor) }}
            // Inverted list cells reverse their direct children. Keep each turn in one view.
            renderItem={({ item }) => (
              <View>
                <UserBubble content={item.text} colors={colors} />
                {item.reply && <AIBubble turn={item} disabled={sending || capturing} updating={activeTurn === item.id} onDecision={confirm => void decide(item, confirm)} colors={colors} />}
                {!item.reply && activeTurn === item.id && <TypingIndicator colors={colors} />}
                {!item.reply && !sending && retryTime !== null && retry?.id === item.id && (
                  <Text accessibilityLiveRegion="polite" style={{ color: colors.textSecondary }}>
                    {t('coach.rateLimited', { time: retryTime })}
                  </Text>
                )}
                {!item.reply && !sending && !capturing && retryTime === null && (
                  <TouchableOpacity onPress={() => void send(item)}>
                    <Text style={{ color: colors.accent }}>{t('coach.retry')}</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
            ListFooterComponent={loading ? (
              <Text accessibilityLiveRegion="polite" style={styles.historyStatus}>{t('coach.loadingHistory')}</Text>
            ) : failed ? (
              <TouchableOpacity onPress={() => void load(cursor ?? undefined)}>
                <Text style={{ color: colors.accent }}>{t('coach.retryHistory')}</Text>
              </TouchableOpacity>
            ) : undefined}
            ListHeaderComponent={writeError ? <Text style={{ color: colors.textSecondary }}>{t('coach.actionFailed')}</Text> : undefined}
          />
        )}
        {(capturing || dictation.notice || dictation.error) && (
          <DictationControls dictation={dictation} onStart={accept => dictation.start(input, accept)} />
        )}
        <View style={styles.inputBar}>
          <View style={styles.inputWrap}>
            <TextInput
              ref={inputField}
              style={styles.inputField}
              value={dictation.capture?.preview ?? input}
              readOnly={capturing}
              onChangeText={value => { if (!dictation.isCapturing()) setInput(value) }}
              placeholder={t('coach.placeholder')}
              placeholderTextColor={colors.textMuted}
              multiline
              maxLength={1000}
              returnKeyType="send"
              onSubmitEditing={() => { if (canSend) void send() }}
            />
          </View>
          {dictation.available && (
            <TouchableOpacity
              style={[styles.micBtn, (capturing || dictation.notice) && styles.micActive]}
              onPressIn={() => { wasEditing.current = !!inputField.current?.isFocused() }}
              onPress={() => dictation.start(input)}
              disabled={capturing || dictation.notice}
              accessibilityRole="button"
              accessibilityLabel={t('coach.dictation.mic')}
            >
              <Mic size={20} color={capturing ? colors.accent : colors.textSecondary} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.sendBtn, !canSend && styles.sendBtnDisabled]}
            onPress={() => void send()}
            disabled={!canSend}
            accessibilityLabel={t('coach.send')}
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
    historyStatus: { color: c.textMuted, textAlign: 'center', paddingVertical: 8, fontSize: 12 },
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
    inputField: { fontSize: 15, lineHeight: 21, color: c.textPrimary, maxHeight: 80 },
    micBtn: {
      width: 48, height: 48, borderRadius: 24, backgroundColor: c.elevated,
      alignItems: 'center', justifyContent: 'center',
    },
    micActive: { borderWidth: 1, borderColor: c.accent },
    sendBtn: {
      width: 48, height: 48, borderRadius: 24,
      backgroundColor: c.accent,
      alignItems: 'center', justifyContent: 'center',
    },
    sendBtnDisabled: { opacity: 0.4 },
    emptyScroll: { flex: 1 },
    emptyState: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 24 },
    emptyCat: { width: 120, height: 120 },
    emptyText: { fontSize: 14, color: c.textSecondary, textAlign: 'center', marginTop: 10 },
    starterPrompts: { width: '100%', maxWidth: 320, gap: 8, marginTop: 20 },
    starterButton: {
      minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 10,
      backgroundColor: c.surface, borderWidth: 1, borderColor: c.borderMuted, borderRadius: 12,
    },
    starterText: { fontSize: 14, fontWeight: '600', color: c.textPrimary },
  })
}

const darkStyles = makeStyles(darkColors)
const lightStyles = makeStyles(lightColors)
