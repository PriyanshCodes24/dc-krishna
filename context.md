```markdown
# DC Krishna — Project Context

## 1. Project Identity & Purpose
- **App Name:** DC Krishna (`com.dckrishna.societyapp`, slug: `dc-krishna`)
- **Community:** Krishna Parivaar, Dharti City (Gujarat, India)
- **Audience & Roles:** Mobile-first residential society management app built with the MERN stack + Expo (TypeScript) exclusively for the **Krishna wing** (`A1–A50`, `B1–B130`), designed to be clear and accessible for residents (including older residents) alongside efficient workflows for Committee Admins.
  - **Residents:** Sign in with their Plot No (`PlotLoginModal`, verified via last 4 digits of registered mobile + personal password) to view plot-scoped receipts, vote or switch votes on open polls, RSVP to meetings/events, set reminders, browse useful society/helpline numbers with 1-tap Call/WhatsApp, and submit/track private suggestions.
  - **Committee Admins:** Unlock management capabilities with the Committee Admin PIN (`x-admin-pin`) to add/edit/delete plots, view private owner/tenant phone numbers, publish invites, issue and delete receipts with collector attribution, view ledger totals, create/close/delete polls, manage useful numbers, manage suggestions, and reset plot passwords.

---

## 2. System Architecture & Tech Stack
- **Frontend:** React Native `0.88.1`, Expo SDK 58 (`expo-router`), TypeScript (`moduleResolution: "bundler"`), `react-native-reanimated`, `@expo/vector-icons` (`Ionicons`), `@react-native-community/datetimepicker`, `@react-native-async-storage/async-storage`, `socket.io-client`, `expo-print`, `expo-sharing`, `expo-file-system`, `react-native-blob-util`, `expo-notifications`, `expo-updates`, `expo-status-bar`, `expo-constants`, and `react-native-safe-area-context`.
- **Backend:** Node.js (`http` server wrapper), Express.js, Mongoose, and `socket.io` (uses built-in Node `crypto` for `scrypt` password hashing and HMAC session tokens, plus `jsonwebtoken` for resident auth).
- **Database:** MongoDB Atlas
- **Hosting & Builds:**
  - **Live Backend API & Socket.IO Server:** `https://dc-krishna.onrender.com` (REST base imported from `../config/api` as `API_BASE_URL` = `https://dc-krishna.onrender.com/api`; Socket.IO URL derived via `API_BASE_URL.replace(/\/api\/?$/, "")`; Render free tier cold start takes ~30–50s after 15m idle).
  - **Expo Account / EAS Project:** `@dc-krishna/dc-krishna` (Project ID: `b03f2a7b-9be0-4999-ad5b-a4d0bbf7f37a`; team members like `dhruval77` must be added to `@dc-krishna` on `expo.dev` or log in via `@dc-krishna` to publish OTA updates).
  - **OTA Update Channel:** `preview`

---

