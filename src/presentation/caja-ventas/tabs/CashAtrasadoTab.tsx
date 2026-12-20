import type { CajaVentasSnapshot } from "../../../application/caja-ventas/dtos";
import type { WeekFilter } from "../../../domain/caja-ventas/entities";
import { formatEur, formatFunnelLabel, formatNumberEs, formatPercent, formatUsd } from "../../../domain/caja-ventas/formatters";
import { cashAtrasadoTotals, filterByWeek, sumBy } from "../../../domain/caja-ventas/rules";
import { BarChart } from "../../shared/BarChart";
import { GroupedTable } from "../../shared/GroupedTable";
import { HorizontalBars } from "../../shared/HorizontalBars";
import { KpiCard } from "../../shared/KpiCard";
import { Notes } from "../../shared/Notes";
import { SectionHead } from "../../shared/SectionHead";
import { FunnelPill } from "../../shared/StatusBadge";
import { closerName, formatIsoDay, groupLabel, notesFor, weekLabel } from "../helpers";

const FUNNEL_COLORS: Record<string, string> = {
  backend: "#c3b3ff",
  webinar: "#E0B040",
  social: "#2dd4bf",
  vsl: "#8fb8ff",
};

export function CashAtrasadoTab({ snapshot, week }: { snapshot: CajaVentasSnapshot; week: WeekFilter }) {
  const rows = snapshot.cashAtrasado;
  const visible = filterByWeek(rows, week);
  const monthTotals = cashAtrasadoTotals(rows);
  const weekTotals = cashAtrasadoTotals(visible);
  const monthCash = snapshot.balanceSummary?.totalCashUsd ?? 0;
  const weight = monthCash > 0 ? (monthTotals.usd / monthCash) * 100 : 0;
  const chartWeeks = ["S1", "S2", "S3", "S4"] as const;
  const label = weekLabel(snapshot, week);
  const funnelTotals = (["backend", "webinar", "social", "vsl"] as const).map((funnel) => ({
    funnel,
    eur: sumBy(visible.filter((row) => row.funnel === funnel), (row) => row.amountEur),
  }));
  const maxFunnel = Math.max(...funnelTotals.map((item) => item.eur), 1);

  return (
    <div className="fade">
      <SectionHead
        section="Cash atrasado"
        number="06"
        eyebrow="Ventas de meses anteriores cobradas este mes"
        title={<>CASH collected <em>atrasado</em></>}
        meta={`${label} · ${monthTotals.payments} cobros · ${monthTotals.clients} clientes`}
      />
      <div className="kpis">
        {week === "all" ? (
          <>
            <KpiCard
              label="Total cash atrasado"
              value={formatEur(monthTotals.eur)}
              subtitle={`${formatUsd(monthTotals.usd)} · ${formatPercent(weight, 1)} del cash del mes`}
              tone="teal"
            />
            {(["S1", "S2", "S3"] as const).map((code) => {
              const totals = cashAtrasadoTotals(rows.filter((row) => row.weekCode === code));
              return (
                <KpiCard
                  key={code}
                  label={`${code} · ${totals.payments} cobros`}
                  value={formatEur(totals.eur)}
                  subtitle={formatUsd(totals.usd)}
                />
              );
            })}
          </>
        ) : (
          <>
            <KpiCard label="Cash atrasado" value={formatEur(weekTotals.eur)} subtitle={formatUsd(weekTotals.usd)} tone="teal" tag={week} />
            <KpiCard label="Cobros" value={formatNumberEs(weekTotals.payments)} subtitle={`de ${monthTotals.payments} en el mes`} tag={week} />
            <KpiCard label="Total mes" value={formatEur(monthTotals.eur)} subtitle={formatUsd(monthTotals.usd)} tag="mes" />
            <KpiCard label="Peso en cash del mes" value={formatPercent(weight, 1)} subtitle={`${monthTotals.clients} clientes`} tag="mes" />
          </>
        )}
      </div>
      <div className="grid2 eq">
        <div className="card">
          <div className="ch">
            <div>
              <h3>Reparto semanal</h3>
              <div className="sub">EUR · USD debajo</div>
            </div>
          </div>
          <BarChart
            cats={[...chartWeeks]}
            series={[{
              name: "EUR",
              color: "#5b7f95",
              values: chartWeeks.map((code) => cashAtrasadoTotals(rows.filter((row) => row.weekCode === code)).eur),
            }]}
            highlight={week === "all" ? null : week}
            formatValue={(value) => `${formatNumberEs(value)} €`}
            subtitle={(index) => [formatUsd(cashAtrasadoTotals(rows.filter((row) => row.weekCode === chartWeeks[index])).usd)]}
            height={230}
          />
        </div>
        <div className="card">
          <div className="ch">
            <div>
              <h3>Reparto por embudo</h3>
              <div className="sub">EUR · {label}</div>
            </div>
          </div>
          <HorizontalBars
            max={maxFunnel}
            items={funnelTotals.map((item) => ({
              key: item.funnel,
              label: formatFunnelLabel(item.funnel),
              value: item.eur,
              color: FUNNEL_COLORS[item.funnel],
              display: formatEur(item.eur),
            }))}
          />
        </div>
      </div>
      <div className="card">
        <div className="ch">
          <div>
            <h3>Cobros por semana</h3>
            <div className="sub">Oportunidad · Nexus ID · cierre original · plataforma</div>
          </div>
        </div>
        <GroupedTable
          rows={rows}
          weekFilter={week}
          weekLabel={label}
          groupLabel={(code) => groupLabel(snapshot, code)}
          columns={[
            { header: "#", render: () => "" },
            {
              header: "Oportunidad",
              render: (row) => (
                <>
                  <span className="nm">{row.clientName}</span>
                  {row.programName ? <span style={{ color: "var(--muted)" }}> · {row.programName}</span> : null}
                  <span className="xs mono">{row.nexusOpportunityId ?? row.nexusIdNote ?? "sin opp VENTA en Nexus"}</span>
                </>
              ),
            },
            { header: "Cierre", render: (row) => formatIsoDay(row.originalCloseDate) },
            {
              header: "Cobro",
              render: (row) => (
                <>
                  {formatIsoDay(row.paymentDate)} · <b style={{ color: "#fff" }}>{row.platform}</b>
                  {row.referenceNote || row.externalPaymentId ? (
                    <span className="xs mono">{row.referenceNote ?? row.externalPaymentId}</span>
                  ) : null}
                </>
              ),
            },
            { header: "Embudo", render: (row) => <FunnelPill funnel={row.funnel} label={formatFunnelLabel(row.funnel)} /> },
            { header: "Closer", render: (row) => closerName(snapshot, row.closerDisplay) },
            { header: "EUR", align: "r", render: (row) => <b style={{ color: "#fff" }}>{formatEur(row.amountEur)}</b> },
            { header: "USD", align: "r", render: (row) => formatNumberEs(row.amountUsd) },
          ]}
          subtotal={(group) => {
            const totals = cashAtrasadoTotals(group);
            return ["", <><span className="lbl">Subtotal</span> · {totals.payments} cobros</>, "", "", "", "", formatEur(totals.eur), formatNumberEs(totals.usd)];
          }}
          total={
            week === "all"
              ? () => ["", `Total · ${monthTotals.payments} cobros · ${monthTotals.clients} clientes`, "", "", "", "", formatEur(monthTotals.eur), formatNumberEs(monthTotals.usd)]
              : undefined
          }
        />
      </div>
      <Notes title="Nota de conciliación semanal" items={notesFor(snapshot, "cash_atrasado").map((note) => (note.title ? `${note.title}: ${note.body}` : note.body))} />
    </div>
  );
}
