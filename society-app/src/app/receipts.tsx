import { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
  ScrollView,
  Modal,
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
import { AppInput } from "../components/AppInput";
import { ThemeColors, spacing, radius } from "../theme";
import { API_BASE_URL } from "../config/api";

const API_URL = `${API_BASE_URL}/receipts`;

const PURPOSE_OPTIONS = [
  "Annual Maintenance 2026",
  "Monthly Maintenance",
  "Navratri / Festival Fund",
  "Temple / Ganesh Utsav Fund",
  "Water & Borewell Maintenance",
  "Security & Streetlight Fund",
  "Development / Repair Fund",
  "Other (Custom)...",
] as const;

interface Receipt extends ReceiptData {
  _id: string;
}

export default function ReceiptsScreen() {
  const { isAdmin, adminPin } = useAuth();
  const { colors, sharedStyles } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [plotNo, setPlotNo] = useState("");
  const [payerName, setPayerName] = useState("");
  const [selectedPurpose, setSelectedPurpose] = useState<string>(
    "Annual Maintenance 2026",
  );
  const [customPurpose, setCustomPurpose] = useState("");
  const [purposeModalVisible, setPurposeModalVisible] = useState(false);
  const [amount, setAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState<
    "UPI" | "Cash" | "Cheque" | "Bank Transfer"
  >("UPI");
  const [transactionRef, setTransactionRef] = useState("");

  const isCustomPurpose = selectedPurpose === "Other (Custom)...";
  const finalPurpose = isCustomPurpose
    ? customPurpose.trim()
    : selectedPurpose;

  const fetchReceipts = async () => {
    try {
      const res = await fetch(API_URL);
      const data = await res.json();
      setReceipts(data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchReceipts();
  }, []);

  const handleCreateAndShare = async () => {
    if (!plotNo.trim() || !payerName.trim() || !amount.trim()) {
      Alert.alert(
        "Missing Info",
        "Plot No, Payer Name, and Amount are required.",
      );
      return;
    }

    if (!finalPurpose) {
      Alert.alert("Missing Info", "Please enter a custom purpose.");
      return;
    }

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-pin": adminPin,
        },
        body: JSON.stringify({
          plotNo: plotNo.trim(),
          payerName: payerName.trim(),
          category: "Maintenance",
          purpose: finalPurpose,
          amount: Number(amount),
          paymentMode,
          transactionRef: transactionRef.trim(),
        }),
      });

      const saved: Receipt = await res.json();
      if (!res.ok)
        throw new Error((saved as any).error || "Failed to create receipt");

      setPlotNo("");
      setPayerName("");
      setCustomPurpose("");
      setAmount("");
      setTransactionRef("");
      fetchReceipts();

      await generateAndShareReceipt(saved);
    } catch (err: any) {
      Alert.alert("Error", err.message);
    }
  };

  const handleDownload = async (receipt: Receipt) => {
    try {
      await downloadReceiptPdf(receipt);
    } catch (err: any) {
      Alert.alert("Download Failed", err.message || "Could not save PDF.");
    }
  };

  const handleShare = async (receipt: Receipt) => {
    try {
      await generateAndShareReceipt(receipt);
    } catch (err: any) {
      Alert.alert("Share Failed", err.message || "Could not share PDF.");
    }
  };

  return (
    <SafeAreaView style={sharedStyles.screenContainer}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        {isAdmin && (
          <>
            <Text style={styles.header}>Generate Receipt</Text>
            <View style={sharedStyles.card}>
              <Text style={styles.label}>Plot No</Text>
              <AppInput
                placeholder="e.g. A14 or B113"
                value={plotNo}
                onChangeText={setPlotNo}
                autoCapitalize="characters"
              />

              <Text style={styles.label}>Received From</Text>
              <AppInput
                placeholder="e.g. Rajeshbhai Patel"
                value={payerName}
                onChangeText={setPayerName}
              />

              <Text style={styles.label}>Purpose</Text>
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
                  placeholder="Write custom purpose..."
                  value={customPurpose}
                  onChangeText={setCustomPurpose}
                />
              )}

              <Text style={styles.label}>Amount (₹)</Text>
              <AppInput
                placeholder="e.g. 5000"
                keyboardType="numeric"
                value={amount}
                onChangeText={setAmount}
              />

              <Text style={styles.label}>Payment Mode</Text>
              <View style={styles.row}>
                {(["UPI", "Cash", "Cheque", "Bank Transfer"] as const).map(
                  (mode) => (
                    <TouchableOpacity
                      key={mode}
                      style={[
                        styles.modeBtn,
                        paymentMode === mode && styles.modeBtnActive,
                      ]}
                      onPress={() => setPaymentMode(mode)}
                    >
                      <Text
                        style={{
                          color:
                            paymentMode === mode
                              ? "#ffffff"
                              : colors.textSecondary,
                          fontSize: 12,
                          fontWeight: "600",
                        }}
                      >
                        {mode}
                      </Text>
                    </TouchableOpacity>
                  ),
                )}
              </View>

              <Text style={styles.label}>Transaction / Cheque Reference</Text>
              <AppInput
                placeholder="UPI Ref / Cheque No (Optional)"
                value={transactionRef}
                onChangeText={setTransactionRef}
              />

              <TouchableOpacity
                style={[sharedStyles.primaryBtn, styles.submitBtn]}
                onPress={handleCreateAndShare}
              >
                <Text style={sharedStyles.primaryBtnText}>
                  Save & Share PDF Receipt
                </Text>
              </TouchableOpacity>
            </View>
          </>
        )}

        <Text style={styles.subHeader}>
          Recent Receipts ({receipts.length})
        </Text>
        <FlatList
          data={receipts}
          scrollEnabled={false}
          keyExtractor={(item: Receipt) => item._id}
          renderItem={({ item }: { item: Receipt }) => (
            <View style={sharedStyles.card}>
              <View style={styles.cardRow}>
                <Text style={styles.rcpNo}>
                  {item.receiptNo} • Plot {item.plotNo}
                </Text>
                <Text style={styles.amount}>
                  ₹{item.amount.toLocaleString("en-IN")}
                </Text>
              </View>
              <Text style={styles.payer}>{item.payerName}</Text>
              <Text style={styles.meta}>
                {item.purpose} • {item.paymentMode}
              </Text>

              <View style={styles.cardActions}>
                <TouchableOpacity
                  style={styles.downloadBtn}
                  onPress={() => handleDownload(item)}
                >
                  <Ionicons
                    name="download-outline"
                    size={16}
                    color="#ffffff"
                  />
                  <Text style={styles.downloadText}>Download PDF</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.shareBtn}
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
            </View>
          )}
        />
      </ScrollView>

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
            style={styles.modalBox}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Purpose</Text>
              <TouchableOpacity onPress={() => setPurposeModalVisible(false)}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 340 }}>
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
                      if (option !== "Other (Custom)...") {
                        setCustomPurpose("");
                      }
                      setPurposeModalVisible(false);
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
    header: {
      fontSize: 22,
      fontWeight: "700",
      marginVertical: spacing.md,
      color: colors.text,
    },
    subHeader: {
      fontSize: 18,
      fontWeight: "700",
      marginTop: spacing.md,
      marginBottom: spacing.sm,
      color: colors.text,
    },
    label: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.textSecondary,
      marginBottom: spacing.xs,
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
      fontSize: 15,
      color: colors.text,
      fontWeight: "500",
    },
    row: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.sm,
      marginBottom: spacing.md,
    },
    modeBtn: {
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.inputBg,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: radius.md,
    },
    modeBtnActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    submitBtn: {
      backgroundColor: colors.success,
      marginTop: spacing.xs,
    },
    cardRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    rcpNo: {
      fontWeight: "700",
      color: colors.primary,
      fontSize: 14,
    },
    amount: {
      fontWeight: "800",
      color: colors.success,
      fontSize: 16,
    },
    payer: {
      fontWeight: "600",
      color: colors.text,
      marginTop: 2,
    },
    meta: {
      color: colors.muted,
      fontSize: 13,
      marginTop: 2,
    },
    cardActions: {
      flexDirection: "row",
      gap: spacing.sm,
      marginTop: spacing.md,
    },
    downloadBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: colors.primary,
      paddingVertical: 9,
      borderRadius: radius.md,
    },
    downloadText: {
      color: "#ffffff",
      fontWeight: "600",
      fontSize: 13,
    },
    shareBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: colors.primaryLight,
      paddingVertical: 9,
      borderRadius: radius.md,
    },
    shareText: {
      color: colors.primary,
      fontWeight: "600",
      fontSize: 13,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.55)",
      justifyContent: "center",
      paddingHorizontal: spacing.lg,
    },
    modalBox: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      padding: spacing.md,
      elevation: 6,
    },
    modalHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingBottom: spacing.sm,
      marginBottom: spacing.xs,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    modalTitle: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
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
      fontSize: 15,
      color: colors.text,
    },
    optionTextActive: {
      fontWeight: "700",
      color: colors.primary,
    },
  });