## 3. Repository & Directory Map
```text
DC-Krishna/
├── CONTEXT.md
├── ROADMAP.md                  # Completed V2/V2.1/V2.2 milestones & V3 launch plan
├── backend/
│   ├── server.js               # HTTP + Socket.IO + Express entry point & route mounting
│   ├── middleware/
│   │   ├── adminAuth.js        # Validates x-admin-pin header against process.env.ADMIN_PIN
│   │   └── residentAuth.js     # Verifies Authorization: Bearer <token> & attaches req.resident.plotNo
│   ├── models/
│   │   ├── Plot.js             # Plot schema (nested owner/tenant, plotStatus, vehicles[], passwordHash)
│   │   ├── Event.js            # Meeting/event & RSVP schema
│   │   ├── Receipt.js          # Maintenance/donation receipt schema (plot normalization, min amount, collector, index)
│   │   ├── Poll.js             # Community poll schema (options array with per-plot votes tracking)
│   │   ├── UsefulNumber.js     # Useful numbers schema (role, name, phone)
│   │   └── Suggestion.js       # Private suggestion schema (plotNo, category, message, status, adminReply)
│   ├── routes/
│   │   ├── auth.js             # /verify-pin, /check-plot, /setup-password, /login, /reset-plot-password
│   │   ├── plots.js            # GET /api/plots (role-scoped privacy), POST/PUT/DELETE (requireAdmin)
│   │   ├── events.js           # GET /api/events (open), PATCH /:id/rsvp (requireResident), POST (requireAdmin)
│   │   ├── receipts.js         # GET /api/receipts (role-scoped), POST (requireAdmin + generatedBy), DELETE /:id + Socket.IO
│   │   ├── polls.js            # GET /api/polls, atomic POST /:id/vote (resident), POST/PATCH/DELETE (admin) + Socket.IO
│   │   ├── usefulNumbers.js    # GET /api/useful-numbers, POST/PUT/DELETE (requireAdmin)
│   │   └── suggestions.js      # Scoped GET /api/suggestions, POST (resident), PATCH (admin) + Socket.IO (no delete)
│   └── utils/
│       └── plotHelper.js       # normalizePlotNo() ("b-075" -> "B75") & isValidKrishnaFormat() (A/B series)
└── society-app/
    ├── .env                    # Local env: EXPO_PUBLIC_API_URL=[https://dc-krishna.onrender.com/api](https://dc-krishna.onrender.com/api)
    ├── app.json                # Expo config ("DC Krishna", #0c1b33 splash/icon, plugins, projectId)
    ├── eas.json                # EAS Build (preview -> APK) & OTA channels
    ├── tsconfig.json           # Uses "moduleResolution": "bundler" for RN 0.88 types
    ├── assets/images/icon.png  # 1024x1024 DC Krishna app icon & splash logo
    └── app/
        ├── (tabs)/
        │   ├── _layout.tsx       # Root Tabs, ThemeSwitch header toggle, plot login/PIN pills, PIN modal, cross-fade veil, OTA
        │   ├── index.tsx         # Plot Directory (search, occupancy filters, call/WhatsApp, friendly status labels, CRUD)
        │   ├── events.tsx        # Meetings & Invites (filters, calendar badges, RSVP, reminders, publish modal)
        │   ├── receipts.tsx      # Maintenance Receipts (PDF download/share, plot/admin views, totals, create & delete)
        │   ├── polls.tsx         # Society Polls (1 vote/plot, live progress bars, Socket.IO sync, admin controls)
        │   ├── contacts.tsx      # Useful Numbers Directory (search, 1-tap Call/WhatsApp, role dropdown + admin CRUD)
        │   └── suggestions.tsx   # Private Suggestion Box (status & locked committee replies)
        ├── components/
        │   ├── AppInput.tsx          # Theme-aware TextInput wrapper (legible text & placeholders in Light & Dark modes)
        │   ├── PlotLoginModal.tsx    # Theme-aware 2-step Krishna plot login / claim modal + themed notice popup
        │   ├── ThemeSwitch.tsx       # Spring-animated Sun/Moon pill switch with press detent, glow halo & icon rotation
        │   ├── ThemedText.tsx        # ThemeContext-backed text helper with RN 0.88 string fontWeights & ThemeColors
        │   └── ThemedView.tsx        # ThemeContext-backed view helper with lightColor/darkColor overrides & ThemeColors
        ├── context/
        │   ├── AuthContext.tsx       # Resident token/plot session + Committee Admin PIN unlock/lock state
        │   └── ThemeContext.tsx      # Light/Dark theme state, persistent AsyncStorage preference, ThemeColors, sharedStyles
        ├── services/
        │   ├── pdfReceipt.ts         # Receipt HTML-to-PDF letterhead, 1-tap Android MediaStore Downloads save & Share
        │   └── reminders.ts          # Local scheduled notifications with Expo Go safe fallback
        ├── config/
        │   └── api.ts                # Exports API_BASE_URL (with Render fallback for EAS OTA builds)
        └── theme.ts                  # lightColors, darkColors, ThemeColors, spacing, radius, typography, createSharedStyles

```

---

## 4. Screen-by-Screen Functional Summary

### Root Layout & Navigation (`app/(tabs)/_layout.tsx`)

* **Tabs:** `Plots` (`index`), `Invites` (`events`), `Receipts` (`receipts`), `Polls` (`polls`), `Suggestions` (`suggestions`), and `Contacts` (`contacts`).
* **Header Actions:**
* Animated sliding `ThemeSwitch` component (`54×28` pill with spring press detent, spring-interpolated thumb glide, ambient transition glow halo, and rotating Sun/Moon cross-fade).
* Resident login pill showing active `residentPlotNo` when signed in or `Login` otherwise; opens `PlotLoginModal`.
* Admin PIN pill showing `Admin` (unlocked) or `PIN` (locked); opening when locked displays the Committee Admin PIN modal (`4–6` digit PIN checked via `unlockAdmin`).


