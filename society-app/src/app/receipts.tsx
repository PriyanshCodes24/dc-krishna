import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ScrollView,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  RefreshControl,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  generateAndShareReceipt,
  downloadReceiptPdf,
  ReceiptData,
} from "../services/pdfReceipt";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { AppInput, AppInputRef } from "../components/AppInput";
import { ThemeColors, spacing, radius } from "../theme";
import { API_BASE_URL } from "../config/api";
import { useAlert } from "../context/AlertContext";
import { useLanguage } from "../context/LanguageContext";

const API_URL = `${API_BASE_URL}/receipts`;

const PURPOSE_OPTIONS = [
  { value: "Annual Maintenance 2026", gu: "વાર્ષિક મેન્ટેનન્સ ૨૦૨૬" },
  { value: "Navratri / Festival Fund", gu: "નવરાત્રી / તહેવાર ફંડ" },
  { value: "Temple / Ganesh Utsav Fund", gu: "મંદિર / ગણેશ ઉત્સવ ફંડ" },
  { value: "Development / Repair Fund", gu: "વિકાસ / સમારકામ ફંડ" },
  { value: "Other (Custom)...", gu: "અન્ય (જાતે લખો)..." },
] as const;

const NAME_REGEX = /^[A-Za-z\u0A80-\u0AFF\s]+$/;

type PaymentMode = "Cash" | "UPI" | "Cheque" | "Bank Transfer";

const PAYMENT_MODES: {
  value: PaymentMode;
  gu: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { value: "Cash", gu: "રોકડ (Cash)", icon: "cash-outline" },
  { value: "UPI", gu: "UPI", icon: "phone-portrait-outline" },
  { value: "Cheque", gu: "ચેક (Cheque)", icon: "document-text-outline" },
  { value: "Bank Transfer", gu: "બેંક ટ્રાન્સફર", icon: "business-outline" },
];

interface Receipt extends ReceiptData {
  _id: string;
}

type ReceiptFilter = "ALL" | "MY_PLOT";

type FieldErrors = {
  plotNo?: string;
  payerName?: string;
  customPurpose?: string;
  amount?: string;
  generatedBy?: string;
};

