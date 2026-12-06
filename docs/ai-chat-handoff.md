# AI chat: developer handoff

Everything needed to build the new AI chat (the AI tab).

- **Designs:** https://claude.ai/artifact/TN2CYxW2LC9TDJ1ScWaKZP. Boards 2–4 show the new screens.
- **Backend:** Hono on Cloudflare Workers with D1 (`rep_gym_app`).
- **App:** Expo Router (`rep_gym_app_mobile`).

Build in this order. Each step can be tested before the next one starts.

## 1. Backend: `POST /api/ai/chat`

- Create `rep_gym_app/src/routes/ai.ts`.
  - Mount it in `src/index.ts` next to the other routes.
  - Protect it with `requireAuth`.
- Use the model `claude-haiku-5-5`, called with the Anthropic SDK or `fetch`.
- Store the key with `npx wrangler secret put ANTHROPIC_API_KEY`. Never put the key in the app.
- Before calling the model, load the user's context on the server and put it in the system prompt:
  - today's totals and targets (same queries as `routes/summary.ts`)
  - their splits
  - their last ~5 workouts, with sets
- Reply in the user's language (`language` from the request: `en`, `th` or `zh`).
- Daily limit: 30 messages per user. Over the limit, return `429`.
- Send only the last 20 messages to the model, to keep cost low.

Request:

```json
{
  "messages": [{ "role": "user", "content": "Give me a push workout" }],
  "date": "2026-12-06",
  "language": "en"
}
```

Response. `text` is always there; `workout` and `card` are included only when relevant:

```json
{
  "text": "Here's a push day based on your last session…",
  "workout": {
    "splitId": "abc123",
    "exercises": [{ "name": "Bench Press", "sets": 3, "reps": 8, "weight": 60 }]
  },
  "card": { "type": "protein", "value": 64, "goal": 100 }
}
```

- `card.type` is one of `protein`, `water`, `calories` or `steps`.
- To get `workout` and `card` back reliably, have the model call a tool (e.g. `suggest_workout`, `show_progress`) instead of writing JSON in its text.
- `weight` is always in kg. The app converts it to the user's unit.

## 2. Fix "Save to today" (bug in the current app)

`src/app/(tabs)/ai.tsx` sends exercises to `/api/workouts`, but that endpoint only accepts `{ date, splitId }`. That's why saving fails. Create the workout first, then add each set:

```ts
const { data: w } = await api.post('/api/workouts', { date, splitId })
for (const ex of exercises)
  for (let s = 1; s <= ex.sets; s++)
    await api.post(`/api/workouts/${w.id}/sets`, {
      exerciseName: ex.name, setNumber: s, reps: ex.reps, weight: ex.weight,
    })
```

## 3. App: rebuild `src/app/(tabs)/ai.tsx`

**Pieces to build**

- **Header:** cat avatar, "REP Coach", status line "Knows your goals and today", New chat button.
- **Empty state:** greeting and 4 suggestion chips (board 2).
- **Bubbles:** amber for the user, dark for the coach. Coach replies support simple bullets.
- **WorkoutCard:** editable sets, reps and weight; split picker; "Save to today" button (board 3).
- **DataCard:** progress bar plus an "Open Protein ›" link to the tracker screen (board 4).
- **Typing dots**, **Tap to retry** on failed messages, and long-press to copy.
- **Input:** pill-shaped box; send button disabled when empty; the line "AI can make mistakes. Not medical advice." below it.

**Rules from the rest of the app**

- **Colours:** from `useTheme()`, never hardcoded, so both light and dark mode work. Card colours come from `trackerColors`.
- **Cat:** use `DumbbellCharacter`. Girl cat in dark mode, boy cat in light mode.
- **Icons:** `lucide-react-native` only, no emoji.
- **Text:** all strings go through `t()`, with keys added to en, th and zh.
- **Weights:** shown with `toDisplay()` from `lib/unit`.
- **Chat history:** keep the last 50 messages in AsyncStorage. New chat clears them.

## 4. Design tokens (dark mode)

| Token | Value | Use |
|---|---|---|
| Accent | `#C8893E` | User bubble, send button |
| Background | `#0A0A0A` | Screen |
| Surface | `#111111` | Coach bubble, cards |
| Status | `#4ADE80` | "Knows your goals" line |

- **Corner radius:** bubbles 18 (4 on the tail corner), cards 14, input 23.
- **Text:** 14 px, line height 21.
- **Touch targets:** at least 44 px.

## 5. Done when

- [ ] A question about protein or water is answered with the user's real numbers.
- [ ] "Give me a push workout" shows a workout card, and Save creates the workout and its sets (visible in the Workout tab).
- [ ] Works in light and dark mode, and in Thai and Chinese.
- [ ] Airplane mode shows "Tap to retry" instead of crashing.
- [ ] Backend tests pass (`bun test tests/api.test.ts`), plus new tests for `/api/ai/chat`: 401 without login, 429 over the limit.
