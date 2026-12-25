# DC-Krishna — Product Roadmap & Future Goals

This document tracks completed milestones, committee feedback for initial launch, and future enhancements for the **DC Krishna** (**Krishna Parivaar**) society app.

---

## 1. Completed V2, V2.1, V2.2, V2.3 & V2.4 Milestones

### A. App & Community Branding + 1-Tap Receipt Downloads (Live)
- Rebranded app name, launcher icon, and splash screen (`#0c1b33`) to **DC Krishna**, and updated community terminology across the app and backend to **Krishna Parivaar**.
- Upgraded receipt PDF downloads (`pdfReceipt.ts`) with `react-native-blob-util` + Android `MediaStore` for **1-tap direct saving to `Downloads/`** without folder picker prompts on Android 10+ (with `StorageAccessFramework` fallback for Expo Go).
- **Custom Alert Integration (`pdfReceipt.ts` & `receipts.tsx`):** Added optional `onAlert?: AlertHandler` parameter and `notify(...)` helper to `generateAndShareReceipt` and `downloadReceiptPdf` with native `Alert.alert` fallback, and wired `useAlert().showAlert` into both `handleDownload` and `handleShare` in `receipts.tsx`.

### B. Receipt Privacy & Collector Accountability (Live)
- **Server-Side Receipt Privacy (`GET /api/receipts`):** Scoped receipts on the backend so signed-in residents only fetch and download receipts belonging to their own plot(s), while Committee Admins (`x-admin-pin`) view the full society ledger.
- **Collector Tracking (`generatedBy`):** Required committee member collector tracking on every newly issued receipt, displayed on receipt cards and PDF letterheads.

### C. Plot Directory Privacy, Krishna Parivaar Plot Rules & Phone Formatting (Live)
- **Krishna Parivaar Plot Validation (`plotHelper.js`):** Updated allowed plots to **`B1–B137`** (single plots and merged ranges like `B1-7`, `B132-135`) plus the **9 specific Krishna Parivaar A-series plots** (`A39`, `A40`, `A46`, `A87-93`, `A91`, `A100`, `A103`, `A107`, `A131`), blocking unlisted A-wing outsiders and auto-flipping suffix entries (`39-A` → `A39`).
- **Plot Directory Privacy (`plots.js` & `index.tsx`):** Restricted Open Plot contact details and Call/WhatsApp actions to Committee Admins (`x-admin-pin`).
- **5-Digit Grouped Phone Formatting (`utils/formatPhone.ts`):** Formats 10-digit Indian mobile numbers as `XXXXX XXXXX` both live while typing and across directory lists while keeping short emergency helplines (`100`, `108`) intact.

### D. 6-Digit Setup Codes, Automated WhatsApp Handoff & Login Search (Live)
- **6-Digit Committee Setup Code (`Plot.js`, `plots.js`, `auth.js`):** Replaced last-4-digit verification with a single-use 6-digit `setupCode` auto-generated when adding a plot or resetting a password, immediately opening WhatsApp (`https://wa.me/91...`) with a pre-filled activation message.
- **Resident Reset Requests & Admin Code Re-Issue (`PlotLoginModal.tsx`, `index.tsx`):** Residents can request a reset from the login screen (`POST /auth/request-reset`), flagging their plot card with a **Reset Requested** badge and a 1-tap **Code** button for Committee Admins.
- **Live Plot Search Dropdown (`auth.js` & `PlotLoginModal.tsx`):** Added public `GET /api/auth/plot-list` endpoint returning minimal fields (`_id`, `plotNo`, `owner.name`) so the login search dropdown works cleanly under the V2.4 auth gatekeeper without exposing private plot data.
- **Sign-Out Modal Flash Fix (`AuthContext.tsx` & `PlotLoginModal.tsx`):** Called `setLoginModalVisible(false)` before `saveResidentSession(...)` in `loginPlot` and `setupPlotPassword`, and added a `wasVisibleRef` open-transition guard so successful logins go straight to the **Signed In** alert with no brief sign-out flash.

### E. Useful Numbers Directory (`contacts.tsx`) (Live)
- Added `/api/useful-numbers` (`UsefulNumber.js`, `usefulNumbers.js`) and `contacts.tsx` with search, 1-tap **Call** and **WhatsApp** (auto-hidden for short emergency codes), and Committee Admin CRUD.
- **Copy & Validation Fixes:** Fixed `"Water Tenker"` typo to `"Water Tanker"`, updated modal subtitle to localized helpline directory copy, and set a **3-digit minimum** phone validation check so short emergency numbers are allowed.
- **Quick Role-Filter Chips:** Added dynamic horizontal filter pills (`All` / `બધા` plus unique roles from loaded contacts) below the search bar, matching `polls.tsx` styling.

### F. Community Polls (`polls.tsx`), Suggestions & Dark Mode Polish (Live)
- Strictly **1 vote per Krishna Parivaar plot**, enforced atomically on the backend with real-time **Socket.IO** updates and Committee Admin poll controls.
- **Resident Sign-In Visibility:** Shows a compact **Sign In to Vote** chip for logged-out residents above filter pills while keeping the full summary strip for admins.
- **Animated Progress Bars:** Added `AnimatedProgressBar` using React Native `Animated.timing` (380ms) for smooth width transitions on votes and live `polls:updated` Socket.IO events.
- Full Light & Dark mode support across all tabs, inputs, `PlotLoginModal`, and themed in-app sign-in/sign-out notices, plus a `Ctrl+N` workspace task to launch backend and frontend together.

