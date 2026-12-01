# DC-Krishna Residency — Project Context

## 1. Overview & Goal
A mobile-first residential society management app built with the MERN stack + Expo (TypeScript) exclusively for the **Krishna wing** (`A` and `B` series plots), designed with simple, elder-friendly resident flows.
- **Completed Features:**
  1. **Plots Directory:** Track Krishna wing plot/house numbers, resident/owner/tenant details, occupancy status, vehicles, and one-tap Call/WhatsApp actions, with Committee Admin Add, Edit, and Delete controls.
  2. **Two-Tier Authentication (Krishna Plot Login + Committee Admin PIN):**
    - **Resident Plot Login (`PlotLoginModal` + `AuthContext`):** Only registered Krishna wing plots (`A1–A50`, `B1–B130`) can claim an account (verified via the last 4 digits of the registered owner/tenant mobile number) and log in using their Plot No and personal password. Sessions persist automatically via `AsyncStorage`.
    - **Committee Admin PIN:** Committee members unlock administrative write actions (`+ Add Plot`, plot Edit/Delete, `+ Create Event`, `+ New Receipt`, Admin-only collection totals, `+ Create Poll`, poll close/delete, complaint status/reply management, password resets) via a shared Committee PIN.
  3. **Meetings & Event Invites (Authenticated One-Tap RSVPs):** Publish society meetings/events with native calendar & time selection, toggle one-tap plot-level RSVPs tied directly to the signed-in plot, and schedule local phone reminders.
  4. **Maintenance & Donation Receipts (Ledger Filters, Download & Share):** Committee Admins issue digital receipts via a centered **`+ New Receipt`** modal (preset purpose dropdown or custom purpose text, 2×2 payment mode selector for `UPI`, `Cash`, `Cheque`, `Bank Transfer`, optional transaction reference, and direct **`Save`** action) and view an Admin-only **Total Recorded** collection summary strip. Residents and admins can search by plot, payer, receipt number, or purpose, filter via quick pills (`All Receipts`, `My Plot (<plotNo>)`, `UPI`, `Cash / Cheque / Bank`), pull to refresh, and generate formatted HTML-to-PDF receipts (`RCP-YYYY-NNN`) with letterhead styling and `PAID` badge via **`Download PDF`** or **`Share`**.
  5. **Community Polls (Real-Time Live Sync & Atomic One Vote Per Plot):** Committee Admins create, close/reopen, and delete society polls; signed-in Krishna wing plots cast or switch one vote per plot (via atomic MongoDB updates to prevent concurrent version conflicts) with instant real-time Socket.IO vote updates, percentages, and visual progress bars.
  6. **Private Complaint Box (Server-Enforced Privacy & Locked Replies):** Signed-in residents submit categorized issues (*Water*, *Streetlight*, *Cleanliness*, *Security*, *Other*) visible **only** to their own plot and Committee Admins. Complaints cannot be deleted; admins update status (`Received` → `In Progress` → `Resolved`) and save official committee replies that lock behind an explicit **Edit Reply** button, synced in real time via Socket.IO.
  7. **Light & Dark Mode (`ThemeContext`) & Auto OTA Updates:** Persistent Light/Dark theme toggle (`sunny` / `moon` pill) in the top header across all tabs, inputs, and modals, plus automatic EAS OTA update checks (`expo-updates`) on app launch and foreground resume.
- **Upcoming Roadmap:** Tracked in `ROADMAP.md` (V2.1: **Receipt Download Privacy**, plus **Admin Plot Password Reset UI**; pending committee approval to rename *"Plot"* → *"House"* across screens).

---

## 2. Tech Stack & Services
- **Frontend:** React Native, Expo SDK 58 (`expo-router`), TypeScript (`moduleResolution: "bundler"`)
  - **Key Packages:** `@react-native-async-storage/async-storage`, `socket.io-client`, `expo-print`, `expo-sharing`, `expo-file-system`, `expo-notifications`, `expo-updates`, `expo-status-bar`, `expo-constants`, `@expo/vector-icons`, `@react-native-community/datetimepicker`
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
├── ROADMAP.md                  # Future V2.1/V3 feature plan (Receipt download privacy, Committee items)
├── backend/
│   ├── server.js               # HTTP + Socket.IO + Express entry point & route mounting
│   ├── middleware/
│   │   ├── adminAuth.js        # Validates x-admin-pin header against process.env.ADMIN_PIN
│   │   └── residentAuth.js     # Verifies Authorization: Bearer <token> & attaches req.resident.plotNo
│   ├── models/
│   │   ├── Plot.js             # Plot schema (nested owner/tenant, plotStatus, vehicles[], passwordHash)
│   │   ├── Event.js            # Meeting/event & RSVP schema
│   │   ├── Receipt.js          # Maintenance/donation receipt schema
│   │   ├── Poll.js             # Community poll schema (options array with per-plot votes tracking)
│   │   └── Complaint.js        # Private complaint schema (plotNo, category, message, status, adminReply)
│   ├── routes/
│   │   ├── auth.js             # /verify-pin, /check-plot, /setup-password, /login, /reset-plot-password
│   │   ├── plots.js            # GET /api/plots (open), POST/PUT/DELETE (requireAdmin)
│   │   ├── events.js           # GET /api/events (open), PATCH /:id/rsvp (requireResident), POST (requireAdmin)
│   │   ├── receipts.js         # GET /api/receipts (open), POST (requireAdmin)
│   │   ├── polls.js            # GET /api/polls, atomic POST /:id/vote (resident), POST/PATCH/DELETE (admin) + Socket.IO
│   │   └── complaints.js       # Scoped GET /api/complaints, POST (resident), PATCH (admin) + Socket.IO (no delete)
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
        │   ├── _layout.tsx     # ThemeProvider & AuthProvider, auto OTA check, StatusBar, 5 bottom tabs, header pills
        │   ├── index.tsx       # Plots screen (filter pills, Call/WhatsApp, Admin Add/Edit/Delete modal)
        │   ├── events.tsx      # Meetings & Invites screen (one-tap authenticated RSVP, native picker)
        │   ├── receipts.tsx    # Receipts ledger (Admin-only total strip, search, My Plot/mode filters, Admin modal, PDF Download & Share)
        │   ├── polls.tsx       # Community Polls screen (Socket.IO live sync, atomic voting, admin close/delete)
        │   └── complaints.tsx  # Private Complaint Box (category chips, keyboard-safe, locked admin replies)
        ├── components/
        │   ├── AppInput.tsx    # Theme-aware TextInput wrapper (legible text & placeholders in Light & Dark modes)
        │   └── PlotLoginModal.tsx # 2-step Krishna plot login / claim modal with visual progress bar
        ├── context/
        │   ├── AuthContext.tsx # Global admin PIN & persistent AsyncStorage resident session state
        │   └── ThemeContext.tsx # Global isDark state, persistent AsyncStorage preference, dynamic colors & sharedStyles
        └── services/
            ├── pdfReceipt.ts   # Base64 HTML-to-PDF letterhead generation, Android SAF Download & Share sheet
            └── reminders.ts    # Local scheduled notifications with Expo Go safe fallback