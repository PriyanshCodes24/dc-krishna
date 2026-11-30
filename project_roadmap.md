# DC-Krishna Residency — Product Roadmap & Future Goals

This document tracks planned features, UX improvements, and administrative decisions scheduled for upcoming iterations of the **DC-Krishna** society app.

---

## 1. Immediate V2 Features (Next Up)

### A. Community Polls (One Vote Per Plot)
- **Goal:** Allow the committee to post society decisions (e.g., festival dates, maintenance upgrades, vendor selection) and collect verified votes.
- **Rules & UX:**
  - Strictly **1 vote per Krishna wing plot** (`A` and `B` series), enforced on the backend via the logged-in resident's `plotNo`.
  - Residents can tap an option card once to cast or change their vote while a poll is open.
  - Clear visual indicator showing which option their plot voted for, alongside live vote counts/percentages.
  - Committee Admin controls to create polls and close voting.

### B. Private Complaint Box (Issue Tracker)
- **Goal:** Give residents a private, direct channel to report society issues (Water, Streetlight, Cleanliness, Security, Other) without broadcasting complaints in public WhatsApp groups.
- **Privacy & UX:**
  - **Strict Visibility:** A complaint is visible **only** to the resident plot that submitted it and Committee Admins.
  - Simple category chips + short description box for easy submission by non-technical residents.
  - Clear status tracking (`Received` → `In Progress` → `Resolved`) with optional committee response notes.

---

## 2. Terminology & UI Simplification (Pending Committee Approval)

- **Plot → House Renaming:**
  - Update resident-facing labels across the app from *"Plot"* to *"House"* (e.g., *"My House"*, *"House B113"*, *"Houses"* tab) once approved by the society committee.
- **Elder-Friendly Resident Polish:**
  - Maintain large tap targets, high-contrast status badges, and plain-language labels across all resident-facing screens.
  - Keep the Committee Admin interface unchanged for now to preserve fast data entry for committee members.

---


## 3. Resident can only download their receipt

- The list will still be there but they can only download theirs

- Add filter of receipts and my receipts

## 4. Notifications
- push notifications for invites and polls

## 5. Future V3 Enhancements (Backlog)

- **Push Notifications:**
  - Notify all logged-in Krishna wing devices when a new Invite, Poll, or Receipt is published, or when a resident's complaint status changes.
- **Plot-Specific Receipt Filtering:**
  - Add a *"My Plot Receipts"* toggle on the Receipts tab so residents can immediately view and download their own plot's payment history.
- **Forgot Password / Self-Service Reset:**
  - Allow residents who forget their plot password to reset it by re-verifying the last 4 digits of their registered mobile number (in addition to the existing Committee Admin reset).
- **Vehicle & Emergency Directory Search:**
  - Quick lookup by vehicle number plate or blood group / emergency contact for security and medical situations.
- **Annual Financial Summary (Admin):**
  - Exportable CSV/PDF summary of total maintenance and donation collections by financial year and plot payment status (Paid vs. Pending).

