import type { CajaVentasSnapshot } from "../../../application/caja-ventas/dtos";
import type { WeekFilter } from "../../../domain/caja-ventas/entities";
import { formatMoney, formatNumberEs, formatPercent, formatRoas } from "../../../domain/caja-ventas/formatters";
import { resolveFunnelCohortView } from "../../../domain/caja-ventas/kpis";
import { aggregateFunnelPerformance, funnelCashNew, sumBy } from "../../../domain/caja-ventas/rules";
import { BarChart } from "../../shared/BarChart";
import { GroupedTable } from "../../shared/GroupedTable";
import { HorizontalBars } from "../../shared/HorizontalBars";
import { Notes } from "../../shared/Notes";
import { SectionHead } from "../../shared/SectionHead";
import { StatusBadge } from "../../shared/StatusBadge";
import { groupLabel, notesFor, weekLabel } from "../helpers";
import { FunnelKpiRow } from "../KpiRows";
import { amountEur, displayEur, displayPair, type MoneyView } from "../money";

const META: Record<"vsl" | "social" | "webinar", { name: string; number: string }> = {
  vsl: { name: "VSL", number: "02" },
  social: { name: "Social Media Funnel", number: "03" },
  webinar: { name: "Webinar", number: "04" },
};

type Props = {
  snapshot: CajaVentasSnapshot;
  week: WeekFilter;
  funnel: "vsl" | "social" | "webinar";
  money: MoneyView;
};

