import type { CajaVentasSnapshot } from "../../../application/caja-ventas/dtos";
import type { WeekFilter } from "../../../domain/caja-ventas/entities";
import { formatEur, formatEur2, formatNumberEs, formatPercent, formatRoas, formatUsd } from "../../../domain/caja-ventas/formatters";
import { aggregateFunnelPerformance, filterByWeek, funnelCashNew, sumBy } from "../../../domain/caja-ventas/rules";
import { BarChart } from "../../shared/BarChart";
import { GroupedTable } from "../../shared/GroupedTable";
import { HorizontalBars } from "../../shared/HorizontalBars";
import { KpiCard } from "../../shared/KpiCard";
import { Notes } from "../../shared/Notes";
import { SectionHead } from "../../shared/SectionHead";
import { StatusBadge } from "../../shared/StatusBadge";
import { groupLabel, notesFor, weekLabel } from "../helpers";

const META: Record<"vsl" | "social" | "webinar", { name: string; number: string }> = {
  vsl: { name: "VSL", number: "02" },
  social: { name: "Social Media Funnel", number: "03" },
  webinar: { name: "Webinar", number: "04" },
};

type Props = {
  snapshot: CajaVentasSnapshot;
  week: WeekFilter;
  funnel: "vsl" | "social" | "webinar";
};

export function FunnelTab({ snapshot, week, funnel }: Props) {
  const meta = META[funnel];
  const perfRows = snapshot.funnelPerformance.filter((row) => row.funnel === funnel);
  const selected = aggregateFunnelPerformance(filterByWeek(perfRows, week));
  const monthPerf = aggregateFunnelPerformance(perfRows);
  const operations = snapshot.funnelOperations.filter((row) => row.funnel === funnel);
  const ads = snapshot.metaAds.filter((row) => row.funnel === funnel);
  const campaign = ads.find((row) => row.campaignSummary)?.campaignSummary ?? funnel;
  const chartWeeks = ["S1", "S2", "S3"] as const;
  const spendByWeek = Object.fromEntries(chartWeeks.map((code) => [code, perfRows.find((row) => row.weekCode === code)?.adSpend ?? 0]));
  const label = weekLabel(snapshot, week);
  const notes = notesFor(snapshot, funnel);
  const roas = selected?.roas ?? null;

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
        <span className="chip"><b>{formatNumberEs(monthPerf?.nexusOpportunitiesCount ?? 0)}</b> oportunidades Nexus</span>
        <span className="chip"><b>{formatNumberEs(monthPerf?.activeSalesCount ?? 0)}</b> ventas nuevas</span>
        <span className="chip"><b>{formatUsd(monthPerf?.billedUsd ?? 0)}</b> facturados</span>
        <span className="chip"><b>{formatEur(monthPerf?.cashNewEur ?? 0)}</b> cash nuevo</span>
      </div>
      <div className="kpis">
        <KpiCard
          label="Inversión Meta"
          value={formatEur2(selected?.adSpend ?? 0)}
          subtitle={`CPC ${selected?.cpc != null ? formatEur2(selected.cpc) : "—"} · CTR ${selected?.ctr != null ? formatPercent(selected.ctr, 2) : "—"}`}
          tag={week === "all" ? "" : week}
        />
        <KpiCard
          label="Cash ventas nuevas"
          value={formatEur(selected?.cashNewEur ?? 0)}
          subtitle={week === "all" ? `${formatUsd(selected?.billedUsd ?? 0)} facturados` : "Cobrado en la semana"}
          tone="teal"
          tag={week === "all" ? "" : week}
        />
        <KpiCard
          label="ROAS real"
          value={formatRoas(roas)}
          subtitle="Cash nuevo / inversión"
          tone={roas != null && roas < 2 ? "amber" : ""}
          tag={week === "all" ? "" : week}
        />
        <KpiCard
          label="Oportunidades Nexus"
          value={formatNumberEs(selected?.nexusOpportunitiesCount ?? 0)}
          subtitle={`${selected?.cpo != null ? formatEur2(selected.cpo) : "—"} por oportunidad`}
          tag={week === "all" ? "mes" : week}
        />
      </div>
      <div className="grid2">
        <div className="card">
          <div className="ch">
            <div>
              <h3>Gasto Meta Ads por semana</h3>
              <div className="sub">
                Total: <b style={{ color: "#fff" }}>{formatEur2(monthPerf?.adSpend ?? 0)}</b> · {formatNumberEs(monthPerf?.clicks ?? 0)} clics · {formatNumberEs(monthPerf?.impressions ?? 0)} impresiones
              </div>
            </div>
            <div className="legend"><span><i style={{ background: "#38e0d0" }} />Gasto (EUR)</span></div>
          </div>
          <BarChart
            cats={[...chartWeeks]}
            series={[{ name: "Gasto Meta", color: "#38e0d0", values: chartWeeks.map((code) => spendByWeek[code] ?? 0) }]}
            highlight={week === "all" ? null : week}
            formatValue={(value) => `${formatNumberEs(value, 0)} €`}
            subtitle={(index) => {
              const row = perfRows.find((item) => item.weekCode === chartWeeks[index]);
              return [
                `${formatNumberEs(row?.clicks ?? 0)} clics · ${formatNumberEs(row?.impressions ?? 0)} imp`,
                `CPC ${row?.cpc != null ? formatEur2(row.cpc) : "—"} · CTR ${row?.ctr != null ? formatPercent(row.ctr, 2) : "—"}`,
              ];
            }}
          />
        </div>
        <div className="card">
          <div className="ch">
            <div>
              <h3>Eficiencia del embudo</h3>
              <div className="sub">Mes vs total Meta de adquisición</div>
            </div>
          </div>
          <HorizontalBars
            max={7}
            items={[
              { key: "roas", label: "ROAS", value: monthPerf?.roas ?? 0, color: "#38e0d0", display: formatRoas(monthPerf?.roas ?? null) },
              { key: "roas-g", label: "ROAS global", value: snapshot.balanceSummary?.globalRoas ?? 0, color: "#5b7f95", display: formatRoas(snapshot.balanceSummary?.globalRoas ?? null) },
            ]}
          />
          <HorizontalBars
            max={700}
            items={[
              { key: "cpo", label: "Coste / opp", value: monthPerf?.cpo ?? 0, color: "#E0B040", display: formatEur2(monthPerf?.cpo ?? null) },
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
            <div className="sub">Cash en EUR · subtotal por semana</div>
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
                  <span style={{ color: "var(--muted)" }}>{formatEur(row.excludedCashNoteEur ?? row.cashNewEur)} (excl.)</span>
                ) : row.cashNewEur > 0 ? (
                  <b style={{ color: "#fff" }}>{formatEur2(row.cashNewEur)}</b>
                ) : (
                  <span style={{ color: "var(--muted)" }}>—</span>
                ),
            },
            {
              header: "Facturado",
              align: "r",
              render: (row) => (row.billedEur > 0 ? formatEur(row.billedEur) : <span style={{ color: "var(--muted)" }}>—</span>),
            },
          ]}
          subtotal={(group) => [
            <><span className="lbl">Subtotal</span> · {group.length} leads · {group.filter((row) => row.cashNewEur > 0 && !row.excludedFromFunnelCash).length} ventas</>,
            "",
            "",
            "",
            formatEur2(funnelCashNew(group)),
            formatEur(sumBy(group, (row) => row.billedEur)),
          ]}
        />
      </div>
      <Notes title="Notas" items={notes.map((note) => (note.title ? `${note.title}: ${note.body}` : note.body))} />
    </div>
  );
}
