# REP — Your Gym Buddy

REP is a fitness tracking app for iOS and Android, built as a Mobile Application Design and Development course project at Krirk University. It’s for gym beginners and regular gym-goers who want to build a consistent routine.

Workouts, protein, water, calories, and steps are easy to lose track of when they’re spread across different apps. REP brings all five together on one Home screen so you can see what you’ve done today and how close you are to your goals.

## What REP does

- **Workout logging.** Record weights and reps set by set, organize workouts by split, and see your progress over time.
- **Daily tracking.** Log a meal to update protein and calories together, track water, and check your step count. REP supports automatic step counting on compatible iPhones with permission and manual entry on Android.
- **REP AI.** Type or dictate a request to log a set or ask about your progress.
- **Training and reminders.** Use a circuit timer and enable evening notifications for a workout reminder, protein check-in, and daily recap.

The app is available in English, Thai, and Chinese.

## About this repository

This is the mobile frontend, built with React Native, Expo, Expo Router, and TypeScript. The app uses the REP backend for accounts and fitness records. REP AI connects to a separate Mastra service. The [REP AI handoff](docs/ai-chat-handoff.md) explains how the chat connects to both services.

## Run locally

Install dependencies and start the Expo development server with Bun.

```bash
bun install
bun run start
```

Use an Expo development build for native features such as voice input. The project also has `bun run ios`, `bun run android`, and `bun run web` shortcuts. [Expo development build guide](https://docs.expo.dev/develop/development-builds/use-development-builds/)

For local configuration, copy [`.env.example`](.env.example) to `.env.local`. Set `EXPO_PUBLIC_AGENT_URL` to enable REP AI. Set `EXPO_PUBLIC_GYM_API_URL` if you’re using a different gym API.

Run tests with `bun run test` and check types with `bunx tsc --noEmit`.

## Team

Ahkar Toe Maw and Kay Thadar Soe, Krirk University.
