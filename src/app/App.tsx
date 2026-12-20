import { useCallback, useEffect, useMemo, useState } from "react";
import { resolveAccess } from "../application/auth/resolveAccess";
import type { AccessState } from "../application/auth/ports";
import { listReportingMonths, loadCajaVentasRange } from "../application/caja-ventas/loadCajaVentas";
import type { CajaVentasSnapshot } from "../application/caja-ventas/dtos";
import type { AppContainer } from "../composition/container";
import { resolveFxEurUsd, type Currency } from "../domain/caja-ventas/currency";
import {
  defaultDateRange,
  formatRangeLabel,
  isValidDateRange,
  todayIsoUtc,
  type DateRange,
} from "../domain/caja-ventas/dateRange";
import type { ReportingMonth, SubtabCode } from "../domain/caja-ventas/entities";
import { readStoredCurrency, storeCurrency } from "../presentation/caja-ventas/currencyStorage";
import { pickLatestMonthKey } from "../domain/caja-ventas/rules";
import { AccessPending } from "../presentation/auth/AccessPending";
import { LoginPage } from "../presentation/auth/LoginPage";
import { CAJA_SUBTABS, CajaVentasPage } from "../presentation/caja-ventas/CajaVentasPage";
import { ComingSoonPage } from "../presentation/coming-soon/ComingSoonPage";
import { EvoShell, MAIN_TABS, type MainTabId } from "../presentation/layout/EvoShell";

type Props = { container: AppContainer };

const SUBTAB_IDS = CAJA_SUBTABS.map((tab) => tab.id);

function readHash(): { start?: string; end?: string; main?: MainTabId; sub?: SubtabCode } {
  const raw = decodeURIComponent(window.location.hash.replace(/^#/, ""));
  const [start, end, main, sub] = raw.split("/");
  return {
    start: start || undefined,
    end: end || undefined,
    main: MAIN_TABS.some((tab) => tab.id === main) ? (main as MainTabId) : undefined,
    sub: SUBTAB_IDS.includes(sub as SubtabCode) ? (sub as SubtabCode) : undefined,
  };
}

export function App({ container }: Props) {
  const [access, setAccess] = useState<AccessState | null>(null);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [months, setMonths] = useState<readonly ReportingMonth[]>([]);
  const [range, setRange] = useState<DateRange>(() => defaultDateRange(todayIsoUtc()));
  const [currency, setCurrency] = useState<Currency>(() => readStoredCurrency());
  const [mainTab, setMainTab] = useState<MainTabId>("caja");
  const [subtab, setSubtab] = useState<SubtabCode>("cerrado");
  const [snapshot, setSnapshot] = useState<CajaVentasSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const refreshAccess = useCallback(async () => {
    const result = await resolveAccess(container.auth, container.users);
    if (!result.ok) {
      setAccessError(result.error.message);
      setAccess({ status: "anonymous" });
      return;
    }
    setAccessError(null);
    setAccess(result.value);
  }, [container]);

  useEffect(() => {
    void refreshAccess();
    return container.auth.onAuthChange(() => {
      void refreshAccess();
    });
  }, [container, refreshAccess]);

  useEffect(() => {
    if (access?.status !== "authorized") {
      return;
    }
    const hash = readHash();
    if (hash.main) setMainTab(hash.main);
    if (hash.sub) setSubtab(hash.sub);
    void (async () => {
      setLoading(true);
      const listed = await listReportingMonths(container.cajaVentas);
      if (!listed.ok) {
        setDataError(listed.error.message);
        setLoading(false);
        return;
      }
      setMonths(listed.value);
      const latest = pickLatestMonthKey(listed.value.map((month) => month.monthKey));
      const fallback = defaultDateRange(todayIsoUtc(), latest);
      const selected =
        hash.start && hash.end && isValidDateRange(hash.start, hash.end)
          ? { start: hash.start, end: hash.end }
          : fallback;
      setRange(selected);
      setReady(true);
      setLoading(false);
    })();
  }, [access, container]);

  useEffect(() => {
    if (access?.status !== "authorized" || !ready || mainTab !== "caja") {
      return;
    }
    void (async () => {
      setLoading(true);
      setDataError(null);
      const loaded = await loadCajaVentasRange(container.cajaVentas, range);
      if (!loaded.ok) {
        setDataError(loaded.error.message);
        setSnapshot(null);
      } else {
        setSnapshot(loaded.value);
      }
      setLoading(false);
    })();
  }, [access, container, mainTab, range, ready]);

  useEffect(() => {
    if (!ready) return;
    window.location.hash = `${range.start}/${range.end}/${mainTab}/${subtab}`;
  }, [range, mainTab, subtab, ready]);

  const month = useMemo(
    () => snapshot?.month ?? months.find((item) => item.monthKey === range.end.slice(0, 7)) ?? null,
    [snapshot, months, range.end],
  );
  const money = useMemo(
    () => ({ currency, fxEurUsd: resolveFxEurUsd(month?.fxEurUsd) }),
    [currency, month],
  );
  const rangeLabel = snapshot?.rangeLabel ?? formatRangeLabel(range);

  function changeCurrency(next: Currency) {
    setCurrency(next);
    storeCurrency(next);
  }

  async function signOut() {
    await container.auth.signOut();
    setSnapshot(null);
    await refreshAccess();
  }

  if (!access) {
    return <div className="auth-shell"><div className="state-card"><h1>Cargando sesión…</h1></div></div>;
  }
  if (access.status === "anonymous") {
    return (
      <>
        {accessError ? <div className="auth-shell"><div className="alert">{accessError}</div></div> : null}
        <LoginPage auth={container.auth} />
      </>
    );
  }
  if (access.status === "pending") {
    return <AccessPending email={access.session.email} onSignOut={() => void signOut()} />;
  }

  return (
    <EvoShell
      user={access.user}
      month={month}
      range={range}
      rangeLabel={rangeLabel}
      currency={currency}
      mainTab={mainTab}
      subtabs={
        mainTab === "caja" ? (
          <nav className="subtabs">
            {CAJA_SUBTABS.map((tab) => (
              <button key={tab.id} className={`subtab ${subtab === tab.id ? "on" : ""}`} type="button" onClick={() => setSubtab(tab.id)}>
                {tab.label}
              </button>
            ))}
          </nav>
        ) : null
      }
      onRangeChange={setRange}
      onCurrencyChange={changeCurrency}
      onMainTabChange={setMainTab}
      onSignOut={() => void signOut()}
    >
      {mainTab !== "caja" ? (
        <ComingSoonPage title={MAIN_TABS.find((tab) => tab.id === mainTab)?.label ?? "Próximamente"} />
      ) : loading ? (
        <div className="state-card"><h1>Cargando caja y ventas…</h1></div>
      ) : dataError ? (
        <div className="state-card"><h1>No se pudieron cargar los datos</h1><p>{dataError}</p></div>
      ) : snapshot ? (
        <CajaVentasPage snapshot={snapshot} subtab={subtab} money={money} />
      ) : (
        <div className="state-card"><h1>Sin datos</h1></div>
      )}
    </EvoShell>
  );
}
