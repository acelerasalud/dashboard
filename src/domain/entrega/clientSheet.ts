import { formatNumberEs } from "../caja-ventas/formatters";
import {
  CLIENT_SHEET_COLUMNS,
  DEFAULT_REFERENCE_TICKET_EUR,
  type ClientMonthlyMetrics,
  type ClientSheetMetricKey,
  type ClientWeeklyMetrics,
  type WeekDateRange,
} from "./entities";

const MONTH_SHORT_ES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"] as const;

export type ReferenceTicket = {
  readonly ticketEur: number;
  readonly ticketIsDefault: boolean;
};

export function formatMonthLabelEs(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) {
    return monthKey;
  }
  const monthIndex = Number(match[2]) - 1;
  const monthLabel = MONTH_SHORT_ES[monthIndex];
  if (!monthLabel) {
    return monthKey;
  }
  return `${monthLabel} ${match[1]}`;
}

export function formatWeeksCountBadge(weeksCount: number): string {
  return `${weeksCount} sem.`;
}

export function monthEndIso(monthStart: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(monthStart);
  if (!match) {
    return monthStart;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${match[1]}-${match[2]}-${String(lastDay).padStart(2, "0")}`;
}

export function isMonthInRange(monthStart: string, range: WeekDateRange): boolean {
  const monthEnd = monthEndIso(monthStart);
  if (range.start && monthEnd < range.start) {
    return false;
  }
  if (range.end && monthStart > range.end) {
    return false;
  }
  return true;
}

export function filterMonthsByRange(
  months: readonly ClientMonthlyMetrics[],
  range: WeekDateRange,
): ClientMonthlyMetrics[] {
  return months
    .filter((month) => isMonthInRange(month.monthStart, range))
    .slice()
    .sort((left, right) => (left.monthStart < right.monthStart ? 1 : left.monthStart > right.monthStart ? -1 : 0));
}

export function resolveReferenceTicket(
  rows: readonly Pick<ClientWeeklyMetrics | ClientMonthlyMetrics, "ticketEur" | "ticketIsDefault">[],
): ReferenceTicket {
  const latest = rows[0];
  if (!latest) {
    return { ticketEur: DEFAULT_REFERENCE_TICKET_EUR, ticketIsDefault: true };
  }
  return {
    ticketEur: latest.ticketEur ?? DEFAULT_REFERENCE_TICKET_EUR,
    ticketIsDefault: latest.ticketIsDefault,
  };
}

export function formatReferenceTicketLabel(ticket: ReferenceTicket): string {
  const amount = Number.isInteger(ticket.ticketEur)
    ? formatNumberEs(ticket.ticketEur, 0)
    : formatNumberEs(ticket.ticketEur, 2);
  if (ticket.ticketIsDefault) {
    return `Ticket de referencia: ${amount} € (por defecto)`;
  }
  return `Ticket de referencia: ${amount} €`;
}

export function formatSheetMetricValue(key: ClientSheetMetricKey, value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  const column = CLIENT_SHEET_COLUMNS.find((item) => item.key === key);
  if (!column) {
    return formatNumberEs(value, Number.isInteger(value) ? 0 : 2);
  }
  if (column.unit === "eur") {
    return `${formatNumberEs(value, 2)} €`;
  }
  if (column.unit === "pct") {
    return `${formatNumberEs(value, 2)} %`;
  }
  return formatNumberEs(value, 0);
}

export function clientSheetColumnLabels(): readonly string[] {
  return ["Mes / Semana", ...CLIENT_SHEET_COLUMNS.map((column) => column.label)];
}
