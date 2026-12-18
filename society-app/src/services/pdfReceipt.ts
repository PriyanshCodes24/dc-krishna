import { Alert, Platform } from "react-native";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system/legacy";
import Constants from "expo-constants";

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

const notify = (
  onAlert: AlertHandler | undefined,
  title: string,
  message: string,
  variant: "success" | "info" = "success",
) => {
  if (onAlert) {
    onAlert(title, message, undefined, { variant });
  } else {
    Alert.alert(title, message);
  }
};

const buildReceiptBase64 = async (receipt: ReceiptData): Promise<string> => {
  const dateStr = new Date(receipt.createdAt || Date.now()).toLocaleDateString(
    "en-IN",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
    },
  );

  const html = `
    <html>
      <body style="font-family: Helvetica, Arial, sans-serif; padding: 36px; background-color: #f8fafc; color: #111827; margin: 0;">
        <div style="max-width: 620px; margin: 0 auto; background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 12px; overflow: hidden;">
          
          <!-- Letterhead Header -->
          <div style="background-color: #1e3a8a; padding: 26px 24px; text-align: center; color: #ffffff;">
            <h1 style="margin: 0; font-size: 22px; letter-spacing: 1.5px; font-weight: 800;">KRISHNA PARIVAAR</h1>
            <p style="margin: 4px 0 0; font-size: 13px; font-weight: 700; color: #93c5fd; letter-spacing: 1.2px; text-transform: uppercase;">
              DHARTI CITY
            </p>
            <p style="margin: 8px 0 0; font-size: 12px; color: #dbeafe; letter-spacing: 0.6px; text-transform: uppercase;">
              Official ${receipt.category} Receipt
            </p>
          </div>

          <!-- Meta Strip -->
          <div style="background-color: #f1f5f9; padding: 12px 28px; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center;">
            <span style="font-size: 13px; color: #334155;"><strong>Receipt No:</strong> ${receipt.receiptNo}</span>
            <span style="font-size: 13px; color: #334155;"><strong>Date:</strong> ${dateStr}</span>
          </div>

          <!-- Receipt Details Body -->
          <div style="padding: 24px 28px;">
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
              <tr>
                <td style="padding: 12px 0; border-bottom: 1px solid #f1f5f9; color: #64748b; width: 42%;">Plot / House No</td>
                <td style="padding: 12px 0; border-bottom: 1px solid #f1f5f9; text-align: right; font-weight: 700; color: #0f172a;">${receipt.plotNo}</td>
              </tr>
              <tr>
                <td style="padding: 12px 0; border-bottom: 1px solid #f1f5f9; color: #64748b;">Received From</td>
                <td style="padding: 12px 0; border-bottom: 1px solid #f1f5f9; text-align: right; font-weight: 600; color: #0f172a;">${receipt.payerName}</td>
              </tr>
              <tr>
                <td style="padding: 12px 0; border-bottom: 1px solid #f1f5f9; color: #64748b;">Purpose</td>
                <td style="padding: 12px 0; border-bottom: 1px solid #f1f5f9; text-align: right; color: #0f172a;">${receipt.purpose}</td>
              </tr>
              <tr>
                <td style="padding: 12px 0; border-bottom: 1px solid #f1f5f9; color: #64748b;">Payment Mode</td>
                <td style="padding: 12px 0; border-bottom: 1px solid #f1f5f9; text-align: right; color: #0f172a;">${receipt.paymentMode}</td>
              </tr>
              ${
                receipt.transactionRef
                  ? `<tr>
                      <td style="padding: 12px 0; border-bottom: 1px solid #f1f5f9; color: #64748b;">Transaction Ref</td>
                      <td style="padding: 12px 0; border-bottom: 1px solid #f1f5f9; text-align: right; color: #0f172a;">${receipt.transactionRef}</td>
                    </tr>`
                  : ""
              }
              ${
                receipt.generatedBy
                  ? `<tr>
                      <td style="padding: 12px 0; border-bottom: 1px solid #f1f5f9; color: #64748b;">Collected By</td>
                      <td style="padding: 12px 0; border-bottom: 1px solid #f1f5f9; text-align: right; color: #0f172a;">${receipt.generatedBy}</td>
                    </tr>`
                  : ""
              }
            </table>

            <!-- Highlighted Amount & Status Box -->
            <div style="margin-top: 22px; background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; padding: 16px 20px; display: flex; justify-content: space-between; align-items: center;">
              <div>
                <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.8px; color: #15803d; font-weight: 700;">Total Amount Paid</div>
                <div style="font-size: 24px; font-weight: 800; color: #166534; margin-top: 2px;">₹${receipt.amount.toLocaleString("en-IN")}</div>
              </div>
              <div style="background-color: #16a34a; color: #ffffff; font-size: 12px; font-weight: 800; padding: 6px 14px; border-radius: 999px; letter-spacing: 1px;">
                PAID
              </div>
            </div>
          </div>

          <!-- Footer -->
          <div style="background-color: #f8fafc; padding: 16px 28px; border-top: 1px solid #e2e8f0; text-align: center;">
            <p style="margin: 0; font-size: 11px; color: #64748b;">
              This is a digitally generated receipt from <strong>Krishna Parivaar — Dharti City</strong> and does not require a physical signature.
            </p>
          </div>
        </div>
      </body>
    </html>
  `;

  const { base64 } = await Print.printToFileAsync({ html, base64: true });
  if (!base64) {
    throw new Error("Failed to generate PDF data.");
  }
  return base64;
};

