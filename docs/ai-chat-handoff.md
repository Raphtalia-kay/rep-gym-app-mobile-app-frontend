# REP AI mobile chat

The AI tab lives in `src/app/(tabs)/ai.tsx`. It uses the existing app login, the Mastra agent,
and a server-persisted conversation per user. The [original mockups](https://claude.ai/artifact/TN2CYxW2LC9TDJ1ScWaKZP)
are a design reference. This handoff describes the implementation as shipped.

## Run with Expo

- Install the locked dependencies with Bun and run `bun run start`. Use `bun run start --web`
  for a Chrome smoke test.
- Set `EXPO_PUBLIC_AGENT_URL=https://rep-gym-agent-service.rep-gym-app.workers.dev` in the ignored
  `.env.local` for the live agent. Restart Expo after env changes. The gym API defaults to production.
  For isolated local testing, set both URLs using `.env.example`.
- Sign in with a designated test account. Keep credentials out of documentation, commits, and URLs.

## Chat behavior

- `src/lib/api.ts` shares JWT acquisition and refresh between gym and agent clients. The AI tab
  supplies its current local date, language, and weight unit. Relative dates use that local day.
- The app reads and writes `/rep-chat/messages`. Older pages load as users scroll up. Failed
  sends retain the same message ID when retried. Chat and memory live in the agent's Postgres.
- When the agent returns HTTP 429, the latest unsent message shows its retry time and keeps the
  same ID for a retry after the limit clears.
- Preserve the single `View` wrapper around each chat turn. The inverted list reverses direct
  siblings inside a cell. Keep the user bubble first, followed by typing feedback or the reply.
- Keep loading feedback inside the active turn. Reply waits use pulsing dots, stationary with
  Reduce Motion. History and delete actions show text status. Keep English, Thai, and Chinese
  keys aligned.
- The request continues when the user switches tabs. The reply appears on return to the AI tab.
- A general exercise count in chat matches the tracked count in **My exercises**. App directions
  use the localized names of screens and controls.
- Delete controls belong to the matching reply and require the exact server-issued confirmation.
  After approval or cancellation, the same bubble shows the decision, including after a reload.
  Keep account deletion in Settings. Other app screens get fitness records from the gym API.

## Dictation

- On iOS and Android, build with `bunx expo run:ios --device` or `bunx expo run:android --device`
  to include the speech recognition module. Expo Go still supports typing. For Chrome, try
  `bun run start --web` on localhost and allow the site to use the microphone.
- The mic only writes to the composer. Confirm that Done leaves an editable draft, Cancel and
  leaving the AI tab discard the active capture, and Send is unavailable while listening or
  finishing. Check microphone indicators after each exit and verify the three dictation languages
  on actual devices before releasing the new native build.

## Regression check

Run lint, TypeScript, and the Jest suite. With Expo Web, create a uniquely named test workout
in chat, check its values in Workout, verify it stays during the delete preview, then confirm
and verify it disappears. Reload the AI tab and check the saved history and message order.
Check a tab switch during an in-flight reply. A mocked HTTP 429 should show the retry time,
then allow retry with the original message ID. Compare REP AI's exercise count with
**My exercises** and check a navigation question against the actual controls. The
[production agent release eval](https://github.com/ahkar33/rep-gym-agent-service/actions/runs/47672587028)
passed for `3898449`. Expo Web verified the tracked count and directions for logging body weight.
The user plans to run the physical iPhone smoke test manually later.
