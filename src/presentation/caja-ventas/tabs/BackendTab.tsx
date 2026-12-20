import type { CajaVentasSnapshot } from "../../../application/caja-ventas/dtos";
import type { WeekFilter } from "../../../domain/caja-ventas/entities";
import { formatEur, formatEur2, formatNumberEs, formatUsd } from "../../../domain/caja-ventas/formatters";
import { filterByWeek, sumBy } from "../../../domain/caja-ventas/rules";
import { BarChart } from "../../shared/BarChart";
import { GroupedTable } from "../../shared/GroupedTable";
import { KpiCard } from "../../shared/KpiCard";
import { Notes } from "../../shared/Notes";
import { SectionHead } from "../../shared/SectionHead";
import { FunnelPill, StatusBadge } from "../../shared/StatusBadge";
import { groupLabel, notesFor, weekLabel } from "../helpers";

export function BackendTab({ snapshot, week }: { snapshot: CajaVentasSnapshot; week: WeekFilter }) {
  const operations = snapshot.funnelOperations.filter((row) => row.funnel === "backend");
  const visible = filterByWeek(operations, week);
  const cash = sumBy(visible.filter((row) => !row.excludedFromFunnelCash), (row) => row.cashNewEur);
  const billedUsd = sumBy(operations, (row) => row.billedUsd);
  const unconfirmed = sumBy(
    operations.filter((row) => row.statusBadgeTone === "danger"),
    (row) => row.billedEur,
  );
  const expired = snapshot.backendRenewals.filter((row) => row.renewalStatus === "caducada");
  const open = snapshot.backendRenewals.filter((row) => row.renewalStatus === "abierta" || row.renewalStatus === "caducada" || row.renewalStatus === "propuesta_enviada");
  const weekly = snapshot.balanceWeekly;
  const chartWeeks = ["S1", "S2", "S3", "S4"] as const;
  const label = weekLabel(snapshot, week);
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
      <div className="kpis">
        <KpiCard label={week === "all" ? "Cash Back-end nuevo" : "Cash Back-end"} value={formatEur(cash)} subtitle="Verificado" tone="teal" tag={week === "all" ? "" : week} />
        <KpiCard label="Facturado Nexus" value={formatUsd(billedUsd)} subtitle="Back-end del mes" tag="mes" />
        <KpiCard label="Sin confirmar" value={formatEur(unconfirmed)} subtitle="Operaciones sin cobro" tone="red" tag="mes" />
        <KpiCard
          label="Renovaciones abiertas"
          value={`${formatNumberEs(open.length)}`}
          subtitle={`${expired.length} caducadas sin propuesta`}
          tone="amber"
          tag="mes"
        />
      </div>
      <div className="grid2">
        <div className="card">
          <div className="ch">
            <div>
              <h3>Cash Back-end por semana</h3>
              <div className="sub">USD del balance semanal</div>
            </div>
          </div>
          <BarChart
            cats={[...chartWeeks]}
            series={[{
              name: "Cash Back-end",
              color: "#c3b3ff",
              values: chartWeeks.map((code) => weekly.find((row) => row.weekCode === code)?.cashNewBackendUsd ?? 0),
            }]}
            highlight={week === "all" ? null : week}
            formatValue={(value) => formatUsd(value)}
          />
        </div>
        <div className="card" style={{ borderColor: "rgba(229,72,77,.4)" }}>
          <span className="pilltag" style={{ color: "var(--red)", borderColor: "rgba(229,72,77,.4)" }}>Acción inmediata</span>
          <div className="ch">
            <div>
              <h3>{expired.length} renovaciones caducadas sin propuesta</h3>
              <div className="sub">Potencial {formatEur(potentialEur)} al 30 % · de {open.length} en seguimiento</div>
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
          weekFilter={week}
          weekLabel={label}
          groupLabel={(code) => groupLabel(snapshot, code)}
          columns={[
            { header: "Cliente", render: (row) => <span className="nm">{row.clientName}</span> },
            { header: "Tipo", render: (row) => <FunnelPill funnel="backend" label={row.operationType ?? "Back-end"} /> },
            { header: "Fecha", render: (row) => row.operationDateLabel ?? "—" },
            { header: "Cash", align: "r", render: (row) => <b style={{ color: "#fff" }}>{formatEur2(row.cashNewEur)}</b> },
            { header: "Facturado", align: "r", render: (row) => formatEur(row.billedEur) },
            { header: "Estado", render: (row) => <StatusBadge tone={row.statusBadgeTone} label={row.statusLabel} /> },
            { header: "Nota", className: "note", render: (row) => row.note ?? "" },
          ]}
          subtotal={(group) => [
            <><span className="lbl">Subtotal</span> · {group.length} op.</>,
            "",
            "",
            formatEur2(sumBy(group, (row) => row.cashNewEur)),
            formatEur(sumBy(group, (row) => row.billedEur)),
            "",
            "",
          ]}
        />
      </div>
      <Notes title="Detalle" items={notesFor(snapshot, "backend").map((note) => note.body)} />
    </div>
  );
}
