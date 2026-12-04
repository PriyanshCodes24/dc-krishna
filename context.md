```markdown
# DC Krishna — Project Context

## 1. Overview & Goal
A mobile-first residential society management app built with the MERN stack + Expo (TypeScript) exclusively for the **Krishna wing** (`A` and `B` series plots), designed with simple, elder-friendly resident flows.
- **Completed Features:**
  1. **Plots Directory (Role-Scoped Privacy):** Track Krishna wing plot/house numbers, occupancy status, and vehicles. Regular residents see public plot/occupancy info without private owner/tenant phone numbers; Committee Admins unlock full owner/tenant contact details, Call/WhatsApp actions, and Add/Edit/Delete controls.
  2. **Two-Tier Authentication (Krishna Plot Login + Committee Admin PIN):**
    - **Resident Plot Login (`PlotLoginModal` + `AuthContext`):** Only registered Krishna wing plots (`A1–A50`, `B1–B130`) can claim an account (verified via the last 4 digits of the registered owner/tenant mobile number) and log in using their Plot No and personal password. Sessions persist automatically via `AsyncStorage`.
    - **Committee Admin PIN:** Committee members unlock administrative write actions (`+ Add Plot`, plot Edit/Delete, `+ Create Event`, `+ New Receipt`, Admin-only collection totals, `+ Create Poll`, poll close/delete, suggestion status/reply management, password resets) via a shared Committee PIN.
  3. **Meetings & Event Invites (Authenticated One-Tap RSVPs):** Publish society meetings/events with native calendar & time selection, toggle one-tap plot-level RSVPs tied directly to the signed-in plot, and schedule local phone reminders.
  4. **Maintenance & Donation Receipts (Server-Enforced Privacy, Collector Tracking & 1-Tap Downloads):**
    - Backend (`GET /api/receipts`) restricts residents to viewing only their own plot's receipts while Committee Admins (`x-admin-pin`) view the full society ledger and **Total Recorded** summary strip.
    - Committee Admins issue digital receipts via a centered **`+ New Receipt`** modal requiring **Collected By (Committee Member)** (`generatedBy`), preset/custom purpose, payment mode (`UPI`, `Cash`, `Cheque`, `Bank Transfer`), and optional transaction reference.
    - Receipts render as formatted HTML-to-PDF letterheads (`RCP-YYYY-NNN`) with `PAID` badge and collector attribution, saving directly to Android `Downloads/` in 1 tap via `react-native-blob-util` (`MediaStore`) or sharing via `Sharing.shareAsync`.
  5. **Community Polls (Real-Time Live Sync & Atomic One Vote Per Plot):** Committee Admins create, close/reopen, and delete society polls; signed-in Krishna wing plots cast or switch one vote per plot (via atomic MongoDB updates to prevent concurrent version conflicts) with instant real-time Socket.IO vote updates, percentages, and visual progress bars.
  6. **Private Suggestions Box (Hidden for Initial Launch):** Renamed from Complaint Box to **Suggestions** and hidden from the tab bar (`href: null`) for initial release. Server-enforced privacy ensures submissions are visible **only** to the submitting plot and Committee Admins, with status tracking (`Received` → `In Progress` → `Resolved`) and locked committee replies.
  7. **Light & Dark Mode (`ThemeContext`) & Auto OTA Updates:** Persistent Light/Dark theme toggle (`sunny` / `moon` pill) in the top header across all screens, inputs, `PlotLoginModal`, and themed in-app sign-in/sign-out notices, plus automatic EAS OTA update checks (`expo-updates`) on app launch and foreground resume.
- **Upcoming Roadmap:** Tracked in `ROADMAP.md` (V2.2: **Multi-Plot Owner Linking & 1-Vote-Per-Owner Polls**, **Admin Poll Voter Breakdown**, **Useful Numbers Directory**, and **Admin Plot Password Reset UI**).

---

## 2. Tech Stack & Services
- **Frontend:** React Native `0.88.1`, Expo SDK 58 (`expo-router`), TypeScript (`moduleResolution: "bundler"`)
  - **Key Packages:** `@react-native-async-storage/async-storage`, `socket.io-client`, `expo-print`, `expo-sharing`, `expo-file-system`, `react-native-blob-util`, `expo-notifications`, `expo-updates`, `expo-status-bar`, `expo-constants`, `@expo/vector-icons`, `@react-native-community/datetimepicker`
- **Backend:** Node.js (`http` server wrapper), Express.js, Mongoose, `socket.io` (uses built-in Node `crypto` for `scrypt` password hashing and HMAC session tokens)
- **Database:** MongoDB Atlas
- **Hosting & Builds:**
  - **Live Backend API & Socket.IO Server:** `https://dc-krishna.onrender.com` (REST base: `https://dc-krishna.onrender.com/api`; Render free tier initial request after 15m idle takes ~30–50s to wake up)
  - **Expo Account / Project:** `@dc-krishna/dc-krishna`
  - **App Name / Android Package:** `DC Krishna` / `com.dckrishna.societyapp`
  - **OTA Update Channel:** `preview`

