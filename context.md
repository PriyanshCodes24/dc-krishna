Here is the complete, updated **`CONTEXT.md`** for **DC-Krishna** (Krishna Vibhag, Dharti City), incorporating your full MERN + Expo stack, two-tier authentication, real-time Socket.IO syncing, light/dark theme system, shared `typography` tokens, UI/animation polish, and planned roadmap context.

```markdown
# DC-Krishna — Project Context

## 1. Project Identity & Purpose
* **App Name:** DC-Krishna
* **Community:** Krishna Vibhag, Dharti City (Gujarat, India)
* **Audience & Roles:** Designed to be clear and accessible for residents (including older residents) alongside efficient workflows for Committee Admins.
  * **Residents:** Sign in with their Plot No (`PlotLoginModal`) to view plot-scoped receipts, vote or change votes on open polls, RSVP to meetings/events, set reminders, and submit/track private suggestions.
  * **Committee Admins:** Unlock management capabilities with the Committee Admin PIN (`x-admin-pin`) to add/edit/delete plots, publish invites, issue receipts, view ledger totals, create/close/delete polls, and update status/replies on suggestions.

## 2. System Architecture & Tech Stack
* **Frontend:** React Native, Expo Router, TypeScript, `react-native-reanimated`, `@expo/vector-icons` (`Ionicons`), `@react-native-community/datetimepicker`, `socket.io-client`, `expo-updates`, and `react-native-safe-area-context`.
* **Backend:** Node.js, Express.js, MongoDB / Mongoose, and Socket.IO.
* **Base URLs:**
  * REST API base imported from `../config/api` (`API_BASE_URL`).
  * Socket.IO server URL derived dynamically from `API_BASE_URL` via `API_BASE_URL.replace(/\/api\/?$/, "")`.

## 3. Directory & File Map
```text
app/
├── (tabs)/
│   ├── _layout.tsx       # Root Tabs, header pills (theme, plot login, admin PIN), PIN modal, OTA updates
│   ├── index.tsx         # Plot Directory (search, occupancy filters, call/WhatsApp, admin CRUD modal)
│   ├── events.tsx        # Meetings & Invites (filters, calendar badges, RSVP, reminders, publish modal)
│   ├── receipts.tsx      # Maintenance Receipts (PDF download/share, plot/admin views, ledger totals, create modal)
│   ├── polls.tsx         # Society Polls (1 vote/plot, live progress bars, Socket.IO sync, admin controls)
│   └── suggestions.tsx   # Private Suggestion Box (categories, status workflow, locked/editable replies, Socket.IO)
├── components/
│   ├── AppInput.tsx      # Shared text input component
│   └── PlotLoginModal.tsx# Resident plot sign-in modal
├── context/
│   ├── AuthContext.tsx   # Resident token/plot session + Committee Admin PIN unlock/lock state
│   └── ThemeContext.tsx  # Light/Dark theme state, ThemeColors, and sharedStyles
├── services/
│   ├── pdfReceipt.ts     # Receipt PDF generation, download, and share helpers
│   └── reminders.ts      # Local reminder scheduling for meetings & events
├── config/
│   └── api.ts            # API_BASE_URL configuration
└── theme.ts              # ThemeColors, spacing, radius, and typography tokens

```

## 4. Screen-by-Screen Functional Summary

### Root Layout & Navigation (`app/(tabs)/_layout.tsx`)

* **Tabs:** `Plots` (`index`), `Invites` (`events`), `Receipts` (`receipts`), `Polls` (`polls`), `Suggestions` (`suggestions`).
* **Header Actions:**
* Animated theme toggle button (`180deg` spring rotation between sun and moon icons).
* Resident login pill showing active `residentPlotNo` when signed in or `Login` otherwise; opens `PlotLoginModal`.
* Admin PIN pill showing `Admin` (unlocked) or `PIN` (locked); opening when locked displays the Committee Admin PIN modal (`4-6` digit PIN checked via `unlockAdmin`).


* **OTA Updates:** In non-dev builds when `Updates.isEnabled` is true, checks `Updates.checkForUpdateAsync()` on mount and on `AppState` becoming `"active"`, offering an `Update Now` reload prompt when an update is downloaded.

### Plot Directory (`app/(tabs)/index.tsx` — `/plots`)

* **Sorting:** Natural alphanumeric sorting via `parsePlotOrder` (splits leading letters and trailing numbers, e.g., `B-2` before `B-10`).
* **Search & Filters:** Searches `plotNo`, `owner.name`, `tenant.name`, and permitted `owner.phone` values; filters by `All Plots`, `Occupied`, or `Open Plots`.
* **Contact & Privacy:** Displays `Call` (`tel:`) and `WhatsApp` (`https://wa.me/91...`) actions for contacts; restricts `Open Plot` contact details to Committee Admins.
* **Statuses & Admin CRUD:** Supports `Occupied - Owner`, `Occupied - Tenant` (requires tenant name and 10-digit phone), `Vacant House`, and `Open Plot`, with add/edit (`POST` / `PUT`) and delete (`DELETE`) modals.

### Meetings & Invites (`app/(tabs)/events.tsx` — `/events`)

