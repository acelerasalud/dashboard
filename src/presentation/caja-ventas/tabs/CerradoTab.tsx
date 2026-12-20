import type { CajaVentasSnapshot } from "../../../application/caja-ventas/dtos";
import { formatFunnelLabel } from "../../../domain/caja-ventas/formatters";
import { cerradoViewFromRange } from "../../../domain/caja-ventas/kpis";
import { cerradoWeekSubtotal } from "../../../domain/caja-ventas/rules";
import { GroupedTable } from "../../shared/GroupedTable";
import { Notes } from "../../shared/Notes";
import { SectionHead } from "../../shared/SectionHead";
import { FunnelPill, StatusBadge } from "../../shared/StatusBadge";
import { formatIsoDay, mondayGroupId, mondayGroupTitle, notesFor, weekLabel } from "../helpers";
import { AcquisitionKpiRow } from "../AcquisitionKpis";
import { CallsWeeklyTable } from "../CallsWeeklyTable";
import { CerradoKpiRow } from "../KpiRows";
import { displayEur, displayPair, type MoneyView } from "../money";

type Props = { snapshot: CajaVentasSnapshot; money: MoneyView };

function excelValue(money: MoneyView, amount: number | null, label: string | null) {
  if (label) return label;
  if (amount === null) return <span style={{ color: "var(--muted)" }}>vacío</span>;
  return displayEur(money, amount);
}

export function CerradoTab({ snapshot, money }: Props) {
  const view = cerradoViewFromRange(snapshot.cerradoRange);
  const rows = snapshot.cerradoRows;
  const label = weekLabel(snapshot, "all");
  const notes = notesFor(snapshot, "cerrado");

  return (
    <div className="fade">
      <SectionHead
        section="Cerrado"
        number="01"
        eyebrow={`Conciliación · Excel CUENTAS · ${snapshot.month.excelTabName ?? snapshot.month.shortLabel.toUpperCase()}`}
        title={
          <>
            Ventas <em>cerradas</em> {label.toLowerCase()}
          </>
        }
        meta={`${label} · ${snapshot.month.cutoffLabel ?? ""}`}
      />
      <CerradoKpiRow view={view} money={money} />
      <AcquisitionKpiRow metrics={view} money={money} title="Llamadas y adquisición global" />
      <CallsWeeklyTable
        rows={snapshot.funnelCallsWeekly}
        money={money}
        title="Llamadas por embudo y semana"
      />
      <div className="card">
        <div className="ch">
          <div>
            <h3>Bloque del Excel, semana a semana</h3>
            <div className="sub">Cobrado de cohorte = cobro acumulado de la venta, también si entró después</div>
          </div>
          <div className="legend">
            <span><i style={{ background: "var(--green)" }} />Encaja</span>
            <span><i style={{ background: "var(--amber)" }} />Diferencia / parcial</span>
            <span><i style={{ background: "var(--red)" }} />Sin confirmar / baja</span>
            <span><i style={{ background: "#9fb3b2" }} />Venta anterior → P6</span>
          </div>
        </div>
        <GroupedTable
          rows={rows}
          weekFilter="all"
          weekLabel={label}
          groupLabel={() => label}
          groupId={(row) => mondayGroupId(row.saleDate, row.monthKey)}
          groupTitle={(id) => mondayGroupTitle(id)}
          columns={[
            {
              header: "Persona real",
              render: (row) => (
                <>
                  <span className="nm">{row.clientName}</span>
                  <span className="xs">Excel: {row.excelRawName ?? "—"}</span>
                </>
              ),
            },
            {
              header: "Embudo",
              render: (row) => <FunnelPill funnel={row.funnel} label={formatFunnelLabel(row.funnel, row.funnelLabel)} />,
            },
            { header: "Closer", render: (row) => row.closerLabel ?? "—" },
            { header: "Fecha", render: (row) => row.saleDateLabel ?? "—" },
            {
              header: "Excel Rec. / Fact.",
              align: "r",
              render: (row) => (
                <>
                  {excelValue(money, row.excelReceivedEur, null)} / {excelValue(money, row.excelBilledEur, row.excelBilledLabel)}
                </>
              ),
            },
            {
              header: "Cobrado cohorte",
              align: "r",
              render: (row) => (
                <>
                  <b style={{ color: "#fff" }}>{displayPair(money, row.cohortCollectedEur, row.cohortCollectedUsd, 2)}</b>
                  {row.movedToDelayedCash ? <span style={{ color: "var(--muted)" }}> → P6</span> : null}
                </>
              ),
            },
            {
              header: "Cobrado después",
              align: "r",
              render: (row) =>
                row.collectedLaterMonthsEur > 0
                  ? displayPair(money, row.collectedLaterMonthsEur, row.collectedLaterMonthsUsd, 2)
                  : "—",
            },
            { header: "Facturado", align: "r", render: (row) => displayPair(money, row.billedEur, row.billedUsd) },
            { header: "Pendiente", align: "r", render: (row) => displayEur(money, row.cohortPendingEur) },
            { header: "Último cobro", render: (row) => formatIsoDay(row.lastPaymentDate) },
            { header: "Estado", render: (row) => <StatusBadge tone={row.statusBadgeTone} label={row.statusLabel} /> },
            { header: "Nota", className: "note", render: (row) => row.verificationNote ?? "" },
          ]}
          subtotal={(group) => {
            const sub = cerradoWeekSubtotal(group);
            return [
              <><span className="lbl">Subtotal</span> · {sub.count} op.</>,
              "",
              "",
              "",
              displayEur(money, sub.excelReceivedEur),
              displayPair(money, sub.cohortCollectedEur, sub.cohortCollectedUsd, 2),
              displayPair(money, sub.collectedLaterMonthsEur, sub.collectedLaterMonthsUsd, 2),
              displayPair(money, sub.billedEur, sub.billedUsd),
              displayEur(money, sub.cohortPendingEur),
              "",
              "",
              "",
            ];
          }}
          total={(group) => {
            const sub = cerradoWeekSubtotal(group);
            return [
              `Total ${label} · ${sub.count} op.`,
              "",
              "",
              "",
              displayEur(money, sub.excelReceivedEur),
              displayPair(money, sub.cohortCollectedEur, sub.cohortCollectedUsd, 2),
              displayPair(money, sub.collectedLaterMonthsEur, sub.collectedLaterMonthsUsd, 2),
              displayPair(money, sub.billedEur, sub.billedUsd),
              displayEur(money, sub.cohortPendingEur),
              "",
              "",
              "",
            ];
          }}
        />
      </div>
      <Notes
        title="Notas de conciliación"
        items={notes.map((note) => (note.title ? `${note.title}: ${note.body}` : note.body))}
      />
    </div>
  );
}
