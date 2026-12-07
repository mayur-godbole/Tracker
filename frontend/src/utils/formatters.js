export const PAYMENT_METHODS = [
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
  { value: "cash", label: "Cash" },
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "wallet", label: "Digital Wallet" },
  { value: "other", label: "Other" },
];

export const PAYMENT_METHOD_LABELS = Object.fromEntries(
  PAYMENT_METHODS.map((pm) => [pm.value, pm.label])
);

export const CATEGORY_ICON_OPTIONS = [
  "wallet",
  "briefcase",
  "laptop",
  "trending-up",
  "gift",
  "shopping-basket",
  "utensils",
  "car",
  "home",
  "zap",
  "heart-pulse",
  "film",
  "shopping-bag",
  "book-open",
  "plane",
  "repeat",
  "tag",
  "piggy-bank",
];

export const CATEGORY_COLOR_SWATCHES = [
  "#E59A3A",
  "#16A34A",
  "#0EA5E9",
  "#3B82F6",
  "#8B5CF6",
  "#EF4444",
  "#EC4899",
  "#6366F1",
  "#14B8A6",
  "#64748B",
];

const CURRENCY_MINOR_DIGITS = {
  INR: 2,
  USD: 2,
  EUR: 2,
  GBP: 2,
  CAD: 2,
  AUD: 2,
  SGD: 2,
  AED: 2,
  JPY: 0,
};

export function formatMoney(amount, currency = "INR") {
  const code = (currency || "INR").toUpperCase();
  const digits = CURRENCY_MINOR_DIGITS[code] ?? 2;
  const numeric = Number(amount ?? 0);
  if (!Number.isFinite(numeric)) return `${code} 0.00`;

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: code,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(numeric);
  } catch {
    return `${code} ${numeric.toFixed(digits)}`;
  }
}

export function formatDateDisplay(isoDate) {
  if (!isoDate) return "—";
  const parts = String(isoDate).split("-");
  if (parts.length !== 3) return isoDate;
  const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function getMonthDateBounds(monthOffset = 0) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + monthOffset;
  const start = new Date(year, month, 1);
  const end = new Date(year, month + 1, 0);
  const fmt = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return { start_date: fmt(start), end_date: fmt(end) };
}
