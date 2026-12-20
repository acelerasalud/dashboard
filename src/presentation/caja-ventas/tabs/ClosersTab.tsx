import { useMemo, useState } from "react";
import type { CajaVentasSnapshot } from "../../../application/caja-ventas/dtos";
import {
  CLOSER_BREAKDOWN_FUNNELS,
  closerFunnelLabel,
  funnelBreakdown,
  generalCloserCards,
  groupedByCloser,
  type CloserBreakdownFunnel,
} from "../../../domain/caja-ventas/closersPerformance";
import { formatNumberEs, formatPercent } from "../../../domain/caja-ventas/formatters";
import { FunnelPill } from "../../shared/StatusBadge";
import { SectionHead } from "../../shared/SectionHead";
import { displayEur, type MoneyView } from "../money";

type Props = { snapshot: CajaVentasSnapshot; money: MoneyView };

export function ClosersTab({ snapshot, money }: Props) {
  const [funnelFilter, setFunnelFilter] = useState<CloserBreakdownFunnel | "all">("all");
  const cards = useMemo(() => generalCloserCards(snapshot.closersPerformance), [snapshot.closersPerformance]);
  const grouped = useMemo(
    () => groupedByCloser(snapshot.closersPerformance, funnelFilter),
    [snapshot.closersPerformance, funnelFilter],
  );
  const byFunnel = useMemo(
    () => funnelBreakdown(snapshot.closersPerformance, funnelFilter),
    [snapshot.closersPerformance, funnelFilter],
  );

  return (
    <div className="fade">
      <SectionHead
        section="Eficacia de closers"
        number="08"
        eyebrow={`Llamadas, cierres y cohorte · ${snapshot.rangeLabel}`}
        title={
          <>
            Eficacia de <em>closers</em>
          </>
        }
        meta={`${snapshot.rangeLabel} · Andrea, Rubén Chumillas y Alex`}
      />

      <div className="closer-grid">
        {cards.map((card) => (
          <article className="closer-card" key={card.closerCode}>
            <div className="closer-card-head">
              <span className="eyebrow">{card.closerName}</span>
              <span className="pilltag">General</span>
            </div>
            <div className="closer-rate">
              <span>% de cierre</span>
              <b>{formatPercent(card.closeRatePct, 2)}</b>
            </div>
            <dl className="closer-metrics">
              <div>
                <dt>Llamadas</dt>
                <dd>{formatNumberEs(card.llamadasCount)}</dd>
              </div>
              <div>
                <dt>Cierres</dt>
                <dd>{formatNumberEs(card.cierresCount)}</dd>
              </div>
              <div>
                <dt>Facturado</dt>
                <dd>{displayEur(money, card.facturadoEur)}</dd>
              </div>
              <div>
                <dt>Recolectado de lo facturado</dt>
                <dd>{displayEur(money, card.recolectadoDeLoFacturadoEur)}</dd>
              </div>
            </dl>
          </article>
        ))}
      </div>

      <div className="card">
        <div className="ch">
          <div>
            <h3>Desglose por embudo</h3>
            <div className="sub">Llamadas, cierres y % de cierre de cada closer en VSL, Social, Webinar y Back-end</div>
          </div>
          <div className="filter-pills">
            <button
              type="button"
              className={`wk ${funnelFilter === "all" ? "on" : ""}`}
              onClick={() => setFunnelFilter("all")}
            >
              Todos
            </button>
            {CLOSER_BREAKDOWN_FUNNELS.map((funnel) => (
              <button
                key={funnel}
                type="button"
                className={`wk ${funnelFilter === funnel ? "on" : ""}`}
                onClick={() => setFunnelFilter(funnel)}
              >
                {closerFunnelLabel(funnel)}
              </button>
            ))}
          </div>
        </div>
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>Closer</th>
                <th>Embudo</th>
                <th className="r">Llamadas</th>
                <th className="r">Cierres</th>
                <th className="r">% de cierre</th>
              </tr>
            </thead>
            <tbody>
              {grouped.map((group) => (
                <CloserGroupRows key={group.closerCode} group={group} />
              ))}
            </tbody>
          </table>
        </div>
        {funnelFilter === "all" ? (
          <p className="kpi-secondary">
            {byFunnel.map((group) => closerFunnelLabel(group.funnel)).join(" · ")} · el % de cierre muestra — cuando el
            closer no tuvo llamadas en ese embudo.
          </p>
        ) : null}
      </div>
    </div>
  );
}

function CloserGroupRows({
  group,
}: {
  group: ReturnType<typeof groupedByCloser>[number];
}) {
  return (
    <>
      <tr className="gh">
        <td colSpan={5}>{group.closerName}</td>
      </tr>
      {group.rows.map((row) => (
        <tr key={`${row.closerCode}-${row.funnel}`}>
          <td>
            <span className="nm">{row.closerName}</span>
          </td>
          <td>
            {row.funnel === "all" ? (
              closerFunnelLabel(row.funnel)
            ) : (
              <FunnelPill funnel={row.funnel} label={closerFunnelLabel(row.funnel)} />
            )}
          </td>
          <td className="r">{formatNumberEs(row.llamadasCount)}</td>
          <td className="r">{formatNumberEs(row.cierresCount)}</td>
          <td className="r">
            <b style={{ color: "#fff" }}>{formatPercent(row.closeRatePct, 2)}</b>
          </td>
        </tr>
      ))}
    </>
  );
}