export function FunnelTab({ snapshot, week, funnel, money }: Props) {
  const meta = META[funnel];
  const cohort = resolveFunnelCohortView(
    snapshot.funnelCohortMonthly,
    snapshot.funnelCohortWeekly,
    funnel,
    week,
  );
  const perfRows = snapshot.funnelPerformance.filter((row) => row.funnel === funnel);
  const monthPerf = aggregateFunnelPerformance(perfRows);
  const operations = snapshot.funnelOperations.filter((row) => row.funnel === funnel);
  const ads = snapshot.metaAds.filter((row) => row.funnel === funnel);
  const campaign = ads.find((row) => row.campaignSummary)?.campaignSummary ?? funnel;
  const chartWeeks = ["S1", "S2", "S3"] as const;
  const spendByWeek = Object.fromEntries(chartWeeks.map((code) => [code, perfRows.find((row) => row.weekCode === code)?.adSpend ?? 0]));
  const label = weekLabel(snapshot, week);
  const notes = notesFor(snapshot, funnel);

  return (
    <div className="fade">
      <SectionHead
        section={meta.name}
        number={meta.number}
        eyebrow={`Embudo · ${campaign}`}
        title={
          <>
            {meta.name} <em>· embudo</em>
          </>
        }
        meta={`${label} · cuenta Meta act_714887977831115`}
      />
      <div className="chips">
        <span className="chip"><b>{formatNumberEs(cohort.activeSalesCount)}</b> ventas nuevas</span>
        <span className="chip"><b>{displayPair(money, cohort.facturadoEur, cohort.facturadoUsd)}</b> facturados</span>
        <span className="chip"><b>{displayPair(money, cohort.recolectadoDeLoFacturadoEur, cohort.recolectadoDeLoFacturadoUsd)}</b> recolectado</span>
      </div>
      <FunnelKpiRow view={cohort} money={money} tag={week === "all" ? "" : week} />
      <div className="grid2">
        <div className="card">
          <div className="ch">
            <div>
              <h3>Gasto Meta Ads por semana</h3>
              <div className="sub">
                Total: <b style={{ color: "#fff" }}>{displayEur(money, monthPerf?.adSpend ?? 0, 2)}</b> · {formatNumberEs(monthPerf?.clicks ?? 0)} clics · {formatNumberEs(monthPerf?.impressions ?? 0)} impresiones
              </div>
            </div>
            <div className="legend"><span><i style={{ background: "#38e0d0" }} />Gasto ({money.currency})</span></div>
          </div>
          <BarChart
            cats={[...chartWeeks]}
            series={[{ name: "Gasto Meta", color: "#38e0d0", values: chartWeeks.map((code) => amountEur(money, spendByWeek[code] ?? 0)) }]}
            highlight={week === "all" ? null : week}
            formatValue={(value) => formatMoney(value, money.currency, 0)}
            subtitle={(index) => {
              const row = perfRows.find((item) => item.weekCode === chartWeeks[index]);
              return [
                `${formatNumberEs(row?.clicks ?? 0)} clics · ${formatNumberEs(row?.impressions ?? 0)} imp`,
                `CPC ${row?.cpc != null ? displayEur(money, row.cpc, 2) : "—"} · CTR ${row?.ctr != null ? formatPercent(row.ctr, 2) : "—"}`,
              ];
            }}
          />
        </div>
        <div className="card">
          <div className="ch">
            <div>
              <h3>Eficiencia del embudo</h3>
              <div className="sub">ROAS facturado y Cash Collected ROAS</div>
            </div>
          </div>
          <HorizontalBars
            max={7}
            items={[
              { key: "roas-f", label: "ROAS facturado", value: cohort.roasFacturado ?? 0, color: "#38e0d0", display: formatRoas(cohort.roasFacturado) },
              { key: "roas-c", label: "Cash Collected", value: cohort.cashCollectedRoas ?? 0, color: "#5b7f95", display: formatRoas(cohort.cashCollectedRoas) },
            ]}
          />
          <HorizontalBars
            max={700}
            items={[
              { key: "cpo", label: "Coste / opp", value: monthPerf?.cpo ?? 0, color: "#E0B040", display: monthPerf?.cpo != null ? displayEur(money, monthPerf.cpo, 2) : "—" },
            ]}
          />
          <HorizontalBars
            max={3}
            items={[
              { key: "ctr", label: "CTR", value: monthPerf?.ctr ?? 0, color: "#78e8e0", display: monthPerf?.ctr != null ? formatPercent(monthPerf.ctr, 2) : "—" },
            ]}
          />
        </div>
      </div>
      <div className="card">
        <div className="ch">
          <div>
            <h3>Leads y ventas por semana</h3>
            <div className="sub">Importes en {money.currency} · subtotal por semana</div>
          </div>
        </div>
        <GroupedTable
          rows={operations}
          weekFilter={week}
          weekLabel={label}
          groupLabel={(code) => groupLabel(snapshot, code)}
          columns={[
            {
              header: "Lead / Cliente",
              render: (row) => (
                <>
                  <span className="nm">{row.clientName}</span>
                  {row.sourceTag ? <span className="mono"> #{row.sourceTag}</span> : null}
                </>
              ),
            },
            { header: "Closer", render: (row) => row.closerLabel ?? "—" },
            { header: "Fecha", render: (row) => row.operationDateLabel ?? "—" },
            { header: "Estado", render: (row) => <StatusBadge tone={row.statusBadgeTone} label={row.statusLabel} /> },
            {
              header: "Cash nuevo",
              align: "r",
              render: (row) =>
                row.excludedFromFunnelCash ? (
                  <span style={{ color: "var(--muted)" }}>{displayPair(money, row.excludedCashNoteEur ?? row.cashNewEur, row.cashNewUsd)} (excl.)</span>
                ) : row.cashNewEur > 0 ? (
                  <b style={{ color: "#fff" }}>{displayPair(money, row.cashNewEur, row.cashNewUsd, 2)}</b>
                ) : (
                  <span style={{ color: "var(--muted)" }}>—</span>
                ),
            },
            {
              header: "Facturado",
              align: "r",
              render: (row) => (row.billedEur > 0 ? displayPair(money, row.billedEur, row.billedUsd) : <span style={{ color: "var(--muted)" }}>—</span>),
            },
          ]}
          subtotal={(group) => [
            <><span className="lbl">Subtotal</span> · {group.length} leads · {group.filter((row) => row.cashNewEur > 0 && !row.excludedFromFunnelCash).length} ventas</>,
            "",
            "",
            "",
            displayPair(money, funnelCashNew(group), sumBy(group.filter((row) => !row.excludedFromFunnelCash), (row) => row.cashNewUsd), 2),
            displayPair(money, sumBy(group, (row) => row.billedEur), sumBy(group, (row) => row.billedUsd)),
          ]}
        />
      </div>
      <Notes title="Notas" items={notes.map((note) => (note.title ? `${note.title}: ${note.body}` : note.body))} />
    </div>
  );
}
