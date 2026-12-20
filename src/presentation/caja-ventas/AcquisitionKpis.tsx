import type { AcquisitionMetrics } from "../../domain/caja-ventas/acquisition";
import { formatNumberEs, formatRelativePct } from "../../domain/caja-ventas/formatters";
import { ACQUISITION_KPI_LABELS, ACQUISITION_KPI_ORDER } from "../../domain/caja-ventas/kpis";
import { KpiCard } from "../shared/KpiCard";
import { displayEur, type MoneyView } from "./money";

export function AcquisitionKpiRow({
  metrics,
  money,
  title,
}: {
  metrics: AcquisitionMetrics;
  money: MoneyView;
  title: string;
}) {
  const cards = {
    llamadas: (
      <KpiCard
        key="llamadas"
        label={ACQUISITION_KPI_LABELS.llamadas}
        value={formatNumberEs(metrics.llamadasCount)}
        subtitle="Llamadas contabilizadas del periodo"
      />
    ),
    coste_por_llamada: (
      <KpiCard
        key="coste_por_llamada"
        label={ACQUISITION_KPI_LABELS.coste_por_llamada}
        value={metrics.costePorLlamadaEur == null ? "—" : displayEur(money, metrics.costePorLlamadaEur, 2)}
        subtitle="Inversión / llamadas"
      />
    ),
    coste_por_llamada_relativo: (
      <KpiCard
        key="coste_por_llamada_relativo"
        label={ACQUISITION_KPI_LABELS.coste_por_llamada_relativo}
        value={formatRelativePct(metrics.costePorLlamadaRelativoPct)}
        subtitle="% sobre ticket de 4.000 €"
      />
    ),
    cac: (
      <KpiCard
        key="cac"
        label={ACQUISITION_KPI_LABELS.cac}
        value={metrics.cacEur == null ? "—" : displayEur(money, metrics.cacEur, 2)}
        subtitle={`${formatNumberEs(metrics.cierresCount)} cierres`}
        tone="teal"
      />
    ),
    cac_relativo: (
      <KpiCard
        key="cac_relativo"
        label={ACQUISITION_KPI_LABELS.cac_relativo}
        value={formatRelativePct(metrics.cacRelativoPct)}
        subtitle="% sobre ticket de 4.000 €"
      />
    ),
  } as const;

  return (
    <div className="acq-block">
      <div className="acq-title">{title}</div>
      <div className="kpis kpis-5">{ACQUISITION_KPI_ORDER.map((id) => cards[id])}</div>
    </div>
  );
}