---

## 3. Repository Structure
```text
DC-Krishna/
├── CONTEXT.md
├── ROADMAP.md                  # Completed V2/V2.1 milestones & V2.2/V3 launch plan
├── backend/
│   ├── server.js               # HTTP + Socket.IO + Express entry point & route mounting
│   ├── middleware/
│   │   ├── adminAuth.js        # Validates x-admin-pin header against process.env.ADMIN_PIN
│   │   └── residentAuth.js     # Verifies Authorization: Bearer <token> & attaches req.resident.plotNo
│   ├── models/
│   │   ├── Plot.js             # Plot schema (nested owner/tenant, plotStatus, vehicles[], passwordHash)
│   │   ├── Event.js            # Meeting/event & RSVP schema
│   │   ├── Receipt.js          # Maintenance/donation receipt schema (includes generatedBy collector)
│   │   ├── Poll.js             # Community poll schema (options array with per-plot votes tracking)
│   │   └── Suggestion.js       # Private suggestion schema (plotNo, category, message, status, adminReply)
│   ├── routes/
│   │   ├── auth.js             # /verify-pin, /check-plot, /setup-password, /login, /reset-plot-password
│   │   ├── plots.js            # GET /api/plots (role-scoped privacy), POST/PUT/DELETE (requireAdmin)
│   │   ├── events.js           # GET /api/events (open), PATCH /:id/rsvp (requireResident), POST (requireAdmin)
│   │   ├── receipts.js         # GET /api/receipts (role-scoped privacy), POST (requireAdmin + generatedBy)
│   │   ├── polls.js            # GET /api/polls, atomic POST /:id/vote (resident), POST/PATCH/DELETE (admin) + Socket.IO
│   │   └── suggestions.js      # Scoped GET /api/suggestions, POST (resident), PATCH (admin) + Socket.IO (no delete)
│   └── utils/
│       └── plotHelper.js       # normalizePlotNo() ("b-075" -> "B75") & isValidKrishnaFormat() (A/B series)
└── society-app/
    ├── .env                    # Local env: EXPO_PUBLIC_API_URL=[https://dc-krishna.onrender.com/api](https://dc-krishna.onrender.com/api)
    ├── app.json                # Expo config ("DC Krishna", #0c1b33 splash/icon, plugins, projectId)
    ├── eas.json                # EAS Build (preview -> APK) & OTA channels
    ├── tsconfig.json           # Uses "moduleResolution": "bundler" for RN 0.88 types
    ├── assets/images/icon.png  # 1024x1024 DC Krishna app icon & splash logo
    └── src/
        ├── theme.ts            # lightColors, darkColors, ThemeColors, spacing, radius, createSharedStyles
        ├── config/
        │   └── api.ts          # Exports API_BASE_URL (with Render fallback for EAS OTA builds)
        ├── app/
        │   ├── _layout.tsx     # ThemeProvider & AuthProvider, auto OTA check, StatusBar, bottom tabs (suggestions hidden), header pills
        │   ├── index.tsx       # Plots screen (filter pills, role-gated Call/WhatsApp, Admin Add/Edit/Delete modal)
        │   ├── events.tsx      # Meetings & Invites screen (one-tap authenticated RSVP, native picker)
        │   ├── receipts.tsx    # Receipts ledger (role-scoped, Admin total strip, collector tracking, PDF Download & Share)
        │   ├── polls.tsx       # Community Polls screen (Socket.IO live sync, atomic voting, admin close/delete)
        │   └── suggestions.tsx # Private Suggestions Box (hidden for launch; category chips, locked admin replies)
        ├── components/
        │   ├── AppInput.tsx    # Theme-aware TextInput wrapper (legible text & placeholders in Light & Dark modes)
        │   └── PlotLoginModal.tsx # Theme-aware 2-step Krishna plot login / claim modal + themed notice popup
        ├── context/
        │   ├── AuthContext.tsx # Global admin PIN & persistent AsyncStorage resident session state
        │   └── ThemeContext.tsx # Global isDark state, persistent AsyncStorage preference, dynamic colors & sharedStyles
        └── services/
            ├── pdfReceipt.ts   # Base64 HTML-to-PDF letterhead generation, 1-tap Android MediaStore Downloads save & Share sheet
            └── reminders.ts    # Local scheduled notifications with Expo Go safe fallback

```

