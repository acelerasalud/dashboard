import { CURRENCIES, type Currency } from "../../domain/caja-ventas/currency";

type Props = {
  currency: Currency;
  onChange: (currency: Currency) => void;
};

export function CurrencyToggle({ currency, onChange }: Props) {
  return (
    <div className="currency" role="group" aria-label="Divisa">
      {CURRENCIES.map((code) => (
        <button
          key={code}
          className={`wk ${currency === code ? "on" : ""}`}
          type="button"
          onClick={() => onChange(code)}
        >
          {code}
        </button>
      ))}
    </div>
  );
}