* **Theme Transition & OTA Updates:** Updates theme colors smoothly without forcing a full `<Tabs>` tree remount (no `key={isDark ? ...}` reset), paired with a subtle cross-fade overlay (`themeWashStyle`) on `isDark` changes and animated `StatusBar`. In non-dev builds when `Updates.isEnabled` is true, checks `Updates.checkForUpdateAsync()` on mount and on `AppState` becoming `"active"`, offering an `Update Now` reload prompt when an update is downloaded.

### Plot Directory (`app/(tabs)/index.tsx`)

* **Sorting:** Natural alphanumeric sorting via `parsePlotOrder` (splits leading letters and trailing numbers, e.g., `B2` before `B10`).
* **Search & Filters:** Searches `plotNo`, `owner.name`, `tenant.name`, and permitted `owner.phone` values; filters by `All Plots`, `Occupied`, or `Open Plots`.
* **Contact & Privacy:** Displays `Call` (`tel:`) and `WhatsApp` (`https://wa.me/91...`) actions for permitted contacts; backend (`plots.js`) and UI restrict private owner details and `Open Plot` contact details to Committee Admins (`x-admin-pin`).
* **Statuses & Admin CRUD:** Backend stores canonical enums (`Occupied - Owner`, `Occupied - Tenant`, `Vacant House`, `Open Plot`) while UI cards and the Register/Edit Plot modal display clear resident-friendly labels (`Self Occupied`, `On Rent`, `Empty House`, `Open Plot`) via `STATUS_LABELS` and `PLOT_STATUS_OPTIONS`. Supports add/edit (`POST` / `PUT`) and delete (`DELETE`) modals; `On Rent` requires tenant name and 10-digit mobile number.

### Meetings & Invites (`app/(tabs)/events.tsx`)

* **Feed & Filters:** Sorted newest-first by `eventDate`; filterable by `All`, `Upcoming`, `Meetings`, and `Events`.
* **Resident Actions:** Toggle plot RSVP (`PATCH /events/:id/rsvp`) showing attending plot chips (highlighting the signed-in plot) and schedule reminders via `scheduleEventReminder`.
* **Admin Publish:** Modal (`POST /events`) supporting `Meeting` or `Event`, title, agenda/description, venue, and native date/time pickers (`@react-native-community/datetimepicker`).

### Maintenance Receipts (`app/(tabs)/receipts.tsx`)

* **Access & Server-Side Privacy:** Accessible when signed in as a resident with `residentPlotNo` or unlocked as Committee Admin; otherwise prompts sign-in via `PlotLoginModal`. `GET /api/receipts` enforces server-side filtering (supporting multi-plot JWT claims and `x-plot-no`) so residents receive only their own plot's receipts while Committee Admins receive the full society ledger.
* **Resident vs. Admin View:** Residents see receipts matching their `residentPlotNo`. Admins see all receipts, a financial summary strip (`Total Recorded` or filtered plot total + receipt count), search input, and `All Receipts` / `My Plot` filter pills.
* **PDF, Creation & Deletion:** Supports 1-tap direct Android `Downloads/` PDF saving (`downloadReceiptPdf` via `react-native-blob-util` + `MediaStore`, with `StorageAccessFramework` fallback in Expo Go) and sharing (`generateAndShareReceipt`). Admins issue receipts (`POST /receipts`) with preset or custom purposes, amount (`min: 1`), payment mode (`Cash`, `UPI`, `Cheque`, `Bank Transfer`), required collector (`generatedBy`), and optional transaction/cheque reference, and can delete erroneous receipts (`DELETE /api/receipts/:id`) with a confirmation dialog and `receipts:updated` Socket.IO event broadcast.

### Society Polls (`app/(tabs)/polls.tsx`)