export const generateAndShareReceipt = async (
  receipt: ReceiptData,
  onAlert?: AlertHandler,
) => {
  const base64 = await buildReceiptBase64(receipt);
  const safeReceiptNo = receipt.receiptNo.replace(/[^a-zA-Z0-9-_]/g, "_");
  const fileUri = `${FileSystem.cacheDirectory}${safeReceiptNo}_${receipt.plotNo}.pdf`;

  await FileSystem.writeAsStringAsync(fileUri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, {
      mimeType: "application/pdf",
      dialogTitle: `Receipt ${receipt.receiptNo}`,
      UTI: "com.adobe.pdf",
    });
  } else {
    notify(onAlert, "Saved", `Receipt generated at: ${fileUri}`, "success");
  }
};

export const downloadReceiptPdf = async (
  receipt: ReceiptData,
  onAlert?: AlertHandler,
) => {
  const base64 = await buildReceiptBase64(receipt);
  const safeReceiptNo = receipt.receiptNo.replace(/[^a-zA-Z0-9-_]/g, "_");
  const fileName = `${safeReceiptNo}_${receipt.plotNo}.pdf`;
  const tempFileUri = `${FileSystem.cacheDirectory}${fileName}`;

  await FileSystem.writeAsStringAsync(tempFileUri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  const isExpoGo = Constants.appOwnership === "expo";

  if (Platform.OS === "android" && !isExpoGo) {
    try {
      const ReactNativeBlobUtil = require("react-native-blob-util").default;
      const cleanPath = tempFileUri.replace(/^file:\/\//, "");

      await ReactNativeBlobUtil.MediaCollection.copyToMediaStore(
        {
          name: fileName,
          parentFolder: "",
          mimeType: "application/pdf",
        },
        "Download",
        cleanPath,
      );

      await FileSystem.deleteAsync(tempFileUri, { idempotent: true });

      notify(
        onAlert,
        "Downloaded",
        `${fileName} has been saved directly to your Downloads folder.`,
        "success",
      );
      return;
    } catch (err) {
      console.warn("MediaStore direct save failed, falling back to SAF:", err);
    }
  }

  // Fallback for Expo Go or older Android versions
  if (Platform.OS === "android") {
    const permissions =
      await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();

    if (!permissions.granted) {
      await FileSystem.deleteAsync(tempFileUri, { idempotent: true });
      return;
    }

    const destUri = await FileSystem.StorageAccessFramework.createFileAsync(
      permissions.directoryUri,
      fileName,
      "application/pdf",
    );

    await FileSystem.writeAsStringAsync(destUri, base64, {
      encoding: FileSystem.EncodingType.Base64,
    });

    await FileSystem.deleteAsync(tempFileUri, { idempotent: true });

    notify(
      onAlert,
      "Receipt Downloaded",
      `${fileName} has been saved to your selected folder.`,
      "success",
    );
    return;
  }

  // iOS fallback via share/save-to-files sheet
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(tempFileUri, {
      mimeType: "application/pdf",
      dialogTitle: `Save ${fileName}`,
      UTI: "com.adobe.pdf",
    });
  }
};