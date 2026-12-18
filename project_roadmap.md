# ROADMAP.md — Krishna Parivaar (Dharti City) Mobile App

## Completed

### `polls.tsx` (`PollsScreen`)
- [x] **Resident Sign-In Visibility:** Show compact **Sign In to Vote** chip for logged-out residents above the filter pills while keeping the full summary strip for admins.
- [x] **Animated Progress Bars:** Added `AnimatedProgressBar` using React Native `Animated.timing` (380ms) for smooth width transitions on votes and live `polls:updated` Socket.IO events.

### `contacts.tsx` (`UsefulNumbersScreen`)
- [x] **Copy & Validation Fixes:** Fixed `"Water Tenker"` typo to `"Water Tanker"`, updated the modal subtitle to the localized helpline directory copy, and set a 3-digit minimum phone number validation.
- [x] **Quick Role-Filter Chips:** Added dynamic horizontal filter pills (`All` / `બધા` plus unique roles from saved contacts) below the search bar, matching `polls.tsx` styling.

### `pdfreceipt.ts`
- [x] **Custom Alert Integration:** Added optional `onAlert?: AlertHandler` parameter and `notify(...)` helper to `generateAndShareReceipt` and `downloadReceiptPdf` with native `Alert.alert` fallback.

---

## Up Next (High Priority)
- [ ] **Wire `showAlert` into PDF Callers:** Pass `useAlert().showAlert` to `downloadReceiptPdf(receipt, showAlert)` and `generateAndShareReceipt(receipt, showAlert)` across all receipt screens.
- [ ] **Polls Winner / Leading Badge:** Display a subtle trophy / `Leading` badge on the highest-voted option for closed polls in `polls.tsx`.
- [ ] **Contacts Copy Number Action:** Add a one-tap copy icon next to each phone number in `contacts.tsx`.
- [ ] **Suggestions Screen Localization & Limits:** Add full Gujarati (`useLanguage`) support and a live character counter (e.g., `120 / 500`) in the new suggestion modal (`suggestions.tsx`).

---

## UX & Polish (Medium Priority)
- [ ] **Skeleton Loaders:** Replace centered `ActivityIndicator` loading screens in `polls.tsx`, `contacts.tsx`, and `suggestions.tsx` with pulsing skeleton cards matching the card layout.
- [ ] **Haptic Feedback:** Add subtle `expo-haptics` feedback on poll votes, filter pill taps, and form saves.
- [ ] **Toast Banner:** Introduce a lightweight bottom toast component for quick, non-blocking confirmations (number copied, vote recorded, status updated).
- [ ] **Empty & Error State Actions:** Add a quick **Reset Filters** button inside empty filtered views in `polls.tsx` and `contacts.tsx`.

---

## Later / Future Enhancements
- [ ] **Poll Voter Breakdown (Admin):** Allow committee admins to view which plot numbers voted for each option (or which plots haven't voted yet).
- [ ] **Maintenance & Donation Receipt History:** Add search and category/date filtering for generated PDF receipts.
- [ ] **Push Notifications:** Send real-time alerts to residents when a new poll is published or voting is about to close.