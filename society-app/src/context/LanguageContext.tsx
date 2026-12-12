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
    // Useful Numbers (contacts.tsx)
    loadingContacts: "Loading useful numbers...",
    contactsTitle: "Useful Numbers",
    contactsSubtitle: "Krishna Parivaar • Important Contacts",
    addNumberBtn: "Add Number",
    searchContactsPlaceholder: "Search plumber, electrician, police, gate...",
    noContactsFound: "No contacts found",
    noContactsSearchSub: "Try clearing your search above.",
    noContactsEmptySub: "No emergency or utility numbers have been added yet.",
    addUsefulNumberTitle: "Add Useful Number",
    editUsefulNumberTitle: "Edit Useful Number",
    serviceRoleLabel: "Service / Role *",
    customServicePlaceholder: "Write custom service / role...",
    personHelplineLabel: "Person / Helpline Name *",
    personHelplinePlaceholder: "e.g. Maheshbhai Mistri or Kadi Police",
    phoneHelplineLabel: "Phone / Helpline Number *",
    phoneHelplinePlaceholder: "e.g. 98250 12345 or 108",
    saveContactBtn: "Save Contact",
    selectServiceRoleTitle: "Select Service / Role",
    contactUpdatedTitle: "Contact Updated",
    contactAddedTitle: "Contact Added",
    contactSavedMsg: "{role} ({name}) has been saved.",
    deleteContactTitle: "Delete Contact?",
    deleteContactMsg: "Remove {role} ({name}) from Useful Numbers?",
    contactDeletedTitle: "Deleted",
    contactDeletedMsg: "{role} ({name}) has been removed.",
    // Meetings & Invites (events.tsx)
    loadingEvents: "Loading meetings & invites...",
    eventsTitle: "Meetings & Invites",
    eventsSubtitle: "Krishna Parivaar • Notices & Gatherings",
    newInviteBtn: "New Invite",
    filterAll: "All",
    filterUpcoming: "Upcoming",
    filterMeetings: "Meetings",
    filterEvents: "Events",
    noInvitesFound: "No invites found",
    noInvitesAllSub: "No meetings or society events posted yet.",
    noInvitesFilterSub:
      "Try switching the filter tab above to see all invites.",
    eventTypeMeeting: "Meeting",
    eventTypeEvent: "Event",
    completedBadge: "Completed",
    attendingCountLabel: "Attending ({count} {unit})",
    plotSingular: "Plot",
    plotPlural: "Plots",
    noPlotsAttendingYet: "No plots marked attending yet",
    attendingPlotBtn: "Attending ({plot})",
    markAttendingBtn: "Mark Attending",
    remindMeBtn: "Remind Me",
    publishNewInviteTitle: "Publish New Invite",
    notifySocietySubtitle: "Notify Krishna Parivaar",
    inviteTypeSection: "INVITE TYPE",
    committeeMeetingLabel: "Committee Meeting",
    societyEventLabel: "Society Event",
    detailsScheduleSection: "DETAILS & SCHEDULE",
    titleLabel: "Title *",
    meetingTitlePlaceholder: "e.g. Monthly Committee Meeting",
    eventTitlePlaceholder: "e.g. Navratri Garba Night",
    agendaDescLabel: "Agenda / Description *",
    meetingDescPlaceholder: "e.g. Discuss water tank cleaning & security",
    eventDescPlaceholder:
      "e.g. Celebration & dinner for all Krishna wing residents",
    venueLabel: "Venue *",
    venuePlaceholder: "e.g. Society Common Plot",
    defaultVenueValue: "Society Common Plot",
    dateTimeLabel: "Date & Time *",
    publishInviteBtn: "Publish Invite",
    invitePublishedTitle: "Published",
    invitePublishedMsg: "{type} invite has been shared with residents.",
    signInRequiredTitle: "Sign In Required",
    signInRequiredRsvpMsg:
      "Please sign in with your Plot No first to mark attending.",
    // Maintenance Receipts (receipts.tsx)
    loadingReceipts: "Loading maintenance receipts...",
    receiptsTitle: "Maintenance Receipts",
    receiptsAdminSubtitle: "Krishna Parivaar • Payment Ledger",
    receiptsPlotSubtitle: "Plot {plot} • Your Payment Receipts",
    newReceiptBtn: "New Receipt",
    viewPlotReceiptsTitle: "View Your Plot Receipts",
    viewPlotReceiptsSub:
      "Sign in with your Krishna Parivaar Plot No to view and download your official maintenance receipts.",
    signInWithPlotBtn: "Sign In with Plot No",
    plotPaidLabel: "Plot {plot} Paid",
    totalRecordedLabel: "Total Recorded",
    receiptsCountLabel: "Receipts",
    searchReceiptsAdminPlaceholder:
      "Search plot, payer, collector, or receipt no...",
    searchReceiptsUserPlaceholder:
      "Search receipt no, purpose, or payment mode...",
    allReceiptsFilter: "All Receipts",
    myPlotFilter: "My Plot ({plot})",
    noReceiptsFound: "No receipts found",
    noReceiptsFilterSub:
      "Try clearing your search or switching filter tabs above.",
    noReceiptsAdminSub: "No maintenance receipts have been issued yet.",
    noReceiptsPlotSub: "No receipts found for Plot {plot} yet.",
    plotBadgeLabel: "Plot {plot}",
    collectedByLabel: "Collected by {name}",
    refLabel: "Ref: {ref}",
    downloadPdfBtn: "Download PDF",
    shareBtn: "Share",
    deleteReceiptBtn: "Delete Receipt",
    issueReceiptTitle: "Issue Digital Receipt",
    residentDetailsSection: "RESIDENT DETAILS",
    receivedFromLabel: "Received From (Full Name) *",
    paymentDetailsSection: "PAYMENT DETAILS",
    purposeLabel: "Purpose *",
    customPurposePlaceholder: "Write custom purpose...",
    amountLabel: "Amount (₹) *",
    paymentModeLabel: "Payment Mode *",
    collectedByInputLabel: "Collected By (Committee Member) *",
    transactionRefLabel: "Transaction / Cheque Reference (Optional)",
    transactionRefPlaceholder: "UPI Ref ID / Cheque No",
    saveReceiptBtn: "Save Receipt",
    selectPurposeTitle: "Select Payment Purpose",
    receiptSavedTitle: "Receipt Saved",
    receiptSavedMsg: "Receipt {rcp} for Plot {plot} has been saved.",
    deleteReceiptTitle: "Delete Receipt?",
    deleteReceiptMsg:
      "Are you sure you want to delete Receipt{rcp} for Plot {plot} (₹{amount})? This cannot be undone.",
    downloadFailedTitle: "Download Failed",
    shareFailedTitle: "Share Failed",
    // Society Polls (polls.tsx)
    loadingPolls: "Loading society polls...",
    pollsTitle: "Society Polls",
    pollsSubtitle: "Krishna Parivaar • One Vote Per Plot",
    newPollBtn: "New Poll",
    activePollsLabel: "Active Polls",
    openTotalCount: "{open} Open / {total} Total",
    signInToVoteBtn: "Sign In to Vote",
    allPollsFilter: "All Polls",
    openPollsFilter: "Open ({count})",
    closedPollsFilter: "Closed",
    myVotesFilter: "My Votes",
    noPollsFound: "No polls found",
    noPollsFilterSub: "Try switching filter tabs above to view other polls.",
    noPollsEmptySub: "No society polls have been published yet.",
    pollStatusClosed: "CLOSED",
    pollStatusOpen: "OPEN",
    yourVoteTag: "Your Vote ({plot})",
    voteSingular: "vote",
    votePlural: "votes",
    tapToChangeVoteHint:
      "Tap another option anytime to change your plot's vote",
    tapToCastVoteHint: "Tap an option above to cast your plot's vote",
    updatingStatusBtn: "Updating...",
    reopenPollBtn: "Reopen Poll",
    closeVotingBtn: "Close Voting",
    createPollTitle: "Create Society Poll",
    createPollSubtitle: "Krishna Parivaar • 1 Vote Per Plot",
    pollQuestionSection: "POLL QUESTION",
    questionLabel: "Question *",
    questionPlaceholder: "e.g. Install solar lights near Gate 2?",
    extraDetailsLabel: "Extra Details (Optional)",
    extraDetailsPlaceholder:
      "e.g. Estimated cost ₹15,000 from maintenance fund",
    choicesSection: "CHOICES (2–5)",
    presetYesNo: "Yes / No",
    presetAgreeDisagree: "Agree / Disagree",
    optionPlaceholder: "Option {num}",
    addAnotherOptionBtn: "Add Another Option",
    publishPollBtn: "Publish Poll",
    votingClosedTitle: "Voting Closed",
    votingClosedMsg: "This poll is no longer accepting votes.",
    signInVoteMsg:
      "Please sign in with your Plot No first so each plot gets one vote.",
    voteFailedTitle: "Vote Failed",
    deletePollTitle: "Delete Poll?",
    deletePollMsg:
      'Are you sure you want to delete "{question}"? This cannot be undone.',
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
    // Useful Numbers (contacts.tsx)
    loadingContacts: "ઉપયોગી નંબરો લોડ થઈ રહ્યા છે...",
    contactsTitle: "ઉપયોગી નંબરો",
    contactsSubtitle: "ક્રિષ્ના પરિવાર • મહત્વના સંપર્કો",
    addNumberBtn: "નંબર ઉમેરો",
    searchContactsPlaceholder: "પ્લમ્બર, ઇલેક્ટ્રિશિયન, પોલીસ, ગેટ શોધો...",
    noContactsFound: "કોઈ સંપર્ક મળ્યો નથી",
    noContactsSearchSub: "ઉપરથી તમારી શોધ સાફ કરીને જુઓ.",
    noContactsEmptySub: "હજુ સુધી કોઈ ઇમરજન્સી કે ઉપયોગી નંબર ઉમેરાયો નથી.",
    addUsefulNumberTitle: "નવો ઉપયોગી નંબર ઉમેરો",
    editUsefulNumberTitle: "ઉપયોગી નંબરમાં ફેરફાર",
    serviceRoleLabel: "સેવા / કામ *",
    customServicePlaceholder: "અન્ય સેવા / કામનું નામ લખો...",
    personHelplineLabel: "વ્યક્તિ / હેલ્પલાઇનનું નામ *",
    personHelplinePlaceholder: "દા.ત. મહેશભાઈ મિસ્ત્રી અથવા કડી પોલીસ",
    phoneHelplineLabel: "ફોન / હેલ્પલાઇન નંબર *",
    phoneHelplinePlaceholder: "દા.ત. 98250 12345 અથવા 108",
    saveContactBtn: "સંપર્ક સેવ કરો",
    selectServiceRoleTitle: "સેવા / કામ પસંદ કરો",
    contactUpdatedTitle: "સંપર્ક અપડેટ થયો",
    contactAddedTitle: "સંપર્ક ઉમેરાયો",
    contactSavedMsg: "{role} ({name}) સેવ થઈ ગયું છે.",
    deleteContactTitle: "સંપર્ક કાઢી નાખવો છે?",
    deleteContactMsg:
      "શું તમે {role} ({name}) ને ઉપયોગી નંબરોમાંથી દૂર કરવા માંગો છો?",
    contactDeletedTitle: "દૂર કરવામાં આવ્યું",
    contactDeletedMsg: "{role} ({name}) દૂર કરવામાં આવ્યું છે.", // Meetings & Invites (events.tsx)
    loadingEvents: "મીટિંગ અને આમંત્રણો લોડ થઈ રહ્યા છે...",
    eventsTitle: "મીટિંગ અને આમંત્રણ",
    eventsSubtitle: "ક્રિષ્ના પરિવાર • સૂચનાઓ અને કાર્યક્રમો",
    newInviteBtn: "નવું આમંત્રણ",
    filterAll: "બધા",
    filterUpcoming: "આગામી",
    filterMeetings: "મીટિંગ",
    filterEvents: "કાર્યક્રમો",
    noInvitesFound: "કોઈ આમંત્રણ મળ્યું નથી",
    noInvitesAllSub: "હજુ સુધી કોઈ મીટિંગ કે કાર્યક્રમ પોસ્ટ થયો નથી.",
    noInvitesFilterSub: "બધા આમંત્રણ જોવા માટે ઉપરથી ફિલ્ટર બદલો.",
    eventTypeMeeting: "મીટિંગ",
    eventTypeEvent: "કાર્યક્રમ",
    completedBadge: "પૂર્ણ",
    attendingCountLabel: "હાજરી ({count} {unit})",
    plotSingular: "પ્લોટ",
    plotPlural: "પ્લોટ",
    noPlotsAttendingYet: "હજુ સુધી કોઈ પ્લોટે હાજરી નોંધાવી નથી",
    attendingPlotBtn: "હાજર ({plot})",
    markAttendingBtn: "હાજરી નોંધાવો",
    remindMeBtn: "યાદ અપાવો",
    publishNewInviteTitle: "નવું આમંત્રણ મોકલો",
    notifySocietySubtitle: "ક્રિષ્ના પરિવારને જાણ કરો",
    inviteTypeSection: "આમંત્રણનો પ્રકાર",
    committeeMeetingLabel: "કમિટી મીટિંગ",
    societyEventLabel: "સોસાયટી કાર્યક્રમ",
    detailsScheduleSection: "વિગતો અને સમય",
    titleLabel: "શીર્ષક *",
    meetingTitlePlaceholder: "દા.ત. માસિક કમિટી મીટિંગ",
    eventTitlePlaceholder: "દા.ત. નવરાત્રી ગરબા મહોત્સવ",
    agendaDescLabel: "એજન્ડા / વિગત *",
    meetingDescPlaceholder:
      "દા.ત. પાણીની ટાંકીની સફાઈ અને સિક્યુરિટી અંગે ચર્ચા",
    eventDescPlaceholder: "દા.ત. ક્રિષ્ના પરિવારના તમામ સભ્યો માટે ભોજન સમારંભ",
    venueLabel: "સ્થળ *",
    venuePlaceholder: "દા.ત. સોસાયટી કોમન પ્લોટ",
    defaultVenueValue: "સોસાયટી કોમન પ્લોટ",
    dateTimeLabel: "તારીખ અને સમય *",
    publishInviteBtn: "આમંત્રણ મોકલો",
    invitePublishedTitle: "પ્રકાશિત થયું",
    invitePublishedMsg: "{type} નું આમંત્રણ બધા રહેવાસીઓ સાથે શેર થઈ ગયું છે.",
    signInRequiredTitle: "લૉગિન જરૂરી છે",
    signInRequiredRsvpMsg:
      "હાજરી નોંધાવવા માટે કૃપા કરીને પહેલા તમારા પ્લોટ નંબરથી લૉગિન કરો.",
    // Maintenance Receipts (receipts.tsx)
    loadingReceipts: "મેન્ટેનન્સ રસીદો લોડ થઈ રહી છે...",
    receiptsTitle: "મેન્ટેનન્સ રસીદો",
    receiptsAdminSubtitle: "ક્રિષ્ના પરિવાર • પેમેન્ટ ખાતાવહી",
    receiptsPlotSubtitle: "પ્લોટ {plot} • તમારી પેમેન્ટ રસીદો",
    newReceiptBtn: "નવી રસીદ",
    viewPlotReceiptsTitle: "તમારા પ્લોટની રસીદો જુઓ",
    viewPlotReceiptsSub:
      "તમારી સત્તાવાર મેન્ટેનન્સ રસીદો જોવા અને ડાઉનલોડ કરવા માટે તમારા ક્રિષ્ના પરિવાર પ્લોટ નંબરથી લૉગિન કરો.",
    signInWithPlotBtn: "પ્લોટ નંબરથી લૉગિન કરો",
    plotPaidLabel: "પ્લોટ {plot} ભરેલ",
    totalRecordedLabel: "કુલ જમા રકમ",
    receiptsCountLabel: "રસીદો",
    searchReceiptsAdminPlaceholder: "પ્લોટ, નામ, ઉઘરાવનાર કે રસીદ નંબર શોધો...",
    searchReceiptsUserPlaceholder: "રસીદ નંબર, હેતુ કે ચુકવણીની રીત શોધો...",
    allReceiptsFilter: "બધી રસીદો",
    myPlotFilter: "મારો પ્લોટ ({plot})",
    noReceiptsFound: "કોઈ રસીદ મળી નથી",
    noReceiptsFilterSub: "ઉપરથી શોધ સાફ કરો અથવા ફિલ્ટર ટેબ બદલીને જુઓ.",
    noReceiptsAdminSub: "હજુ સુધી કોઈ મેન્ટેનન્સ રસીદ બનાવવામાં આવી નથી.",
    noReceiptsPlotSub: "પ્લોટ {plot} માટે હજુ સુધી કોઈ રસીદ મળી નથી.",
    plotBadgeLabel: "પ્લોટ {plot}",
    collectedByLabel: "ઉઘરાવનાર: {name}",
    refLabel: "સંદર્ભ: {ref}",
    downloadPdfBtn: "PDF ડાઉનલોડ",
    shareBtn: "શેર કરો",
    deleteReceiptBtn: "રસીદ કાઢી નાખો",
    issueReceiptTitle: "ડિજિટલ રસીદ બનાવો",
    residentDetailsSection: "રહેવાસીની વિગતો",
    receivedFromLabel: "જેમની પાસેથી મળ્યા (પૂરું નામ) *",
    paymentDetailsSection: "પેમેન્ટની વિગતો",
    purposeLabel: "હેતુ *",
    customPurposePlaceholder: "અન્ય હેતુ લખો...",
    amountLabel: "રકમ (₹) *",
    paymentModeLabel: "ચુકવણીની રીત *",
    collectedByInputLabel: "ઉઘરાવનાર (કમિટી સભ્ય) *",
    transactionRefLabel: "ટ્રાન્ઝેક્શન / ચેક નંબર (મરજિયાત)",
    transactionRefPlaceholder: "UPI Ref ID / ચેક નંબર",
    saveReceiptBtn: "રસીદ સેવ કરો",
    selectPurposeTitle: "ચુકવણીનો હેતુ પસંદ કરો",
    receiptSavedTitle: "રસીદ સેવ થઈ",
    receiptSavedMsg: "પ્લોટ {plot} માટે રસીદ {rcp} સેવ થઈ ગઈ છે.",
    deleteReceiptTitle: "રસીદ કાઢી નાખવી છે?",
    deleteReceiptMsg:
      "શું તમે પ્લોટ {plot} ની રસીદ{rcp} (₹{amount}) કાઢી નાખવા માંગો છો? આ ફેરફાર પાછો ખેંચી શકાશે નહીં.",
    downloadFailedTitle: "ડાઉનલોડ નિષ્ફળ",
    shareFailedTitle: "શેર નિષ્ફળ",
    // Society Polls (polls.tsx)
    loadingPolls: "સોસાયટી મતદાન લોડ થઈ રહ્યું છે...",
    pollsTitle: "સોસાયટી મતદાન",
    pollsSubtitle: "ક્રિષ્ના પરિવાર • દરેક પ્લોટ દીઠ એક મત",
    newPollBtn: "નવું મતદાન",
    activePollsLabel: "ચાલુ મતદાન",
    openTotalCount: "{open} ચાલુ / {total} કુલ",
    signInToVoteBtn: "મત આપવા લૉગિન કરો",
    allPollsFilter: "બધા મતદાન",
    openPollsFilter: "ચાલુ ({count})",
    closedPollsFilter: "બંધ થયેલ",
    myVotesFilter: "મારા મત",
    noPollsFound: "કોઈ મતદાન મળ્યું નથી",
    noPollsFilterSub: "અન્ય મતદાન જોવા માટે ઉપરથી ફિલ્ટર ટેબ બદલો.",
    noPollsEmptySub: "હજુ સુધી કોઈ સોસાયટી મતદાન શરૂ થયું નથી.",
    pollStatusClosed: "બંધ",
    pollStatusOpen: "ચાલુ",
    yourVoteTag: "તમારો મત ({plot})",
    voteSingular: "મત",
    votePlural: "મત",
    tapToChangeVoteHint:
      "તમારા પ્લોટનો મત બદલવા માટે ગમે ત્યારે બીજો વિકલ્પ દબાવો",
    tapToCastVoteHint: "તમારા પ્લોટનો મત આપવા માટે ઉપરના વિકલ્પ પર ટચ કરો",
    updatingStatusBtn: "અપડેટ થાય છે...",
    reopenPollBtn: "ફરી શરૂ કરો",
    closeVotingBtn: "મતદાન બંધ કરો",
    createPollTitle: "નવું મતદાન બનાવો",
    createPollSubtitle: "ક્રિષ્ના પરિવાર • ૧ પ્લોટ દીઠ ૧ મત",
    pollQuestionSection: "મતદાનનો પ્રશ્ન",
    questionLabel: "પ્રશ્ન *",
    questionPlaceholder: "દા.ત. ગેટ ૨ પાસે સોલાર લાઇટ લગાવવી જોઈએ?",
    extraDetailsLabel: "વધારાની વિગત (મરજિયાત)",
    extraDetailsPlaceholder: "દા.ત. મેન્ટેનન્સ ફંડમાંથી અંદાજિત ખર્ચ ₹૧૫,૦૦૦",
    choicesSection: "વિકલ્પો (૨–૫)",
    presetYesNo: "હા / ના",
    presetAgreeDisagree: "સંમત / અસંમત",
    optionPlaceholder: "વિકલ્પ {num}",
    addAnotherOptionBtn: "બીજો વિકલ્પ ઉમેરો",
    publishPollBtn: "મતદાન શરૂ કરો",
    votingClosedTitle: "મતદાન બંધ છે",
    votingClosedMsg: "આ મતદાનમાં હવે મત આપી શકાશે નહીં.",
    signInVoteMsg:
      "દરેક પ્લોટને એક મત મળે તે માટે કૃપા કરીને પહેલા તમારા પ્લોટ નંબરથી લૉગિન કરો.",
    voteFailedTitle: "મત નોંધાયો નથી",
    deletePollTitle: "મતદાન કાઢી નાખવું છે?",
    deletePollMsg:
      'શું તમે "{question}" કાઢી નાખવા માંગો છો? આ ફેરફાર પાછો ખેંચી શકાશે નહીં.',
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
