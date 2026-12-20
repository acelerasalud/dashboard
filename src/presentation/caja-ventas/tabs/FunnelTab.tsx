import type { CajaVentasSnapshot } from "../../../application/caja-ventas/dtos";
import { formatMoney, formatNumberEs, formatPercent, formatRoas } from "../../../domain/caja-ventas/formatters";
import { funnelViewFromRange } from "../../../domain/caja-ventas/kpis";
import { formatWeekDaysLabel, mondayOf, sundayOf } from "../../../domain/caja-ventas/dateRange";
import { funnelCashNew, sumBy } from "../../../domain/caja-ventas/rules";
import { BarChart } from "../../shared/BarChart";
import { GroupedTable } from "../../shared/GroupedTable";
import { HorizontalBars } from "../../shared/HorizontalBars";
import { Notes } from "../../shared/Notes";
import { SectionHead } from "../../shared/SectionHead";
import { StatusBadge } from "../../shared/StatusBadge";
import { mondayGroupId, mondayGroupTitle, notesFor, weekLabel } from "../helpers";
import { AcquisitionKpiRow } from "../AcquisitionKpis";
import { CallsWeeklyTable } from "../CallsWeeklyTable";
import { FunnelKpiRow } from "../KpiRows";
import { amountEur, displayEur, displayPair, type MoneyView } from "../money";

const META: Record<"vsl" | "social" | "webinar", { name: string; number: string }> = {
  vsl: { name: "VSL", number: "02" },
  social: { name: "Social Media Funnel", number: "03" },
  webinar: { name: "Webinar", number: "04" },
};

type Props = {
  snapshot: CajaVentasSnapshot;
  funnel: "vsl" | "social" | "webinar";
  money: MoneyView;
};

export function FunnelTab({ snapshot, funnel, money }: Props) {
  const meta = META[funnel];
  const cohort = funnelViewFromRange(snapshot.funnelRange.find((row) => row.funnel === funnel));
  const operations = snapshot.funnelOperations.filter((row) => row.funnel === funnel);
  const ads = snapshot.metaAds.filter((row) => row.funnel === funnel);
  const campaign = ads.find((row) => row.campaignSummary)?.campaignSummary ?? funnel;
  const spendRows = snapshot.adSpendDaily.filter((row) => row.funnel === funnel);
  const weekStarts = [...new Set(spendRows.map((row) => mondayOf(row.spendDate)))].sort();
  const spendByWeek = Object.fromEntries(
    weekStarts.map((start) => [
      start,
      spendRows.filter((row) => mondayOf(row.spendDate) === start).reduce((sum, row) => sum + row.spendEur, 0),
    ]),
  );
  const clicks = spendRows.reduce((sum, row) => sum + row.clicks, 0);
  const impressions = spendRows.reduce((sum, row) => sum + row.impressions, 0);
  const spendTotal = spendRows.reduce((sum, row) => sum + row.spendEur, 0);
  const label = weekLabel(snapshot, "all");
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
      <FunnelKpiRow view={cohort} money={money} />
      <AcquisitionKpiRow metrics={cohort} money={money} title="Llamadas y CAC del embudo" />
      <div className="grid2">
        <div className="card">
          <div className="ch">
            <div>
              <h3>Gasto Meta Ads por semana</h3>
              <div className="sub">
                Total: <b style={{ color: "#fff" }}>{displayEur(money, spendTotal, 2)}</b> · {formatNumberEs(clicks)} clics · {formatNumberEs(impressions)} impresiones
              </div>
            </div>
            <div className="legend"><span><i style={{ background: "#38e0d0" }} />Gasto ({money.currency})</span></div>
          </div>
          <BarChart
            cats={weekStarts.map((start) => formatWeekDaysLabel(start, sundayOf(start)))}
            series={[{ name: "Gasto Meta", color: "#38e0d0", values: weekStarts.map((start) => amountEur(money, spendByWeek[start] ?? 0)) }]}
            formatValue={(value) => formatMoney(value, money.currency, 0)}
            subtitle={(index) => {
              const start = weekStarts[index];
              const rows = spendRows.filter((row) => mondayOf(row.spendDate) === start);
              const weekClicks = rows.reduce((sum, row) => sum + row.clicks, 0);
              const weekImpr = rows.reduce((sum, row) => sum + row.impressions, 0);
              const weekSpend = rows.reduce((sum, row) => sum + row.spendEur, 0);
              const cpc = weekClicks > 0 ? weekSpend / weekClicks : null;
              const ctr = weekImpr > 0 ? (weekClicks / weekImpr) * 100 : null;
              return [
                `${formatNumberEs(weekClicks)} clics · ${formatNumberEs(weekImpr)} imp`,
                `CPC ${cpc != null ? displayEur(money, cpc, 2) : "—"} · CTR ${ctr != null ? formatPercent(ctr, 2) : "—"}`,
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
              { key: "cpo", label: "Coste / llamada", value: cohort.costePorLlamadaEur ?? 0, color: "#E0B040", display: cohort.costePorLlamadaEur != null ? displayEur(money, cohort.costePorLlamadaEur, 2) : "—" },
            ]}
          />
          <HorizontalBars
            max={3}
            items={[
              { key: "ctr", label: "CTR", value: impressions > 0 ? (clicks / impressions) * 100 : 0, color: "#78e8e0", display: impressions > 0 ? formatPercent((clicks / impressions) * 100, 2) : "—" },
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
          weekFilter="all"
          weekLabel={label}
          groupLabel={() => label}
          groupId={(row) => mondayGroupId(row.operationDate, row.monthKey)}
          groupTitle={(id) => mondayGroupTitle(id)}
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
      <CallsWeeklyTable
        rows={snapshot.funnelCallsWeekly}
        money={money}
        funnel={funnel}
        title="Llamadas por semana"
      />
      <Notes title="Notas" items={notes.map((note) => (note.title ? `${note.title}: ${note.body}` : note.body))} />
    </div>
  );
}
