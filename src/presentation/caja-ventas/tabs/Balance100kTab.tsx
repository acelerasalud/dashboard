import type { CajaVentasSnapshot } from "../../../application/caja-ventas/dtos";
import type { WeekFilter } from "../../../domain/caja-ventas/entities";
import { formatFunnelLabel, formatPercent, formatRoas } from "../../../domain/caja-ventas/formatters";
import { BarChart } from "../../shared/BarChart";
import { HorizontalBars } from "../../shared/HorizontalBars";
import { KpiCard } from "../../shared/KpiCard";
import { Notes } from "../../shared/Notes";
import { ProgressBar100k } from "../../shared/ProgressBar100k";
import { SectionHead } from "../../shared/SectionHead";
import { StatusBadge } from "../../shared/StatusBadge";
import { notesFor, weekLabel } from "../helpers";
import { amountUsd, displayPair, displayUsd, goalReference, type MoneyView } from "../money";

const MIX_COLORS: Record<string, string> = {
  backend: "#c3b3ff",
  webinar: "#E0B040",
  social: "#2dd4bf",
  vsl: "#8fb8ff",
  other: "#9fb3b2",
};

const ROAS_COLORS: Record<string, string> = {
  vsl: "#8fb8ff",
  social: "#2dd4bf",
  webinar: "#E0B040",
};

