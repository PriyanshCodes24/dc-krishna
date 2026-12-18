### Merged `CONTEXT.md`

```markdown
# DC Krishna — Project Context

## 1. Project Identity & Purpose
- **App Name:** DC Krishna (`com.dckrishna.societyapp`, slug: `dc-krishna`)
- **Community:** Krishna Parivaar, Dharti City (Gujarat, India)
- **Audience & Roles:** Mobile-first residential society management app built with the MERN stack + Expo (TypeScript) exclusively for **Krishna Parivaar** (`B1–B137` including merged ranges, plus the 9 registered Krishna A-series houses: `A39`, `A40`, `A46`, `A87-93`, `A91`, `A100`, `A103`, `A107`, `A131`), designed to be clear and accessible for residents (including older residents) in both **English** and **ગુજરાતી** alongside efficient workflows for Committee Admins.
- **Strict Login Gate ("No Login, No Entry"):** All `/api/*` routes and Socket.IO connections require a valid resident Bearer token; unauthenticated users are gated at the root layout until they sign in.
- **Residents:** Sign in with their Plot No (`PlotLoginModal` with live plot/owner search dropdown, verified via a single-use **6-digit Committee Setup Code** sent on WhatsApp + personal password) to view plot-scoped receipts, vote or switch votes on open polls, RSVP to meetings/events, set reminders, browse useful society/helpline numbers with 1-tap Call/WhatsApp, and submit/track private suggestions.
- **Committee Admins:** Unlock management capabilities with the Committee Admin PIN (`x-admin-pin`) to add/edit/delete plots (auto-opening WhatsApp with the generated 6-digit setup code), issue/reset setup codes on demand, view private owner/tenant phone numbers, publish invites, issue and delete receipts with collector attribution, view ledger totals, create/close/delete polls, manage useful numbers, and manage suggestions.

---

## 2. System Architecture & Tech Stack
- **Frontend:** React Native `0.88.1`, Expo SDK 58 (`expo-router`), TypeScript (`moduleResolution: "bundler"`), `react-native-reanimated`, built-in `Animated` API, `@expo/vector-icons` (`Ionicons`), `@react-native-community/datetimepicker`, `@react-native-async-storage/async-storage`, `socket.io-client` (`transports: ["websocket", "polling"]`, `auth: { token }`), `expo-print`, `expo-sharing`, `expo-file-system/legacy`, `react-native-blob-util`, `expo-notifications`, `expo-updates`, `expo-status-bar`, `expo-constants`, and `react-native-safe-area-context`.
- **Backend:** Node.js (`http` server wrapper), Express.js, Mongoose, and `socket.io` (uses built-in Node `crypto` for `crypto.randomInt` 6-digit setup codes, `scrypt` password hashing, and custom 2-part HMAC session tokens `payload.signature`).
- **Database:** MongoDB Atlas
- **Hosting & Builds:**
  - **Live Backend API & Socket.IO Server:** `https://dc-krishna.onrender.com` (REST base imported from `../config/api` as `API_BASE_URL` = `https://dc-krishna.onrender.com/api`; Socket.IO URL derived via `API_BASE_URL.replace(/\/api\/?$/, "")`; Render free tier cold start takes ~30–50s after 15m idle).
  - **Expo Account / EAS Project:** `@dc-krishna/dc-krishna` (Project ID: `b03f2a7b-9be0-4999-ad5b-a4d0bbf7f37a`; team members like `dhruval77` must be added to `@dc-krishna` on `expo.dev` or log in via `@dc-krishna` to publish OTA updates).
  - **OTA Update Channel & Command:** `preview` — run `npx eas-cli update --branch preview --message "..."` from `society-app/`.
  - **Local Dev Shortcut:** `.vscode/tasks.json` defines compound task `Start DC-Krishna` (bound to `Ctrl+N`) running `node --watch server.js` and `npx expo start` in parallel split terminals.

---

## 3. Repository & Directory Map
```text
DC-Krishna/
├── CONTEXT.md
├── project_roadmap                  # Completed V2/V2.1/V2.2/V2.3/V2.4 milestones & backlog
├── .vscode/
│   └── tasks.json                   # Parallel "Start DC-Krishna" task (backend + frontend, bound to Ctrl+N)
├── backend/
│   ├── server.js                    # HTTP + Socket.IO (token-gated) + Express gatekeeper (app.use("/api", authMiddleware))
│   ├── middleware/
│   │   ├── adminAuth.js             # Validates x-admin-pin header against process.env.ADMIN_PIN
│   │   ├── authMiddleware.js        # Global /api gatekeeper & verifyResidentToken() for custom 2-part HMAC tokens
│   │   └── residentAuth.js          # Verifies Authorization: Bearer <token> & attaches req.resident.plotNo
│   ├── models/
│   │   ├── Plot.js                  # Plot schema (owner/tenant, plotStatus, vehicles[], passwordHash, setupCode, resetRequested)
│   │   ├── Event.js                 # Meeting/event & RSVP schema
│   │   ├── Receipt.js               # Maintenance/donation receipt schema (plot normalization, min amount, collector, index)
│   │   ├── Poll.js                  # Community poll schema (options array with per-plot votes tracking)
│   │   ├── UsefulNumber.js          # Useful numbers schema (name, role, category, phone, notes)
│   │   └── Suggestion.js            # Private suggestion schema (plotNo, category, message, status, adminReply)
│   ├── routes/
│   │   ├── auth.js                  # /verify-pin, /check-plot, /setup-password, /login, /request-reset, /generate-setup-code, /reset-plot-password (issues custom 2-part HMAC token)
│   │   ├── plots.js                 # GET /api/plots (role-scoped privacy), POST (auto-generates setupCode), PUT/DELETE (requireAdmin)
│   │   ├── events.js                # GET /api/events (auth-gated), PATCH /:id/rsvp (requireResident), POST (requireAdmin)
│   │   ├── receipts.js              # GET /api/receipts (role-scoped), POST (requireAdmin + generatedBy), DELETE /:id + Socket.IO
│   │   ├── polls.js                 # GET /api/polls, atomic POST /:id/vote (resident), POST/PATCH/DELETE (admin) + Socket.IO
│   │   ├── usefulNumbers.js         # GET /api/useful-numbers (auth-gated), POST/PUT/DELETE (requireAdmin)
│   │   └── suggestions.js           # Scoped GET /api/suggestions, POST (resident), PATCH (admin) + Socket.IO
│   └── utils/
│       └── plotHelper.js            # normalizePlotNo() ("39-A" -> "A39", "75" -> "B75") & isValidKrishnaFormat() (B1-B137 + 9 A-plots)
└── society-app/
    ├── .env                         # Local env: EXPO_PUBLIC_API_URL=[https://dc-krishna.onrender.com/api](https://dc-krishna.onrender.com/api)
    ├── app.json                     # Expo config ("DC Krishna", #0c1b33 splash/icon, plugins, projectId)
    ├── eas.json                     # EAS Build (preview -> APK) & OTA channels
    ├── tsconfig.json                # Uses "moduleResolution": "bundler" for RN 0.88 types
    ├── assets/images/icon.png       # 1024x1024 DC Krishna app icon & splash logo
    └── app/
        ├── _layout.tsx              # Root layout gating navigation on AuthContext (isAuthLoading startup check)
        ├── (tabs)/
        │   ├── _layout.tsx          # Tabs, ThemeSwitch, EN/ગુજરાતી toggle, plot login/PIN pills, PIN modal, OTA
        │   ├── index.tsx            # Plot Directory (Bearer token, search, occupancy filters, XXXXX XXXXX phone format, WhatsApp code handoff, CRUD)
        │   ├── events.tsx           # Meetings & Invites (Bearer token, filters, calendar badges, RSVP, reminders, publish modal)
        │   ├── receipts.tsx         # Maintenance Receipts (Bearer token, PDF download/share, plot/admin views, totals, create & delete)
        │   ├── polls.tsx            # Society Polls (Bearer token, Socket.IO auth, AnimatedProgressBar, 1 vote/plot, admin controls)
        │   ├── suggestions.tsx      # Private Suggestion Box (Bearer token, Socket.IO auth, status & locked committee replies)
        │   └── contacts.tsx         # Useful Numbers Directory (Bearer token, search, dynamic role-filter chips, 1-tap Call/WhatsApp + admin CRUD)
        ├── components/
        │   ├── AppInput.tsx         # Theme-aware TextInput wrapper with imperative .focus() ref (AppInputRef)
        │   ├── CustomAlertModal.tsx # Theme-aware modal alert component (success, warning, danger, confirm, info variants)
        │   ├── PlotLoginModal.tsx   # 2-step plot login w/ live search dropdown, 6-digit setup code, reset request & inline banners
        │   ├── ThemeSwitch.tsx      # Spring-animated Sun/Moon pill switch with press detent, glow halo & icon rotation
        │   ├── ThemedText.tsx       # ThemeContext-backed text helper with RN 0.88 string fontWeights & ThemeColors
        │   └── ThemedView.tsx       # ThemeContext-backed view helper with lightColor/darkColor overrides & ThemeColors
        ├── context/
        │   ├── AlertContext.tsx     # Global showAlert(title, message, buttons?, options?) replacing native Alert.alert
        │   ├── AuthContext.tsx      # Persistent resident session (custom 2-part HMAC token, no jwtDecode) + isAuthLoading + Admin PIN state
        │   ├── LanguageContext.tsx  # Persistent English / ગુજરાતી language state + t(key, params?) + isGujarati
        │   └── ThemeContext.tsx     # Light/Dark theme state, persistent AsyncStorage preference, ThemeColors, sharedStyles
        ├── services/
        │   ├── pdfReceipt.ts        # Receipt HTML-to-PDF letterhead, 1-tap MediaStore Downloads save & Share (with optional AlertHandler)
        │   └── reminders.ts         # Local scheduled notifications (accepts showAlert param, validates future dates, Expo Go safe fallback)
        ├── utils/
        │   └── formatPhone.ts       # formatPhoneDisplay(), formatPhoneInput(), formatContactPhoneInput() ("XXXXX XXXXX")
        ├── config/
        │   └── api.ts               # Exports API_BASE_URL (with Render fallback for EAS OTA builds)
        └── theme.ts                 # lightColors, darkColors, ThemeColors, spacing, radius, typography, createSharedStyles
```

---

## 4. Screen-by-Screen Functional Summary

### Root Layout & Navigation (`app/_layout.tsx` & `app/(tabs)/_layout.tsx`)
- **Auth Gate:** `app/_layout.tsx` checks `isAuthLoading` from `AuthContext` on startup and gates entry to the tab navigator until a valid resident session is present.
- **Tabs:** `Plots` (`index`), `Invites` (`events`), `Receipts` (`receipts`), `Polls` (`polls`), `Suggestions` (`suggestions`), and `Contacts` (`contacts`), dynamically localized via `useLanguage()`.
- **Header Actions:**
  - Language toggle pill (`EN` / `ગુજરાતી`) backed by `LanguageContext` (`AsyncStorage` persistence).
  - Animated sliding `ThemeSwitch` component (`54×28` pill with spring press detent, spring-interpolated thumb glide, ambient transition glow halo, and rotating Sun/Moon cross-fade).
  - Resident login pill showing active `residentPlotNo` when signed in or `Login` otherwise; opens `PlotLoginModal`.
  - Admin PIN pill showing `Admin` (unlocked) or `PIN` (locked); opening when locked displays the Committee Admin PIN modal (`4–6` digit PIN checked via `unlockAdmin`).
- **Theme Transition & OTA Updates:** Updates theme colors smoothly without forcing a full `<Tabs>` tree remount, paired with a subtle cross-fade overlay (`themeWashStyle`) on `isDark` changes and animated `StatusBar`. In non-dev builds when `Updates.isEnabled` is true, checks `Updates.checkForUpdateAsync()` on mount and on `AppState` becoming `"active"`, offering a themed `Update Now` reload prompt when an update is downloaded.

### Auth & Session Persistence (`context/AuthContext.tsx`)
- **Custom 2-Part HMAC Token Handling:** Restores `ResidentSession` directly from `AsyncStorage` when `parsed?.token` and `parsed?.plotNo` exist (removed `jwtDecode` / `isTokenValid`, which previously rejected the custom `payload.signature` format on Expo Go reloads).
- **Non-Expiring Token Support:** Backend `middleware/authMiddleware.js` validates `decoded.plotNo` and only enforces expiration if `decoded.exp` is present (`decoded.exp && decoded.exp <= Date.now()`).

### Custom Alert System (`context/AlertContext.tsx` & `components/CustomAlertModal.tsx`)
- Replaces native `Alert.alert` popups across the app with a theme-aware modal supporting semantic variants (`success`, `warning`, `danger`, `confirm`, `info`) and localized button labels.
- **Modal Stacking Rule:** Validation errors inside open `<Modal>` forms render via inline `formErrorBox` / `inlineErrorRow` banners rather than triggering a second modal on top of an active Android `<Modal>`.

### Login & Plot Activation (`app/components/PlotLoginModal.tsx`)
- **Step 1 — Live Search Dropdown:** Fetches registered plots on open and filters up to 6 matching suggestions by `plotNo` or `owner.name` as the resident types; tapping a row selects that plot and advances immediately to Step 2.
- **Step 2A — First-Time Activation:** Prompts for the **6-Digit Committee Setup Code** (sent via WhatsApp by a Committee Admin) and a new password (min 4 characters), calling `POST /auth/setup-password` which verifies and clears `setupCode`. Includes a *"Didn't get a WhatsApp code? Request from Committee"* link.
- **Step 2B — Returning Login & Forgot Password:** Prompts for password (`POST /auth/login`) and includes a *"Forgot Password / Mobile Number Changed?"* link (`POST /auth/request-reset`) that flags `resetRequested: true` on the plot for Committee Admins.

### Plot Directory (`app/(tabs)/index.tsx`)
- **Auth Wiring:** Attaches `Authorization: Bearer ${residentToken}` on requests.
- **Validation & Sorting:** Backend (`utils/plotHelper.js`) enforces `B1–B137` (single plots and merged ranges like `B1-7`, `B132-135`) and the 9 Krishna Parivaar A-series plots (`A39`, `A40`, `A46`, `A87-93`, `A91`, `A100`, `A103`, `A107`, `A131`), normalizing trailing `-A`/`-B` suffixes into prefixes. Frontend sorts naturally via `parsePlotOrder`.
- **Search, Filters & Phone Formatting:** Searches `plotNo`, `owner.name`, `tenant.name`, and permitted `owner.phone` values; filters by `All Plots`, `Occupied`, or `Open Plots`. Displays phone numbers formatted as `XXXXX XXXXX` via `formatPhoneDisplay` and formats live input via `formatPhoneInput`.
- **Automated WhatsApp Setup Code Handoff:** Adding a new plot (`POST /plots`) returns a generated 6-digit `setupCode` and automatically opens WhatsApp (`https://wa.me/91...`) to the resident (Tenant if `Occupied - Tenant`, otherwise Owner) with a pre-filled Krishna Parivaar activation message. Admin plot cards also show a **Reset Requested** alert badge when flagged by a resident and a 1-tap **Code** button (`POST /auth/reset-plot-password`) to issue a fresh 6-digit code via WhatsApp.
- **Statuses & Admin CRUD:** Backend stores canonical enums (`Occupied - Owner`, `Occupied - Tenant`, `Vacant House`, `Open Plot`) while UI cards and the Register/Edit Plot modal display localized resident-friendly labels (`Self Occupied`, `On Rent`, `Empty House`, `Open Plot`).

### Meetings & Invites (`app/(tabs)/events.tsx` & `services/reminders.ts`)
- **Auth Wiring:** Guards `fetchEvents` on `residentToken` and sends `Authorization: Bearer ${residentToken}` on `GET`, `POST` (with `x-admin-pin`), and `PATCH /:id/rsvp`.
- **Feed & Filters:** Sorted newest-first by `eventDate` with locale-aware date formatting (`en-IN` / `gu-IN`); filterable by `All`, `Upcoming`, `Meetings`, and `Events`.
- **Resident Actions:** Toggle plot RSVP (`PATCH /events/:id/rsvp`) showing attending plot chips (highlighting the signed-in plot) and schedule reminders via `scheduleEventReminder(title, venue, eventDate, showAlert)`.
- **Reminders (`services/reminders.ts`):** Pure async service receiving `showAlert` as a parameter (no `useAlert()` hook call inside). Validates invalid/past dates and notifies 1 hour before start time (or at `eventDate` if less than 1 hour away). Uses `shouldShowBanner` and `shouldShowList` instead of deprecated `shouldShowAlert`.
- **Admin Publish:** Modal (`POST /events`) supporting `Meeting` or `Event`, title, agenda/description, venue, and native date/time pickers.

### Maintenance Receipts (`app/(tabs)/receipts.tsx` & `services/pdfReceipt.ts`)
- **Auth Wiring & Server-Side Privacy:** Attaches `Authorization: Bearer ${residentToken}` on `GET`, `POST` (with `x-admin-pin`), and `DELETE` (with `x-admin-pin`). `GET /api/receipts` enforces server-side filtering so residents receive only their own plot's receipts while Committee Admins receive the full society ledger.
- **PDF, Creation & Deletion (`services/pdfReceipt.ts`):** Generates branded HTML-to-PDF official receipts (`${safeReceiptNo}_${receipt.plotNo}.pdf`) for `Maintenance` or `Donation`. Supports 1-tap direct Android `Downloads/` PDF saving (`downloadReceiptPdf` via `react-native-blob-util` + `MediaStore`, with `StorageAccessFramework` fallback in Expo Go) and sharing (`generateAndShareReceipt`). Both functions accept an optional `onAlert?: AlertHandler` callback and use an internal `notify(...)` helper to display custom themed alerts with native `Alert.alert` fallback. Admins issue receipts (`POST /receipts`) with required collector (`generatedBy`) and can delete erroneous receipts (`DELETE /api/receipts/:id`) with `receipts:updated` Socket.IO broadcast.

### Society Polls (`app/(tabs)/polls.tsx`)
- **Auth Wiring & Real-Time Sync:** Guards `fetchPolls` and Socket.IO on `residentToken`, attaches `Authorization: Bearer ${residentToken}` to all `GET`, `POST`, `PATCH`, and `DELETE` calls (alongside `x-admin-pin` for admin actions), and passes `auth: { token: residentToken }` in the Socket.IO handshake. Uses `polls:updated` (`created | updated | deleted`) plus a 15s polling fallback while focused.
- **Voting Model & UI:** Atomic one vote per plot (`POST /polls/:id/vote` using `$pull` + `$addToSet`), allowing vote switching on open polls.
  - **Role-Aware Top Strip:** Admins see full `summaryStrip` (active/total counts + plot badge or Sign In chip); logged-out residents see a compact `residentSignInRow` with **Sign In to Vote** chip; logged-in residents see no extra strip (`null`).
  - **Animated Progress Bars:** `AnimatedProgressBar` using React Native `Animated.timing` (`duration: 380`, `useNativeDriver: false`) interpolating `0..100` to `"0%".."100%"` for smooth width transitions on vote changes and live Socket.IO updates.
  - **Filter Pills & Modal:** Horizontal scroll pills (`ALL`, `OPEN`, `CLOSED`, and `MY_VOTES` when `residentPlotNo` is available). Create Poll modal supports focus chaining, inline validation, localized presets (`Yes/No` & `Agree/Disagree/Neutral`), up to 5 options, and safe JSON parsing (`parseJsonSafe`).

### Useful Numbers Directory (`app/(tabs)/contacts.tsx`)
- **Auth Wiring:** Guards `fetchContacts` on `residentToken` and attaches `Authorization: Bearer ${residentToken}` on `GET`, `POST`, `PUT`, and `DELETE` (alongside `x-admin-pin` for admin CRUD).
- **Directory, Search & Role-Filter Chips:** Society & helpline directory (`/api/useful-numbers`) with instant search across `role`, `name`, and `phone`, plus dynamic horizontal role-filter chips (`All` / `બધા` plus deduplicated `availableRoles` from loaded contacts, shown when `availableRoles.length > 1`, matching `polls.tsx` pill styling).
- **Actions & Validation:** Bilingual `ROLE_OPTIONS` (`Plumber`, `Electrician`, `Mistri`, `Carpenter`, `Painter`, `Cable / Internet`, `Water Tanker`, `Other (Custom)...`). Provides 1-tap `Call` (`tel:`) + `WhatsApp` (`https://wa.me/91...`) for 10+ digit numbers (auto-hidden for short helplines like `100` or `108`). Add/Edit modal uses localized helpline directory subtitle, `formatContactPhoneInput` (`maxLength={14}`), and a **3-digit minimum** phone validation check so short emergency codes are allowed.

### Private Suggestion Box (`app/(tabs)/suggestions.tsx`)
- **Auth Wiring & Real-Time Sync:** Always attaches `Authorization: Bearer ${residentToken}` (even when `isAdmin && adminPin` is true) on `GET`, `POST`, `PATCH`, and `DELETE`, and passes `auth: { token: residentToken }` in the Socket.IO handshake.
- **Privacy:** Scoped to the submitting plot and Committee Admins across `Water`, `Streetlight`, `Cleanliness`, `Security`, and `Other` with `Received`, `In Progress`, and `Resolved` statuses, locked committee replies, and `suggestions:updated` Socket.IO sync.

---

## 5. Feature Ownership (Vertical Slices)
- **Plots, Receipts, Useful Numbers, Suggestions, Auth, Real-Time, Alerts, Localization & Theme Infrastructure (Priyansh):**
  - `backend/models/Plot.js`, `backend/routes/plots.js`, `app/(tabs)/index.tsx`
  - `backend/models/Receipt.js`, `backend/routes/receipts.js`, `app/(tabs)/receipts.tsx`, `services/pdfReceipt.ts`
  - `backend/models/UsefulNumber.js`, `backend/routes/usefulNumbers.js`, `app/(tabs)/contacts.tsx`
  - `backend/models/Suggestion.js`, `backend/routes/suggestions.js`, `app/(tabs)/suggestions.tsx`
  - `backend/routes/auth.js`, `backend/middleware/adminAuth.js`, `backend/middleware/authMiddleware.js`, `backend/middleware/residentAuth.js`, `backend/utils/plotHelper.js`
  - `theme.ts`, `config/api.ts`, `utils/formatPhone.ts`, `context/AuthContext.tsx`, `context/ThemeContext.tsx`, `context/AlertContext.tsx`, `context/LanguageContext.tsx`, `components/AppInput.tsx`, `components/CustomAlertModal.tsx`, `components/PlotLoginModal.tsx`, `components/ThemeSwitch.tsx`, `components/ThemedText.tsx`, `components/ThemedView.tsx`
- **Meetings, Event Invites, Polls/Contacts Polish & UI Typography (Dhruval):**
  - `backend/models/Event.js`, `backend/routes/events.js`, `app/(tabs)/events.tsx`, `services/reminders.ts`
  - `app/(tabs)/polls.tsx` (`AnimatedProgressBar`, `residentSignInRow`), `app/(tabs)/contacts.tsx` (role-filter chips, validation & copy fixes), `services/pdfReceipt.ts` (`onAlert` / `notify` helper)
  - `theme.ts` (`typography` token scale), unified pill CTA styling & tab/header animations
- **Shared Files (Coordinate before editing):**
  - `app/_layout.tsx`, `app/(tabs)/_layout.tsx`, `backend/server.js`, `app.json`, `eas.json`, `tsconfig.json`, `ROADMAP.md`, `CONTEXT.md`

---

## 6. Design System, Typography & Coding Conventions
- **Shared Tokens (`theme.ts`):**
  - `lightColors` and `darkColors` (`background: "#0b1120"`, `card: "#162032"`, `primary: "#60a5fa"`, `primaryLight: "#172554"`, `accent: "#3b82f6"`, `success: "#34d399"`, `successLight: "#052e16"`, `warning: "#fbbf24"`, `warningLight: "#451a03"`, `danger: "#f87171"`, `dangerLight: "#450a0a"`, `text: "#f8fafc"`, `textSecondary: "#cbd5e1"`, `muted: "#94a3b8"`, `border: "#293548"`, `inputBg: "#0f172a"`).
  - Combine `colors`, `typography`, `spacing`, and `radius` inside `createStyles(colors: ThemeColors)` via `useMemo(() => createStyles(colors), [colors])`.
- **Shared UI Patterns:**
  - **Filter Pills:** Shared `filterContainer`, `filterScroll`, `filterPill`, `filterPillActive`, `filterPillText`, `filterPillTextActive` pattern across `polls.tsx` and `contacts.tsx`.
  - **Modal Structure:** Centered card (`maxWidth: 430`, `maxHeight: "88%"`, `radius.lg`) inside `KeyboardAvoidingView` (`padding` on iOS, `height` on Android) with header icon/title/subtitle/close button, scrollable body, and two-button footer (`Cancel` + primary action).
  - **Validation Feedback:** Inline field validation errors (`formErrorBox` / `inlineErrorRow`) with `alert-circle-outline` icon and red border highlight; clear errors on change; auto-focus first invalid field on submit. Never call `showAlert` inside an open `<Modal>`.
- **Theme, Alerts, Localization & TypeScript Rules (RN `0.88.1`):**
  - Use `colors.*` tokens for all surfaces, borders, text, and semantic states, `<AppInput>` instead of raw `<TextInput>`, `useAlert().showAlert()` instead of native `Alert.alert`, and `useLanguage().t()` / `isGujarati` for all UI copy and locale formatting (`gu-IN` vs `en-IN`).
  - Never call React hooks (like `useAlert`) inside plain utility/service files (`services/*.ts`); pass callbacks as parameters instead.
  - Avoid spreading `StyleSheet.absoluteFillObject` inside `StyleSheet.create` or inline Reanimated style arrays—specify `position: "absolute"`, `top: 0`, `right: 0`, `bottom: 0`, `left: 0` explicitly.
  - Return array expressions `[pressed && styles.pressed]` instead of bare `pressed && styles.pressed` in `Pressable` `style` callbacks.
- **API & Auth Resiliency:**
  - Always attach `Authorization: Bearer ${residentToken}` to every `/api/*` call (including admin mutations alongside `x-admin-pin`), and pass `auth: { token: residentToken }` when opening Socket.IO connections.
  - Parse responses safely (`res.text()` + `JSON.parse` inside `try/catch`) to surface clear messages during Render cold starts or `404` routes.
- **Layout & Keyboard Quirks:** Never nest `FlatList` inside `ScrollView`; wrap screens with inline reply inputs in `KeyboardAvoidingView`; skip custom Android notification channels in Expo Go (`Constants.appOwnership === "expo"`).
- **Terminology:** Use **Krishna Parivaar** for the community name and keep `"Plot"` terminology in resident-facing labels until the society committee approves switching to `"House"`.

---

## 7. Completed & Upcoming Roadmap
- **Completed (V2, V2.1, V2.2, V2.3 & V2.4):** Light/dark mode theming + refined dark palette (`#0b1120` / `#162032`) + spring-animated sliding `ThemeSwitch`, DC Krishna & **Krishna Parivaar** branding, 6-digit setup codes with automated WhatsApp handoff + resident reset requests, live plot/owner search dropdown in `PlotLoginModal`, Krishna Parivaar plot validation (`B1–B137` + 9 A-wing allowlist), `XXXXX XXXXX` phone formatting (`formatPhone.ts`), Useful Numbers directory (`contacts.tsx`) with dynamic role-filter chips & 3-digit helpline validation, role-scoped Plot Directory privacy, Meetings & Invites with RSVPs and fixed reminders (`services/reminders.ts`), server-scoped Maintenance Receipts + collector tracking + admin deletion + 1-tap `Downloads/` PDF saving + optional `onAlert` callback (`pdfReceipt.ts`), Society Polls with `AnimatedProgressBar`, `residentSignInRow`, atomic one-vote-per-plot, and Socket.IO sync, Private Suggestion Box, Custom Themed Alert Boxes (`AlertContext` + `CustomAlertModal`), English & ગુજરાતી bilingual support (`LanguageContext`), strict "no login, no entry" API & Socket.IO auth gatekeeper with persistent custom 2-part HMAC tokens and Bearer headers across all 6 screens, OTA update checks (`npx eas-cli update --branch preview`), and `Ctrl+N` dual-server dev task.
- **Upcoming (Tracked in `ROADMAP.md`):**
  1. Wire `showAlert` into all `downloadReceiptPdf` / `generateAndShareReceipt` callers in `receipts.tsx`.
  2. Multi-Plot Owner Linking & 1-Vote-Per-Owner Polls, Admin Poll Voter Breakdown, Polls Winner/Leading badge, and Contacts copy-number action.
  3. Suggestions Gujarati localization + character counter, skeleton loaders, haptics, toast banner, and empty-state Reset Filters button.
```

---

