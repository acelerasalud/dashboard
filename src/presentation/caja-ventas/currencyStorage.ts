import {
  CURRENCY_STORAGE_KEY,
  DEFAULT_CURRENCY,
  parseCurrency,
  type Currency,
} from "../../domain/caja-ventas/currency";

export function readStoredCurrency(): Currency {
  try {
    return parseCurrency(globalThis.localStorage?.getItem(CURRENCY_STORAGE_KEY));
  } catch {
    return DEFAULT_CURRENCY;
  }
}

export function storeCurrency(currency: Currency): void {
  try {
    globalThis.localStorage?.setItem(CURRENCY_STORAGE_KEY, currency);
  } catch {
    // El selector sigue funcionando en memoria si el almacenamiento no está disponible.
  }
}
