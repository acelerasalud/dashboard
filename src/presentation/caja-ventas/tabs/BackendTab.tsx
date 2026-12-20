import type { CajaVentasSnapshot } from "../../../application/caja-ventas/dtos";
import { formatMoney, formatNumberEs } from "../../../domain/caja-ventas/formatters";
import { funnelViewFromRange } from "../../../domain/caja-ventas/kpis";
import { sumBy } from "../../../domain/caja-ventas/rules";
import { BarChart } from "../../shared/BarChart";
import { GroupedTable } from "../../shared/GroupedTable";
import { Notes } from "../../shared/Notes";
import { SectionHead } from "../../shared/SectionHead";
import { FunnelPill, StatusBadge } from "../../shared/StatusBadge";
import { mondayGroupId, mondayGroupTitle, notesFor, weekLabel } from "../helpers";
import { AcquisitionKpiRow } from "../AcquisitionKpis";
import { CallsWeeklyTable } from "../CallsWeeklyTable";
import { FunnelKpiRow } from "../KpiRows";
import { amountUsd, displayEur, displayPair, type MoneyView } from "../money";

export function BackendTab({
  snapshot,
  money,
}: {
  snapshot: CajaVentasSnapshot;
  money: MoneyView;
}) {
  const cohort = funnelViewFromRange(snapshot.funnelRange.find((row) => row.funnel === "backend"));
  const operations = snapshot.funnelOperations.filter((row) => row.funnel === "backend");
  const expired = snapshot.backendRenewals.filter((row) => row.renewalStatus === "caducada");
  const open = snapshot.backendRenewals.filter((row) => row.renewalStatus === "abierta" || row.renewalStatus === "caducada" || row.renewalStatus === "propuesta_enviada");
  const weekly = snapshot.balanceWeekly;
  const chartWeeks = ["S1", "S2", "S3", "S4"] as const;
  const label = weekLabel(snapshot, "all");
  const potentialEur = expired.reduce((total, row) => total + row.expectedTicketEur * row.closeProbability, 0);

  return (
    <div className="fade">
      <SectionHead
        section="Back-end"
        number="05"
        eyebrow="Ascensiones · Renovaciones"
        title={<>Back-<em>end</em></>}
        meta={`${label} · ${snapshot.month.cutoffLabel ?? ""}`}
      />
      <FunnelKpiRow view={cohort} money={money} />
      <AcquisitionKpiRow metrics={cohort} money={money} title="Llamadas y CAC del embudo" />
      <div className="chips">
        <span className="chip"><b>{formatNumberEs(open.length)}</b> renovaciones abiertas</span>
        <span className="chip"><b>{expired.length}</b> caducadas sin propuesta</span>
      </div>
      <div className="grid2">
        <div className="card">
          <div className="ch">
            <div>
              <h3>Cash Back-end por semana</h3>
              <div className="sub">{money.currency} del balance semanal</div>
            </div>
          </div>
          <BarChart
            cats={[...chartWeeks]}
            series={[{
              name: "Cash Back-end",
              color: "#c3b3ff",
              values: chartWeeks.map((code) => amountUsd(money, weekly.find((row) => row.weekCode === code)?.cashNewBackendUsd ?? 0)),
            }]}
            highlight={null}
            formatValue={(value) => formatMoney(value, money.currency, 0)}
          />
        </div>
        <div className="card" style={{ borderColor: "rgba(229,72,77,.4)" }}>
          <span className="pilltag" style={{ color: "var(--red)", borderColor: "rgba(229,72,77,.4)" }}>Acción inmediata</span>
          <div className="ch">
            <div>
              <h3>{expired.length} renovaciones caducadas sin propuesta</h3>
              <div className="sub">Potencial {displayEur(money, potentialEur)} al 30 % · de {open.length} en seguimiento</div>
            </div>
          </div>
          <div className="names">
            {expired.map((row) => (
              <span key={row.id}>{row.clientName}</span>
            ))}
          </div>
        </div>
      </div>
      <div className="card">
        <div className="ch"><div><h3>Operaciones Back-end por semana</h3></div></div>
        <GroupedTable
          rows={operations}
          weekFilter="all"
          weekLabel={label}
          groupLabel={() => label}
          groupId={(row) => mondayGroupId(row.operationDate, row.monthKey)}
          groupTitle={(id) => mondayGroupTitle(id)}
          columns={[
            { header: "Cliente", render: (row) => <span className="nm">{row.clientName}</span> },
            { header: "Tipo", render: (row) => <FunnelPill funnel="backend" label={row.operationType ?? "Back-end"} /> },
            { header: "Fecha", render: (row) => row.operationDateLabel ?? "—" },
            { header: "Cash", align: "r", render: (row) => <b style={{ color: "#fff" }}>{displayPair(money, row.cashNewEur, row.cashNewUsd, 2)}</b> },
            { header: "Facturado", align: "r", render: (row) => displayPair(money, row.billedEur, row.billedUsd) },
            { header: "Estado", render: (row) => <StatusBadge tone={row.statusBadgeTone} label={row.statusLabel} /> },
            { header: "Nota", className: "note", render: (row) => row.note ?? "" },
          ]}
          subtotal={(group) => [
            <><span className="lbl">Subtotal</span> · {group.length} op.</>,
            "",
            "",
            displayPair(money, sumBy(group, (row) => row.cashNewEur), sumBy(group, (row) => row.cashNewUsd), 2),
            displayPair(money, sumBy(group, (row) => row.billedEur), sumBy(group, (row) => row.billedUsd)),
            "",
            "",
          ]}
        />
      </div>
      <CallsWeeklyTable
        rows={snapshot.funnelCallsWeekly}
        money={money}
        funnel="backend"
        title="Llamadas por semana"
      />
      <Notes title="Detalle" items={notesFor(snapshot, "backend").map((note) => note.body)} />
    </div>
  );
}