export function Balance100kTab({
  snapshot,
  week,
  money,
}: {
  snapshot: CajaVentasSnapshot;
  week: WeekFilter;
  money: MoneyView;
}) {
  const summary = snapshot.balanceSummary;
  const weekly = snapshot.balanceWeekly;
  const chartWeeks = weekly.filter((row) => row.weekCode !== "SF");
  const label = weekLabel(snapshot, week);
  const pending = snapshot.pendingBalances.filter((row) => row.status === "pendiente" || row.status === "parcial");
  const expired = snapshot.backendRenewals.filter((row) => row.renewalStatus === "caducada");
  const seguimiento = snapshot.projections.find((row) => row.category === "seguimiento_nexus");
  const renovaciones = snapshot.projections.find((row) => row.category === "renovaciones_caducadas");
  const llamadas = snapshot.projections.find((row) => row.category === "llamadas_agendadas");
  const mixMax = Math.max(...snapshot.funnelMix.map((row) => amountUsd(money, row.totalUsd)), 1);
  const roasItems = (["vsl", "social", "webinar"] as const).map((funnel) => {
    const rows = snapshot.funnelPerformance.filter((row) => row.funnel === funnel);
    const spend = rows.reduce((total, row) => total + row.adSpend, 0);
    const cash = rows.reduce((total, row) => total + row.cashNewEur, 0);
    return { funnel, roas: spend > 0 ? cash / spend : 0 };
  });

  if (!summary) {
    return <div className="state-card"><h1>Sin resumen de Balance 100k</h1><p>No hay datos en v_balance_100k_summary para este mes.</p></div>;
  }

  const selectedWeek = week === "all" ? null : weekly.find((row) => row.weekCode === week);
  const weekGoalLabel = goalReference(money, summary.weeklyGoalUsd, "semana");
  const monthGoalLabel = goalReference(money, summary.goalUsd, "mes");

  return (
    <div className="fade">
      <SectionHead
        section="Balance 100k"
        number="07"
        eyebrow="Juego a 100k · resumen global integrado"
        title={<>Balance a <em>100.000 USD</em></>}
        meta={`${label} · ${snapshot.month.cutoffLabel ?? ""} · objetivo ${monthGoalLabel}`}
      />
      <ProgressBar100k summary={summary} money={money} />
      <div className="kpis">
        {week === "all" || !selectedWeek ? (
          <>
            <KpiCard label="Acumulado" value={displayUsd(money, summary.totalCashUsd)} subtitle={`${formatPercent(summary.pctGoal, 1)} de ${monthGoalLabel}`} tone="teal" />
            <KpiCard label="Falta" value={displayUsd(money, summary.remainingToGoalUsd)} subtitle={`Quedan ${summary.daysRemaining} días`} tone="amber" />
            <KpiCard label="Saldos pendientes" value={displayPair(money, summary.pendingBalancesEur, summary.pendingBalancesUsd)} subtitle="Ya cerrados" />
            <KpiCard label="Potencial nuevo" value={displayUsd(money, summary.nextWeekNewMoneyUsd)} subtitle="Previsión de dinero nuevo" />
          </>
        ) : (
          <>
            <KpiCard label="Total cash" value={displayUsd(money, selectedWeek.totalCashUsd)} subtitle={`${formatPercent(selectedWeek.pctVsWeekGoal, 1)} vs ${weekGoalLabel}`} tone={selectedWeek.pctVsWeekGoal >= 100 ? "teal" : selectedWeek.pctVsWeekGoal < 50 ? "red" : "amber"} tag={week} />
            <KpiCard label="Ventas nuevas" value={displayUsd(money, selectedWeek.cashNewFunnelsUsd)} tag={week} />
            <KpiCard label="Back-end" value={displayUsd(money, selectedWeek.cashNewBackendUsd)} tag={week} />
            <KpiCard label="Cash atrasado" value={displayUsd(money, selectedWeek.cashDelayedUsd)} subtitle={`Facturado Nexus ${displayUsd(money, selectedWeek.billedUsd)}`} tag={week} />
          </>
        )}
      </div>
      <div className="card">
        <div className="ch">
          <div>
            <h3>Cash semanal por origen</h3>
            <div className="sub">{money.currency} · línea = objetivo semanal {weekGoalLabel}</div>
          </div>
          <div className="legend">
            <span><i style={{ background: "#38e0d0" }} />Ventas nuevas</span>
            <span><i style={{ background: "#E0B040" }} />Back-end</span>
            <span><i style={{ background: "#5b7f95" }} />Cash atrasado</span>
          </div>
        </div>
        <BarChart
          cats={chartWeeks.map((row) => row.weekCode)}
          stacked
          refValue={amountUsd(money, summary.weeklyGoalUsd)}
          refLabel={`Objetivo ${weekGoalLabel}`}
          highlight={week === "all" ? null : week}
          height={290}
          series={[
            { name: "Ventas nuevas", color: "#38e0d0", values: chartWeeks.map((row) => amountUsd(money, row.cashNewFunnelsUsd)) },
            { name: "Back-end", color: "#E0B040", values: chartWeeks.map((row) => amountUsd(money, row.cashNewBackendUsd)) },
            { name: "Cash atrasado", color: "#5b7f95", values: chartWeeks.map((row) => amountUsd(money, row.cashDelayedUsd)) },
          ]}
          subtitle={(index) => [`${formatPercent(chartWeeks[index]?.pctVsWeekGoal ?? 0, 1)} vs 25k USD${chartWeeks[index]?.isForecast ? " · prev." : ""}`]}
        />
      </div>
      <div className="grid2 eq">
        <div className="card">
          <div className="ch">
            <div>
              <h3>ROAS real por canal</h3>
              <div className="sub">Cash nuevo / inversión Meta</div>
            </div>
          </div>
          <HorizontalBars
            max={7}
            items={[
              ...roasItems.map((item) => ({
                key: item.funnel,
                label: formatFunnelLabel(item.funnel),
                value: item.roas,
                color: ROAS_COLORS[item.funnel],
                display: formatRoas(item.roas),
              })),
              { key: "global", label: "Global", value: summary.globalRoas ?? 0, color: "#38e0d0", display: formatRoas(summary.globalRoas) },
            ]}
          />
        </div>
        <div className="card">
          <div className="ch">
            <div>
              <h3>Mix total cash por canal</h3>
              <div className="sub">{money.currency} · mes</div>
            </div>
          </div>
          <HorizontalBars
            max={mixMax}
            items={snapshot.funnelMix.map((row) => ({
              key: row.funnel,
              label: formatFunnelLabel(row.funnel),
              value: amountUsd(money, row.totalUsd),
              color: MIX_COLORS[row.funnel] ?? "#9fb3b2",
              display: displayUsd(money, row.totalUsd),
              subtitle: formatPercent(row.pctShare, 1),
            }))}
          />
        </div>
      </div>
      <div className="card">
        <div className="ch"><div><h3>Semanas vs objetivo 25.000 USD</h3><div className="sub">S4 = previsión cuando aplica · {weekGoalLabel}</div></div></div>
        <div className="tw">
          <table style={{ minWidth: 640 }}>
            <thead>
              <tr>
                <th>Semana</th>
                <th className="r">Objetivo</th>
                <th className="r">Total cash</th>
                <th className="r">Diferencia</th>
                <th>% vs 25k</th>
              </tr>
            </thead>
            <tbody>
              {weekly.filter((row) => row.weekCode !== "SF").map((row) => (
                <tr key={row.weekCode} className={week === row.weekCode ? "hi" : ""}>
                  <td><b style={{ color: "#fff" }}>{row.groupLabel}</b></td>
                  <td className="r">{displayUsd(money, row.weekGoalUsd)}</td>
                  <td className="r"><b style={{ color: "#fff" }}>{displayUsd(money, row.totalCashUsd)}</b></td>
                  <td className="r" style={{ color: row.diffVsGoalUsd >= 0 ? "var(--green)" : "var(--red)" }}>
                    {row.diffVsGoalUsd >= 0 ? "+" : ""}{displayUsd(money, row.diffVsGoalUsd)}
                  </td>
                  <td>
                    <StatusBadge
                      tone={row.pctVsWeekGoal >= 100 ? "success" : row.pctVsWeekGoal >= 40 ? "warning" : "danger"}
                      label={formatPercent(row.pctVsWeekGoal, 1)}
                    />
                    <span className="mini">
                      <i style={{
                        width: `${Math.min(row.pctVsWeekGoal, 100)}%`,
                        background: row.pctVsWeekGoal >= 100 ? "var(--teal)" : row.pctVsWeekGoal >= 40 ? "var(--amber)" : "var(--red)",
                      }} />
                    </span>
                  </td>
                </tr>
              ))}
              <tr className="tot">
                <td>Total mes</td>
                <td className="r">{displayUsd(money, summary.goalUsd)}</td>
                <td className="r">{displayUsd(money, summary.totalCashUsd)}</td>
                <td className="r" style={{ color: "var(--amber)" }}>-{displayUsd(money, summary.remainingToGoalUsd)}</td>
                <td>{formatPercent(summary.pctGoal, 1)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div className="sechead" style={{ marginTop: 30 }}>
        <span>Plan de acción priorizado</span>
        <span className="n">→</span>
      </div>
      <div className="acts">
        <div className="act">
          <div className="no">1</div>
          <h4>Cobrar saldos ya cerrados</h4>
          <div className="amt">{displayPair(money, summary.pendingBalancesEur, summary.pendingBalancesUsd)}<small>{money.currency}</small></div>
          <ul>
            {pending.map((row) => (
              <li key={row.id}>
                <span>
                  {row.clientName}
                  {row.dueLabel ? <span style={{ color: "var(--amber)" }}> · {row.dueLabel}</span> : null}
                </span>
                <b>{displayPair(money, row.pendingEur, row.pendingUsd)}</b>
              </li>
            ))}
          </ul>
        </div>
        <div className="act">
          <div className="no">2</div>
          <h4>{seguimiento?.unitCount ?? 0} leads en Seguimiento</h4>
          <div className="amt">{displayUsd(money, summary.seguimientoPotentialUsd)}<small>{money.currency}</small></div>
          <div className="k">{seguimiento?.detailNote ?? "Potencial de seguimiento Nexus al 30 %."}</div>
        </div>
        <div className="act">
          <div className="no">3</div>
          <h4>{expired.length} renovaciones caducadas</h4>
          <div className="amt">{displayUsd(money, summary.renewalsPotentialUsd)}<small>{money.currency}</small></div>
          <div className="k">{renovaciones?.detailNote ?? "Renovaciones caducadas sin propuesta al 30 %."}</div>
          <div className="names">{expired.map((row) => <span key={row.id}>{row.clientName}</span>)}</div>
        </div>
        <div className="act crit">
          <div className="no">4</div>
          <h4>Limitaciones del corte</h4>
          <div className="amt" style={{ color: "var(--red)", fontSize: 18 }}>{llamadas ? displayUsd(money, llamadas.projectedUsd) : "Revisar fuentes"}</div>
          <div className="k">{summary.limitationSummary ?? "Sin limitaciones registradas."}</div>
        </div>
      </div>
      <Notes
        title="Verificación y limitaciones"
        items={[
          summary.limitationSummary,
          summary.verificationSummary,
          llamadas?.detailNote,
          ...notesFor(snapshot, "balance_100k").map((note) => (note.title ? `${note.title}: ${note.body}` : note.body)),
        ].filter((item): item is string => Boolean(item))}
      />
    </div>
  );
}
