import { useCallback, useEffect, useMemo, useState } from "react";
import { resolveAccess } from "../application/auth/resolveAccess";
import type { AccessState } from "../application/auth/ports";
import { listReportingMonths, loadCajaVentasRange } from "../application/caja-ventas/loadCajaVentas";
import type { CajaVentasSnapshot } from "../application/caja-ventas/dtos";
import { loadAdquisicion } from "../application/adquisicion/loadAdquisicion";
import type { AdquisicionSnapshot } from "../application/adquisicion/dtos";
import type { AppContainer } from "../composition/container";
import { resolveFxEurUsd, type Currency } from "../domain/caja-ventas/currency";
import {
  defaultDateRange,
  formatRangeLabel,
  isValidDateRange,
  todayIsoUtc,
  type DateRange,
} from "../domain/caja-ventas/dateRange";
import {
  CAJA_SUBTAB_CODES,
  type CajaSubtabCode,
  type ReportingMonth,
} from "../domain/caja-ventas/entities";
import { ADQUISICION_SUBTABS, type AdquisicionSubtab } from "../domain/adquisicion/entities";
import { readStoredCurrency, storeCurrency } from "../presentation/caja-ventas/currencyStorage";
import { pickLatestMonthKey } from "../domain/caja-ventas/rules";
import { AccessPending } from "../presentation/auth/AccessPending";
import { LoginPage } from "../presentation/auth/LoginPage";
import { CAJA_SUBTABS, CajaVentasPage } from "../presentation/caja-ventas/CajaVentasPage";
import { ADQUISICION_SUBTAB_ITEMS, AdquisicionPage } from "../presentation/adquisicion/AdquisicionPage";
import { ComingSoonPage } from "../presentation/coming-soon/ComingSoonPage";
import { EvoShell, MAIN_TABS, type MainTabId } from "../presentation/layout/EvoShell";

type Props = { container: AppContainer };

function isCajaSubtab(value: string | undefined): value is CajaSubtabCode {
  return Boolean(value && (CAJA_SUBTAB_CODES as readonly string[]).includes(value));
}

function isAdquisicionSubtab(value: string | undefined): value is AdquisicionSubtab {
  return Boolean(value && (ADQUISICION_SUBTABS as readonly string[]).includes(value));
}

function readHash(): {
  start?: string;
  end?: string;
  main?: MainTabId;
  sub?: string;
} {
  const raw = decodeURIComponent(window.location.hash.replace(/^#/, ""));
  const [start, end, main, sub] = raw.split("/");
  return {
    start: start || undefined,
    end: end || undefined,
    main: MAIN_TABS.some((tab) => tab.id === main) ? (main as MainTabId) : undefined,
    sub: sub || undefined,
  };
}

export function App({ container }: Props) {
  const [access, setAccess] = useState<AccessState | null>(null);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [months, setMonths] = useState<readonly ReportingMonth[]>([]);
  const [range, setRange] = useState<DateRange>(() => defaultDateRange(todayIsoUtc()));
  const [currency, setCurrency] = useState<Currency>(() => readStoredCurrency());
  const [mainTab, setMainTab] = useState<MainTabId>("caja");
  const [cajaSubtab, setCajaSubtab] = useState<CajaSubtabCode>("cerrado");
  const [adquisicionSubtab, setAdquisicionSubtab] = useState<AdquisicionSubtab>("zerochats");
  const [snapshot, setSnapshot] = useState<CajaVentasSnapshot | null>(null);
  const [adquisicion, setAdquisicion] = useState<AdquisicionSnapshot | null>(null);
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
    if (isCajaSubtab(hash.sub)) setCajaSubtab(hash.sub);
    if (isAdquisicionSubtab(hash.sub)) setAdquisicionSubtab(hash.sub);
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
    if (access?.status !== "authorized" || !ready || mainTab !== "adquisicion") {
      return;
    }
    void (async () => {
      setLoading(true);
      setDataError(null);
      const loaded = await loadAdquisicion(container.adquisicion);
      if (!loaded.ok) {
        setDataError(loaded.error.message);
        setAdquisicion(null);
      } else {
        setAdquisicion(loaded.value);
      }
      setLoading(false);
    })();
  }, [access, container, mainTab, ready]);

  const hashSubtab = mainTab === "adquisicion" ? adquisicionSubtab : cajaSubtab;

  useEffect(() => {
    if (!ready) return;
    window.location.hash = `${range.start}/${range.end}/${mainTab}/${hashSubtab}`;
  }, [range, mainTab, hashSubtab, ready]);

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
    setAdquisicion(null);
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

  const showCaja = mainTab === "caja";
  const showAdquisicion = mainTab === "adquisicion";

  return (
    <EvoShell
      user={access.user}
      month={month}
      range={range}
      rangeLabel={rangeLabel}
      currency={currency}
      mainTab={mainTab}
      subtabs={
        showCaja ? (
          <nav className="subtabs">
            {CAJA_SUBTABS.map((tab) => (
              <button key={tab.id} className={`subtab ${cajaSubtab === tab.id ? "on" : ""}`} type="button" onClick={() => setCajaSubtab(tab.id)}>
                {tab.label}
              </button>
            ))}
          </nav>
        ) : showAdquisicion ? (
          <nav className="subtabs">
            {ADQUISICION_SUBTAB_ITEMS.map((tab) => (
              <button
                key={tab.id}
                className={`subtab ${adquisicionSubtab === tab.id ? "on" : ""}`}
                type="button"
                onClick={() => setAdquisicionSubtab(tab.id)}
              >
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
      {showCaja ? (
        loading ? (
          <div className="state-card"><h1>Cargando caja y ventas…</h1></div>
        ) : dataError ? (
          <div className="state-card"><h1>No se pudieron cargar los datos</h1><p>{dataError}</p></div>
        ) : snapshot ? (
          <CajaVentasPage snapshot={snapshot} subtab={cajaSubtab} money={money} />
        ) : (
          <div className="state-card"><h1>Sin datos</h1></div>
        )
      ) : showAdquisicion ? (
        loading ? (
          <div className="state-card"><h1>Cargando adquisición…</h1></div>
        ) : dataError ? (
          <div className="state-card"><h1>No se pudieron cargar los datos</h1><p>{dataError}</p></div>
        ) : adquisicion ? (
          <AdquisicionPage
            snapshot={adquisicion}
            subtab={adquisicionSubtab}
            repository={container.adquisicion}
            onSnapshotChange={setAdquisicion}
          />
        ) : (
          <div className="state-card"><h1>Sin datos</h1></div>
        )
      ) : (
        <ComingSoonPage title={MAIN_TABS.find((tab) => tab.id === mainTab)?.label ?? "Próximamente"} />
      )}
    </EvoShell>
  );
}
