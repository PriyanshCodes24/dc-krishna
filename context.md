# DC-Krishna Residency — Project Context

## 1. Overview & Goal
A mobile-first residential society management app built with the MERN stack + Expo (TypeScript) exclusively for the **Krishna wing** (`A` and `B` series plots), designed with simple, elder-friendly resident flows.
- **Completed Features:**
  1. **Plots Directory:** Track Krishna wing plot/house numbers, resident/owner details, occupancy status, vehicles, and contact info.
  2. **Two-Tier Authentication (Krishna Plot Login + Committee Admin PIN):**
     - **Resident Plot Login (`PlotLoginModal` + `AuthContext`):** Only registered Krishna wing plots (`A1–A50`, `B1–B130`) can claim an account (verified via the last 4 digits of the registered owner/tenant mobile number) and log in using their Plot No and personal password. Sessions persist automatically via `AsyncStorage`.
     - **Committee Admin PIN:** Committee members unlock administrative write actions (`+ Add Plot`, `+ Create Event`, `+ New Receipt`, `+ Create Poll`, poll close/delete, password resets) via a shared Committee PIN.
  3. **Meetings & Event Invites (Authenticated One-Tap RSVPs):** Publish society meetings/events with native calendar & time selection, toggle one-tap plot-level RSVPs tied directly to the signed-in plot, and schedule local phone reminders.
  4. **Maintenance & Donation Receipts (Download & Share):** Record payments using preset purpose dropdown options or custom purpose text, generate formatted HTML-to-PDF receipts (`RCP-YYYY-NNN`) with letterhead styling and `PAID` badge, download directly to the device (`Download PDF`), or share via WhatsApp/system share sheet.
  5. **Community Polls (One Vote Per Plot):** Committee Admins create, close/reopen, and delete society polls; signed-in Krishna wing plots cast or switch one vote per plot with live vote counts, percentages, and visual progress bars.
  6. **Light & Dark Mode (`ThemeContext`):** Persistent Light/Dark theme toggle (`sunny` / `moon` pill) in the top header available to both Residents and Committee Admins across all tabs, inputs, and modals, plus automatic OTA update checks (`expo-updates`) on app launch and foreground resume.
- **Upcoming Roadmap:** Tracked in `ROADMAP.md` (V2: **Private Complaint Box** visible only to the submitting plot and Committee Admins, plus Admin Plot Password Reset UI; pending committee approval to rename *"Plot"* → *"House"* across screens).

---

## 2. Tech Stack & Services
- **Frontend:** React Native, Expo SDK 58 (`expo-router`), TypeScript (`moduleResolution: "bundler"`)
  - **Key Packages:** `@react-native-async-storage/async-storage`, `expo-print`, `expo-sharing`, `expo-file-system`, `expo-notifications`, `expo-updates`, `expo-status-bar`, `expo-constants`, `@expo/vector-icons`, `@react-native-community/datetimepicker`
- **Backend:** Node.js, Express.js, Mongoose (uses built-in Node `crypto` for `scrypt` password hashing and HMAC session tokens—zero extra auth dependencies)
- **Database:** MongoDB Atlas
- **Hosting & Builds:**
  - **Live Backend API:** `https://dc-krishna.onrender.com/api` (Render free tier; initial request after 15m idle takes ~30–50s to wake up)
  - **Expo Account / Project:** `@dc-krishna/dc-krishna`
  - **Android Package:** `com.dckrishna.societyapp`
  - **OTA Update Channel:** `preview`

---

## 3. Repository Structure
```text
DC-Krishna/
├── CONTEXT.md
├── ROADMAP.md                  # Future V2/V3 feature plan (Complaints, Committee items)
├── backend/
│   ├── server.js               # Express entry point & route mounting (/plots, /events, /receipts, /polls, /auth)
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
│   │   └── polls.js            # GET /api/polls (open), POST /:id/vote (requireResident), POST, PATCH toggle-close & DELETE (requireAdmin)
│   └── utils/
│       └── plotHelper.js       # normalizePlotNo() ("b-075" -> "B75") & isValidKrishnaFormat() (A/B series)
└── society-app/
    ├── .env                    # Local env: EXPO_PUBLIC_API_URL=[https://dc-krishna.onrender.com/api](https://dc-krishna.onrender.com/api)
    ├── app.json                # Expo config, plugins, runtimeVersion, projectId
    ├── eas.json                # EAS Build (preview -> APK) & OTA channels
    ├── tsconfig.json           # Uses "moduleResolution": "bundler" for RN 0.88 types
    └── src/
        ├── theme.ts            # lightColors, darkColors, ThemeColors, spacing, radius, createSharedStyles
        ├── config/
        │   └── api.ts          # Exports API_BASE_URL (with Render fallback for EAS OTA builds)
        ├── app/
        │   ├── _layout.tsx     # ThemeProvider & AuthProvider, OTA update check, StatusBar, bottom tabs, theme toggle & header pills
        │   ├── index.tsx       # Plots screen (centered Add Plot modal, admin-gated, dark-mode themed)
        │   ├── events.tsx      # Meetings & Invites screen (one-tap authenticated RSVP, native picker, dark-mode themed)
        │   ├── receipts.tsx    # Receipts generation (purpose dropdown + custom text), Download PDF & Share, dark-mode themed
        │   └── polls.tsx       # Community Polls screen (admin poll builder, one-vote-per-plot bars, close/reopen/delete, dark-mode themed)
        ├── components/
        │   ├── AppInput.tsx    # Theme-aware TextInput wrapper (legible text & placeholders in Light & Dark modes)
        │   └── PlotLoginModal.tsx # 2-step Krishna plot login / claim modal with visual progress bar
        ├── context/
        │   ├── AuthContext.tsx # Global admin PIN & persistent AsyncStorage resident session state
        │   └── ThemeContext.tsx # Global isDark state, persistent AsyncStorage preference, dynamic colors & sharedStyles
        └── services/
            ├── pdfReceipt.ts   # Base64 HTML-to-PDF letterhead generation, Android SAF Download & Share sheet
            └── reminders.ts    # Local scheduled notifications with Expo Go safe fallback