---

## 4. Feature Ownership (Vertical Slices)

* **Plots, Receipts, Polls, Suggestions, Auth, Real-Time & Theme Infrastructure (Priyansh):**
* `backend/models/Plot.js`, `backend/routes/plots.js`, `society-app/src/app/index.tsx`
* `backend/models/Receipt.js`, `backend/routes/receipts.js`, `society-app/src/app/receipts.tsx`, `society-app/src/services/pdfReceipt.ts`
* `backend/models/Poll.js`, `backend/routes/polls.js`, `society-app/src/app/polls.tsx`
* `backend/models/Suggestion.js`, `backend/routes/suggestions.js`, `society-app/src/app/suggestions.tsx`
* `backend/routes/auth.js`, `backend/middleware/adminAuth.js`, `backend/middleware/residentAuth.js`, `backend/utils/plotHelper.js`
* `society-app/src/theme.ts`, `society-app/src/config/api.ts`, `society-app/src/context/AuthContext.tsx`, `society-app/src/context/ThemeContext.tsx`, `society-app/src/components/AppInput.tsx`, `society-app/src/components/PlotLoginModal.tsx`


* **Meetings & Event Invites (Dhruval):**
* `backend/models/Event.js`, `backend/routes/events.js`, `society-app/src/app/events.tsx`, `society-app/src/services/reminders.ts`


* **Shared Files (Coordinate before editing):**
* `society-app/src/app/_layout.tsx`, `backend/server.js`, `society-app/app.json`, `society-app/eas.json`, `society-app/tsconfig.json`, `ROADMAP.md`, `CONTEXT.md`



---

## 5. Authentication & Role Gating

* **Committee Admin Actions:**
1. Call `const { isAdmin, adminPin } = useAuth();` **inside** the screen component body.
2. Hide admin write forms, creation buttons (`+ New Receipt`), private contact details, and aggregate financial totals (`Total Recorded` strip in `receipts.tsx`) behind `{isAdmin && (...)}`.
3. Include `'x-admin-pin': adminPin` in the `headers` object of admin `GET` / `POST` / `PUT` / `DELETE` / `PATCH` `fetch` requests.


* **Resident Plot Actions (`AuthContext` + `requireResident`):**
1. Call `const { isResidentLoggedIn, residentPlotNo, residentToken, openLoginModal } = useAuth();` inside the screen component.
2. If `!isResidentLoggedIn`, prompt the user and call `openLoginModal()` instead of requiring manual plot typing.
3. Send `Authorization: `Bearer ${residentToken}`` (and `x-plot-no` where needed) in protected resident endpoints (`GET /api/receipts`, `PATCH /api/events/:id/rsvp`, `POST /api/polls/:id/vote`, `GET/POST /api/suggestions`). Backend derives the verified `plotNo` from the token.


* **Backend Configuration:** `ADMIN_PIN` (and optional `JWT_SECRET`) must be set in both local `backend/.env` and Render's **Environment Variables** dashboard.

---

## 6. Technical Quirks & Conventions

* **Resident UX & Terminology:** Resident-facing flows (login, RSVPs, receipt downloads, polls, suggestions) must use large touch targets, plain language, and zero manual plot typing once signed in. Keep `"Plot"` terminology in screens until the society committee approves switching to `"House"`.
* **Nested Plot Schema (`Plot.js`):** Plot records store `plotStatus` (`"Occupied - Owner" | "Occupied - Tenant" | "Vacant House" | "Open Plot"`), nested `owner: { name, phone, city }`, nested `tenant: { name, phone }`, and `vehicles: string[]`. Always preserve this nested structure in `plots.js` and `index.tsx` while stripping sensitive phone fields for non-admin responses.
* **Atomic Poll Votes (`polls.js`):** Never use `poll.save()` for votes (concurrent taps trigger Mongoose `VersionError`). Always use atomic `$pull` + `findOneAndUpdate(..., { $addToSet: ... })`.
* **Real-Time Socket.IO Sync (`server.js`, `polls.tsx`, `suggestions.tsx`):**
* Backend wraps Express in `http.createServer(app)`, attaches `new Server(server, { cors: { origin: "*" } })`, stores `app.set("io", io)`, and calls `server.listen(PORT)` inside `mongoose.connect(...).then(...)`.
* Frontend derives `SOCKET_URL = API_BASE_URL.replace(/\/api\/?$/, "")`, connects inside `useFocusEffect`, listens for `polls:updated` / `suggestions:updated`, and keeps a lightweight fallback polling interval + `RefreshControl`.