### G. Custom Themed Alert Boxes (`AlertContext` & `CustomAlertModal`) (Live)
- Replaced native OS `Alert.alert` dialogs across screens with a unified, theme-aware custom modal component (`CustomAlertModal.tsx` + `AlertContext.tsx`) supporting semantic variants (`success`, `warning`, `danger`, `confirm`, `info`) and elder-friendly button targets, paired with inline `formErrorBox` / `inlineErrorRow` banners inside open `<Modal>` forms.

### H. Gujarati & English Bilingual Support (`LanguageContext`) (Live)
- Added persistent **English / ગુજરાતી** language selection (`LanguageContext.tsx` + header `EN` / `ગુજરાતી` toggle pill) with localized navigation tabs, screen headers, filter pills, status badges, date formats (`en-IN` / `gu-IN`), alerts, and modal forms across the app.

### I. Strict "No Login, No Entry" Security, Persistent Sessions & Reminder Fixes (Live)
- **Backend Gatekeeper (`server.js`, `authMiddleware.js`):** Added `app.use("/api", authMiddleware)` and Socket.IO handshake token validation using custom 2-part HMAC tokens (`payload.signature`) verified via `verifyResidentToken`.
- **Persistent Sessions (`AuthContext.tsx`, `app/_layout.tsx`):** Removed `jwtDecode` so custom HMAC tokens persist cleanly across Expo Go reloads without forcing re-login; gated root navigation on `isAuthLoading`.
- **Full Bearer & Socket.IO Wiring:** Attached `Authorization: Bearer ${residentToken}` across all 6 screens (`index`, `events`, `receipts`, `polls`, `contacts`, `suggestions`)—including admin mutations alongside `x-admin-pin`—and passed `auth: { token: residentToken }` to Socket.IO in `polls.tsx` and `suggestions.tsx`.
- **Event Reminders Fix (`services/reminders.ts`):** Passed `showAlert` as a parameter (fixing the Rules of Hooks crash), removed deprecated `shouldShowAlert`, and validated event dates so invalid/past events are rejected instead of falling back to `Date.now() + 10s`.

---

## 2. Up Next (High Priority)
- [ ] **Valid-Plot-Only Receipt Generation (`receipts.js` & `receipts.tsx`):** Validate that receipts can only be generated for valid, registered Krishna Parivaar plots (using `isValidKrishnaFormat` and verifying the plot exists in the database before saving).
- [ ] **Letters-Only Name Validation:** Enforce letters-only input (plus spaces) across all name fields (owner, tenant, payer, collector, and contact names) on both the frontend forms and backend routes.
- [ ] **10-Digit Phone Number Limit (`contacts.tsx` & `usefulNumbers.js`):** Enforce a strict 10-digit numeric limit on phone number fields in contacts *(review whether short 3-digit emergency helplines like `100`/`108` should remain exempt or also be capped at 10 digits)*.
- [ ] **Multi-Plot Owner Linking & 1-Vote-Per-Owner Polls (`auth.js`, `AuthContext.tsx`, `polls.js`):** Link plots registered under the same mobile number under one resident session with a header switcher pill (`A39 ▾`), and deduplicate poll votes by verified mobile number so multi-plot owners cast **1 vote per owner** while viewing receipts across all linked plots.
- [ ] **Admin Poll Voter Breakdown (`polls.tsx`):** Add an **Admin-only expandable voter list** on each poll card showing which specific plots voted for each option (or haven't voted yet).
- [ ] **Polls Winner / Leading Badge:** Display a subtle trophy / `Leading` badge on the highest-voted option for closed polls in `polls.tsx`.
- [ ] **Contacts Copy Number Action:** Add a one-tap copy icon next to each phone number in `contacts.tsx`.
- [ ] **Suggestions Screen Localization & Limits:** Add full Gujarati (`useLanguage`) support and a live character counter (e.g., `120 / 500`) in the new suggestion modal (`suggestions.tsx`).

---

## 3. UX & Polish (Medium Priority)
- [ ] **Skeleton Loaders:** Replace centered `ActivityIndicator` loading screens in `polls.tsx`, `contacts.tsx`, and `suggestions.tsx` with pulsing skeleton cards matching the card layout.
- [ ] **Haptic Feedback:** Add subtle `expo-haptics` feedback on poll votes, filter pill taps, and form saves.
- [ ] **Toast Banner:** Introduce a lightweight bottom toast component for quick, non-blocking confirmations (number copied, vote recorded, status updated).
- [ ] **Empty & Error State Actions:** Add a quick **Reset Filters** button inside empty filtered views in `polls.tsx` and `contacts.tsx`.

---

## 4. Terminology & UI Simplification (Pending Committee Approval)
- **Plot → House Renaming:** Update resident-facing labels across the app from *"Plot"* to *"House"* (e.g., *"My House"*, *"House B113"*, *"Houses"* tab) once approved by the society committee.
- **Elder-Friendly Resident Polish:** Maintain large tap targets, high-contrast status badges, and plain-language labels across all resident-facing screens while keeping Committee Admin data entry fast and compact.

---

## 5. Future V3 Enhancements (Backlog)
- **Push Notifications:** Notify logged-in Krishna Parivaar devices when a new Invite, Poll, or Receipt is published, voting is about to close, or a suggestion receives a status update or committee reply.
- **Maintenance & Donation Receipt History:** Add search and category/date filtering for generated PDF receipts.
- **Vehicle & Emergency Directory Search (Admin / Security):** Quick lookup by vehicle number plate or blood group / emergency contact for security and medical situations.
- **Annual Financial Summary (Admin):** Exportable CSV/PDF summary of total maintenance and donation collections by financial year, collector/department, and plot payment status (*Paid* vs. *Pending*).
