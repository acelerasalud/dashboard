import type { ReactNode } from "react";
import type { Currency } from "../../domain/caja-ventas/currency";
import type { DashboardUser, ReportingMonth, ReportingWeek, WeekFilter } from "../../domain/caja-ventas/entities";
import { CurrencyToggle } from "../shared/CurrencyToggle";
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
  months: readonly ReportingMonth[];
  month: ReportingMonth | null;
  weeks: readonly ReportingWeek[];
  week: WeekFilter;
  currency: Currency;
  mainTab: MainTabId;
  subtabs?: ReactNode;
  onMonthChange: (monthKey: string) => void;
  onWeekChange: (week: WeekFilter) => void;
  onCurrencyChange: (currency: Currency) => void;
  onMainTabChange: (tab: MainTabId) => void;
  onSignOut: () => void;
  children: ReactNode;
};

export function EvoShell({
  user,
  months,
  month,
  weeks,
  week,
  currency,
  mainTab,
  subtabs,
  onMonthChange,
  onWeekChange,
  onCurrencyChange,
  onMainTabChange,
  onSignOut,
  children,
}: Props) {
  const weekButtons: { id: WeekFilter; label: string }[] = [
    { id: "all", label: month?.allLabel ?? "Todo el mes" },
    ...weeks
      .filter((item) => item.weekCode !== "S5")
      .map((item) => ({ id: item.weekCode as WeekFilter, label: item.weekCode === "SF" ? "SF" : item.label })),
  ];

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
              <span>{month ? `${month.label} · ${month.cutoffLabel ?? ""}` : "Cargando mes"}</span>
            </div>
          </div>
          <div className="ctrls">
            <select className="sel" aria-label="Mes" value={month?.monthKey ?? ""} onChange={(event) => onMonthChange(event.target.value)}>
              {months.map((item) => (
                <option key={item.monthKey} value={item.monthKey}>{item.label}</option>
              ))}
            </select>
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
        {mainTab === "caja" ? (
          <div className="weeks">
            {weekButtons.map((item) => (
              <button key={item.id} className={`wk ${week === item.id ? "on" : ""}`} type="button" onClick={() => onWeekChange(item.id)}>
                {item.label}
              </button>
            ))}
          </div>
        ) : null}
        <nav className="tabs">
          {MAIN_TABS.map((tab) => (
            <button key={tab.id} className={`tab ${mainTab === tab.id ? "on" : ""}`} type="button" onClick={() => onMainTabChange(tab.id)}>
              {tab.label}
            </button>
          ))}
        </nav>
        {subtabs}
      </header>
      <main>{children}</main>
      <footer className="ftr">
        <span><b>EVO</b> Evoluciona</span>
        <span>Mejores profesionales | Más vidas</span>
      </footer>
    </div>
  );
}
