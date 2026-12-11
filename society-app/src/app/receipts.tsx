import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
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

const API_URL = `${API_BASE_URL}/receipts`;

const PURPOSE_OPTIONS = [
  "Annual Maintenance 2026",
  "Navratri / Festival Fund",
  "Temple / Ganesh Utsav Fund",
  "Development / Repair Fund",
  "Other (Custom)...",
] as const;

type PaymentMode = "Cash" | "UPI" | "Cheque" | "Bank Transfer";

const PAYMENT_MODES: {
  value: PaymentMode;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { value: "Cash", icon: "cash-outline" },
  { value: "UPI", icon: "phone-portrait-outline" },
  { value: "Cheque", icon: "document-text-outline" },
  { value: "Bank Transfer", icon: "business-outline" },
];

interface Receipt extends ReceiptData {
  _id: string;
}

type ReceiptFilter = "ALL" | "MY_PLOT";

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
  const [busyReceiptId, setBusyReceiptId] = useState<string | null>(null);
  const [deletingReceiptId, setDeletingReceiptId] = useState<string | null>(
    null,
  );

  const defaultCollector = useMemo(() => {
    if (residentName && residentPlotNo) {
      return `${residentName} (${residentPlotNo})`;
    }
    if (residentName) return residentName;
    if (residentPlotNo) return `Committee (${residentPlotNo})`;
    return "";
  }, [residentName, residentPlotNo]);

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
    const cleanPlot = plotNo.trim().toUpperCase();
    const cleanPayer = payerName.trim();
    const cleanCollector = generatedBy.trim();
    const numericAmount = Number(amount.trim());

    if (!cleanPlot || !cleanPayer || !amount.trim() || !cleanCollector) {
      showAlert(
        "Missing Info",
        "Plot No, Payer Name, Amount, and Collected By are required.",
      );
      return;
    }

    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      showAlert(
        "Invalid Amount",
        "Please enter a valid amount greater than ₹0.",
      );
      return;
    }

    if (!finalPurpose) {
      showAlert("Missing Info", "Please enter a custom purpose.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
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
        throw new Error("Server is waking up. Please try again in a moment.");
      }

      if (!res.ok) {
        throw new Error(saved.error || "Failed to save receipt");
      }

      setCreateModalVisible(false);
      resetForm();
      fetchReceipts();
      showAlert(
        "Receipt Saved",
        `Receipt ${saved.receiptNo || ""} for Plot ${cleanPlot} has been saved.`,
      );
    } catch (err: any) {
      showAlert("Could Not Save", err.message || "Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteReceipt = (receipt: Receipt) => {
    if (!isAdmin) return;

    const rcpLabel = receipt.receiptNo ? ` (${receipt.receiptNo})` : "";
    showAlert(
      "Delete Receipt?",
      `Are you sure you want to delete Receipt${rcpLabel} for Plot ${receipt.plotNo} (₹${receipt.amount.toLocaleString("en-IN")})? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setDeletingReceiptId(receipt._id);
            try {
              const res = await fetch(`${API_URL}/${receipt._id}`, {
                method: "DELETE",
                headers: {
                  "x-admin-pin": adminPin,
                },
              });

              const rawText = await res.text();
              let data: any = {};
              try {
                data = JSON.parse(rawText);
              } catch {
                throw new Error(
                  "Server is waking up. Please try again in a moment.",
                );
              }

              if (!res.ok) {
                throw new Error(data.error || "Failed to delete receipt");
              }

              setReceipts((prev) => prev.filter((r) => r._id !== receipt._id));
            } catch (err: any) {
              showAlert("Could Not Delete", err.message || "Please try again.");
            } finally {
              setDeletingReceiptId(null);
            }
          },
        },
      ],
    );
  };

  const handleDownload = async (receipt: Receipt) => {
    setBusyReceiptId(receipt._id);
    try {
      await downloadReceiptPdf(receipt);
    } catch (err: any) {
      showAlert("Download Failed", err.message || "Could not save PDF.");
    } finally {
      setBusyReceiptId(null);
    }
    showAlert;
  };

  const handleShare = async (receipt: Receipt) => {
    setBusyReceiptId(receipt._id);
    try {
      await generateAndShareReceipt(receipt);
    } catch (err: any) {
      showAlert("Share Failed", err.message || "Could not share PDF.");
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

  if (loading && receipts.length === 0 && canAccess) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.loadingText}>Loading maintenance receipts...</Text>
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
            Maintenance Receipts
          </Text>
          <Text style={styles.subHeaderLabel} numberOfLines={1}>
            {isAdmin
              ? "Krishna Parivaar • Payment Ledger"
              : residentPlotNo
                ? `Plot ${residentPlotNo} • Your Payment Receipts`
                : "Krishna Parivaar • Payment Ledger"}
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
            <Text style={styles.newReceiptBtnText}>New Receipt</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Sign-in Gate if neither signed in as resident nor admin */}
      {!canAccess ? (
        <View style={[sharedStyles.card, styles.signInCard]}>
          <View style={styles.lockCircle}>
            <Ionicons name="receipt-outline" size={30} color={colors.primary} />
          </View>
          <Text style={styles.signInTitle}>View Your Plot Receipts</Text>
          <Text style={styles.helperText}>
            Sign in with your Krishna Parivaar Plot No to view and download your
            official maintenance receipts.
          </Text>
          <TouchableOpacity
            style={[
              sharedStyles.primaryBtn,
              { width: "100%", marginTop: spacing.md },
            ]}
            onPress={openLoginModal}
            activeOpacity={0.85}
          >
            <Text style={sharedStyles.primaryBtnText}>
              Sign In with Plot No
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
                      ? `Plot ${residentPlotNo} Paid`
                      : "Total Recorded"}
                  </Text>
                  <Text style={styles.summaryValue}>
                    ₹{totalCollected.toLocaleString("en-IN")}
                  </Text>
                </View>
              </View>

              <View style={styles.summaryRight}>
                <Text style={styles.summaryCountLabel}>Receipts</Text>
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
                  ? "Search plot, payer, collector, or receipt no..."
                  : "Search receipt no, purpose, or payment mode..."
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
                    { key: "ALL", label: "All Receipts" },
                    {
                      key: "MY_PLOT",
                      label: `My Plot (${residentPlotNo})`,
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
                <Text style={styles.emptyTitle}>No receipts found</Text>
                <Text style={styles.emptySub}>
                  {search.trim() || (isAdmin && filter !== "ALL")
                    ? "Try clearing your search or switching filter tabs above."
                    : isAdmin
                      ? "No maintenance receipts have been issued yet."
                      : `No receipts found for Plot ${residentPlotNo} yet.`}
                </Text>
              </View>
            }
            renderItem={({ item }: { item: Receipt }) => {
              const isBusy = busyReceiptId === item._id;
              const isDeleting = deletingReceiptId === item._id;
              const isRowDisabled = isBusy || isDeleting;
              const formattedDate = item.createdAt
                ? new Date(item.createdAt).toLocaleDateString("en-IN", {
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
                          Plot {item.plotNo}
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
                    <Text style={styles.purposeText}>{item.purpose}</Text>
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
                      <Text style={styles.metaText}>{item.paymentMode}</Text>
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
                          Collected by {item.generatedBy}
                        </Text>
                      </View>
                    ) : null}

                    {item.transactionRef ? (
                      <View style={styles.refChip}>
                        <Text numberOfLines={1} style={styles.refChipText}>
                          Ref: {item.transactionRef}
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
                          <Text style={styles.downloadText}>Download PDF</Text>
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
                      <Text style={styles.shareText}>Share</Text>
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
                              Delete Receipt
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
                  <Text style={styles.modalTitle}>Issue Digital Receipt</Text>
                  <Text style={styles.modalSubtitle}>Krishna Parivaar</Text>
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
              <Text style={styles.sectionHeading}>RESIDENT DETAILS</Text>

              <Text style={styles.label}>Plot Number *</Text>
              <AppInput
                ref={plotNoRef}
                placeholder="e.g. A14 or B75"
                value={plotNo}
                onChangeText={setPlotNo}
                autoCapitalize="characters"
                maxLength={6}
                returnKeyType="next"
                onSubmitEditing={() => payerNameRef.current?.focus()}
              />

              <Text style={styles.label}>Received From (Full Name) *</Text>
              <AppInput
                ref={payerNameRef}
                placeholder="e.g. Rajeshbhai Patel"
                value={payerName}
                onChangeText={setPayerName}
                returnKeyType="next"
                onSubmitEditing={() => {
                  if (isCustomPurpose) {
                    customPurposeRef.current?.focus();
                  } else {
                    amountRef.current?.focus();
                  }
                }}
              />

              <Text style={styles.sectionHeading}>PAYMENT DETAILS</Text>

              <Text style={styles.label}>Purpose *</Text>
              <TouchableOpacity
                style={styles.dropdownBtn}
                onPress={() => setPurposeModalVisible(true)}
                activeOpacity={0.75}
              >
                <Text style={styles.dropdownText}>{selectedPurpose}</Text>
                <Ionicons
                  name="chevron-down"
                  size={18}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>

              {isCustomPurpose && (
                <AppInput
                  ref={customPurposeRef}
                  placeholder="Write custom purpose..."
                  value={customPurpose}
                  onChangeText={setCustomPurpose}
                  returnKeyType="next"
                  onSubmitEditing={() => amountRef.current?.focus()}
                />
              )}

              <Text style={styles.label}>Amount (₹) *</Text>
              <AppInput
                ref={amountRef}
                placeholder="e.g. 5000"
                keyboardType="numeric"
                value={amount}
                onChangeText={setAmount}
                returnKeyType="next"
                onSubmitEditing={() => generatedByRef.current?.focus()}
              />

              <Text style={styles.label}>Payment Mode *</Text>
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
                      >
                        {m.value}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.label}>
                Collected By (Committee Member) *
              </Text>
              <View style={styles.inputWithClearWrapper}>
                <AppInput
                  ref={generatedByRef}
                  placeholder="e.g. Rameshbhai Shah (B12)"
                  value={generatedBy}
                  onChangeText={setGeneratedBy}
                  returnKeyType="next"
                  onSubmitEditing={() =>
                    transactionRefInputRef.current?.focus()
                  }
                  style={
                    generatedBy.length > 0 ? styles.inputWithClear : undefined
                  }
                />
                {generatedBy.length > 0 && (
                  <TouchableOpacity
                    onPress={() => {
                      setGeneratedBy("");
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

              <Text style={styles.label}>
                Transaction / Cheque Reference (Optional)
              </Text>
              <AppInput
                ref={transactionRefInputRef}
                placeholder="UPI Ref ID / Cheque No"
                value={transactionRef}
                onChangeText={setTransactionRef}
                returnKeyType="done"
                onSubmitEditing={handleSaveReceipt}
              />
            </ScrollView>

            {/* Modal Footer */}
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={closeCreateModal}
                disabled={submitting}
              >
                <Text style={styles.cancelText}>Cancel</Text>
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
                    <Text style={styles.submitBtnText}>Save Receipt</Text>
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
              <Text style={styles.modalTitle}>Select Payment Purpose</Text>
              <TouchableOpacity onPress={() => setPurposeModalVisible(false)}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 350 }}>
              {PURPOSE_OPTIONS.map((option) => {
                const isSelected = selectedPurpose === option;
                return (
                  <TouchableOpacity
                    key={option}
                    style={[
                      styles.optionItem,
                      isSelected && styles.optionItemActive,
                    ]}
                    onPress={() => {
                      setSelectedPurpose(option);
                      const isOther = option === "Other (Custom)...";
                      if (!isOther) {
                        setCustomPurpose("");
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
                      {option}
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
