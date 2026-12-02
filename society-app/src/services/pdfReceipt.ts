import { Alert, Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';

export interface ReceiptData {
  receiptNo: string;
  plotNo: string;
  payerName: string;
  category: 'Maintenance' | 'Donation';
  purpose: string;
  amount: number;
  paymentMode: string;
  transactionRef?: string;
  createdAt?: string;
}

const buildReceiptBase64 = async (receipt: ReceiptData): Promise<string> => {
  const dateStr = new Date(receipt.createdAt || Date.now()).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const html = `
    <html>
      <body style="font-family: Helvetica, Arial, sans-serif; padding: 36px; background-color: #f8fafc; color: #111827; margin: 0;">
        <div style="max-width: 620px; margin: 0 auto; background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 12px; overflow: hidden;">
          
          <!-- Letterhead Header -->
          <div style="background-color: #1e3a8a; padding: 26px 24px; text-align: center; color: #ffffff;">
            <h1 style="margin: 0; font-size: 22px; letter-spacing: 1.5px; font-weight: 800;">KRISHNA VIBHAG</h1>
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
                <td style="padding: 12px 0; border-bottom: 1px solid #f1f5f9; text-align: right; font-weight: 600; color: #0f172a;">${receipt.purpose}</td>
              </tr>
              <tr>
                <td style="padding: 12px 0; color: #64748b;">Payment Mode</td>
                <td style="padding: 12px 0; text-align: right; font-weight: 600; color: #0f172a;">
                  ${receipt.paymentMode} ${receipt.transactionRef ? `<span style="color: #64748b; font-weight: 400;">(${receipt.transactionRef})</span>` : ''}
                </td>
              </tr>
            </table>

            <!-- Total Paid Highlight Box -->
            <div style="margin-top: 24px; background-color: #eff6ff; border: 1.5px solid #bfdbfe; border-radius: 10px; padding: 16px 20px; display: flex; justify-content: space-between; align-items: center;">
              <span style="background-color: #dcfce7; color: #166534; border: 1px solid #86efac; font-size: 11px; font-weight: 800; padding: 4px 10px; border-radius: 20px; letter-spacing: 0.8px;">
                PAID
              </span>
              <span style="font-size: 20px; font-weight: 800; color: #1e3a8a;">
                Total Paid: ₹${receipt.amount.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <!-- Footer -->
          <div style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 14px 24px; text-align: center;">
            <p style="margin: 0; font-size: 11px; color: #64748b;">
              Computer-generated society receipt. No physical signature required.
            </p>
          </div>

        </div>
      </body>
    </html>
  `;

  const { base64 } = await Print.printToFileAsync({ html, base64: true });
  if (!base64) throw new Error('Failed to generate PDF data');
  return base64;
};

export const generateAndShareReceipt = async (receipt: ReceiptData) => {
  const base64 = await buildReceiptBase64(receipt);
  const targetUri = `${FileSystem.cacheDirectory}${receipt.receiptNo}.pdf`;
  await FileSystem.writeAsStringAsync(targetUri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  await Sharing.shareAsync(targetUri, {
    UTI: '.pdf',
    mimeType: 'application/pdf',
    dialogTitle: `Share ${receipt.receiptNo}`,
  });
};

export const downloadReceiptPdf = async (receipt: ReceiptData) => {
  const base64 = await buildReceiptBase64(receipt);
  const fileName = `${receipt.receiptNo}.pdf`;

  if (Platform.OS === 'android' && FileSystem.StorageAccessFramework) {
    const permissions =
      await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
    if (!permissions.granted) return;

    const fileUri = await FileSystem.StorageAccessFramework.createFileAsync(
      permissions.directoryUri,
      fileName,
      'application/pdf'
    );
    await FileSystem.writeAsStringAsync(fileUri, base64, {
      encoding: FileSystem.EncodingType.Base64,
    });
    Alert.alert('Downloaded', `${fileName} has been saved to your selected folder.`);
    return;
  }

  // Fallback for iOS
  const targetUri = `${FileSystem.documentDirectory}${fileName}`;
  await FileSystem.writeAsStringAsync(targetUri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  await Sharing.shareAsync(targetUri, {
    UTI: '.pdf',
    mimeType: 'application/pdf',
    dialogTitle: `Save ${fileName}`,
  });
};