* **Feed & Filters:** Sorted newest-first by `eventDate`; filterable by `All`, `Upcoming`, `Meetings`, and `Events`.
* **Resident Actions:** Toggle plot RSVP (`PATCH /events/:id/rsvp`) showing attending plot chips (highlighting the signed-in plot) and schedule reminders via `scheduleEventReminder`.
* **Admin Publish:** Modal (`POST /events`) supporting `Meeting` or `Event`, title, agenda/description, venue, and native date/time pickers (`@react-native-community/datetimepicker`).

### Maintenance Receipts (`app/(tabs)/receipts.tsx` — `/receipts`)

* **Access Control:** Accessible when signed in as a resident with `residentPlotNo` or unlocked as Committee Admin; otherwise prompts sign-in via `PlotLoginModal`.
* **Resident vs. Admin View:** Residents see receipts matching their `residentPlotNo`. Admins see all receipts, a financial summary strip (`Total Recorded` or filtered plot total + receipt count), search input, and `All Receipts` / `My Plot` filter pills.
* **PDF & Creation:** Supports PDF download (`downloadReceiptPdf`) and sharing (`generateAndShareReceipt`). Admins can issue receipts (`POST /receipts`) with preset or custom purposes, amount, payment mode (`Cash`, `UPI`, `Cheque`, `Bank Transfer`), collector (`generatedBy`), and optional transaction/cheque reference.

### Society Polls (`app/(tabs)/polls.tsx` — `/polls`)

* **Voting Model:** One vote per plot (`POST /polls/:id/vote` with Bearer token); allows switching votes on open polls, computing percentage and plot vote counts live.
* **Filters & Real-Time Sync:** Filter by `All Polls`, `Open`, `Closed`, or `My Votes`. Listens to `polls:updated` over Socket.IO (`created`, `updated`, `deleted`) with a `15s` fallback poll refresh.
* **Admin Controls:** Create polls (`POST /polls`) with `2-5` options (including `Yes / No` and `Agree / Disagree` quick presets), toggle open/closed (`PATCH /polls/:id/toggle-close`), and delete polls (`DELETE /polls/:id`).

### Private Suggestion Box (`app/(tabs)/suggestions.tsx` — `/suggestions`)

* **Privacy & Categories:** Scoped to the submitting plot and Committee Admins across `Water`, `Streetlight`, `Cleanliness`, `Security`, and `Other`.
* **Status & Replies:** Statuses (`Received`, `In Progress`, `Resolved`) filterable via status pills, with admin search across plot, category, and message. Admins can update status, save/edit/cancel an official committee reply (locked once saved until `Edit Reply` is tapped), and delete suggestions.
* **Real-Time Sync:** Listens to `suggestions:updated` over Socket.IO (filtered to admin or matching `residentPlotNo`) with a `20s` fallback refresh.

## 5. Design System, Typography & Coding Conventions

* **Shared Tokens (`theme.ts`):**
* `typography` exports `screenTitle` (`22px / 800`, `-0.35` letter-spacing, `28` line-height), `screenSubtitle` (`12.5px / 500`, `17` line-height), `modalTitle` (`17px / 700`, `-0.2` letter-spacing), `modalSubtitle` (`12px / 500`), `sectionHeading` (`11px / 800`, `0.7` letter-spacing, uppercase), `cardTitle` (`16.5px / 700`, `-0.15` letter-spacing, `22` line-height), `body` (`14px / 400`, `21` line-height), `label` (`12.5px / 600`, `17` line-height), `badge` (`11.5px / 700`, `0.2` letter-spacing), and `button` (`13.5px / 700`, `0.15` letter-spacing) with `as const` literals.
* Combine with `spacing` and `radius` inside `createStyles(colors: ThemeColors)`.


* **Theme & Color Rules:** Use `colors.*` tokens for all surfaces, borders, text, and semantic states (`primary`, `primaryLight`, `accent`, `success`, `successLight`, `warning`, `warningLight`, `danger`, `dangerLight`, `inputBg`, `muted`, `textSecondary`). Use alpha tints (`${tint}1F`) for dynamic category icon containers so dark mode stays legible.
* **API & Backend Resiliency:** Parse responses safely (`parseJsonSafe` or `res.text()` + `JSON.parse` inside `try/catch`) to surface clear messages during backend cold starts or `404` routes.

## 6. Recent Milestones & Planned Roadmap

* **Completed:** Light/dark mode theming, animated tab icons/theme toggle/PIN modal, Plot Directory with natural plot sorting and occupancy filters, Meetings & Invites with RSVPs and reminders, Maintenance Receipts ledger with search/filters/admin totals and PDF export/share, Society Polls with one-vote-per-plot and Socket.IO sync, Private Suggestion Box with status tracking and locked/editable admin replies, OTA update checks, and unified `typography` + pill CTA styling across screens.
* **Upcoming (V2.1+):** Tighter receipt download privacy/access rules, admin plot password/credential reset workflows, and additional committee administration refinements tracked in `ROADMAP.md`.

```

<FollowUp label="Want me to write a matching updated ROADMAP.md next?" query="Give me a complete updated ROADMAP.md matching this CONTEXT.md for DC-Krishna."/>

```