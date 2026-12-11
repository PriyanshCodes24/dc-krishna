/**
 * Formats a phone number for display:
 * - 10 digits -> "XXXXX XXXXX" (e.g. "98250 12345")
 * - 12 digits starting with 91 -> "+91 XXXXX XXXXX"
 * - Short helplines (e.g. "100", "108") -> returned as-is
 */
export function formatPhoneDisplay(raw?: string | null): string {
  if (!raw) return "";
  const trimmed = String(raw).trim();
  const digits = trimmed.replace(/\D/g, "");

  if (digits.length === 10) {
    return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  if (digits.length === 12 && digits.startsWith("91")) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  return trimmed;
}

/**
 * Formats user input live as they type into a 10-digit mobile field ("XXXXX XXXXX").
 */
export function formatPhoneInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 10);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)} ${digits.slice(5)}`;
}

/**
 * Formats user input for Useful Numbers (allows short helplines like 108 as well as 10-digit mobiles).
 */
export function formatContactPhoneInput(raw: string): string {
  const hasPlus = raw.trim().startsWith("+");
  const digits = raw.replace(/\D/g, "").slice(0, 12);

  if (!hasPlus && digits.length <= 10) {
    if (digits.length <= 5) return digits;
    return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return hasPlus ? `+${digits}` : digits;
}