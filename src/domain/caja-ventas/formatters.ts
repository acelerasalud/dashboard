const DASH = "—";

export function formatNumberEs(value: number | null | undefined, decimals = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return DASH;
  }
  const negative = value < 0;
  const [integerPart, fractionPart] = Math.abs(value).toFixed(decimals).split(".");
  const grouped = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const formatted = fractionPart ? `${grouped},${fractionPart}` : grouped;
  return negative ? `-${formatted}` : formatted;
}

export function formatEur(value: number | null | undefined, decimals?: number): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return DASH;
  }
  const resolved = decimals ?? (Number.isInteger(value) ? 0 : 2);
  return `${formatNumberEs(value, resolved)} €`;
}

export function formatEur2(value: number | null | undefined): string {
  return formatEur(value, 2);
}

export function formatUsd(value: number | null | undefined, decimals = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return DASH;
  }
  return `${formatNumberEs(value, decimals)} USD`;
}

export function formatMoney(
  value: number | null | undefined,
  currency: "EUR" | "USD",
  decimals?: number,
): string {
  if (currency === "USD") {
    const resolved = decimals ?? (value !== null && value !== undefined && Number.isInteger(value) ? 0 : 2);
    return formatUsd(value, resolved);
  }
  return formatEur(value, decimals);
}

export function formatPercent(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return DASH;
  }
  return `${formatNumberEs(value, decimals)} %`;
}

/** Relativos de adquisición: `X,XX%` sin espacio, o raya si no hay valor. */
export function formatRelativePct(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return DASH;
  }
  return `${formatNumberEs(value, 2)}%`;
}

export function formatRoas(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return DASH;
  }
  return `${formatNumberEs(value, 2)}x`;
}

export function formatCompact(value: number): string {
  if (value >= 1000) {
    const thousands = value / 1000;
    return `${formatNumberEs(thousands, value % 1000 === 0 ? 0 : 1)}k`;
  }
  return formatNumberEs(value);
}

export function formatFunnelLabel(funnel: string, fallback?: string | null): string {
  if (fallback && fallback.trim()) {
    return fallback;
  }
  switch (funnel) {
    case "vsl":
      return "VSL";
    case "social":
      return "Social";
    case "webinar":
      return "Webinar";
    case "backend":
      return "Back-end";
    default:
      return "Otro";
  }
}

export function funnelCssKey(funnel: string, label?: string | null): "vsl" | "social" | "webinar" | "backend" {
  const source = `${label ?? ""} ${funnel}`.toLowerCase();
  if (source.includes("vsl")) return "vsl";
  if (source.includes("social")) return "social";
  if (source.includes("webinar")) return "webinar";
  return "backend";
}
