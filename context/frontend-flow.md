# Frontend Flow

## 1. App Startup Flow

```mermaid
flowchart TD
    A[App Launch] --> B[_layout.tsx loads]
    B --> C{Session token in SecureStore?}
    C -->|No| D[Redirect to /sign-in]
    C -->|Yes| E[Fetch JWT from /api/auth/token]
    E -->|Fail - session expired| D
    E -->|Success| F[Redirect to /dashboard]
```

---

## 2. Auth Flow

```mermaid
flowchart TD
    subgraph SIGNIN [Sign In]
        A1[/sign-in screen/] --> A2[Enter email + password]
        A2 --> A3[POST /api/auth/sign-in/email]
        A3 -->|401| A4[Show error message]
        A3 -->|429| A5[Show rate limit message]
        A3 -->|200| A6[Save session token to SecureStore]
        A6 --> A7[Redirect to /dashboard]
    end

    subgraph SIGNUP [Sign Up]
        B1[/sign-up screen/] --> B2[Enter name + email + password]
        B2 --> B3[POST /api/auth/sign-up/email]
        B3 -->|400 weak password| B4[Show password error]
        B3 -->|429| B5[Show rate limit message]
        B3 -->|200| B6[Save session token to SecureStore]
        B6 --> B7[Redirect to /dashboard]
    end

    subgraph FORGOT [Forgot Password]
        C1[/forgot-password screen/] --> C2[Enter email]
        C2 --> C3[POST /api/auth/request-password-reset]
        C3 -->|429| C4[Show rate limit message]
        C3 -->|200| C5[Show - check your email]
    end

    subgraph SIGNOUT [Sign Out]
        D1[Profile screen → Sign Out] --> D2[POST /api/auth/sign-out]
        D2 --> D3[Clear session token from SecureStore]
        D3 --> D4[Clear JWT from memory]
        D4 --> D5[Redirect to /sign-in]
    end
```

---

## 3. Token Flow

```mermaid
sequenceDiagram
    participant App as React Native App
    participant Store as SecureStore
    participant Mem as Memory
    participant API as Cloudflare Worker

    App->>Store: Load session token on startup
    Store-->>App: session_token

    App->>API: GET /api/auth/token (Bearer session_token)
    API-->>Mem: Store JWT (15min)

    App->>API: Any API call (Bearer JWT)
    API-->>App: Response

    Note over App,API: JWT expires after 15min
    App->>API: Any API call → 401
    App->>API: GET /api/auth/token (Bearer session_token)
    API-->>Mem: New JWT stored
    App->>API: Retry original request
    API-->>App: Response
```

---

## 4. Navigation Structure

```mermaid
flowchart TD
    A[App Entry _layout.tsx] --> B{Authenticated?}
    B -->|No| C[Auth Stack]
    B -->|Yes| D[Main App - Bottom Tabs]

    C --> C1[/sign-in]
    C --> C2[/sign-up]
    C --> C3[/forgot-password]

    D --> D1[Dashboard Tab]
    D --> D2[Workouts Tab]
    D --> D3[Protein Tab]
    D --> D4[Steps Tab]
    D --> D5[Profile Tab]

    D2 --> D2a[Workout List]
    D2a --> D2b[Create Workout]
    D2a --> D2c[Edit Workout]

    D3 --> D3a[Protein Daily Log]
    D3a --> D3b[Add Entry]
    D3a --> D3c[Edit Entry]
```

---

## 5. Screen by Screen Data Flow

```mermaid
flowchart TD
    subgraph DASHBOARD [Dashboard Screen]
        DA[Load screen] --> DB[GET /api/steps/:today]
        DA --> DC[GET /api/protein/:today]
        DA --> DD[GET /api/workouts?date=today]
        DA --> DE[GET /api/profile]
        DB & DC & DD & DE --> DF[Show summary cards]
    end

    subgraph WORKOUTS [Workouts Screen]
        WA[Load screen] --> WB[GET /api/workouts]
        WB --> WC[Show workout list]
        WC --> WD[Tap workout] --> WE[GET /api/workouts/:id]
        WC --> WF[Create button] --> WG[POST /api/workouts]
        WE --> WH[Edit] --> WI[PUT /api/workouts/:id]
        WE --> WJ[Delete] --> WK[DELETE /api/workouts/:id]
    end

    subgraph PROTEIN [Protein Screen]
        PA[Load screen] --> PB[GET /api/protein/:today]
        PB --> PC[Show entries + total]
        PC --> PD[Add entry] --> PE[POST /api/protein]
        PC --> PF[Edit entry] --> PG[PUT /api/protein/:id]
        PC --> PH[Delete entry] --> PI[DELETE /api/protein/:id]
    end

    subgraph STEPS [Steps Screen]
        SA[Load screen] --> SB[GET /api/steps/:today]
        SB --> SC[Show step count]
        SC --> SD[Update count] --> SE[PUT /api/steps/:today]
    end

    subgraph PROFILE [Profile Screen]
        PRA[Load screen] --> PRB[GET /api/profile]
        PRB --> PRC[Show name, weight, height, age, gender, targets]
        PRC --> PRD[Edit profile] --> PRE[PUT /api/profile]
        PRC --> PRF[Edit targets] --> PRG[PUT /api/profile/targets]
        PRC --> PRH[Sign out]
        PRC --> PRI[Delete account] --> PRJ[DELETE /api/profile]
    end
```

---

## 6. File Structure

```
src/
├── app/
│   ├── _layout.tsx         ← root layout, auth guard
│   ├── sign-in.tsx
│   ├── sign-up.tsx
│   ├── forgot-password.tsx
│   └── (tabs)/
│       ├── _layout.tsx     ← bottom tab navigator
│       ├── index.tsx       ← Dashboard
│       ├── workouts.tsx
│       ├── protein.tsx
│       ├── steps.tsx
│       └── profile.tsx
│
├── context/
│   └── auth.tsx            ← AuthContext: signIn, signUp, signOut, user state
│
├── lib/
│   └── api.ts              ← Axios instance, JWT auto-refresh
│
└── components/
    └── (shared UI components)
```
