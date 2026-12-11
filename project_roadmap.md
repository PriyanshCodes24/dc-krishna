# DC-Krishna — Product Roadmap & Future Goals

This document tracks completed milestones, committee feedback for initial launch, and future enhancements for the **DC Krishna** (**Krishna Parivaar**) society app.

---

## 1. Completed V2, V2.1 & V2.2 Milestones

### A. App & Community Branding + 1-Tap Receipt Downloads (Live)
- Rebranded app name, launcher icon, and splash screen (`#0c1b33`) to **DC Krishna**, and updated community terminology across the app and backend to **Krishna Parivaar**.
- Upgraded receipt PDF downloads (`pdfReceipt.ts`) with `react-native-blob-util` + Android `MediaStore` for **1-tap direct saving to `Downloads/`** without folder picker prompts on Android 10+ (with `StorageAccessFramework` fallback for Expo Go).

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
- **Live Plot Search Dropdown (`PlotLoginModal.tsx`):** Searchable dropdown while typing a house number or owner name in the login modal.

### E. Useful Numbers Directory (Live)
- Added `/api/useful-numbers` (`UsefulNumber.js`, `usefulNumbers.js`) and `contacts.tsx` with search, category filters (`Emergency`, `Society`, `Maintenance`, `Local Services`), 1-tap **Call** and **WhatsApp** (auto-hidden for short emergency codes), and Committee Admin CRUD.

### F. Community Polls, Suggestions & Dark Mode Polish (Live)
- Strictly **1 vote per Krishna Parivaar plot**, enforced atomically on the backend with real-time **Socket.IO** updates and Committee Admin poll controls.
- Full Light & Dark mode support across all tabs, inputs, `PlotLoginModal`, and themed in-app sign-in/sign-out notices, plus a `Ctrl+N` workspace task to launch backend and frontend together.

---

## 2. Remaining V2.3 Polish & UX Upgrades

### A. Custom Themed Alert Boxes (`CustomAlert` / `AlertContext`)
- Replace native OS `Alert.alert` dialogs across all screens (`index.tsx`, `contacts.tsx`, `receipts.tsx`, `polls.tsx`, `events.tsx`, `suggestions.tsx`, `PlotLoginModal.tsx`, `_layout.tsx`) with a unified, theme-aware custom modal component matching Light & Dark mode colors, typography, and elder-friendly button targets.

### B. Gujarati & English Language Selection (`i18n` / `LanguageContext`)
- Add persistent **English / ગુજરાતી** language selection (with a quick header or settings toggle) so residents—especially elders in Krishna Parivaar—can navigate tabs, buttons, statuses, and prompts in Gujarati or English.

### C. Multi-Plot Owner Linking & 1-Vote-Per-Owner Polls (`auth.js`, `AuthContext.tsx`, `polls.js`)
- Automatically link multiple plots registered under the same mobile number under one resident session with a header switcher pill (`A39 ▾`).
- Deduplicate poll votes by verified mobile number so multi-plot owners cast **1 vote per owner** while viewing receipts across all their linked plots.

### D. Admin Poll Voter Breakdown (`polls.tsx`)
- Add an **Admin-only expandable voter list** on each poll card showing which specific plots voted for each option.

---

## 3. Terminology & UI Simplification (Pending Committee Approval)

- **Plot → House Renaming:**
  - Update resident-facing labels across the app from *"Plot"* to *"House"* (e.g., *"My House"*, *"House B113"*, *"Houses"* tab) once approved by the society committee.
- **Elder-Friendly Resident Polish:**
  - Maintain large tap targets, high-contrast status badges, and plain-language labels across all resident-facing screens while keeping Committee Admin data entry fast and compact.

---

## 4. Future V3 Enhancements (Backlog)

- **Push Notifications:**
  - Notify logged-in Krishna Parivaar devices when a new Invite, Poll, or Receipt is published, or when a resident's suggestion receives a status update or committee reply.
- **Vehicle & Emergency Directory Search (Admin / Security):**
  - Quick lookup by vehicle number plate or blood group / emergency contact for security and medical situations.
- **Annual Financial Summary (Admin):**
  - Exportable CSV/PDF summary of total maintenance and donation collections by financial year, collector/department, and plot payment status (*Paid* vs. *Pending*).