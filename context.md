```markdown
# DC-Krishna Residency — Project Context

## 1. Overview & Goal
A mobile-first residential society management app built with the MERN stack + Expo (TypeScript) exclusively for the **Krishna wing** (`A` and `B` series plots), designed with simple, elder-friendly resident flows.
- **Completed Features:**
  1. **Plots Directory:** Track Krishna wing plot/house numbers, resident/owner details, occupancy status, vehicles, and contact info.
  2. **Two-Tier Authentication (Krishna Plot Login + Committee Admin PIN):**
     - **Resident Plot Login (`PlotLoginModal` + `AuthContext`):** Only registered Krishna wing plots (`A1–A50`, `B1–B130`) can claim an account (verified via the last 4 digits of the registered owner/tenant mobile number) and log in using their Plot No and personal password. Sessions persist automatically via `AsyncStorage`.
     - **Committee Admin PIN:** Committee members unlock administrative write actions (`+ Add Plot`, `+ Create Event`, `+ New Receipt`, `+ Create Poll`, poll closing/deletion, password resets) via a shared Committee PIN.
  3. **Meetings & Event Invites (Authenticated One-Tap RSVPs):** Publish society meetings/events with native calendar & time selection, toggle one-tap plot-level RSVPs tied directly to the signed-in plot, and schedule local phone reminders.
  4. **Maintenance & Donation Receipts (Download & Share):** Record payments using preset purpose dropdown options or custom purpose text, generate formatted HTML-to-PDF receipts (`RCP-YYYY-NNN`) with letterhead styling and `PAID` badge, download directly to the device (`Download PDF`), or share via WhatsApp/system share sheet.
  5. **Community Polls (Real-Time Live Sync & One Vote Per Plot):** Committee Admins create, close/reopen, and delete society polls; signed-in Krishna wing plots cast or switch one vote per plot with instant real-time vote updates across open devices via Socket.IO, visual progress bars, and pull-to-refresh.
  6. **Automatic EAS OTA Update Prompting:** Standalone Android APKs automatically check for new EAS OTA bundles on launch and when returning to the foreground, prompting residents with a one-tap **Update Now** reload dialog.
- **Upcoming Roadmap:** Tracked in `ROADMAP.md` (V2: **Private Complaint Box** visible only to the submitting plot and Committee Admins, plus Admin Plot Password Reset UI; pending committee approval to rename *"Plot"* → *"House"* across screens).

---

## 2. Tech Stack & Services
- **Frontend:** React Native, Expo SDK 58 (`expo-router`), TypeScript (`moduleResolution: "bundler"`)
  - **Key Packages:** `@react-native-async-storage/async-storage`, `socket.io-client`, `expo-print`, `expo-sharing`, `expo-file-system`, `expo-notifications`, `expo-updates`, `expo-constants`, `@expo/vector-icons`, `@react-native-community/datetimepicker`
- **Backend:** Node.js (`http` server wrapper), Express.js, Mongoose, `socket.io` (uses built-in Node `crypto` for `scrypt` password hashing and HMAC session tokens—zero extra auth dependencies)
- **Database:** MongoDB Atlas
- **Hosting & Builds:**
  - **Live Backend API & Socket.IO Server:** `https://dc-krishna.onrender.com` (REST base: `https://dc-krishna.onrender.com/api`; Render free tier initial request after 15m idle takes ~30–50s to wake up)
  - **Expo Account / Project:** `@dc-krishna/dc-krishna`
  - **Android Package:** `com.dckrishna.societyapp`
  - **OTA Update Channel:** `preview`

---

