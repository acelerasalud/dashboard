import type { WeekCode } from "./entities";

export type CohortPayment = {
  readonly saleMonthKey: string | null;
  readonly saleWeekCode: WeekCode | null;
  readonly saleDate: string | null;
  readonly collectionMonthKey: string;
  readonly collectionWeekCode: WeekCode;
  readonly amountEur: number;
  readonly amountUsd: number;
};

export type CohortAttribution = {
  readonly recolectadoMonthKey: string | null;
  readonly recolectadoWeekCode: WeekCode | null;
  readonly countsAsRecolectadoDeLoFacturado: boolean;
  readonly countsAsRecibidoDeAnteriores: boolean;
  readonly reducesSalePending: boolean;
};

export function isLaterCollection(saleMonthKey: string | null, collectionMonthKey: string): boolean {
  return saleMonthKey !== null && collectionMonthKey > saleMonthKey;
}

export function isReceivedFromPreviousMonth(
  saleMonthKey: string | null,
  collectionMonthKey: string,
): boolean {
  return saleMonthKey !== null && saleMonthKey < collectionMonthKey;
}

export function isReceivedFromPreviousWeek(
  saleMonthKey: string | null,
  saleDate: string | null,
  collectionMonthKey: string,
  weekStartDate: string | null,
): boolean {
  if (saleMonthKey === null) {
    return false;
  }
  if (saleMonthKey < collectionMonthKey) {
    return true;
  }
  return (
    saleMonthKey === collectionMonthKey &&
    saleDate !== null &&
    weekStartDate !== null &&
    saleDate < weekStartDate
  );
}

/**
 * Un cobro posterior se atribuye a la cohorte de facturación y, a la vez,
 * cuenta como recibido de anteriores en el periodo de caja.
 */
export function attributeCohortPayment(payment: CohortPayment): CohortAttribution {
  const hasSaleCohort = payment.saleMonthKey !== null;
  return {
    recolectadoMonthKey: payment.saleMonthKey,
    recolectadoWeekCode: payment.saleWeekCode,
    countsAsRecolectadoDeLoFacturado: hasSaleCohort,
    countsAsRecibidoDeAnteriores: isReceivedFromPreviousMonth(
      payment.saleMonthKey,
      payment.collectionMonthKey,
    ),
    reducesSalePending: hasSaleCohort,
  };
}

export function cohortPendingEur(billedEur: number, collectedEur: number): number {
  return Math.max(billedEur - collectedEur, 0);
}

export function laterCollectedSubtitleAmount(
  laterEur: number | null | undefined,
): number {
  if (laterEur === null || laterEur === undefined || !Number.isFinite(laterEur) || laterEur <= 0) {
    return 0;
  }
  return laterEur;
}
