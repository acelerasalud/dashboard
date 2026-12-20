import type { CerradoCohortView, FunnelCohortView } from "../../domain/caja-ventas/entities";
import { formatNumberEs, formatRoas } from "../../domain/caja-ventas/formatters";
import {
  CERRADO_KPI_LABELS,
  CERRADO_KPI_ORDER,
  FUNNEL_KPI_LABELS,
  FUNNEL_KPI_ORDER,
  cerradoLaterCollectedAmount,
  funnelLaterCollectedAmount,
} from "../../domain/caja-ventas/kpis";
import { KpiCard } from "../shared/KpiCard";
import { displayEur, displayPair, type MoneyView } from "./money";

export function CerradoKpiRow({
  view,
  money,
  tag = "",
}: {
  view: CerradoCohortView;
  money: MoneyView;
  tag?: string;
}) {
  const later = cerradoLaterCollectedAmount(view);
  const laterLabel =
    later > 0
      ? `Incluye +${displayPair(money, view.recolectadoMesesPosterioresEur, view.recolectadoMesesPosterioresUsd)} cobrados después`
      : `${formatNumberEs(view.salesRows)} ventas`;

  const cards = {
    facturado: (
      <KpiCard
        key="facturado"
        label={CERRADO_KPI_LABELS.facturado}
        value={displayPair(money, view.facturadoEur, view.facturadoUsd)}
        subtitle={`${formatNumberEs(view.salesRows)} ventas`}
        tag={tag}
      />
    ),
    recolectado_de_lo_facturado: (
      <KpiCard
        key="recolectado_de_lo_facturado"
        label={CERRADO_KPI_LABELS.recolectado_de_lo_facturado}
        value={displayPair(money, view.recolectadoDeLoFacturadoEur, view.recolectadoDeLoFacturadoUsd)}
        subtitle={laterLabel}
        tone="teal"
        tag={tag}
      />
    ),
    recibido_de_anteriores: (
      <KpiCard
        key="recibido_de_anteriores"
        label={CERRADO_KPI_LABELS.recibido_de_anteriores}
        value={displayPair(money, view.recibidoDeAnterioresEur, view.recibidoDeAnterioresUsd)}
        subtitle="Dinero recibido de fechas anteriores a las seleccionadas"
        tone="amber"
        tag={tag}
      />
    ),
  } as const;

  return (
    <>
      <div className="kpis kpis-3">
        {CERRADO_KPI_ORDER.map((id) => cards[id])}
      </div>
      <div className="kpi-secondary">
        Pendiente de lo facturado: <b>{displayEur(money, view.pendienteDeLoFacturadoEur)}</b>
      </div>
    </>
  );
}

export function FunnelKpiRow({
  view,
  money,
  tag = "",
}: {
  view: FunnelCohortView;
  money: MoneyView;
  tag?: string;
}) {
  const later = funnelLaterCollectedAmount(view);
  const cards = {
    dinero_invertido: (
      <KpiCard
        key="dinero_invertido"
        label={FUNNEL_KPI_LABELS.dinero_invertido}
        value={displayEur(money, view.dineroInvertidoEur, 2)}
        subtitle="Inversión Meta del periodo"
        tag={tag}
      />
    ),
    facturado: (
      <KpiCard
        key="facturado"
        label={FUNNEL_KPI_LABELS.facturado}
        value={displayPair(money, view.facturadoEur, view.facturadoUsd)}
        subtitle={`${formatNumberEs(view.activeSalesCount)} ventas activas`}
        tag={tag}
      />
    ),
    recolectado_de_lo_facturado: (
      <KpiCard
        key="recolectado_de_lo_facturado"
        label={FUNNEL_KPI_LABELS.recolectado_de_lo_facturado}
        value={displayPair(money, view.recolectadoDeLoFacturadoEur, view.recolectadoDeLoFacturadoUsd)}
        subtitle={
          later > 0
            ? `Incluye +${displayEur(money, later)} cobrados después`
            : "Cobrado de las ventas facturadas en el periodo"
        }
        tone="teal"
        tag={tag}
      />
    ),
    recibido_de_anteriores: (
      <KpiCard
        key="recibido_de_anteriores"
        label={FUNNEL_KPI_LABELS.recibido_de_anteriores}
        value={displayPair(money, view.recibidoDeAnterioresEur, view.recibidoDeAnterioresUsd)}
        subtitle="Dinero recibido de fechas anteriores a las seleccionadas"
        tone="amber"
        tag={tag}
      />
    ),
    roas_facturado: (
      <KpiCard
        key="roas_facturado"
        label={FUNNEL_KPI_LABELS.roas_facturado}
        value={formatRoas(view.roasFacturado)}
        subtitle="Facturado / inversión"
        tag={tag}
      />
    ),
    cash_collected_roas: (
      <KpiCard
        key="cash_collected_roas"
        label={FUNNEL_KPI_LABELS.cash_collected_roas}
        value={formatRoas(view.cashCollectedRoas)}
        subtitle="Recolectado de lo facturado / inversión"
        tone={view.cashCollectedRoas != null && view.cashCollectedRoas < 2 ? "amber" : "teal"}
        tag={tag}
      />
    ),
  } as const;

  return (
    <div className="kpis kpis-6">
      {FUNNEL_KPI_ORDER.map((id) => cards[id])}
    </div>
  );
}