## 3. Repository Structure
```text
DC-Krishna/
├── CONTEXT.md
├── ROADMAP.md                  # Future V2/V3 feature plan (Private Complaint Box, Committee items)
├── backend/
│   ├── server.js               # HTTP + Socket.IO + Express entry point & route mounting
│   ├── middleware/
│   │   ├── adminAuth.js        # Validates x-admin-pin header against process.env.ADMIN_PIN
│   │   └── residentAuth.js     # Verifies Authorization: Bearer <token> & attaches req.resident.plotNo
│   ├── models/
│   │   ├── Plot.js             # Plot schema (includes passwordHash + pre-save plotNo normalization)
│   │   ├── Event.js            # Meeting/event & RSVP schema
│   │   ├── Receipt.js          # Maintenance/donation receipt schema
│   │   └── Poll.js             # Community poll schema (options array with per-plot votes tracking)
│   ├── routes/
│   │   ├── auth.js             # /verify-pin, /check-plot, /setup-password, /login, /reset-plot-password
│   │   ├── plots.js            # GET /api/plots (open), POST/PUT/DELETE (requireAdmin)
│   │   ├── events.js           # GET /api/events (open), PATCH /:id/rsvp (requireResident), POST (requireAdmin)
│   │   ├── receipts.js         # GET /api/receipts (open), POST (requireAdmin)
│   │   └── polls.js            # GET /api/polls, POST /:id/vote (resident), POST/PATCH/DELETE (admin) + Socket.IO emits
│   └── utils/
│       └── plotHelper.js       # normalizePlotNo() ("b-075" -> "B75") & isValidKrishnaFormat() (A/B series)
└── society-app/
    ├── .env                    # Local env: EXPO_PUBLIC_API_URL=[https://dc-krishna.onrender.com/api](https://dc-krishna.onrender.com/api)
    ├── app.json                # Expo config, plugins, runtimeVersion, projectId
    ├── eas.json                # EAS Build (preview -> APK) & OTA channels
    ├── tsconfig.json           # Uses "moduleResolution": "bundler" for RN 0.88 types
    └── src/
        ├── theme.ts            # Centralized design tokens (colors, spacing, radius, sharedStyles)
        ├── config/
        │   └── api.ts          # Exports API_BASE_URL (with Render fallback for EAS OTA builds)
        ├── app/
        │   ├── _layout.tsx     # AuthProvider, auto OTA updater, bottom tabs, PlotLoginModal & header pills
        │   ├── index.tsx       # Plots screen (centered Add Plot modal, admin-gated)
        │   ├── events.tsx      # Meetings & Invites screen (one-tap authenticated RSVP, native picker)
        │   ├── receipts.tsx    # Receipts generation (purpose dropdown + custom text), Download PDF & Share
        │   └── polls.tsx       # Community Polls screen (Socket.IO live updates, one-vote-per-plot, admin controls)
        ├── components/
        │   ├── AppInput.tsx    # Reusable TextInput wrapper (dark text & visible placeholders on Android)
        │   └── PlotLoginModal.tsx # 2-step Krishna plot login / claim modal with visual progress bar
        ├── context/
        │   └── AuthContext.tsx # Global admin PIN & persistent AsyncStorage resident session state
        └── services/
            ├── pdfReceipt.ts   # Base64 HTML-to-PDF letterhead generation, Android SAF Download & Share sheet
            └── reminders.ts    # Local scheduled notifications with Expo Go safe fallback

```

---

## 4. Feature Ownership (Vertical Slices)

* **Plots, Receipts, Polls, Auth, Real-Time & Theme Infrastructure (Priyansh):**
* `backend/models/Plot.js`, `backend/routes/plots.js`, `society-app/src/app/index.tsx`
* `backend/models/Receipt.js`, `backend/routes/receipts.js`, `society-app/src/app/receipts.tsx`, `society-app/src/services/pdfReceipt.ts`
* `backend/models/Poll.js`, `backend/routes/polls.js`, `society-app/src/app/polls.tsx`
* `backend/routes/auth.js`, `backend/middleware/adminAuth.js`, `backend/middleware/residentAuth.js`, `backend/utils/plotHelper.js`
* `society-app/src/theme.ts`, `society-app/src/config/api.ts`, `society-app/src/context/AuthContext.tsx`, `society-app/src/components/AppInput.tsx`, `society-app/src/components/PlotLoginModal.tsx`


* **Meetings & Event Invites (Dhruval):**
* `backend/models/Event.js`, `backend/routes/events.js`, `society-app/src/app/events.tsx`, `society-app/src/services/reminders.ts`


* **Shared Files (Coordinate before editing):**
* `society-app/src/app/_layout.tsx`, `backend/server.js`, `society-app/app.json`, `society-app/eas.json`, `society-app/tsconfig.json`, `ROADMAP.md`



---

## 5. Authentication & Role Gating

* **Committee Admin Actions:**
1. Call `const { isAdmin, adminPin } = useAuth();` **inside** the screen component body.
2. Hide admin write forms/buttons behind `{isAdmin && (...)}`.
3. Include `'x-admin-pin': adminPin` in the `headers` object of admin `POST` / `PUT` / `DELETE` / `PATCH` `fetch` requests.


