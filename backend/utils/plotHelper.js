const ALLOWED_KRISHNA_A_PLOTS = new Set([
  "A39",
  "A40",
  "A46",
  "A87-93",
  "A91",
  "A100",
  "A103",
  "A107",
  "A131",
]);

function normalizePlotNo(raw) {
  if (!raw) return "";
  let clean = String(raw).trim().toUpperCase().replace(/\s+/g, "");

  // Convert Excel-style suffix ("39-A", "46-B", "(87-93)-A") into prefix ("A39", "B46", "A87-93")
  const suffixMatch = clean.match(/^\(?(\d{1,3}(?:-\d{1,3})?)\)?-([AB])$/);
  if (suffixMatch) {
    clean = `${suffixMatch[2]}${suffixMatch[1]}`;
  }

  // Strip parentheses if entered like "A(87-93)" -> "A87-93"
  clean = clean.replace(/^([AB])\((\d{1,3}-\d{1,3})\)$/, "$1$2");

  // If no wing prefix is given (e.g. "75" or "1-7"), default to B
  if (/^\d/.test(clean)) {
    clean = `B${clean}`;
  }

  // Normalize leading dash after wing letter: "B-75" -> "B75", "A-39" -> "A39"
  clean = clean.replace(/^([AB])-(.+)$/, "$1$2");

  return clean;
}

function isValidKrishnaFormat(plotNo) {
  const normalized = normalizePlotNo(plotNo);
  if (!normalized) return false;

  // A wing: ONLY the 9 specific Krishna parivaar plots are allowed
  if (normalized.startsWith("A")) {
    return ALLOWED_KRISHNA_A_PLOTS.has(normalized);
  }

  // B wing: B1 to B137 (single plot or merged range like B1-7, B132-135)
  const match = normalized.match(/^B(\d{1,3})(?:-(\d{1,3}))?$/);
  if (!match) return false;

  const startNum = Number(match[1]);
  const endNum = match[2] ? Number(match[2]) : startNum;

  if (startNum < 1 || endNum < startNum) return false;
  return endNum <= 137;
}

module.exports = {
  ALLOWED_KRISHNA_A_PLOTS,
  normalizePlotNo,
  isValidKrishnaFormat,
};
