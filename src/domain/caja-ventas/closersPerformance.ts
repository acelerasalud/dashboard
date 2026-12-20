export const MAIN_CLOSER_CODES = ["andrea", "ruben", "alex"] as const;
export type MainCloserCode = (typeof MAIN_CLOSER_CODES)[number];

export const CLOSER_FUNNELS = ["all", "vsl", "social", "webinar", "backend"] as const;
export type CloserFunnel = (typeof CLOSER_FUNNELS)[number];

export const CLOSER_BREAKDOWN_FUNNELS = ["vsl", "social", "webinar", "backend"] as const;
export type CloserBreakdownFunnel = (typeof CLOSER_BREAKDOWN_FUNNELS)[number];

export const MAIN_CLOSER_DISPLAY_NAMES: Record<MainCloserCode, string> = {
  andrea: "Andrea",
  ruben: "Rubén Chumillas",
  alex: "Alex",
};

export type CloserPerformanceRow = {
  readonly closerCode: MainCloserCode;
  readonly closerName: string;
  readonly funnel: CloserFunnel;
  readonly llamadasCount: number;
  readonly cierresCount: number;
  readonly closeRatePct: number | null;
  readonly facturadoEur: number;
  readonly recolectadoDeLoFacturadoEur: number;
};

export type CloserGeneralCard = CloserPerformanceRow & {
  readonly funnel: "all";
};

export type CloserFunnelBreakdown = {
  readonly funnel: CloserBreakdownFunnel;
  readonly rows: readonly CloserPerformanceRow[];
};

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** % de cierre = cierres / llamadas × 100. `null` si hay 0 llamadas. */
export function computeCloseRatePct(llamadasCount: number, cierresCount: number): number | null {
  if (!Number.isFinite(llamadasCount) || llamadasCount <= 0) {
    return null;
  }
  if (!Number.isFinite(cierresCount) || cierresCount < 0) {
    return null;
  }
  return round2((cierresCount / llamadasCount) * 100);
}

export function isMainCloserCode(value: string): value is MainCloserCode {
  return (MAIN_CLOSER_CODES as readonly string[]).includes(value);
}

export function isCloserFunnel(value: string): value is CloserFunnel {
  return (CLOSER_FUNNELS as readonly string[]).includes(value);
}

export function closerDisplayName(code: MainCloserCode, fallback?: string | null): string {
  return MAIN_CLOSER_DISPLAY_NAMES[code] ?? fallback ?? code;
}

export function closerFunnelLabel(funnel: CloserFunnel): string {
  switch (funnel) {
    case "all":
      return "General";
    case "vsl":
      return "VSL";
    case "social":
      return "Social";
    case "webinar":
      return "Webinar";
    case "backend":
      return "Back-end";
  }
}

function emptyRow(code: MainCloserCode, funnel: CloserFunnel): CloserPerformanceRow {
  return {
    closerCode: code,
    closerName: MAIN_CLOSER_DISPLAY_NAMES[code],
    funnel,
    llamadasCount: 0,
    cierresCount: 0,
    closeRatePct: null,
    facturadoEur: 0,
    recolectadoDeLoFacturadoEur: 0,
  };
}

function normalizeRow(row: CloserPerformanceRow): CloserPerformanceRow {
  return {
    ...row,
    closerName: closerDisplayName(row.closerCode, row.closerName),
    closeRatePct: computeCloseRatePct(row.llamadasCount, row.cierresCount),
  };
}

/** Completa la rejilla 3 closers × 5 embudos y recalcula el % de cierre. */
export function ensureClosersPerformanceGrid(
  rows: readonly CloserPerformanceRow[],
): readonly CloserPerformanceRow[] {
  const byKey = new Map<string, CloserPerformanceRow>();
  for (const row of rows) {
    if (!isMainCloserCode(row.closerCode) || !isCloserFunnel(row.funnel)) {
      continue;
    }
    byKey.set(`${row.closerCode}:${row.funnel}`, normalizeRow(row));
  }
  const grid: CloserPerformanceRow[] = [];
  for (const code of MAIN_CLOSER_CODES) {
    for (const funnel of CLOSER_FUNNELS) {
      grid.push(byKey.get(`${code}:${funnel}`) ?? emptyRow(code, funnel));
    }
  }
  return grid;
}

export function generalCloserCards(rows: readonly CloserPerformanceRow[]): readonly CloserGeneralCard[] {
  const grid = ensureClosersPerformanceGrid(rows);
  return MAIN_CLOSER_CODES.map((code) => {
    const found = grid.find((row) => row.closerCode === code && row.funnel === "all");
    return (found ?? emptyRow(code, "all")) as CloserGeneralCard;
  });
}

export function funnelBreakdown(
  rows: readonly CloserPerformanceRow[],
  funnelFilter: CloserBreakdownFunnel | "all" = "all",
): readonly CloserFunnelBreakdown[] {
  const grid = ensureClosersPerformanceGrid(rows);
  const funnels =
    funnelFilter === "all" ? CLOSER_BREAKDOWN_FUNNELS : CLOSER_BREAKDOWN_FUNNELS.filter((item) => item === funnelFilter);
  return funnels.map((funnel) => ({
    funnel,
    rows: MAIN_CLOSER_CODES.map(
      (code) => grid.find((row) => row.closerCode === code && row.funnel === funnel) ?? emptyRow(code, funnel),
    ),
  }));
}

export function groupedByCloser(
  rows: readonly CloserPerformanceRow[],
  funnelFilter: CloserBreakdownFunnel | "all" = "all",
): readonly { closerCode: MainCloserCode; closerName: string; rows: readonly CloserPerformanceRow[] }[] {
  const breakdown = funnelBreakdown(rows, funnelFilter);
  return MAIN_CLOSER_CODES.map((code) => ({
    closerCode: code,
    closerName: MAIN_CLOSER_DISPLAY_NAMES[code],
    rows: breakdown.flatMap((group) => group.rows.filter((row) => row.closerCode === code)),
  }));
}