* **Resident Plot Actions (`AuthContext` + `requireResident`):**
1. Call `const { isResidentLoggedIn, residentPlotNo, residentToken, openLoginModal } = useAuth();` inside the screen component.
2. If `!isResidentLoggedIn`, prompt the user and call `openLoginModal()` instead of requiring manual plot typing.
3. Send `Authorization: `Bearer ${residentToken}`` in protected resident endpoints (`PATCH /api/events/:id/rsvp`, `POST /api/polls/:id/vote`, and upcoming Complaints). Backend middleware derives `req.resident.plotNo` directly from the verified token.


* **Backend Configuration:** `ADMIN_PIN` (and optional `JWT_SECRET`) must be set in both local `backend/.env` and Render's **Environment Variables** dashboard.

---

## 6. Technical Quirks & Conventions

* **Resident UX & Terminology:** Resident-facing flows (login, RSVPs, receipt downloads, polls, complaints) must use large touch targets, plain language, and zero manual plot typing once signed in. Keep `"Plot"` terminology in screens until the society committee approves switching to `"House"`.
* **Real-Time Socket.IO Sync (`server.js` & `polls.tsx`):**
* Backend wraps Express in `http.createServer(app)`, attaches `new Server(server, { cors: { origin: "*" } })`, stores `app.set("io", io)`, and calls `server.listen(PORT)` inside `mongoose.connect(...).then(...)`.
* Frontend derives `SOCKET_URL = API_BASE_URL.replace(/\/api\/?$/, "")`, connects inside `useFocusEffect`, listens for `polls:updated` events, and keeps a 15s fallback sync + `RefreshControl`.


* **Automatic OTA Update Check (`_layout.tsx`):** `RootLayout` runs `Updates.checkForUpdateAsync()` on mount and whenever `AppState` transitions to `"active"` (skipped when `__DEV__` or `!Updates.isEnabled`), downloading updates and prompting a one-tap `Updates.reloadAsync()`.
* **Safe JSON Parsing on API Calls:** Always parse responses safely (`res.text()` wrapped in `try/catch` `JSON.parse`) in new screens so Render cold starts or 404 HTML responses display a clean alert instead of crashing `res.json()`.
* **Styling & Design Tokens (`theme.ts`):** Always use `StyleSheet` with `colors`, `spacing`, `radius`, and `sharedStyles` from `src/theme.ts` (avoid Tailwind/NativeWind and avoid hardcoding hex colors in screens).
* **API URLs (`config/api.ts`):** Import `API_BASE_URL` from `src/config/api.ts` instead of reading `process.env.EXPO_PUBLIC_API_URL` directly in screens, ensuring OTA builds always resolve to `https://dc-krishna.onrender.com/api`.
* **Android Input Legibility (`AppInput.tsx`):** Always use `<AppInput>` instead of raw `<TextInput>` so placeholder text and typed input remain clearly legible on Android in both light and dark system themes.
* **Centered Modals:** Wrap popup modals in `<KeyboardAvoidingView style={styles.modalOverlay}>` → `<View style={styles.modalBox}>` → `<ScrollView>` (do not nest duplicate `modalOverlay` views).
* **Mongoose 8+ Hooks (`Plot.js`):** Synchronous `pre("save")` hooks must **not** accept or invoke `next()`; mutate `this` directly inside `function () { ... }`.
* **Native Date & Time Picker (`events.tsx`):** Uses `@react-native-community/datetimepicker` with `minimumDate={new Date()}`. Because this adds native Android code, a fresh EAS APK build (`eas build -p android --profile preview`) is required before pushing future OTA updates to standalone APKs.
* **PDF Generation & Download (`pdfReceipt.ts`):** Uses `Print.printToFileAsync({ html, base64: true })` via `expo-file-system/legacy`. `generateAndShareReceipt` writes to `FileSystem.cacheDirectory` and opens `Sharing.shareAsync`; `downloadReceiptPdf` uses Android's `StorageAccessFramework` so residents can save receipts directly to a chosen folder without extra native packages.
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


* **Build a new Android APK (needed when adding native packages like datetimepicker or editing app.json):**
```bash
cd society-app && npx eas-cli build -p android --profile preview

```



```

Save this to `CONTEXT.md`, then commit and push:

```bash
git add CONTEXT.md
git commit -m "docs: update CONTEXT.md with Socket.IO live polls and auto OTA check"
git push origin main

```