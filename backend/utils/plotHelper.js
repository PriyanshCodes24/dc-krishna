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

  // Matches prefix + single number or range: e.g. A39, A131, A87-93, B75, B1-7, B132-135
  const match = normalized.match(/^([AB])(\d{1,3})(?:-(\d{1,3}))?$/);
  if (!match) return false;

  const wing = match[1];
  const startNum = Number(match[2]);
  const endNum = match[3] ? Number(match[3]) : startNum;

  if (startNum < 1 || endNum < startNum) return false;

  const maxPlot = wing === "A" ? 131 : 137;
  return endNum <= maxPlot;
}

module.exports = {
  normalizePlotNo,
  isValidKrishnaFormat,
};