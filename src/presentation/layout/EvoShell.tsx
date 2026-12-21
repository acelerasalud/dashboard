import type { ReactNode } from "react";
import { DashboardAiChat } from "../../components/DashboardAiChat";
import type { Currency } from "../../domain/caja-ventas/currency";
import type { DateRange } from "../../domain/caja-ventas/dateRange";
import type { DashboardUser, ReportingMonth } from "../../domain/caja-ventas/entities";
import { CurrencyToggle } from "../shared/CurrencyToggle";
import { DateRangePicker } from "../shared/DateRangePicker";
import { Logo } from "../shared/Logo";

export const MAIN_TABS = [
  { id: "entrega", label: "Control de entrega" },
  { id: "caja", label: "Control de caja y ventas" },
  { id: "adquisicion", label: "Adquisición" },
  { id: "contenido", label: "Contenido" },
  { id: "conocimientos", label: "Conocimientos" },
] as const;

export type MainTabId = (typeof MAIN_TABS)[number]["id"];

type Props = {
  user: DashboardUser;
  month: ReportingMonth | null;
  range: DateRange;
  rangeLabel: string;
  currency: Currency;
  mainTab: MainTabId;
  subtabs?: ReactNode;
  onRangeChange: (range: DateRange) => void;
  onCurrencyChange: (currency: Currency) => void;
  onMainTabChange: (tab: MainTabId) => void;
  onSignOut: () => void;
  getAccessToken: () => Promise<string | null>;
  activeClientId?: string | null;
  activeClientName?: string | null;
  children: ReactNode;
};

export function EvoShell({
  user,
  month,
  range,
  rangeLabel,
  currency,
  mainTab,
  subtabs,
  onRangeChange,
  onCurrencyChange,
  onMainTabChange,
  onSignOut,
  getAccessToken,
  activeClientId,
  activeClientName,
  children,
}: Props) {
  return (
    <div className="wrap">
      <div className="micro">
        <span><i />Mejores profesionales más vidas</span>
        <span>Resultados que transforman<i /></span>
      </div>
      <header className="top">
        <div className="hrow">
          <div className="brand">
            <Logo />
            <div className="tagline">
              Acelera · Escala · Lidera · <strong>Dashboard de dirección</strong>
              <br />
              <span>{rangeLabel}{month?.cutoffLabel ? ` · ${month.cutoffLabel}` : ""}</span>
            </div>
          </div>
          <div className="ctrls">
            <DateRangePicker range={range} onChange={onRangeChange} />
            <CurrencyToggle currency={currency} onChange={onCurrencyChange} />
            <div className="userchip">
              <div>
                <b>{user.fullName}</b>
                <div><span>{user.role}</span></div>
              </div>
              <button className="btn" type="button" onClick={onSignOut}>Salir</button>
            </div>
          </div>
        </div>
        <nav className="tabs">
          {MAIN_TABS.map((tab) => (
            <button key={tab.id} className={`tab ${mainTab === tab.id ? "on" : ""}`} type="button" onClick={() => onMainTabChange(tab.id)}>
              {tab.label}
            </button>
          ))}
        </nav>
        {subtabs}
      </header>
      <main className="page">{children}</main>
      <footer className="ftr">
        <span><b>EVO</b> Evoluciona</span>
        <span>Mejores profesionales | Más vidas</span>
      </footer>
      <DashboardAiChat
        getAccessToken={getAccessToken}
        activeTab={mainTab}
        activeClientId={activeClientId}
        activeClientName={activeClientName}
      />
    </div>
  );
}
