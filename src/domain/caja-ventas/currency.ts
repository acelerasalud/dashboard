export const CURRENCIES = ["EUR", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const DEFAULT_CURRENCY: Currency = "EUR";
export const FALLBACK_FX_EUR_USD = 1.08;
export const CURRENCY_STORAGE_KEY = "evo.caja.currency";

export type MoneyPair = {
  readonly eur?: number | null;
  readonly usd?: number | null;
};

export function isCurrency(value: unknown): value is Currency {
  return value === "EUR" || value === "USD";
}

export function parseCurrency(value: unknown): Currency {
  return isCurrency(value) ? value : DEFAULT_CURRENCY;
}

export function resolveFxEurUsd(periodFx: number | null | undefined): number {
  if (typeof periodFx === "number" && Number.isFinite(periodFx) && periodFx > 0) {
    return periodFx;
  }
  return FALLBACK_FX_EUR_USD;
}

export function convertEurToUsd(amountEur: number, fxEurUsd: number | null | undefined): number {
  return amountEur * resolveFxEurUsd(fxEurUsd);
}

export function convertUsdToEur(amountUsd: number, fxEurUsd: number | null | undefined): number {
  return amountUsd / resolveFxEurUsd(fxEurUsd);
}

function finiteOrNull(value: number | null | undefined): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return null;
  }
  return value;
}

/** Elige el importe nativo de la divisa pedida; si falta, convierte con la tasa del periodo. */
export function selectAmount(
  pair: MoneyPair,
  currency: Currency,
  fxEurUsd: number | null | undefined,
): number | null {
  const eur = finiteOrNull(pair.eur);
  const usd = finiteOrNull(pair.usd);
  if (currency === "EUR") {
    if (eur !== null) {
      return eur;
    }
    if (usd !== null) {
      return convertUsdToEur(usd, fxEurUsd);
    }
    return null;
  }
  if (usd !== null) {
    return usd;
  }
  if (eur !== null) {
    return convertEurToUsd(eur, fxEurUsd);
  }
  return null;
}

export function selectEurOnly(
  amountEur: number | null | undefined,
  currency: Currency,
  fxEurUsd: number | null | undefined,
): number | null {
  return selectAmount({ eur: amountEur ?? null, usd: null }, currency, fxEurUsd);
}

export function selectUsdOnly(
  amountUsd: number | null | undefined,
  currency: Currency,
  fxEurUsd: number | null | undefined,
): number | null {
  return selectAmount({ eur: null, usd: amountUsd ?? null }, currency, fxEurUsd);
}
