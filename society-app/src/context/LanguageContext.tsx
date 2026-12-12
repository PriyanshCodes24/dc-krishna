import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type AppLanguage = "en" | "gu";

const STORAGE_KEY = "@dc_krishna_language_v1";

const TRANSLATIONS = {
  en: {
    // Tabs
    tabPlots: "Plots",
    tabInvites: "Invites",
    tabReceipts: "Receipts",
    tabPolls: "Polls",
    tabContacts: "Contacts",

    // Header
    headerProfile: "Profile",
    headerAdmin: "Admin",
    headerPin: "PIN",

    // Profile & Settings Modal
    profileTitle: "Profile & Settings",
    profileSubtitle: "Krishna Parivaar • Dharti City",
    myHouseSection: "MY HOUSE",
    houseLabel: "House",
    notSignedInTitle: "Not Signed In",
    notSignedInDesc:
      "Sign in with your plot number and committee setup code to view receipts, vote on polls, and RSVP to invites.",
    loginToHouseBtn: "Login to My House",
    signOutBtn: "Sign Out",
    signedOutTitle: "Signed Out",
    signedOutMessage: "You have signed out of your house account.",
    languageSection: "APP LANGUAGE / ભાષા",
    languageHint: "Choose your preferred language for menus and labels.",
    closeBtn: "Close",

    // Common & Statuses
    call: "Call",
    whatsapp: "WhatsApp",
    search: "Search",
    cancel: "Cancel",
    save: "Save",
    delete: "Delete",
    edit: "Edit",
    selfOccupied: "Self Occupied",
    onRent: "On Rent",
    emptyHouse: "Empty House",
    openPlot: "Open Plot",
  },
  gu: {
    // Tabs
    tabPlots: "પ્લોટ",
    tabInvites: "આમંત્રણ",
    tabReceipts: "પાવતી",
    tabPolls: "મતદાન",
    tabContacts: "નંબરો",

    // Header
    headerProfile: "પ્રોફાઇલ",
    headerAdmin: "એડમિન",
    headerPin: "PIN",

    // Profile & Settings Modal
    profileTitle: "પ્રોફાઇલ અને સેટિંગ્સ",
    profileSubtitle: "ક્રિષ્ના પરિવાર • ધરતી સિટી",
    myHouseSection: "મારું મકાન",
    houseLabel: "મકાન",
    notSignedInTitle: "લૉગિન કરેલ નથી",
    notSignedInDesc:
      "તમારી પાવતી જોવા, મતદાન કરવા અને આમંત્રણનો જવાબ આપવા માટે તમારા પ્લોટ નંબરથી લૉગિન કરો.",
    loginToHouseBtn: "મારા મકાનમાં લૉગિન કરો",
    signOutBtn: "લૉગઆઉટ કરો",
    signedOutTitle: "લૉગઆઉટ થઈ ગયું",
    signedOutMessage: "તમે તમારા મકાનના એકાઉન્ટમાંથી લૉગઆઉટ થયા છો.",
    languageSection: "એપની ભાષા / LANGUAGE",
    languageHint: "મેનુ અને માહિતી માટે તમારી પસંદગીની ભાષા પસંદ કરો.",
    closeBtn: "બંધ કરો",

    // Common & Statuses
    call: "કૉલ",
    whatsapp: "વોટ્સએપ",
    search: "શોધો",
    cancel: "રદ કરો",
    save: "સેવ કરો",
    delete: "કાઢી નાખો",
    edit: "ફેરફાર",
    selfOccupied: "જાતે રહે છે",
    onRent: "ભાડે",
    emptyHouse: "ખાલી મકાન",
    openPlot: "ખુલ્લો પ્લોટ",
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.en;

interface LanguageContextValue {
  language: AppLanguage;
  isGujarati: boolean;
  setLanguage: (lang: AppLanguage) => Promise<void>;
  t: (key: TranslationKey) => string;
  showFirstLaunchPicker: boolean;
  completeFirstLaunchLanguage: (lang: AppLanguage) => Promise<void>;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(
  undefined,
);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>("en");
  const [showFirstLaunchPicker, setShowFirstLaunchPicker] = useState(false);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (!mounted) return;
        if (saved === "en" || saved === "gu") {
          setLanguageState(saved);
        } else {
          // First time opening the app -> prompt for language selection
          setShowFirstLaunchPicker(true);
        }
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  const setLanguage = useCallback(async (lang: AppLanguage) => {
    setLanguageState(lang);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, lang);
    } catch {}
  }, []);

  const completeFirstLaunchLanguage = useCallback(
    async (lang: AppLanguage) => {
      await setLanguage(lang);
      setShowFirstLaunchPicker(false);
    },
    [setLanguage],
  );

  const t = useCallback(
    (key: TranslationKey): string => {
      return TRANSLATIONS[language][key] ?? TRANSLATIONS.en[key];
    },
    [language],
  );

  const value = useMemo(
    () => ({
      language,
      isGujarati: language === "gu",
      setLanguage,
      t,
      showFirstLaunchPicker,
      completeFirstLaunchLanguage,
    }),
    [
      language,
      setLanguage,
      t,
      showFirstLaunchPicker,
      completeFirstLaunchLanguage,
    ],
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used inside a LanguageProvider");
  }
  return ctx;
}
