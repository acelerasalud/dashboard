import type { CajaVentasSnapshot } from "../../../application/caja-ventas/dtos";
import type { WeekFilter } from "../../../domain/caja-ventas/entities";
import { formatEur, formatEur2, formatFunnelLabel, formatNumberEs, formatUsd } from "../../../domain/caja-ventas/formatters";
import { aggregateCerradoKpis, cerradoWeekSubtotal, filterByWeek } from "../../../domain/caja-ventas/rules";
import { GroupedTable } from "../../shared/GroupedTable";
import { KpiCard } from "../../shared/KpiCard";
import { Notes } from "../../shared/Notes";
import { SectionHead } from "../../shared/SectionHead";
import { FunnelPill, StatusBadge } from "../../shared/StatusBadge";
import { groupLabel, notesFor, weekLabel } from "../helpers";

type Props = { snapshot: CajaVentasSnapshot; week: WeekFilter };

function excelValue(amount: number | null, label: string | null) {
  if (label) return label;
  if (amount === null) return <span style={{ color: "var(--muted)" }}>vacío</span>;
  return formatEur(amount);
}

export function CerradoTab({ snapshot, week }: Props) {
  const kpis = aggregateCerradoKpis(filterByWeek(snapshot.cerradoKpis, week));
  const rows = snapshot.cerradoRows;
  const visible = filterByWeek(rows, week);
  const label = weekLabel(snapshot, week);
  const notes = notesFor(snapshot, "cerrado");

  return (
    <div className="fade">
      <SectionHead
        section="Cerrado"
        number="01"
        eyebrow={`Conciliación · Excel CUENTAS · ${snapshot.month.excelTabName ?? snapshot.month.shortLabel.toUpperCase()}`}
        title={
          <>
            Ventas <em>cerradas</em> {snapshot.month.label.toLowerCase()}
          </>
        }
        meta={`${label} · ${snapshot.month.cutoffLabel ?? ""}`}
      />
      <div className="kpis">
        {week === "all" ? (
          <>
            <KpiCard
              label="Recibido Excel"
              value={formatEur(kpis?.excelReceivedEur ?? 0)}
              subtitle={`${formatUsd(Math.round((kpis?.excelReceivedEur ?? 0) * snapshot.month.fxEurUsd))} · Facturado ${formatEur(kpis?.excelBilledEur ?? 0)}`}
            />
            <KpiCard
              label="Recibido real ventas del mes"
              value={formatEur(Math.round(kpis?.realReceivedCurrentMonthEur ?? 0))}
              subtitle="Sin ventas de meses anteriores (→ P6)"
              tone="teal"
            />
            <KpiCard
              label="Cobros de mes anterior"
              value={formatEur(kpis?.excelPrevMonthColadosEur ?? 0)}
              subtitle="Ventas anteriores → P6"
              tone="amber"
            />
            <KpiCard
              label="Sin cobro confirmado"
              value={formatEur(kpis?.sinCobroConfirmadoEur ?? 0)}
              subtitle="Pendiente de verificar"
              tone="red"
            />
          </>
        ) : (
          <>
            <KpiCard label="Recibido Excel" value={formatEur(kpis?.excelReceivedEur ?? 0)} subtitle="Columna Excel · semana" tag={week} />
            <KpiCard label="Recibido real" value={formatEur(kpis?.realReceivedCurrentMonthEur ?? 0)} subtitle="Suma de filas verificadas" tone="teal" tag={week} />
            <KpiCard label="Facturado" value={formatEur(kpis?.billedEur ?? 0)} subtitle="EUR" tag={week} />
            <KpiCard
              label="Operaciones"
              value={formatNumberEs(visible.length)}
              subtitle={`${visible.filter((row) => row.statusBadgeTone === "success").length} encajan · ${visible.filter((row) => row.statusBadgeTone === "danger").length} críticas`}
              tag={week}
            />
          </>
        )}
      </div>
      <div className="card">
        <div className="ch">
          <div>
            <h3>Bloque del Excel, semana a semana</h3>
            <div className="sub">Recibido real = cobro verificado de ventas nuevas del mes</div>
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
          weekFilter={week}
          weekLabel={label}
          groupLabel={(code) => groupLabel(snapshot, code)}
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
                  {excelValue(row.excelReceivedEur, null)} / {excelValue(row.excelBilledEur, row.excelBilledLabel)}
                </>
              ),
            },
            {
              header: "Recibido real",
              align: "r",
              render: (row) => (
                <>
                  <b style={{ color: "#fff" }}>{formatEur2(row.realReceivedEur)}</b>
                  {row.movedToDelayedCash ? <span style={{ color: "var(--muted)" }}> → P6</span> : null}
                </>
              ),
            },
            { header: "Facturado", align: "r", render: (row) => formatEur(row.billedEur) },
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
              formatEur(sub.excelReceivedEur),
              formatEur2(sub.realReceivedEur),
              formatEur(sub.billedEur),
              "",
              "",
            ];
          }}
          total={(group) => {
            const sub = cerradoWeekSubtotal(group);
            return [
              `Total ${week === "all" ? snapshot.month.allLabel : week} · ${sub.count} op.`,
              "",
              "",
              "",
              formatEur(sub.excelReceivedEur),
              formatEur2(sub.realReceivedEur),
              formatEur(sub.billedEur),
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
