# REP Gym App — Project Data for Proposal

## Project Overview

**App Name:** REP
**Tagline:** Three things. Every day.
**Type:** Cross-platform mobile fitness tracking app (iOS, Android, Web)
**Purpose:** Help users track their daily workouts, protein intake, and step count — all in one minimal, focused app.

---

## Problem Statement

Most fitness apps are overwhelming — they try to do everything (nutrition plans, social feed, coaching, challenges) and end up doing nothing well. Users abandon them because the friction is too high.

REP solves this by focusing on only 3 core habits that research shows have the highest impact on fitness consistency:
1. Log your workout (sets, reps, weight)
2. Track your protein intake
3. Count your daily steps

---

## Target Users

- Gym-goers aged 18–35 who want a simple daily tracker
- People who already use Apple Health / Google Fit but want a gym-specific layer
- Users who are tired of complex apps like MyFitnessPal or Strava

---

## Core Features

### 1. Workout Logging
- Log exercises with sets, reps, and weight
- AI-powered workout parser — paste your notes and AI extracts the exercises automatically
- Workout history with calendar view
- Streak tracking (consecutive workout days)

### 2. Protein Tracking
- Log meals with protein grams
- Daily goal with progress bar (default: 120g, customizable)
- Quick +30g button for fast logging
- Pull-to-refresh, long-press to delete entries

### 3. Step Counter
- Automatic step tracking via device pedometer (iOS: CoreMotion / HealthKit)
- Live step updates while app is open
- Syncs to backend on every update
- Falls back to manual entry on web or unsupported devices
- Daily goal with circular progress ring (default: 10,000 steps)

### 4. AI Assistant
- Claude-powered AI chat for fitness advice
- Understands workout context from user's history

### 5. Profile & Body Info
- User profile with avatar (initials-based)
- Body info: weight, height, age, gender
- Daily targets editor (protein goal, steps goal)
- Exercise library (custom exercises)
- Light/dark mode toggle
- Workout streak display

### 6. Authentication
- Email/password sign in and sign up
- Google OAuth
- Apple Sign-In
- Forgot password flow
- Onboarding screens for new users

---

## Technical Stack

### Frontend (Mobile App)
| Technology | Version | Purpose |
|---|---|---|
| React Native | 0.88.1 | Cross-platform mobile framework |
| Expo | SDK 58 | Build toolchain and native APIs |
| Expo Router | v3 | File-based navigation (tabs + stack) |
| TypeScript | 6.0 | Type safety |
| React | 19.3.0 | UI framework |
| Lucide React Native | 1.69 | Icon library |
| Axios | 1.21 | HTTP client |
| expo-sensors | 58.0.4 | Pedometer / step counting |
| expo-secure-store | 58.0 | Secure token storage |
| react-native-svg | 15.16 | Circular progress ring |
| react-native-reanimated | 4.7 | Animations (bottom sheets) |
| react-native-safe-area-context | 5.11 | Safe area handling |

### Backend
| Technology | Purpose |
|---|---|
| Cloudflare Workers | Serverless API (edge computing) |
| Cloudflare D1 | SQLite database at the edge |
| Better Auth | Authentication (sessions, JWT) |

### Design
| Tool | Purpose |
|---|---|
| Figma | Wireframes and UI design |
| Custom theme system | Dark/light mode with token-based colors |

---

## App Architecture

```
src/
  app/
    (auth)/          — Splash, Onboarding, Sign In, Sign Up, Forgot Password
    (tabs)/
      (home)/        — Dashboard + Workout logging
      history.tsx    — Workout history calendar
      ai.tsx         — AI assistant chat
      profile.tsx    — User profile
      protein.tsx    — Protein tracker
      steps.tsx      — Step counter
      edit-profile.tsx
      edit-targets.tsx
      settings.tsx
  components/
    floating-tab-bar.tsx   — Custom floating pill tab bar
  context/
    auth.tsx         — Authentication context
    theme.tsx        — Theme (dark/light) context
  lib/
    api.ts           — Axios instance with JWT auth interceptors
```

### Navigation Structure
- **Tab Navigator** with 4 visible tabs: Home, History, AI, Profile
- **Hidden tab screens**: Protein, Steps, Settings, Edit Profile, Edit Targets (accessible via navigation, no tab bar shown)
- **Auth stack**: Splash → Onboarding → Sign In / Sign Up

### Authentication Flow
- Session token stored in SecureStore (native) / localStorage (web)
- JWT refreshed automatically on each request via Axios interceptors
- 401 responses trigger a single retry with a fresh JWT

---

## Key Design Decisions

1. **Edge-first backend** — Cloudflare Workers runs at the network edge, giving low latency globally with zero cold starts.
2. **File-based routing** — Expo Router v3 uses the file system as the navigation structure, similar to Next.js.
3. **Custom floating tab bar** — A pill-shaped tab bar that floats above content, hidden on sub-screens.
4. **Token-based theme system** — All colors defined as semantic tokens (bg, surface, accent, warning, etc.) supporting instant dark/light switching.
5. **Pedometer + HealthKit** — Uses `expo-sensors` Pedometer which reads from iOS HealthKit / Android step sensor. Re-reads full day total on every live update to stay accurate without base calculation bugs.
6. **React Compiler enabled** — Automatic memoization via React 19 compiler for performance.

---

## Screens List

| Screen | Route | Description |
|---|---|---|
| Splash | `/splash` | App logo + tagline |
| Onboarding | `/onboarding` | 3-slide feature intro |
| Sign In | `/sign-in` | Email/password + OAuth |
| Sign Up | `/sign-up` | Account creation |
| Forgot Password | `/forgot-password` | Password reset |
| Home Dashboard | `/(tabs)/(home)` | Daily summary + quick actions |
| Workout Logger | `/(tabs)/(home)/workout` | Log sets/reps/weight |
| History | `/(tabs)/history` | Calendar + past workouts |
| AI Chat | `/(tabs)/ai` | Claude AI fitness assistant |
| Profile | `/(tabs)/profile` | User info + settings |
| Protein Tracker | `/(tabs)/protein` | Meal logging + progress |
| Step Counter | `/(tabs)/steps` | Live step count + ring |
| Edit Profile | `/(tabs)/edit-profile` | Body info form |
| Edit Targets | `/(tabs)/edit-targets` | Protein/steps goals |
| Settings | `/(tabs)/settings` | Exercise library |

---

## GitHub Repository

- **Frontend:** https://github.com/Raphtalia-kay/rep-gym-app-mobile-app-frontend
- **Backend:** Cloudflare Workers (deployed at `rep_gym_app.rep-gym-app.workers.dev`)

---

## Current Status

- Authentication: Complete (email, Google, Apple)
- Workout logging: Complete
- Protein tracking: Complete
- Step counter: Complete (with live HealthKit sync on iOS)
- AI assistant: Complete
- Profile / body info: Complete
- Dark/light mode: Complete
- Web version: Functional (runs in browser via Expo Web)
- Native iOS: Testable via Expo Go