export default function ReceiptsScreen() {
  const auth = useAuth() as any;
  const {
    isAdmin,
    adminPin,
    isResidentLoggedIn,
    residentPlotNo,
    openLoginModal,
  } = auth;
  const residentToken: string | undefined = auth.residentToken || auth.token;
  const residentName: string | undefined = auth.residentName;

  const { colors, sharedStyles } = useTheme();
  const { showAlert } = useAlert();
  const { t, isGujarati } = useLanguage();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ReceiptFilter>("ALL");

  // Admin modal & form states
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [purposeModalVisible, setPurposeModalVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState("");
  const [busyReceiptId, setBusyReceiptId] = useState<string | null>(null);
  const [deletingReceiptId, setDeletingReceiptId] = useState<string | null>(
    null,
  );

  const defaultCollector = useMemo(() => {
    if (residentName) return residentName.trim();
    return "";
  }, [residentName]);

  const [plotNo, setPlotNo] = useState("");
  const [payerName, setPayerName] = useState("");
  const [selectedPurpose, setSelectedPurpose] = useState<string>(
    "Annual Maintenance 2026",
  );
  const [customPurpose, setCustomPurpose] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("Cash");
  const [transactionRef, setTransactionRef] = useState("");
  const [generatedBy, setGeneratedBy] = useState(defaultCollector);

  // Modal input refs
  const plotNoRef = useRef<AppInputRef>(null);
  const payerNameRef = useRef<AppInputRef>(null);
  const customPurposeRef = useRef<AppInputRef>(null);
  const amountRef = useRef<AppInputRef>(null);
  const generatedByRef = useRef<AppInputRef>(null);
  const transactionRefInputRef = useRef<AppInputRef>(null);

  const clearFieldError = (key: keyof FieldErrors) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (serverError) setServerError("");
  };

  const getPurposeDisplay = useCallback(
    (purposeValue: string) => {
      const found = PURPOSE_OPTIONS.find(
        (opt) => opt.value.toLowerCase() === purposeValue.toLowerCase(),
      );
      if (!found) return purposeValue;
      return isGujarati ? found.gu : found.value;
    },
    [isGujarati],
  );

  const getModeDisplay = useCallback(
    (modeValue: string) => {
      const found = PAYMENT_MODES.find(
        (m) => m.value.toLowerCase() === modeValue.toLowerCase(),
      );
      if (!found) return modeValue;
      return isGujarati ? found.gu : found.value;
    },
    [isGujarati],
  );

  useEffect(() => {
    if (!createModalVisible) return;
    const timer = setTimeout(() => {
      plotNoRef.current?.focus();
    }, 150);
    return () => clearTimeout(timer);
  }, [createModalVisible]);

  const canAccess = isAdmin || (isResidentLoggedIn && Boolean(residentPlotNo));

  const isCustomPurpose = selectedPurpose === "Other (Custom)...";
  const finalPurpose = isCustomPurpose ? customPurpose.trim() : selectedPurpose;

  const resetForm = useCallback(() => {
    setPlotNo("");
    setPayerName("");
    setSelectedPurpose("Annual Maintenance 2026");
    setCustomPurpose("");
    setAmount("");
    setPaymentMode("Cash");
    setTransactionRef("");
    setGeneratedBy(defaultCollector);
    setFieldErrors({});
    setServerError("");
  }, [defaultCollector]);

  const openCreateModal = () => {
    resetForm();
    setCreateModalVisible(true);
  };

  const closeCreateModal = () => {
    if (submitting) return;
    setCreateModalVisible(false);
    resetForm();
  };

  const fetchReceipts = useCallback(
    async (isPullRefresh = false) => {
      if (!canAccess) {
        setReceipts([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (isPullRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const headers: Record<string, string> = {};
        if (isAdmin && adminPin) {
          headers["x-admin-pin"] = adminPin;
        }
        if (residentToken) {
          headers["Authorization"] = `Bearer ${residentToken}`;
        }
        if (residentPlotNo) {
          headers["x-plot-no"] = residentPlotNo;
        }

        const res = await fetch(`${API_URL}?t=${Date.now()}`, { headers });
        const rawText = await res.text();
        if (!res.ok) return;

        const data: Receipt[] = JSON.parse(rawText);
        setReceipts(data);
      } catch (err) {
        console.error("Error fetching receipts:", err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [canAccess, isAdmin, adminPin, residentToken, residentPlotNo],
  );

  useEffect(() => {
    fetchReceipts();
  }, [fetchReceipts]);

  const handleSaveReceipt = async () => {
    setServerError("");
    const cleanPlot = plotNo.trim().toUpperCase();
    const cleanPayer = payerName.trim();
    const cleanCollector = generatedBy.trim();
    const rawAmount = amount.trim();
    const numericAmount = Number(rawAmount);

    const errors: FieldErrors = {};

    if (!cleanPlot) {
      errors.plotNo = isGujarati
        ? "પ્લોટ નંબર લખો (દા.ત. A14, B75)."
        : "Enter a plot number (e.g. A14, B75).";
    }
    if (!cleanPayer) {
      errors.payerName = isGujarati
        ? "ચુકવનારનું નામ લખો."
        : "Enter the payer's name.";
    } else if (!NAME_REGEX.test(cleanPayer)) {
      errors.payerName = isGujarati
        ? "નામમાં ફક્ત અક્ષરો જ વાપરો."
        : "Name can only contain letters and spaces.";
    }
    if (isCustomPurpose && !finalPurpose) {
      errors.customPurpose = isGujarati
        ? "કૃપા કરીને ચુકવણીનો હેતુ લખો."
        : "Enter a custom purpose.";
    }
    if (!rawAmount) {
      errors.amount = isGujarati ? "રકમ લખો." : "Enter the payment amount.";
    } else if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      errors.amount = isGujarati
        ? "₹0 થી વધુની માન્ય રકમ નાખો."
        : "Enter a valid amount greater than ₹0.";
    }
    if (!cleanCollector) {
      errors.generatedBy = isGujarati
        ? "ઉઘરાવનારનું નામ લખો."
        : "Enter the collector's name.";
    } else if (!NAME_REGEX.test(cleanCollector)) {
      errors.generatedBy = isGujarati
        ? "નામમાં ફક્ત અક્ષરો જ વાપરો."
        : "Name can only contain letters and spaces.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (errors.plotNo) {
        plotNoRef.current?.focus();
      } else if (errors.payerName) {
        payerNameRef.current?.focus();
      } else if (errors.customPurpose) {
        customPurposeRef.current?.focus();
      } else if (errors.amount) {
        amountRef.current?.focus();
      } else if (errors.generatedBy) {
        generatedByRef.current?.focus();
      }
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(residentToken
            ? { Authorization: `Bearer ${residentToken}` }
            : {}),
          "x-admin-pin": adminPin,
        },
        body: JSON.stringify({
          plotNo: cleanPlot,
          payerName: cleanPayer,
          category: "Maintenance",
          purpose: finalPurpose,
          amount: numericAmount,
          paymentMode,
          transactionRef: transactionRef.trim(),
          generatedBy: cleanCollector,
        }),
      });

      const rawText = await res.text();
      let saved: any = {};
      try {
        saved = JSON.parse(rawText);
      } catch {
        throw new Error(
          isGujarati
            ? "સર્વર શરૂ થઈ રહ્યું છે. થોડી વાર પછી ફરી પ્રયાસ કરો."
            : "Server is waking up. Please try again in a moment.",
        );
      }

      if (!res.ok) {
        throw new Error(saved.error || "Failed to save receipt");
      }

      setCreateModalVisible(false);
      resetForm();
      fetchReceipts();
      showAlert(
        t("receiptSavedTitle"),
        t("receiptSavedMsg", {
          rcp: saved.receiptNo || "",
          plot: cleanPlot,
        }),
        undefined,
        { variant: "success" },
      );
    } catch (err: any) {
      setServerError(
        err.message || "Could not save receipt. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteReceipt = (receipt: Receipt) => {
    if (!isAdmin) return;

    const rcpLabel = receipt.receiptNo ? ` (${receipt.receiptNo})` : "";
    showAlert(
      t("deleteReceiptTitle"),
      t("deleteReceiptMsg", {
        rcp: rcpLabel,
        plot: receipt.plotNo,
        amount: receipt.amount.toLocaleString("en-IN"),
      }),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("delete"),
          style: "destructive",
          onPress: async () => {
            setDeletingReceiptId(receipt._id);
            try {
              const res = await fetch(`${API_URL}/${receipt._id}`, {
                method: "DELETE",
                headers: {
                  ...(residentToken
                    ? { Authorization: `Bearer ${residentToken}` }
                    : {}),
                  "x-admin-pin": adminPin,
                },
              });

              const rawText = await res.text();
              let data: any = {};
              try {
                data = JSON.parse(rawText);
              } catch {
                throw new Error(
                  isGujarati
                    ? "સર્વર શરૂ થઈ રહ્યું છે. થોડી વાર પછી ફરી પ્રયાસ કરો."
                    : "Server is waking up. Please try again in a moment.",
                );
              }

              if (!res.ok) {
                throw new Error(data.error || "Failed to delete receipt");
              }

              setReceipts((prev) => prev.filter((r) => r._id !== receipt._id));
            } catch (err: any) {
              showAlert(
                t("requestFailedTitle"),
                err.message || "Please try again.",
                undefined,
                { variant: "danger" },
              );
            } finally {
              setDeletingReceiptId(null);
            }
          },
        },
      ],
      { variant: "danger" },
    );
  };

  const handleDownload = async (receipt: Receipt) => {
    setBusyReceiptId(receipt._id);
    try {
      await downloadReceiptPdf(receipt, showAlert);
    } catch (err: any) {
      showAlert(
        t("downloadFailedTitle"),
        err.message || "Could not save PDF.",
        undefined,
        { variant: "danger" },
      );
    } finally {
      setBusyReceiptId(null);
    }
  };

  const handleShare = async (receipt: Receipt) => {
    setBusyReceiptId(receipt._id);
    try {
      await generateAndShareReceipt(receipt, showAlert);
    } catch (err: any) {
      showAlert(
        t("shareFailedTitle"),
        err.message || "Could not share PDF.",
        undefined,
        { variant: "danger" },
      );
    } finally {
      setBusyReceiptId(null);
    }
  };

  const filteredReceipts = useMemo(() => {
    const q = search.trim().toLowerCase();

    return receipts.filter((r) => {
      if (!isAdmin) {
        if (
          !residentPlotNo ||
          r.plotNo.toUpperCase() !== residentPlotNo.toUpperCase()
        ) {
          return false;
        }
      }

      const matchesSearch =
        !q ||
        r.plotNo.toLowerCase().includes(q) ||
        r.payerName.toLowerCase().includes(q) ||
        (r.receiptNo || "").toLowerCase().includes(q) ||
        r.purpose.toLowerCase().includes(q) ||
        r.paymentMode.toLowerCase().includes(q) ||
        (r.generatedBy || "").toLowerCase().includes(q);

      if (!matchesSearch) return false;

      if (isAdmin && filter === "MY_PLOT" && residentPlotNo) {
        return r.plotNo.toUpperCase() === residentPlotNo.toUpperCase();
      }

      return true;
    });
  }, [receipts, search, filter, residentPlotNo, isAdmin]);

  const totalCollected = useMemo(
    () => filteredReceipts.reduce((sum, r) => sum + (Number(r.amount) || 0), 0),
    [filteredReceipts],
  );

  const dateLocale = isGujarati ? "gu-IN" : "en-IN";

  if (loading && receipts.length === 0 && canAccess) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.loadingText}>{t("loadingReceipts")}</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={sharedStyles.screenContainer}
      edges={["left", "right"]}
    >
      {/* Top Header Row */}
      <View style={styles.headerRow}>
        <View style={styles.titleGroup}>
          <Text
            style={styles.header}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.82}
          >
            {t("receiptsTitle")}
          </Text>
          <Text style={styles.subHeaderLabel} numberOfLines={1}>
            {isAdmin
              ? t("receiptsAdminSubtitle")
              : residentPlotNo
                ? t("receiptsPlotSubtitle", { plot: residentPlotNo })
                : t("receiptsAdminSubtitle")}
          </Text>
        </View>

        {isAdmin && (
          <TouchableOpacity
            style={styles.newReceiptBtn}
            onPress={openCreateModal}
            activeOpacity={0.85}
          >
            <View style={styles.newReceiptIconCircle}>
              <Ionicons name="add" size={15} color={colors.primary} />
            </View>
            <Text style={styles.newReceiptBtnText}>{t("newReceiptBtn")}</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Sign-in Gate if neither signed in as resident nor admin */}
      {!canAccess ? (
        <View style={[sharedStyles.card, styles.signInCard]}>
          <View style={styles.lockCircle}>
            <Ionicons name="receipt-outline" size={30} color={colors.primary} />
          </View>
          <Text style={styles.signInTitle}>{t("viewPlotReceiptsTitle")}</Text>
          <Text style={styles.helperText}>{t("viewPlotReceiptsSub")}</Text>
          <TouchableOpacity
            style={[
              sharedStyles.primaryBtn,
              { width: "100%", marginTop: spacing.md },
            ]}
            onPress={openLoginModal}
            activeOpacity={0.85}
          >
            <Text style={sharedStyles.primaryBtnText}>
              {t("signInWithPlotBtn")}
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          {/* Admin-Only Financial Summary Strip */}
          {isAdmin && (
            <View style={styles.summaryStrip}>
              <View style={styles.summaryLeft}>
                <View style={styles.summaryIconBox}>
                  <Ionicons
                    name="wallet-outline"
                    size={18}
                    color={colors.success}
                  />
                </View>
                <View>
                  <Text style={styles.summaryLabel}>
                    {filter === "MY_PLOT" && residentPlotNo
                      ? t("plotPaidLabel", { plot: residentPlotNo })
                      : t("totalRecordedLabel")}
                  </Text>
                  <Text style={styles.summaryValue}>
                    ₹{totalCollected.toLocaleString("en-IN")}
                  </Text>
                </View>
              </View>

              <View style={styles.summaryRight}>
                <Text style={styles.summaryCountLabel}>
                  {t("receiptsCountLabel")}
                </Text>
                <Text style={styles.summaryCountValue}>
                  {filteredReceipts.length}
                </Text>
              </View>
            </View>
          )}

          {/* Search Box with Clear Icon */}
          <View style={styles.searchWrapper}>
            <Ionicons
              name="search-outline"
              size={18}
              color={colors.muted}
              style={styles.searchIcon}
            />
            <TextInput
              style={styles.searchInput}
              placeholder={
                isAdmin
                  ? t("searchReceiptsAdminPlaceholder")
                  : t("searchReceiptsUserPlaceholder")
              }
              placeholderTextColor={colors.muted}
              value={search}
              onChangeText={setSearch}
              autoCorrect={false}
            />
            {search.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearch("")}
                style={styles.clearBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close-circle" size={18} color={colors.muted} />
              </TouchableOpacity>
            )}
          </View>

          {/* Admin-Only Filter Pills */}
          {isAdmin && residentPlotNo && (
            <View style={styles.filterContainer}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterScroll}
              >
                {(
                  [
                    { key: "ALL", label: t("allReceiptsFilter") },
                    {
                      key: "MY_PLOT",
                      label: t("myPlotFilter", { plot: residentPlotNo }),
                    },
                  ] as const
                ).map((tab) => {
                  const active = filter === tab.key;
                  return (
                    <TouchableOpacity
                      key={tab.key}
                      style={[
                        styles.filterPill,
                        active && styles.filterPillActive,
                      ]}
                      onPress={() => setFilter(tab.key)}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          active && styles.filterPillTextActive,
                        ]}
                      >
                        {tab.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {/* Receipts Feed */}
          <FlatList
            data={filteredReceipts}
            keyExtractor={(item: Receipt) => item._id}
            contentContainerStyle={{ paddingBottom: 32 }}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => fetchReceipts(true)}
                colors={[colors.accent]}
                tintColor={colors.accent}
              />
            }
            ListEmptyComponent={
              <View style={[sharedStyles.card, styles.emptyCard]}>
                <View style={styles.emptyIconCircle}>
                  <Ionicons
                    name="receipt-outline"
                    size={28}
                    color={colors.primary}
                  />
                </View>
                <Text style={styles.emptyTitle}>{t("noReceiptsFound")}</Text>
                <Text style={styles.emptySub}>
                  {search.trim() || (isAdmin && filter !== "ALL")
                    ? t("noReceiptsFilterSub")
                    : isAdmin
                      ? t("noReceiptsAdminSub")
                      : t("noReceiptsPlotSub", { plot: residentPlotNo || "" })}
                </Text>
              </View>
            }
            renderItem={({ item }: { item: Receipt }) => {
              const isBusy = busyReceiptId === item._id;
              const isDeleting = deletingReceiptId === item._id;
              const isRowDisabled = isBusy || isDeleting;
              const formattedDate = item.createdAt
                ? new Date(item.createdAt).toLocaleDateString(dateLocale, {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })
                : null;

              return (
                <View style={sharedStyles.card}>
                  {/* Top Row: Plot Pill + Receipt No & Amount */}
                  <View style={styles.cardTopRow}>
                    <View style={styles.rcpBadgeGroup}>
                      <View style={styles.plotPill}>
                        <Text style={styles.plotPillText}>
                          {t("plotBadgeLabel", { plot: item.plotNo })}
                        </Text>
                      </View>
                      <Text style={styles.rcpNo}>{item.receiptNo}</Text>
                    </View>

                    <View style={styles.amountPill}>
                      <Text style={styles.amountText}>
                        ₹{item.amount.toLocaleString("en-IN")}
                      </Text>
                    </View>
                  </View>

                  {/* Payer Name & Purpose */}
                  <Text style={styles.payer}>{item.payerName}</Text>

                  <View style={styles.purposeRow}>
                    <Ionicons
                      name="pricetag-outline"
                      size={13.5}
                      color={colors.textSecondary}
                    />
                    <Text style={styles.purposeText}>
                      {getPurposeDisplay(item.purpose)}
                    </Text>
                  </View>

                  {/* Payment Meta Strip */}
                  <View style={styles.metaStrip}>
                    <View style={styles.metaItem}>
                      <Ionicons
                        name={
                          item.paymentMode === "UPI"
                            ? "phone-portrait-outline"
                            : item.paymentMode === "Cash"
                              ? "cash-outline"
                              : "card-outline"
                        }
                        size={13}
                        color={colors.muted}
                      />
                      <Text style={styles.metaText}>
                        {getModeDisplay(item.paymentMode)}
                      </Text>
                    </View>

                    {formattedDate && (
                      <View style={styles.metaItem}>
                        <Ionicons
                          name="calendar-outline"
                          size={13}
                          color={colors.muted}
                        />
                        <Text style={styles.metaText}>{formattedDate}</Text>
                      </View>
                    )}

                    {item.generatedBy ? (
                      <View style={styles.metaItem}>
                        <Ionicons
                          name="person-circle-outline"
                          size={14}
                          color={colors.primary}
                        />
                        <Text style={styles.collectorText}>
                          {t("collectedByLabel", { name: item.generatedBy })}
                        </Text>
                      </View>
                    ) : null}

                    {item.transactionRef ? (
                      <View style={styles.refChip}>
                        <Text numberOfLines={1} style={styles.refChipText}>
                          {t("refLabel", { ref: item.transactionRef })}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Action Buttons */}
                  <View style={styles.cardActions}>
                    <TouchableOpacity
                      style={styles.downloadBtn}
                      activeOpacity={0.85}
                      disabled={isRowDisabled}
                      onPress={() => handleDownload(item)}
                    >
                      {isBusy ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <>
                          <Ionicons
                            name="download-outline"
                            size={16}
                            color="#ffffff"
                          />
                          <Text style={styles.downloadText}>
                            {t("downloadPdfBtn")}
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.shareBtn}
                      activeOpacity={0.85}
                      disabled={isRowDisabled}
                      onPress={() => handleShare(item)}
                    >
                      <Ionicons
                        name="share-social-outline"
                        size={16}
                        color={colors.primary}
                      />
                      <Text style={styles.shareText}>{t("shareBtn")}</Text>
                    </TouchableOpacity>
                  </View>

                  {isAdmin && (
                    <View style={styles.adminActionRow}>
                      <TouchableOpacity
                        style={styles.deleteBtn}
                        activeOpacity={0.85}
                        disabled={isRowDisabled}
                        onPress={() => handleDeleteReceipt(item)}
                      >
                        {isDeleting ? (
                          <ActivityIndicator
                            size="small"
                            color={colors.danger}
                          />
                        ) : (
                          <>
                            <Ionicons
                              name="trash-outline"
                              size={15}
                              color={colors.danger}
                            />
                            <Text style={styles.deleteBtnText}>
                              {t("deleteReceiptBtn")}
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            }}
          />
        </>
      )}

      {/* Admin Generate Receipt Modal */}
      <Modal
        visible={createModalVisible}
        transparent
        animationType="fade"
        onRequestClose={closeCreateModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalBox}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderLeft}>
                <View style={styles.modalIconWrap}>
                  <Ionicons name="receipt" size={18} color={colors.success} />
                </View>
                <View>
                  <Text style={styles.modalTitle}>
                    {t("issueReceiptTitle")}
                  </Text>
                  <Text style={styles.modalSubtitle}>
                    {t("profileSubtitle")}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={closeCreateModal}
                style={styles.modalCloseBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.modalBody}
            >
              <Text style={styles.sectionHeading}>
                {t("residentDetailsSection")}
              </Text>

              <Text style={styles.label}>{t("plotNumberLabel")}</Text>
              <AppInput
                ref={plotNoRef}
                placeholder="e.g. A14 or B75"
                value={plotNo}
                onChangeText={(text) => {
                  setPlotNo(text);
                  clearFieldError("plotNo");
                }}
                autoCapitalize="characters"
                maxLength={6}
                returnKeyType="next"
                onSubmitEditing={() => payerNameRef.current?.focus()}
                style={
                  fieldErrors.plotNo
                    ? { borderColor: colors.danger }
                    : undefined
                }
              />
              {fieldErrors.plotNo ? (
                <View style={styles.inlineErrorRow}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={14}
                    color={colors.danger}
                  />
                  <Text style={styles.inlineErrorText}>
                    {fieldErrors.plotNo}
                  </Text>
                </View>
              ) : null}

              <Text style={styles.label}>{t("receivedFromLabel")}</Text>
              <AppInput
                ref={payerNameRef}
                placeholder="e.g. Rajeshbhai Patel"
                value={payerName}
                onChangeText={(text) => {
                  setPayerName(text.replace(/[^A-Za-z\u0A80-\u0AFF\s]/g, ""));
                  clearFieldError("payerName");
                }}
                returnKeyType="next"
                onSubmitEditing={() => {
                  if (isCustomPurpose) {
                    customPurposeRef.current?.focus();
                  } else {
                    amountRef.current?.focus();
                  }
                }}
                style={
                  fieldErrors.payerName
                    ? { borderColor: colors.danger }
                    : undefined
                }
              />
              {fieldErrors.payerName ? (
                <View style={styles.inlineErrorRow}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={14}
                    color={colors.danger}
                  />
                  <Text style={styles.inlineErrorText}>
                    {fieldErrors.payerName}
                  </Text>
                </View>
              ) : null}

              <Text style={styles.sectionHeading}>
                {t("paymentDetailsSection")}
              </Text>

              <Text style={styles.label}>{t("purposeLabel")}</Text>
              <TouchableOpacity
                style={styles.dropdownBtn}
                onPress={() => setPurposeModalVisible(true)}
                activeOpacity={0.75}
              >
                <Text style={styles.dropdownText}>
                  {getPurposeDisplay(selectedPurpose)}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={18}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>

              {isCustomPurpose && (
                <>
                  <AppInput
                    ref={customPurposeRef}
                    placeholder={t("customPurposePlaceholder")}
                    value={customPurpose}
                    onChangeText={(text) => {
                      setCustomPurpose(text);
                      clearFieldError("customPurpose");
                    }}
                    returnKeyType="next"
                    onSubmitEditing={() => amountRef.current?.focus()}
                    style={
                      fieldErrors.customPurpose
                        ? { borderColor: colors.danger }
                        : undefined
                    }
                  />
                  {fieldErrors.customPurpose ? (
                    <View style={styles.inlineErrorRow}>
                      <Ionicons
                        name="alert-circle-outline"
                        size={14}
                        color={colors.danger}
                      />
                      <Text style={styles.inlineErrorText}>
                        {fieldErrors.customPurpose}
                      </Text>
                    </View>
                  ) : null}
                </>
              )}

              <Text style={styles.label}>{t("amountLabel")}</Text>
              <AppInput
                ref={amountRef}
                placeholder="e.g. 5000"
                keyboardType="numeric"
                value={amount}
                onChangeText={(text) => {
                  setAmount(text);
                  clearFieldError("amount");
                }}
                returnKeyType="next"
                onSubmitEditing={() => generatedByRef.current?.focus()}
                style={
                  fieldErrors.amount
                    ? { borderColor: colors.danger }
                    : undefined
                }
              />
              {fieldErrors.amount ? (
                <View style={styles.inlineErrorRow}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={14}
                    color={colors.danger}
                  />
                  <Text style={styles.inlineErrorText}>
                    {fieldErrors.amount}
                  </Text>
                </View>
              ) : null}

              <Text style={styles.label}>{t("paymentModeLabel")}</Text>
              <View style={styles.modeGrid}>
                {PAYMENT_MODES.map((m) => {
                  const selected = paymentMode === m.value;
                  return (
                    <TouchableOpacity
                      key={m.value}
                      style={[
                        styles.modeCard,
                        selected && styles.modeCardActive,
                      ]}
                      activeOpacity={0.8}
                      onPress={() => setPaymentMode(m.value)}
                    >
                      <Ionicons
                        name={m.icon}
                        size={16}
                        color={selected ? "#ffffff" : colors.primary}
                      />
                      <Text
                        style={[
                          styles.modeCardText,
                          selected && styles.modeCardTextActive,
                        ]}
                        numberOfLines={1}
                      >
                        {isGujarati ? m.gu : m.value}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.label}>{t("collectedByInputLabel")}</Text>
              <View style={styles.inputWithClearWrapper}>
                <AppInput
                  ref={generatedByRef}
                  placeholder="e.g. Rameshbhai Shah (B12)"
                  value={generatedBy}
                  onChangeText={(text) => {
                    setGeneratedBy(
                      text.replace(/[^A-Za-z\u0A80-\u0AFF\s]/g, ""),
                    );
                    clearFieldError("generatedBy");
                  }}
                  returnKeyType="next"
                  onSubmitEditing={() =>
                    transactionRefInputRef.current?.focus()
                  }
                  style={[
                    generatedBy.length > 0 ? styles.inputWithClear : undefined,
                    fieldErrors.generatedBy
                      ? { borderColor: colors.danger }
                      : undefined,
                  ]}
                />
                {generatedBy.length > 0 && (
                  <TouchableOpacity
                    onPress={() => {
                      setGeneratedBy("");
                      clearFieldError("generatedBy");
                      generatedByRef.current?.focus();
                    }}
                    style={styles.inputClearBtn}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons
                      name="close-circle"
                      size={18}
                      color={colors.muted}
                    />
                  </TouchableOpacity>
                )}
              </View>
              {fieldErrors.generatedBy ? (
                <View style={styles.inlineErrorRow}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={14}
                    color={colors.danger}
                  />
                  <Text style={styles.inlineErrorText}>
                    {fieldErrors.generatedBy}
                  </Text>
                </View>
              ) : null}

              <Text style={styles.label}>{t("transactionRefLabel")}</Text>
              <AppInput
                ref={transactionRefInputRef}
                placeholder={t("transactionRefPlaceholder")}
                value={transactionRef}
                onChangeText={setTransactionRef}
                returnKeyType="done"
                onSubmitEditing={handleSaveReceipt}
              />

              {serverError ? (
                <View style={styles.inlineErrorRow}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={14}
                    color={colors.danger}
                  />
                  <Text style={styles.inlineErrorText}>{serverError}</Text>
                </View>
              ) : null}
            </ScrollView>

            {/* Modal Footer */}
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={closeCreateModal}
                disabled={submitting}
              >
                <Text style={styles.cancelText}>{t("cancel")}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
                onPress={handleSaveReceipt}
                disabled={submitting}
                activeOpacity={0.85}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={18}
                      color="#ffffff"
                    />
                    <Text style={styles.submitBtnText}>
                      {t("saveReceiptBtn")}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Purpose Selection Dropdown Modal */}
      <Modal
        visible={purposeModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPurposeModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setPurposeModalVisible(false)}
        >
          <View
            style={styles.purposeModalBox}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.purposeModalHeader}>
              <Text style={styles.modalTitle}>{t("selectPurposeTitle")}</Text>
              <TouchableOpacity onPress={() => setPurposeModalVisible(false)}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 350 }}>
              {PURPOSE_OPTIONS.map((option) => {
                const isSelected = selectedPurpose === option.value;
                return (
                  <TouchableOpacity
                    key={option.value}
                    style={[
                      styles.optionItem,
                      isSelected && styles.optionItemActive,
                    ]}
                    onPress={() => {
                      setSelectedPurpose(option.value);
                      const isOther = option.value === "Other (Custom)...";
                      if (!isOther) {
                        setCustomPurpose("");
                        clearFieldError("customPurpose");
                      }
                      setPurposeModalVisible(false);
                      setTimeout(() => {
                        if (isOther) {
                          customPurposeRef.current?.focus();
                        } else {
                          amountRef.current?.focus();
                        }
                      }, 150);
                    }}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        isSelected && styles.optionTextActive,
                      ]}
                    >
                      {isGujarati ? option.gu : option.value}
                    </Text>
                    {isSelected && (
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color={colors.primary}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    center: {
      flex: 1,
      backgroundColor: colors.background,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: spacing.xl,
    },
    loadingText: {
      marginTop: spacing.md,
      fontSize: 14,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    headerRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 10,
      marginTop: spacing.md,
      marginBottom: spacing.md,
    },
    titleGroup: {
      flex: 1,
      minWidth: 0,
    },
    header: {
      fontSize: 22,
      fontWeight: "800",
      color: colors.text,
      letterSpacing: -0.35,
    },
    subHeaderLabel: {
      fontSize: 12.5,
      fontWeight: "500",
      color: colors.muted,
      marginTop: 2,
    },
    newReceiptBtn: {
      flexShrink: 0,
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: colors.primary,
      paddingLeft: 8,
      paddingRight: 14,
      paddingVertical: 8,
      borderRadius: radius.full,
      elevation: 2,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.22,
      shadowRadius: 4,
    },
    newReceiptIconCircle: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: "#ffffff",
      alignItems: "center",
      justifyContent: "center",
    },
    newReceiptBtnText: {
      color: "#ffffff",
      fontWeight: "700",
      fontSize: 13,
      letterSpacing: 0.15,
    },
    signInCard: {
      alignItems: "center",
      paddingVertical: spacing.xl,
      paddingHorizontal: spacing.lg,
      marginTop: spacing.sm,
    },
    lockCircle: {
      width: 58,
      height: 58,
      borderRadius: radius.full,
      backgroundColor: colors.primaryLight,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: spacing.md,
    },
    signInTitle: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.text,
      letterSpacing: -0.2,
      marginBottom: 6,
    },
    helperText: {
      fontSize: 14,
      color: colors.textSecondary,
      lineHeight: 21,
      textAlign: "center",
    },
    summaryStrip: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: 14,
      paddingVertical: 10,
      marginBottom: spacing.sm,
    },
    summaryLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    summaryIconBox: {
      width: 34,
      height: 34,
      borderRadius: radius.md,
      backgroundColor: colors.successLight,
      alignItems: "center",
      justifyContent: "center",
    },
    summaryLabel: {
      fontSize: 11.5,
      fontWeight: "600",
      color: colors.muted,
    },
    summaryValue: {
      fontSize: 17,
      fontWeight: "800",
      color: colors.success,
      letterSpacing: -0.2,
    },
    summaryRight: {
      alignItems: "flex-end",
    },
    summaryCountLabel: {
      fontSize: 11.5,
      fontWeight: "600",
      color: colors.muted,
    },
    summaryCountValue: {
      fontSize: 16,
      fontWeight: "800",
      color: colors.text,
    },
    searchWrapper: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      marginBottom: spacing.md,
    },
    searchIcon: {
      marginRight: 8,
    },
    searchInput: {
      flex: 1,
      paddingVertical: 10,
      fontSize: 14,
      color: colors.text,
    },
    clearBtn: {
      paddingLeft: 6,
    },
    filterContainer: {
      marginBottom: spacing.md,
    },
    filterScroll: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    filterPill: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: radius.full,
    },
    filterPillActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    filterPillText: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    filterPillTextActive: {
      color: "#ffffff",
      fontWeight: "700",
    },
    emptyCard: {
      alignItems: "center",
      paddingVertical: spacing.xl,
    },
    emptyIconCircle: {
      width: 54,
      height: 54,
      borderRadius: 27,
      backgroundColor: colors.primaryLight,
      alignItems: "center",
      justifyContent: "center",
    },
    emptyTitle: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
      marginTop: spacing.md,
    },
    emptySub: {
      fontSize: 13.5,
      color: colors.muted,
      marginTop: 4,
      textAlign: "center",
      lineHeight: 19,
      paddingHorizontal: spacing.md,
    },
    cardTopRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 8,
    },
    rcpBadgeGroup: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    plotPill: {
      backgroundColor: colors.primaryLight,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: radius.sm,
    },
    plotPillText: {
      fontSize: 11.5,
      fontWeight: "800",
      color: colors.primary,
      letterSpacing: 0.2,
    },
    rcpNo: {
      fontWeight: "700",
      color: colors.muted,
      fontSize: 12,
    },
    amountPill: {
      backgroundColor: colors.successLight,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radius.sm,
    },
    amountText: {
      fontWeight: "800",
      color: colors.success,
      fontSize: 15,
    },
    payer: {
      fontSize: 16.5,
      fontWeight: "700",
      color: colors.text,
      letterSpacing: -0.15,
    },
    purposeRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 4,
    },
    purposeText: {
      fontSize: 13.5,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    metaStrip: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 10,
      marginTop: 10,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    metaItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    metaText: {
      fontSize: 12,
      color: colors.muted,
      fontWeight: "500",
    },
    collectorText: {
      fontSize: 12,
      color: colors.primary,
      fontWeight: "600",
    },
    refChip: {
      backgroundColor: colors.inputBg,
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: radius.sm,
      maxWidth: 160,
    },
    refChipText: {
      fontSize: 11.5,
      color: colors.textSecondary,
      fontWeight: "600",
    },
    cardActions: {
      flexDirection: "row",
      gap: spacing.sm,
      marginTop: spacing.md,
    },
    downloadBtn: {
      flex: 1.3,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: colors.primary,
      paddingVertical: 10,
      borderRadius: radius.md,
    },
    downloadText: {
      color: "#ffffff",
      fontWeight: "700",
      fontSize: 13.5,
      letterSpacing: 0.15,
    },
    shareBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: colors.primaryLight,
      paddingVertical: 10,
      borderRadius: radius.md,
    },
    shareText: {
      color: colors.primary,
      fontWeight: "700",
      fontSize: 13.5,
      letterSpacing: 0.15,
    },
    adminActionRow: {
      flexDirection: "row",
      marginTop: spacing.sm,
      paddingTop: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    deleteBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: colors.dangerLight,
      paddingVertical: 9,
      borderRadius: radius.md,
    },
    deleteBtnText: {
      color: colors.danger,
      fontWeight: "700",
      fontSize: 13.5,
      letterSpacing: 0.15,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(15, 23, 42, 0.6)",
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 18,
    },
    modalBox: {
      width: "100%",
      maxWidth: 430,
      maxHeight: "88%",
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      overflow: "hidden",
      elevation: 10,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.2,
      shadowRadius: 14,
    },
    modalHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    modalHeaderLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    modalIconWrap: {
      width: 36,
      height: 36,
      borderRadius: radius.md,
      backgroundColor: colors.successLight,
      alignItems: "center",
      justifyContent: "center",
    },
    modalTitle: {
      fontSize: 17,
      fontWeight: "700",
      color: colors.text,
      letterSpacing: -0.2,
    },
    modalSubtitle: {
      fontSize: 12,
      fontWeight: "500",
      color: colors.muted,
      marginTop: 1,
    },
    modalCloseBtn: {
      width: 30,
      height: 30,
      borderRadius: radius.full,
      backgroundColor: colors.background,
      alignItems: "center",
      justifyContent: "center",
    },
    modalBody: {
      padding: 18,
      paddingBottom: 8,
    },
    sectionHeading: {
      fontSize: 11,
      fontWeight: "800",
      letterSpacing: 0.7,
      color: colors.primary,
      marginBottom: 8,
      marginTop: 4,
    },
    label: {
      fontSize: 12.5,
      fontWeight: "600",
      color: colors.textSecondary,
      marginBottom: 5,
    },
    dropdownBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: 12,
      backgroundColor: colors.inputBg,
      marginBottom: spacing.md,
    },
    dropdownText: {
      fontSize: 14,
      color: colors.text,
      fontWeight: "600",
    },
    modeGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: spacing.md,
    },
    modeCard: {
      width: "48.5%",
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.inputBg,
      paddingHorizontal: 10,
      paddingVertical: 10,
      borderRadius: radius.md,
    },
    modeCardActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    modeCardText: {
      flex: 1,
      fontSize: 13,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    modeCardTextActive: {
      color: "#ffffff",
      fontWeight: "700",
    },
    inputWithClearWrapper: {
      position: "relative",
      justifyContent: "center",
    },
    inputWithClear: {
      paddingRight: 38,
    },
    inputClearBtn: {
      position: "absolute",
      right: 12,
      top: 13,
    },
    inlineErrorRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: -6,
      marginBottom: 10,
    },
    inlineErrorText: {
      flexShrink: 1,
      fontSize: 12,
      fontWeight: "600",
      color: colors.danger,
      lineHeight: 16,
    },
    modalFooter: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    cancelBtn: {
      flex: 1,
      paddingVertical: 11,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    cancelText: {
      color: colors.textSecondary,
      fontWeight: "600",
      fontSize: 13.5,
    },
    submitBtn: {
      flex: 1.6,
      flexDirection: "row",
      gap: 6,
      backgroundColor: colors.success,
      paddingVertical: 11,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    submitBtnText: {
      color: "#ffffff",
      fontWeight: "700",
      fontSize: 13.5,
      letterSpacing: 0.15,
    },
    purposeModalBox: {
      width: "100%",
      maxWidth: 400,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      padding: spacing.md,
      elevation: 12,
    },
    purposeModalHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingBottom: spacing.sm,
      marginBottom: spacing.xs,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    optionItem: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 12,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.md,
    },
    optionItemActive: {
      backgroundColor: colors.primaryLight,
    },
    optionText: {
      fontSize: 14.5,
      color: colors.text,
    },
    optionTextActive: {
      fontWeight: "700",
      color: colors.primary,
    },
  });
