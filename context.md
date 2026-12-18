```markdown
# CONTEXT.md — Krishna Parivaar (Dharti City) Mobile App

## 1. Project Overview
A bilingual (**English & Gujarati**) React Native (**Expo**) society management application for **Krishna Parivaar — Dharti City**. The app supports role-based access (**Resident** vs. **Committee Admin**), real-time updates via **Socket.IO**, themed custom alerts, dark/light theme tokens, and official PDF receipt generation/sharing/downloading.

---

## 2. Tech Stack & Key Dependencies
- **Framework:** React Native + Expo + TypeScript
- **Navigation:** `expo-router` (uses `useFocusEffect` for screen-level data sync)
- **UI & Icons:** `react-native-safe-area-context`, `@expo/vector-icons` (`Ionicons`), built-in `Animated` API
- **Real-time:** `socket.io-client` (`transports: ["websocket", "polling"]`, auth token via `auth: { token }`, plus 15s polling fallback)
- **PDF & File Handling:** `expo-print`, `expo-sharing`, `expo-file-system/legacy`, `expo-constants`, `react-native-blob-util` (used on standalone Android builds for direct MediaStore `Downloads` saving; StorageAccessFramework fallback in Expo Go / older Android)

---

## 3. Architecture, Contexts & Shared Utilities

### Context Hooks (Imported from `../context/*`)
- **`useAuth()` (`../context/AuthContext`):**
  - Provides `isAdmin`, `adminPin`, `isResidentLoggedIn`, `residentPlotNo`, `residentToken`, `openLoginModal`.
  - Authenticated requests send `Authorization: Bearer ${residentToken}`.
  - Admin mutations additionally send header `x-admin-pin: adminPin`.
- **`useTheme()` (`../context/ThemeContext`):**
  - Provides `colors` (`ThemeColors`) and `sharedStyles` (including `screenContainer`, `card`).
  - Design tokens imported from `../theme`: `spacing`, `radius`, `ThemeColors`.
- **`useAlert()` (`../context/AlertContext`):**
  - Provides `showAlert(title, message, buttons?, options?)`.
  - Supported `options.variant`: `"success" | "danger" | "warning" | "confirm" | "info"`.
- **`useLanguage()` (`../context/LanguageContext`):**
  - Provides `t(key, params?)` and `isGujarati` boolean.
  - Date formatting locale switches between `"gu-IN"` and `"en-IN"`.

### Shared Components & Config
- **`API_BASE_URL` (`../config/api`):** Base REST API URL. Socket base URL is derived via `API_BASE_URL.replace(/\/api\/?$/, "")`.
- **`AppInput` & `AppInputRef` (`../components/AppInput`):** Shared text input component supporting imperative `.focus()` refs for keyboard chaining (`returnKeyType="next" | "done"`).
- **Phone Utilities (`../utils/formatPhone`):** `formatPhoneDisplay(phone)` and `formatContactPhoneInput(text)`.

---

## 4. Screens & Modules Covered

### A. `polls.tsx` (`PollsScreen`)
- **API Base:** `${API_BASE_URL}/polls`
- **Endpoints Used:**
  - `GET /polls?t=${Date.now()}` — Fetch all polls (`Cache-Control: no-cache`, Bearer auth).
  - `POST /polls` — Admin create poll (`question`, `description`, `options: string[]`; requires `x-admin-pin`).
  - `POST /polls/:id/vote` — Resident vote/change vote (`{ optionId }`).
  - `PATCH /polls/:id/toggle-close` — Admin toggle open/closed state (requires `x-admin-pin`).
  - `DELETE /polls/:id` — Admin delete poll (requires `x-admin-pin`).
- **Real-time Socket Event:**
  - Event: `polls:updated`
  - Payload: `{ type: "created" | "updated" | "deleted", poll?: Poll, id?: string }`
  - Falls back to `fetchPolls()` for unrecognized payload shapes plus a 15-second `setInterval` while focused.
- **Data Types:**
  ```ts
  interface PollOption {
    _id: string;
    text: string;
    votes: string[]; // array of plot numbers
  }

  interface Poll {
    _id: string;
    question: string;
    description?: string;
    options: PollOption[];
    isClosed: boolean;
    createdAt: string;
  }

  type PollFilter = "ALL" | "OPEN" | "CLOSED" | "MY_VOTES";

```

* **UI & UX Features:**
* **Header Row:** Title, subtitle, and admin-only `+ New Poll` pill button.
* **Role-Aware Top Strip:**
* Admin sees `summaryStrip` with active/total poll count + plot badge (or Sign In chip).
* Logged-out resident sees compact `residentSignInRow` with **Sign In to Vote** chip above filter pills.
* Logged-in resident sees no extra strip (`null`) for a clean feed.


* **Filter Pills:** Horizontal scroll pills (`ALL`, `OPEN`, `CLOSED`, and `MY_VOTES` when `residentPlotNo` is available).
* **Animated Progress Bars:** Internal `AnimatedProgressBar` component using React Native `Animated.timing` (`duration: 380`, `useNativeDriver: false`) interpolating `0..100` to `"0%".."100%"` so option bars smoothly slide on vote changes and live Socket.IO updates.
* **Create Poll Modal:** Validates non-empty question and at least 2 non-empty options with inline error states, focus chaining, quick presets (`Yes/No` & `Agree/Disagree/Neutral` localized), up to 5 options, and safe JSON parsing (`parseJsonSafe`) for 404/cold-start server messages.
* **Admin Card Footer:** Close/Reopen Poll and Delete Poll actions with confirmation alert.



---

### B. `contacts.tsx` (`UsefulNumbersScreen`)

* **API Base:** `${API_BASE_URL}/useful-numbers`
* **Endpoints Used:**
* `GET /useful-numbers?t=${Date.now()}` — Fetch directory contacts (Bearer auth).
* `POST /useful-numbers` — Admin add contact (`role`, `name`, `phone`; requires `x-admin-pin`).
* `PUT /useful-numbers/:id` — Admin update contact (requires `x-admin-pin`).
* `DELETE /useful-numbers/:id` — Admin delete contact (requires `x-admin-pin`).


* **Data Types & Presets:**
```ts
interface UsefulNumber {
  _id: string;
  name: string;
  role: string;
  phone: string;
}

```


* Bilingual `ROLE_OPTIONS`: `Plumber`, `Electrician`, `Mistri`, `Carpenter`, `Painter`, `Cable / Internet`, `Water Tanker`, `Other (Custom)...`.


* **UI & UX Features:**
* **Search Bar:** Filters live by `role`, `name`, or `phone`, with one-tap clear button.
* **Quick Role-Filter Chips:** Dynamic horizontal pill bar (`All` / `બધા` plus deduplicated roles derived from loaded `contacts` via `availableRoles`), matching `polls.tsx` pill styling. Shown automatically when `availableRoles.length > 1`.
* **Contact Card Actions:**
* `Call` via `Linking.openURL("tel:" + item.phone)`.
* `WhatsApp` via `https://wa.me/${waNum}` (auto-prepends `91` for 10-digit numbers; hidden if fewer than 10 digits).
* Admin-only `Edit` and `Delete` actions with confirmation alert.


* **Add / Edit Modal:** Role dropdown modal, conditional custom role input, phone input formatting (`maxLength={14}`), inline validation (**3-digit minimum** phone number check so short helpline numbers are allowed), and localized directory subtitle (`"Society helper & helpline directory"` / `"સોસાયટીના હેલ્પલાઇન અને કારીગરોની યાદી"`).



---

### C. `pdfreceipt.ts`

* **Purpose:** Generates branded HTML-to-PDF official receipts for **Krishna Parivaar — Dharti City** (`Maintenance` or `Donation`) and handles sharing/downloading.
* **Data Type:**
```ts
export interface ReceiptData {
  receiptNo: string;
  plotNo: string;
  payerName: string;
  category: "Maintenance" | "Donation";
  purpose: string;
  amount: number;
  paymentMode: string;
  transactionRef?: string;
  generatedBy?: string;
  createdAt?: string;
}

export type AlertHandler = (
  title: string,
  message: string,
  buttons?: any[],
  options?: {
    variant?: "success" | "danger" | "warning" | "confirm" | "info";
  },
) => void;

```


* **Exports:**
* `generateAndShareReceipt(receipt: ReceiptData, onAlert?: AlertHandler)` — Writes PDF to `FileSystem.cacheDirectory` and opens native share sheet (`expo-sharing`).
* `downloadReceiptPdf(receipt: ReceiptData, onAlert?: AlertHandler)` — Saves directly to Android `Downloads` via `react-native-blob-util` MediaStore in standalone builds, falls back to Android SAF directory picker in Expo Go, and uses share/save-to-files sheet on iOS.


* **Alert Handling:** Internal `notify(onAlert, title, message, variant)` helper calls the passed `onAlert` (e.g., `useAlert().showAlert`) for custom themed popups, falling back to native `Alert.alert` when omitted.
* **File Naming:** `${safeReceiptNo}_${receipt.plotNo}.pdf` (sanitizes non-alphanumeric characters except `-` and `_`).

---

## 5. UI & Coding Conventions

* **Styling:** `const styles = useMemo(() => createStyles(colors), [colors]);` for reactive light/dark theme support.
* **Safe Area:** `<SafeAreaView style={sharedStyles.screenContainer} edges={["left", "right"]}>`.
* **Feedback:** Inline field validation errors (`inlineErrorRow`) with `alert-circle-outline` icon and red border highlight; clear errors on change; auto-focus first invalid field on submit.
* **Filter Pills Pattern:** Shared `filterContainer`, `filterScroll`, `filterPill`, `filterPillActive`, `filterPillText`, `filterPillTextActive` pattern across `polls.tsx` and `contacts.tsx`.
* **Bilingual Support:** Always handle `isGujarati` for hardcoded fallback messages, role labels, presets, and locale formatting (`gu-IN` vs `en-IN`), alongside `t(...)` translation keys.
* **Modal Structure:** Centered card (`maxWidth: 430`, `maxHeight: "88%"`, `radius.lg`) inside `KeyboardAvoidingView` (`padding` on iOS, `height` on Android) with header icon/title/subtitle/close button, scrollable body, and two-button footer (`Cancel` + primary action).

---

## 6. Recent Completed Changes

1. **`contacts.tsx`:** Fixed `"Water Tenker"` typo to `"Water Tanker"`, replaced leftover profile modal subtitle with localized helpline directory subtitle, relaxed phone validation to 3-digit minimum, and added dynamic horizontal role-filter chips below the search bar.
2. **`polls.tsx`:** Updated `summaryStrip` block to show a **Sign In to Vote** chip for logged-out residents (not only admins), and added `AnimatedProgressBar` for smooth 380ms vote percentage bar animations.
3. **`pdfreceipt.ts`:** Added optional `onAlert?: AlertHandler` callback and `notify(...)` helper to `generateAndShareReceipt` and `downloadReceiptPdf` for custom themed alerts with native fallback.

```

```