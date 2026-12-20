import type { CajaVentasSnapshot } from "../../../application/caja-ventas/dtos";
import type { WeekFilter } from "../../../domain/caja-ventas/entities";
import { formatFunnelLabel, formatMoney, formatNumberEs, formatPercent } from "../../../domain/caja-ventas/formatters";
import { cashAtrasadoTotals, filterByWeek, sumBy } from "../../../domain/caja-ventas/rules";
import { BarChart } from "../../shared/BarChart";
import { GroupedTable } from "../../shared/GroupedTable";
import { HorizontalBars } from "../../shared/HorizontalBars";
import { KpiCard } from "../../shared/KpiCard";
import { Notes } from "../../shared/Notes";
import { SectionHead } from "../../shared/SectionHead";
import { FunnelPill } from "../../shared/StatusBadge";
import { closerName, formatIsoDay, mondayGroupId, mondayGroupTitle, notesFor, weekLabel } from "../helpers";
import { amountPair, displayPair, type MoneyView } from "../money";

const FUNNEL_COLORS: Record<string, string> = {
  backend: "#c3b3ff",
  webinar: "#E0B040",
  social: "#2dd4bf",
  vsl: "#8fb8ff",
};

export function CashAtrasadoTab({
  snapshot,
  week,
  money,
}: {
  snapshot: CajaVentasSnapshot;
  week: WeekFilter;
  money: MoneyView;
}) {
  const rows = snapshot.cashAtrasado;
  const visible = filterByWeek(rows, week);
  const monthTotals = cashAtrasadoTotals(rows);
  const weekTotals = cashAtrasadoTotals(visible);
  const monthCash = snapshot.balanceSummary?.totalCashUsd ?? 0;
  const weight = monthCash > 0 ? (monthTotals.usd / monthCash) * 100 : 0;
  const chartWeeks = ["S1", "S2", "S3", "S4"] as const;
  const label = weekLabel(snapshot, "all");
  const funnelTotals = (["backend", "webinar", "social", "vsl"] as const).map((funnel) => {
    const group = visible.filter((row) => row.funnel === funnel);
    return {
      funnel,
      amount: amountPair(
        money,
        sumBy(group, (row) => row.amountEur),
        sumBy(group, (row) => row.amountUsd),
      ),
    };
  });
  const maxFunnel = Math.max(...funnelTotals.map((item) => item.amount), 1);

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
              value={displayPair(money, monthTotals.eur, monthTotals.usd)}
              subtitle={`${formatPercent(weight, 1)} del cash del mes`}
              tone="teal"
            />
            {(["S1", "S2", "S3"] as const).map((code) => {
              const totals = cashAtrasadoTotals(rows.filter((row) => row.weekCode === code));
              return (
                <KpiCard
                  key={code}
                  label={`${code} · ${totals.payments} cobros`}
                  value={displayPair(money, totals.eur, totals.usd)}
                />
              );
            })}
          </>
        ) : (
          <>
            <KpiCard label="Cash atrasado" value={displayPair(money, weekTotals.eur, weekTotals.usd)} tone="teal" tag={week} />
            <KpiCard label="Cobros" value={formatNumberEs(weekTotals.payments)} subtitle={`de ${monthTotals.payments} en el mes`} tag={week} />
            <KpiCard label="Total mes" value={displayPair(money, monthTotals.eur, monthTotals.usd)} tag="mes" />
            <KpiCard label="Peso en cash del mes" value={formatPercent(weight, 1)} subtitle={`${monthTotals.clients} clientes`} tag="mes" />
          </>
        )}
      </div>
      <div className="grid2 eq">
        <div className="card">
          <div className="ch">
            <div>
              <h3>Reparto semanal</h3>
              <div className="sub">{money.currency}</div>
            </div>
          </div>
          <BarChart
            cats={[...chartWeeks]}
            series={[{
              name: money.currency,
              color: "#5b7f95",
              values: chartWeeks.map((code) => {
                const totals = cashAtrasadoTotals(rows.filter((row) => row.weekCode === code));
                return amountPair(money, totals.eur, totals.usd);
              }),
            }]}
            highlight={week === "all" ? null : week}
            formatValue={(value) => formatMoney(value, money.currency, 0)}
            height={230}
          />
        </div>
        <div className="card">
          <div className="ch">
            <div>
              <h3>Reparto por embudo</h3>
              <div className="sub">{money.currency} · {label}</div>
            </div>
          </div>
          <HorizontalBars
            max={maxFunnel}
            items={funnelTotals.map((item) => ({
              key: item.funnel,
              label: formatFunnelLabel(item.funnel),
              value: item.amount,
              color: FUNNEL_COLORS[item.funnel],
              display: formatMoney(item.amount, money.currency),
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
          weekFilter="all"
          weekLabel={label}
          groupLabel={() => label}
          groupId={(row) => mondayGroupId(row.paymentDate, row.monthKey)}
          groupTitle={(id) => mondayGroupTitle(id)}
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
            { header: money.currency, align: "r", render: (row) => <b style={{ color: "#fff" }}>{displayPair(money, row.amountEur, row.amountUsd)}</b> },
          ]}
          subtotal={(group) => {
            const totals = cashAtrasadoTotals(group);
            return ["", <><span className="lbl">Subtotal</span> · {totals.payments} cobros</>, "", "", "", "", displayPair(money, totals.eur, totals.usd)];
          }}
          total={
            week === "all"
              ? () => ["", `Total · ${monthTotals.payments} cobros · ${monthTotals.clients} clientes`, "", "", "", "", displayPair(money, monthTotals.eur, monthTotals.usd)]
              : undefined
          }
        />
      </div>
      <Notes title="Nota de conciliación semanal" items={notesFor(snapshot, "cash_atrasado").map((note) => (note.title ? `${note.title}: ${note.body}` : note.body))} />
    </div>
  );
}
