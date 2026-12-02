# DC-Krishna Residency — Product Roadmap & Future Goals

This document tracks completed milestones, committee feedback for initial launch, and future enhancements for the **DC-Krishna** society app.

---

## 1. Completed V2 Milestones

### A. Community Polls (One Vote Per Plot — Live)
- Strictly **1 vote per Krishna wing plot** (`A1–A50`, `B1–B130`), enforced atomically on the backend via the signed-in resident's `plotNo`.
- Real-time live vote counts, percentages, and progress bars powered by **Socket.IO**.
- Committee Admin controls to create polls, close/reopen voting, and delete polls.

### B. Private Suggestions / Issue Box (Live — Hidden for Initial Launch)
- Server-enforced privacy: submissions are visible **only** to the submitting plot and Committee Admins.
- Tap-friendly category chips (*Water*, *Streetlight*, *Cleanliness*, *Security*, *Other*) and keyboard-safe layouts.
- Tamper-proof history (no deletion), live status tracking (`Received` → `In Progress` → `Resolved`), and locked Committee responses with an explicit **Edit Reply** toggle.

### C. Plot Directory Admin Controls & Auto OTA Updates (Live)
- Committee Admin **Edit** and **Delete** controls on plot cards in `PlotDirectoryScreen`.
- Automatic EAS OTA update checker on app launch and foreground resume with a one-tap **Update Now** prompt.

### D. Receipts Ledger UI, Search & Filters, and Admin Totals (Live)
- Centered **`+ New Receipt`** modal for Committee Admins with preset/custom purpose selection, 2×2 payment mode selector (`UPI`, `Cash`, `Cheque`, `Bank Transfer`), and direct **Save** flow.
- Admin-only **Total Recorded** collection summary strip (`isAdmin`-gated).
- Instant search bar with clear button, pull-to-refresh, and quick filter pills (*All Receipts*, *My Plot*, *UPI*, *Cash / Cheque / Bank*).

---

## 2. Committee Feedback — Initial Release Checklist (V2.1)

### A. Hide Suggestions Tab for Initial Release (`_layout.tsx` & `complaints.tsx`)
- Rename **"Complaint Box"** → **"Suggestions"** across UI labels and headings.
- Hide the **Suggestions** tab from the bottom navigation bar for the initial launch until the committee approves enabling it.

### B. Plot Directory Privacy (`plots.js` & `index.tsx`)
- **Hide Owner Info from Residents:** Restrict owner names, mobile numbers, and tenant contact records so regular residents cannot view private owner details; keep full directory details and Call/WhatsApp actions visible to **Committee Admins** (`x-admin-pin`).

### C. Receipt Privacy & Collector Accountability (`Receipt.js`, `receipts.js` & `receipts.tsx`)
- **Resident-Only Receipt Visibility:** Scope `GET /api/receipts` on the backend so signed-in residents only see and download receipts belonging to their own `plotNo`, while Committee Admins continue to see the full wing ledger.
- **Collector / Department Handler Info (`generatedBy`):** Record which committee member generated each receipt (e.g., *Priyansh – Navratri Maintenance* vs. *Dhruval – Event Donations*) and display it on the receipt card and PDF letterhead so fund custody is transparent.

### D. Admin Poll Voter Breakdown (`polls.tsx`)
- Add an **Admin-only expandable voter list** on each poll card showing which plots have voted and which specific option each plot selected.

### E. Useful Numbers Directory (New Screen/Section)
- Add a **Useful Numbers** page listing essential society contacts (Electrician, Plumber, Cleaning Department, Security Gate, Committee Members) with one-tap **Call** and **WhatsApp** actions, manageable by Committee Admins.

### F. OTP-Based Resident Login (`auth.js` & `PlotLoginModal.tsx`)
- Replace the personal password setup/login flow with **mobile OTP verification** sent to the registered owner/tenant number so only verified household members can sign into a plot.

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