* **Voting Model:** Atomic one vote per plot (`POST /polls/:id/vote` with Bearer token using `$pull` + `$addToSet` to avoid Mongoose `VersionError`); allows switching votes on open polls, computing percentage and plot vote counts live.
* **Filters & Real-Time Sync:** Filter by `All Polls`, `Open`, `Closed`, or `My Votes`. Listens to `polls:updated` over Socket.IO (`created`, `updated`, `deleted`) with a `15s` fallback poll refresh.
* **Admin Controls:** Create polls (`POST /polls`) with `2–5` options (including `Yes / No` and `Agree / Disagree` quick presets), toggle open/closed (`PATCH /polls/:id/toggle-close`), and delete polls (`DELETE /polls/:id`).

### Useful Numbers Directory (`app/(tabs)/contacts.tsx`)

* **Streamlined Directory & Search:** Publicly readable society & helpline directory (`/api/useful-numbers`) with instant search across service/role, person/helpline name, and phone number (category filter pills and notes fields intentionally omitted to keep cards clean and scannable).
* **1-Tap Actions:** Displays `Call <phone>` (`tel:`) on all entries and `WhatsApp` (`https://wa.me/...`, auto-prefixing `91` for 10-digit Indian mobile numbers) when the number has 10+ digits.
* **Admin CRUD & Role Dropdown:** Committee Admins (`x-admin-pin`) can add, edit, and delete entries using a preset `Service / Role` dropdown (`Plumber`, `Electrician`, `Mistri / Mason`, `Carpenter`, `Painter`, `Cable / Internet`, `Water Supply / Borewell`, `Security Gate`, `Sweeper / Housekeeping`, `Police / Emergency`, plus `Other (Custom)...` with inline custom input).

### Private Suggestion Box (`app/(tabs)/suggestions.tsx`)

* **Privacy & Categories:** Scoped on backend and frontend to the submitting plot and Committee Admins across `Water`, `Streetlight`, `Cleanliness`, `Security`, and `Other`.
* **Status & Replies:** Statuses (`Received`, `In Progress`, `Resolved`) filterable via status pills, with admin search across plot, category, and message. Admins can update status and save/edit/cancel an official committee reply (locked once saved until `Edit Reply` is tapped).
* **Real-Time Sync:** Listens to `suggestions:updated` over Socket.IO (filtered to admin or matching `residentPlotNo`) with a `20s` fallback refresh.

---

## 5. Feature Ownership (Vertical Slices)

* **Plots, Receipts, Polls, Useful Numbers, Suggestions, Auth, Real-Time & Theme Infrastructure (Priyansh):**
* `backend/models/Plot.js`, `backend/routes/plots.js`, `app/(tabs)/index.tsx`
* `backend/models/Receipt.js`, `backend/routes/receipts.js`, `app/(tabs)/receipts.tsx`, `services/pdfReceipt.ts`
* `backend/models/Poll.js`, `backend/routes/polls.js`, `app/(tabs)/polls.tsx`
* `backend/models/UsefulNumber.js`, `backend/routes/usefulNumbers.js`, `app/(tabs)/contacts.tsx`
* `backend/models/Suggestion.js`, `backend/routes/suggestions.js`, `app/(tabs)/suggestions.tsx`
* `backend/routes/auth.js`, `backend/middleware/adminAuth.js`, `backend/middleware/residentAuth.js`, `backend/utils/plotHelper.js`
* `theme.ts`, `config/api.ts`, `context/AuthContext.tsx`, `context/ThemeContext.tsx`, `components/AppInput.tsx`, `components/PlotLoginModal.tsx`, `components/ThemeSwitch.tsx`, `components/ThemedText.tsx`, `components/ThemedView.tsx`


* **Meetings, Event Invites & UI Typography Polish (Dhruval):**
* `backend/models/Event.js`, `backend/routes/events.js`, `app/(tabs)/events.tsx`, `services/reminders.ts`
* `theme.ts` (`typography` token scale), unified pill CTA styling & tab/header animations


* **Shared Files (Coordinate before editing):**
* `app/(tabs)/_layout.tsx`, `backend/server.js`, `app.json`, `eas.json`, `tsconfig.json`, `ROADMAP.md`, `CONTEXT.md`



---

## 6. Design System, Typography & Coding Conventions

