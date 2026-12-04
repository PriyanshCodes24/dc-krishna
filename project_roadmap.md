# DC-Krishna — Product Roadmap & Future Goals

This document tracks completed milestones, committee feedback for initial launch, and future enhancements for the **DC Krishna** society app.

---

## 1. Completed V2 & V2.1 Milestones

### A. App Rebranding & 1-Tap Receipt Downloads (Live)
- Rebranded app name, launcher icon, and splash screen (`#0c1b33`) to **DC Krishna**.
- Upgraded receipt PDF downloads (`pdfReceipt.ts`) with `react-native-blob-util` + Android `MediaStore` for **1-tap direct saving to `Downloads/`** without folder picker prompts on Android 10+ (with `StorageAccessFramework` fallback for Expo Go).

### B. Receipt Privacy & Collector Accountability (Live)
- **Server-Side Receipt Privacy (`GET /api/receipts`):** Scoped receipts on the backend so signed-in residents only fetch and download receipts belonging to their own plot(s), while Committee Admins (`x-admin-pin`) view the full society ledger.
- **Collector Tracking (`generatedBy`):** Required committee member collector tracking on every newly issued receipt, displayed on receipt cards and PDF letterheads.

### C. Plot Directory Privacy & Hidden Suggestions Tab (Live)
- **Plot Directory Privacy (`plots.js` & `index.tsx`):** Stripped owner names, mobile numbers, and Open Plot contact details/Call/WhatsApp actions for regular residents; kept full directory records and actions visible to Committee Admins.
- **Suggestions Tab (`suggestions.tsx` & `_layout.tsx`):** Renamed *"Complaint Box"* → *"Suggestions"* and hidden the tab (`href: null`) for initial launch until committee sign-off.

### D. Community Polls (One Vote Per Plot — Live)
- Strictly **1 vote per Krishna wing plot** (`A1–A50`, `B1–B130`), enforced atomically on the backend via the signed-in resident's `plotNo`.
- Real-time live vote counts, percentages, and progress bars powered by **Socket.IO**.
- Committee Admin controls to create polls, close/reopen voting, and delete polls.

### E. Two-Tier Auth & Dark Mode Polish (Live)
- Evaluated SMS OTP gateways; retained zero-cost **Plot Claim (last 4 mobile digits) + Personal Password** authentication to avoid TRAI personal-SIM spam blocking and per-SMS gateway fees.
- Full Light & Dark mode support across all tabs, inputs, `PlotLoginModal`, and themed in-app sign-in/sign-out notices.

---

## 2. Remaining Initial Release Items (V2.2)

### A. Multi-Plot Owner Linking & 1-Vote-Per-Owner Polls (`auth.js`, `AuthContext.tsx`, `polls.js`)
- Automatically link multiple plots registered under the same mobile number under one resident session with a header switcher pill (`A12 ▾`).
- Deduplicate poll votes by verified mobile number so multi-plot owners cast **1 vote per owner** while viewing receipts across all their linked plots.

### B. Admin Poll Voter Breakdown (`polls.tsx`)
- Add an **Admin-only expandable voter list** on each poll card showing which specific plots voted for each option.

### C. Useful Numbers Directory (New Screen/Section)
- Add a **Useful Numbers** directory listing essential society contacts (Electrician, Plumber, Cleaning Staff, Security Gate, Committee Members) with one-tap **Call** and **WhatsApp** actions, manageable by Committee Admins.

### D. Admin Plot Password Reset UI (`index.tsx` / `auth.js`)
- Surface a 1-tap **Reset Password** button for Committee Admins on claimed plot cards so residents who forget their password can immediately re-claim their plot.

---

## 3. Terminology & UI Simplification (Pending Committee Approval)

- **Plot → House Renaming:**
  - Update resident-facing labels across the app from *"Plot"* to *"House"* (e.g., *"My House"*, *"House B113"*, *"Houses"* tab) once approved by the society committee.
- **Elder-Friendly Resident Polish:**
  - Maintain large tap targets, high-contrast status badges, and plain-language labels across all resident-facing screens while keeping Committee Admin data entry fast and compact.

---

## 4. Future V3 Enhancements (Backlog)

- **Push Notifications:**
  - Notify logged-in Krishna wing devices when a new Invite, Poll, or Receipt is published, or when a resident's suggestion receives a status update or committee reply.
- **Vehicle & Emergency Directory Search (Admin / Security):**
  - Quick lookup by vehicle number plate or blood group / emergency contact for security and medical situations.
- **Annual Financial Summary (Admin):**
  - Exportable CSV/PDF summary of total maintenance and donation collections by financial year, collector/department, and plot payment status (*Paid* vs. *Pending*).