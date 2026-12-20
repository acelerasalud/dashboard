import type { Currency } from "../../domain/caja-ventas/currency";
import { selectAmount, selectEurOnly, selectUsdOnly } from "../../domain/caja-ventas/currency";
import { formatMoney } from "../../domain/caja-ventas/formatters";

export type MoneyView = {
  readonly currency: Currency;
  readonly fxEurUsd: number;
};

export function displayPair(
  money: MoneyView,
  eur: number | null | undefined,
  usd: number | null | undefined,
  decimals?: number,
): string {
  return formatMoney(selectAmount({ eur: eur ?? null, usd: usd ?? null }, money.currency, money.fxEurUsd), money.currency, decimals);
}

export function displayEur(
  money: MoneyView,
  eur: number | null | undefined,
  decimals?: number,
): string {
  return formatMoney(selectEurOnly(eur, money.currency, money.fxEurUsd), money.currency, decimals);
}

export function displayUsd(
  money: MoneyView,
  usd: number | null | undefined,
  decimals?: number,
): string {
  return formatMoney(selectUsdOnly(usd, money.currency, money.fxEurUsd), money.currency, decimals);
}

export function amountPair(
  money: MoneyView,
  eur: number | null | undefined,
  usd: number | null | undefined,
): number {
  return selectAmount({ eur: eur ?? null, usd: usd ?? null }, money.currency, money.fxEurUsd) ?? 0;
}

export function amountEur(money: MoneyView, eur: number | null | undefined): number {
  return selectEurOnly(eur, money.currency, money.fxEurUsd) ?? 0;
}

export function amountUsd(money: MoneyView, usd: number | null | undefined): number {
  return selectUsdOnly(usd, money.currency, money.fxEurUsd) ?? 0;
}

export function goalReference(
  money: MoneyView,
  goalUsd: number,
  periodLabel: "mes" | "semana",
): string {
  const usdLabel = `${formatMoney(goalUsd, "USD", 0)}/${periodLabel}`;
  if (money.currency === "USD") {
    return usdLabel;
  }
  return `${displayUsd(money, goalUsd)} · ${usdLabel}`;
}