* **Shared Tokens (`theme.ts`):**
* `lightColors` and `darkColors` (`background: "#0b1120"`, `card: "#162032"`, `primary: "#60a5fa"`, `primaryLight: "#172554"`, `accent: "#3b82f6"`, `success: "#34d399"`, `successLight: "#052e16"`, `warning: "#fbbf24"`, `warningLight: "#451a03"`, `danger: "#f87171"`, `dangerLight: "#450a0a"`, `text: "#f8fafc"`, `textSecondary: "#cbd5e1"`, `muted: "#94a3b8"`, `border: "#293548"`, `inputBg: "#0f172a"`).
* `typography` exports `screenTitle` (`22px / 800`, `-0.35` letter-spacing, `28` line-height), `screenSubtitle` (`12.5px / 500`, `17` line-height), `modalTitle` (`17px / 700`, `-0.2` letter-spacing), `modalSubtitle` (`12px / 500`), `sectionHeading` (`11px / 800`, `0.7` letter-spacing, uppercase), `cardTitle` (`16.5px / 700`, `-0.15` letter-spacing, `22` line-height), `body` (`14px / 400`, `21` line-height), `label` (`12.5px / 600`, `17` line-height), `badge` (`11.5px / 700`, `0.2` letter-spacing), and `button` (`13.5px / 700`, `0.15` letter-spacing) with `as const` literals.
* Combine with `spacing` and `radius` inside `createStyles(colors: ThemeColors)` via `useMemo(() => createStyles(colors), [colors])`.


* **Theme & TypeScript Rules (RN `0.88.1`):**
* Use `colors.*` tokens for all surfaces, borders, text, and semantic states. Use alpha tints (`${tint}1F`) for dynamic category icon containers so dark mode stays legible.
* Use `<AppInput>` instead of raw `<TextInput>` for Android placeholder/text legibility.
* Avoid spreading `StyleSheet.absoluteFillObject` inside `StyleSheet.create` or inline Reanimated style arrays—specify `position: "absolute"`, `top: 0`, `right: 0`, `bottom: 0`, `left: 0` explicitly.
* Return array expressions `[pressed && styles.pressed]` instead of bare `pressed && styles.pressed` in `Pressable` `style` callbacks.
* Keep `society-app/` free of leftover Expo starter template files referencing `@/constants/theme` or `@/hooks/use-theme`.


* **API & Backend Resiliency:** Parse responses safely (`parseJsonSafe` or `res.text()` + `JSON.parse` inside `try/catch`) to surface clear messages during Render cold starts or `404` routes.
* **Layout & Keyboard Quirks:** Never nest `FlatList` inside `ScrollView`; wrap screens with inline reply inputs in `KeyboardAvoidingView`; skip custom Android notification channels in Expo Go (`Constants.appOwnership === "expo"`).
* **Terminology:** Keep `"Plot"` terminology in resident-facing labels until the society committee approves switching to `"House"`.

---

## 7. Completed & Upcoming Roadmap

* **Completed (V2, V2.1 & V2.2 Partial):** Light/dark mode theming + refined dark palette (`#0b1120` / `#162032`) & cross-fade transition veil + spring-animated sliding `ThemeSwitch` (Sun/Moon with halo & detent) + refactored `ThemedText`/`ThemedView` + starter template cleanup + dark `PlotLoginModal` & notice modal, DC Krishna branding/icon, animated tab icons/PIN modal, role-scoped Plot Directory privacy + natural plot sorting + simplified occupancy labels (`Self Occupied`, `On Rent`, `Empty House`, `Open Plot`), Meetings & Invites with RSVPs and reminders, server-scoped Maintenance Receipts + collector tracking (`generatedBy`) + admin receipt deletion (`DELETE /api/receipts/:id`) + 1-tap `Downloads/` PDF saving, Society Polls with atomic one-vote-per-plot and Socket.IO sync, Useful Numbers Directory (`contacts.tsx`) with 1-tap Call/WhatsApp and preset `Service / Role` dropdown CRUD, Private Suggestion Box, OTA update checks, and unified `typography` + pill CTA styling across screens.
* **Upcoming (Tracked in `ROADMAP.md`):**
1. **Multi-Plot Owner Linking & 1-Vote-Per-Owner Polls:** Link plots sharing the same mobile number with a header switcher pill (`A12 ▾`) and deduplicate poll votes by verified mobile number.
2. **Admin Poll Voter Breakdown:** Expandable admin voter list on poll cards showing which plots selected each option.
3. **Admin Plot Password Reset UI:** 1-tap Reset Password action for Committee Admins on claimed plot cards.



```

```