* **No Nested `FlatList` inside `ScrollView`:** Avoid putting `FlatList` inside a parent `ScrollView` (triggers React Native `VirtualizedList` crashes); use `.map()` inside `ScrollView` or a standalone `FlatList`.
* **Keyboard Avoidance on Long Lists (`suggestions.tsx`):** Wrap screens with inline reply inputs in `KeyboardAvoidingView` (`behavior={Platform.OS === "ios" ? "padding" : "height"}`) with `keyboardShouldPersistTaps="handled"` and generous bottom padding (`paddingBottom: 140`).
* **Automatic OTA Update Check (`_layout.tsx`):** `RootLayout` runs `Updates.checkForUpdateAsync()` on mount and whenever `AppState` transitions to `"active"` (skipped when `__DEV__` or `!Updates.isEnabled`), downloading updates and prompting a one-tap `Updates.reloadAsync()`.
* **Safe JSON Parsing on API Calls:** Always parse responses safely (`res.text()` wrapped in `try/catch` `JSON.parse`) so Render cold starts or 404 HTML responses display a clean alert instead of crashing `res.json()`.
* **Styling & Dynamic Dark Mode (`ThemeContext` & `theme.ts`):** Always consume `const { colors, sharedStyles } = useTheme();` and memoize styles via `useMemo(() => createStyles(colors), [colors])` (never import static `colors` directly in screens). Avoid native `Alert.alert` for primary auth confirmations when custom themed `<Modal>` dialogs can be used.
* **API URLs (`config/api.ts`):** Import `API_BASE_URL` from `src/config/api.ts` instead of reading `process.env.EXPO_PUBLIC_API_URL` directly in screens, ensuring OTA builds always resolve to `https://dc-krishna.onrender.com/api`.
* **Android Input Legibility (`AppInput.tsx`):** Always use `<AppInput>` instead of raw `<TextInput>` so placeholder text and typed input remain clearly legible on Android in both light and dark modes.
* **Centered Modals:** Wrap popup modals in `<KeyboardAvoidingView style={styles.modalOverlay}>` → `<View style={styles.modalBox}>` → `<ScrollView>` (do not nest duplicate `modalOverlay` views).
* **Mongoose 8+ Hooks (`Plot.js`):** Synchronous `pre("save")` hooks must **not** accept or invoke `next()`; mutate `this` directly inside `function () { ... }`.
* **PDF Generation & 1-Tap Download (`pdfReceipt.ts`):** Uses `Print.printToFileAsync({ html, base64: true })` via `expo-file-system/legacy`. `generateAndShareReceipt` writes to `FileSystem.cacheDirectory` and opens `Sharing.shareAsync`; `downloadReceiptPdf` uses `react-native-blob-util`'s `MediaCollection.copyToMediaStore(..., "Download", ...)` on standalone Android APK builds for zero-prompt saving directly to `Downloads/`, with a safe `StorageAccessFramework` fallback when running inside Expo Go (`Constants.appOwnership === "expo"`).
* **Notifications (`reminders.ts`):** Custom Android notification channels are skipped inside Expo Go (`Constants.appOwnership === 'expo'`) to avoid `NullPointerException`, and enabled automatically in standalone EAS APK builds.
* **Environment Variables:** `society-app/.env` and `backend/.env` are gitignored. Every collaborator must maintain local `.env` files with `EXPO_PUBLIC_API_URL=https://dc-krishna.onrender.com/api` (frontend) and `ADMIN_PIN=<pin>` (backend).

---

## 7. Common Commands

* **Run backend locally:**

```bash
cd backend && node server.js

```

* **Run app locally (Expo Go):**

```bash
cd society-app && npx expo start

```

* **Push live JS/UI updates to installed APKs (OTA):**

```bash
cd society-app && npx eas-cli update --branch preview --platform android --message "Describe change"

```

* **Build a new Android APK (needed when adding native packages or editing app.json):**

```bash
cd society-app && npx eas-cli build -p android --profile preview

```

```