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
    ok: "OK",
    next: "Next",
    back: "Back",
    change: "Change",
    pleaseWait: "Please wait...",
    checking: "Checking...",
    selfOccupied: "Self Occupied",
    onRent: "On Rent",
    emptyHouse: "Empty House",
    openPlot: "Open Plot",
    ownerTag: "Owner",
    tenantTag: "Tenant",

    // PlotLoginModal
    myHouseTitle: "My House",
    loginHouseTitle: "Login to My House",
    signedInHint:
      "You are signed in. You can vote on society decisions, view receipts, and reply to invites.",
    loginStep1Subtitle:
      "Type your house number or owner name below (for example: B113 or A39).",
    houseNumberOrNameLabel: "House Number or Name",
    houseNumberPlaceholder: "Example: B113 or A39",
    registeredPlotFallback: "Registered Plot",
    houseNumberNeededTitle: "House Number Needed",
    houseNumberNeededMsg:
      "Please type or select your house number, like B113 or A39.",
    houseNotFoundTitle: "House Not Found",
    firstTimeSubtitle:
      "First time here? Enter the 6-digit activation code sent to you on WhatsApp and create your password.",
    setupCodeLabel: "6-Digit Committee Setup Code",
    setupCodePlaceholder: "Example: 482910",
    createPasswordLabel: "Create Your Password (at least 4 letters/numbers)",
    createPasswordPlaceholder: "Type a password",
    didntGetCodeLink: "Didn't get a WhatsApp code? Request from Committee",
    returningSubtitle: "Enter your house password to Login.",
    yourPasswordLabel: "Your Password",
    yourPasswordPlaceholder: "Type your password",
    forgotPasswordLink: "Forgot Password / Mobile Number Changed?",
    signInBtn: "Sign In",
    saveAndSignInBtn: "Save & Sign In",
    tooShortTitle: "Too Short",
    tooShortMsg:
      "Please enter at least 4 characters or numbers for your password.",
    checkSetupCodeTitle: "Check Setup Code",
    checkSetupCodeMsg:
      "Please enter the 6-digit activation code sent to you on WhatsApp by the committee.",
    signedInTitle: "Signed In",
    welcomeHouseMsg: "Welcome, House {plot}!",
    couldNotLoginTitle: "Could Not Login",
    requestNewCodeTitle: "Request New Setup Code?",
    requestNewCodeMsg:
      "This will notify Committee Admins to send a fresh 6-digit WhatsApp code for House {plot}.",
    sendRequestBtn: "Send Request",
    notifyingCommittee: "Notifying Committee...",
    sendingRequest: "Sending Request...",
    requestSentTitle: "Request Sent",
    requestSentFallbackMsg:
      "Reset request sent for House {plot}. A Committee Admin will send your code on WhatsApp shortly.",
    requestFailedTitle: "Request Failed",

    // Plot Directory (index.tsx)
    plotsScreenTitle: "Krishna Parivaar",
    plotsCountSubtitle: "{shown} of {total} plots",
    addPlotBtn: "Add Plot",
    searchPlotsPlaceholder: "Search plot no, owner, renter, or phone...",
    filterAllPlots: "All Plots",
    filterOccupied: "Occupied",
    filterOpenPlots: "Open Plots",
    resetRequestedBadge: "Reset Requested",
    codeBtn: "Code",
    noPlotsFound: "No matching plots found.",
    openPlotPrivacyNote: "Contact details visible to Committee Admins only",
    issueCodeTitle: "Issue New Setup Code?",
    issueCodeMsg:
      "Generate a fresh 6-digit setup code for {plot} and send it to {name} on WhatsApp?",
    sendOnWhatsAppBtn: "Send on WhatsApp",
    deletePlotTitle: "Delete Plot?",
    deletePlotMsg: "Are you sure you want to remove {plot} from the directory?",
    plotDeletedTitle: "Deleted",
    plotDeletedMsg: "{plot} has been removed.",
    whatsappNotInstalledTitle: "WhatsApp Not Opened",
    whatsappNotInstalledMsg:
      "Could not open WhatsApp automatically. Setup code for {plot}: {code}",
    loadingPlots: "Loading plots...",
    wakingUpServer: "Waking up society server...",
    wakingUpSub: "First load after inactivity takes ~30 seconds. Hang tight!",
    emptyPlotsSub:
      "Try clearing your search or switching status filters above.",
    resetFiltersBtn: "Reset Filters",
    registerPlotTitle: "Register New Plot",
    editPlotTitle: "Edit Plot {plot}",
    plotDetailsSection: "PLOT DETAILS",
    plotNumberLabel: "Plot Number *",
    occupancyStatusLabel: "Occupancy Status *",
    ownerDetailsSection: "OWNER DETAILS",
    ownerFullNameLabel: "Owner Full Name *",
    ownerMobileLabel: "Owner Mobile Number *",
    renterDetailsSection: "RENTER DETAILS",
    renterNameLabel: "Renter Name *",
    renterMobileLabel: "Renter Mobile Number *",
    saveChangesBtn: "Save Changes",
    saveAndSendCodeBtn: "Save & Send Code",
    plotUpdatedTitle: "Plot Updated",
    plotUpdatedMsg: "Plot {plot} details have been updated.",
    plotAddedTitle: "Plot Added",
    plotAddedMsg: "Plot {plot} has been added to directory.",
    noMobileTitle: "No Mobile Number",
    noMobileMsg:
      "Setup code for Plot {plot} is {code}, but no mobile number is saved.",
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
    ok: "બરાબર",
    next: "આગળ",
    back: "પાછળ",
    change: "બદલો",
    pleaseWait: "રાહ જુઓ...",
    checking: "તપાસી રહ્યું છે...",
    selfOccupied: "જાતે રહે છે",
    onRent: "ભાડે",
    emptyHouse: "ખાલી મકાન",
    openPlot: "ખુલ્લો પ્લોટ",
    ownerTag: "માલિક",
    tenantTag: "ભાડૂઆત",

    // PlotLoginModal
    myHouseTitle: "મારું મકાન",
    loginHouseTitle: "મારા મકાનમાં લૉગિન કરો",
    signedInHint:
      "તમે લૉગિન છો. તમે સોસાયટીના મતદાનમાં ભાગ લઈ શકો છો, પાવતી જોઈ શકો છો અને આમંત્રણનો જવાબ આપી શકો છો.",
    loginStep1Subtitle:
      "નીચે તમારો મકાન નંબર અથવા માલિકનું નામ લખો (દા.ત. B113 અથવા A39).",
    houseNumberOrNameLabel: "મકાન નંબર અથવા નામ",
    houseNumberPlaceholder: "ઉદાહરણ: B113 અથવા A39",
    registeredPlotFallback: "નોંધાયેલ પ્લોટ",
    houseNumberNeededTitle: "મકાન નંબર જરૂરી છે",
    houseNumberNeededMsg:
      "કૃપા કરીને તમારો મકાન નંબર લખો અથવા પસંદ કરો, જેમ કે B113 અથવા A39.",
    houseNotFoundTitle: "મકાન મળ્યું નથી",
    firstTimeSubtitle:
      "પહેલી વાર આવ્યા છો? કમિટી દ્વારા વોટ્સએપ પર મોકલેલ ૬-અંકનો કોડ નાખો અને તમારો પાસવર્ડ બનાવો.",
    setupCodeLabel: "૬-અંકનો કમિટી સેટઅપ કોડ",
    setupCodePlaceholder: "ઉદાહરણ: 482910",
    createPasswordLabel: "તમારો પાસવર્ડ બનાવો (ઓછામાં ઓછા ૪ અક્ષર/અંક)",
    createPasswordPlaceholder: "પાસવર્ડ લખો",
    didntGetCodeLink: "વોટ્સએપ પર કોડ નથી મળ્યો? કમિટી પાસે માંગો",
    returningSubtitle: "લૉગિન કરવા માટે તમારો પાસવર્ડ નાખો.",
    yourPasswordLabel: "તમારો પાસવર્ડ",
    yourPasswordPlaceholder: "તમારો પાસવર્ડ લખો",
    forgotPasswordLink: "પાસવર્ડ ભૂલી ગયા છો / મોબાઇલ નંબર બદલાયો છે?",
    signInBtn: "લૉગિન કરો",
    saveAndSignInBtn: "સેવ કરો અને લૉગિન કરો",
    tooShortTitle: "પાસવર્ડ ખૂબ ટૂંકો છે",
    tooShortMsg: "કૃપા કરીને પાસવર્ડ માટે ઓછામાં ઓછા ૪ અક્ષર અથવા અંક નાખો.",
    checkSetupCodeTitle: "સેટઅપ કોડ તપાસો",
    checkSetupCodeMsg:
      "કમિટી દ્વારા વોટ્સએપ પર મોકલેલ ૬-અંકનો એક્ટિવેશન કોડ નાખો.",
    signedInTitle: "લૉગિન થઈ ગયું",
    welcomeHouseMsg: "સ્વાગત છે, મકાન {plot}!",
    couldNotLoginTitle: "લૉગિન થઈ શક્યું નથી",
    requestNewCodeTitle: "નવો સેટઅપ કોડ માંગવો છે?",
    requestNewCodeMsg:
      "આનાથી કમિટી એડમિનને મકાન {plot} માટે વોટ્સએપ પર નવો ૬-અંકનો કોડ મોકલવાની જાણ થશે.",
    sendRequestBtn: "વિનંતી મોકલો",
    notifyingCommittee: "કમિટીને જાણ થઈ રહી છે...",
    sendingRequest: "વિનંતી મોકલાઈ રહી છે...",
    requestSentTitle: "વિનંતી મોકલાઈ ગઈ",
    requestSentFallbackMsg:
      "મકાન {plot} માટે રીસેટ વિનંતી મોકલાઈ ગઈ છે. કમિટી એડમિન ટૂંક સમયમાં વોટ્સએપ પર કોડ મોકલશે.",
    requestFailedTitle: "વિનંતી નિષ્ફળ ગઈ",

    // Plot Directory (index.tsx)
    plotsScreenTitle: "ક્રિષ્ના પરિવાર",
    plotsCountSubtitle: "કુલ {total} માંથી {shown} પ્લોટ",
    addPlotBtn: "પ્લોટ ઉમેરો",
    searchPlotsPlaceholder: "પ્લોટ નં, માલિક, ભાડૂઆત કે નંબર શોધો...",
    filterAllPlots: "બધા પ્લોટ",
    filterOccupied: "રહેણાંક",
    filterOpenPlots: "ખુલ્લા પ્લોટ",
    resetRequestedBadge: "રીસેટ વિનંતી",
    codeBtn: "કોડ",
    noPlotsFound: "કોઈ પ્લોટ મળ્યા નથી.",
    openPlotPrivacyNote: "સંપર્ક વિગતો ફક્ત કમિટી એડમિન માટે ઉપલબ્ધ છે",
    issueCodeTitle: "નવો સેટઅપ કોડ મોકલવો છે?",
    issueCodeMsg:
      "{plot} માટે નવો ૬-અંકનો કોડ બનાવીને {name} ને વોટ્સએપ પર મોકલવો છે?",
    sendOnWhatsAppBtn: "વોટ્સએપ પર મોકલો",
    deletePlotTitle: "પ્લોટ કાઢી નાખવો છે?",
    deletePlotMsg: "શું તમે ખરેખર {plot} ને યાદીમાંથી દૂર કરવા માંગો છો?",
    plotDeletedTitle: "દૂર કરવામાં આવ્યું",
    plotDeletedMsg: "{plot} યાદીમાંથી દૂર કરવામાં આવ્યું છે.",
    whatsappNotInstalledTitle: "વોટ્સએપ ખૂલી શક્યું નથી",
    whatsappNotInstalledMsg:
      "વોટ્સએપ આપમેળે ખૂલી શક્યું નથી. {plot} નો સેટઅપ કોડ: {code}",
    loadingPlots: "પ્લોટ લોડ થઈ રહ્યા છે...",
    wakingUpServer: "સોસાયટી સર્વર શરૂ થઈ રહ્યું છે...",
    wakingUpSub: "થોડા સમય પછી પહેલી વાર ખુલતા ~૩૦ સેકન્ડ લાગે છે. રાહ જુઓ!",
    emptyPlotsSub: "ઉપરથી શોધ સાફ કરો અથવા ફિલ્ટર બદલીને જુઓ.",
    resetFiltersBtn: "ફિલ્ટર રીસેટ કરો",
    registerPlotTitle: "નવો પ્લોટ નોંધો",
    editPlotTitle: "પ્લોટ {plot} માં ફેરફાર",
    plotDetailsSection: "પ્લોટની વિગતો",
    plotNumberLabel: "પ્લોટ નંબર *",
    occupancyStatusLabel: "રહેઠાણની સ્થિતિ *",
    ownerDetailsSection: "માલિકની વિગતો",
    ownerFullNameLabel: "માલિકનું પૂરું નામ *",
    ownerMobileLabel: "માલિકનો મોબાઇલ નંબર *",
    renterDetailsSection: "ભાડૂઆતની વિગતો",
    renterNameLabel: "ભાડૂઆતનું નામ *",
    renterMobileLabel: "ભાડૂઆતનો મોબાઇલ નંબર *",
    saveChangesBtn: "ફેરફાર સેવ કરો",
    saveAndSendCodeBtn: "સેવ કરો અને કોડ મોકલો",
    plotUpdatedTitle: "પ્લોટ અપડેટ થયો",
    plotUpdatedMsg: "પ્લોટ {plot} ની વિગતો અપડેટ થઈ ગઈ છે.",
    plotAddedTitle: "પ્લોટ ઉમેરાયો",
    plotAddedMsg: "પ્લોટ {plot} યાદીમાં ઉમેરાઈ ગયો છે.",
    noMobileTitle: "મોબાઇલ નંબર નથી",
    noMobileMsg:
      "પ્લોટ {plot} નો સેટઅપ કોડ {code} છે, પરંતુ મોબાઇલ નંબર સેવ નથી.",
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.en;

interface LanguageContextValue {
  language: AppLanguage;
  isGujarati: boolean;
  setLanguage: (lang: AppLanguage) => Promise<void>;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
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
    (key: TranslationKey, params?: Record<string, string | number>): string => {
      let text: string = TRANSLATIONS[language][key] ?? TRANSLATIONS.en[key];
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          text = text.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
        }
      }
      return text;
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
