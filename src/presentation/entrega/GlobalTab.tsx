import { formatNumberEs } from "../../domain/caja-ventas/formatters";
import type { EntregaSnapshot } from "../../application/entrega/dtos";
import { stackedShare } from "../../domain/entrega/metrics";
import { KpiCard } from "../shared/KpiCard";
import { SectionHead } from "../shared/SectionHead";
import { formatDateTimeEs, formatPct } from "./format";
import { StackedShareBar } from "./StackedShareBar";

const MARKET_COLORS = {
  vendiendo: "#38e0d0",
  estancado: "#e0b040",
  inactivo: "#e5484d",
} as const;

export function GlobalTab({ snapshot }: { snapshot: EntregaSnapshot }) {
  const summary = snapshot.summary;
  return (
    <div className="fade">
      <SectionHead
        area="Entrega"
        section="Visión global"
        number="01"
        eyebrow="Nutricionistas · Mentoras · Mercado"
        title={
          <>
            Control de <em>entrega</em>
          </>
        }
        meta={
          summary.lastSyncedAt
            ? `Última sincronización ${formatDateTimeEs(summary.lastSyncedAt)} · ${formatNumberEs(summary.clientsWithSheetCount)} hojas de métricas`
            : "Cartera de alumnas en activo"
        }
      />

      <div className="kpis kpis-3">
        <KpiCard
          label="Clientes en activo"
          value={formatNumberEs(summary.totalActiveClients)}
          subtitle={`${formatNumberEs(summary.totalSalesReported)} ventas reportadas`}
          tone="teal"
        />
        <div className="kpi kpi-aside">
          <div className="kl">
            <span>Sin lanzar</span>
            <span className="tg">Fuera de mercado</span>
          </div>
          <div className="kv">{formatNumberEs(summary.sinLanzarCount)}</div>
          <div className="ks">
            {formatPct(summary.sinLanzarPctTotal)} del total. Queda fuera del cómputo de mercado.
          </div>
        </div>
        <KpiCard
          label="En mercado"
          value={formatNumberEs(summary.enMercadoCount)}
          subtitle={`${formatPct(summary.enMercadoPctTotal)} de las alumnas en activo`}
        />
      </div>

      <div className="kpis">
        <KpiCard
          label="Vendiendo"
          value={formatNumberEs(summary.vendiendoCount)}
          subtitle={`${formatPct(summary.vendiendoPctMercado)} de en mercado`}
          tone="teal"
        />
        <KpiCard
          label="Estancados"
          value={formatNumberEs(summary.estancadoCount)}
          subtitle={`${formatPct(summary.estancadoPctMercado)} de en mercado`}
          tone="amber"
        />
        <KpiCard
          label="Inactivos"
          value={formatNumberEs(summary.inactivoCount)}
          subtitle={`${formatPct(summary.inactivoPctMercado)} de en mercado`}
          tone="red"
        />
        <KpiCard
          label="Alertas abiertas"
          value={formatNumberEs(summary.openAlertsCount)}
          subtitle={`${formatNumberEs(summary.criticalAlertsCount)} críticas · ${formatNumberEs(summary.highAlertsCount)} altas`}
          tone={summary.criticalAlertsCount > 0 ? "red" : ""}
        />
      </div>

      <div className="grid2">
        <div className="card">
          <div className="ch">
            <div>
              <h3>Composición de la cartera</h3>
              <div className="sub">Sin lanzar se muestra aparte y no entra en el desglose de mercado</div>
            </div>
          </div>
          <div className="share-block">
            <div className="share-label">Total en activo · {formatNumberEs(summary.totalActiveClients)}</div>
            <StackedShareBar
              total={summary.totalActiveClients}
              segments={[
                { key: "sin", label: "Sin lanzar", value: summary.sinLanzarCount, color: "#6f8fa6" },
                { key: "mercado", label: "En mercado", value: summary.enMercadoCount, color: "#38e0d0" },
              ]}
            />
          </div>
          <div className="share-block">
            <div className="share-label">En mercado · {formatNumberEs(summary.enMercadoCount)}</div>
            <StackedShareBar
              total={summary.enMercadoCount}
              segments={[
                { key: "vendiendo", label: "Vendiendo", value: summary.vendiendoCount, color: MARKET_COLORS.vendiendo },
                { key: "estancado", label: "Estancados", value: summary.estancadoCount, color: MARKET_COLORS.estancado },
                { key: "inactivo", label: "Inactivos", value: summary.inactivoCount, color: MARKET_COLORS.inactivo },
              ]}
            />
          </div>
          <div className="legend" style={{ marginTop: 14 }}>
            <span><i style={{ background: "#6f8fa6" }} />Sin lanzar</span>
            <span><i style={{ background: MARKET_COLORS.vendiendo }} />Vendiendo</span>
            <span><i style={{ background: MARKET_COLORS.estancado }} />Estancados</span>
            <span><i style={{ background: MARKET_COLORS.inactivo }} />Inactivos</span>
          </div>
        </div>

        <div className="card">
          <div className="ch">
            <div>
              <h3>Comparativa por mentor</h3>
              <div className="sub">Mismo desglose de mercado, mentor a mentor</div>
            </div>
          </div>
          {snapshot.mentors.map((mentor) => (
            <div className="mentor-compare" key={mentor.mentorCode}>
              <div className="mentor-compare-head">
                <b>{mentor.mentorName}</b>
                <span>
                  {formatNumberEs(mentor.totalActiveClients)} activas · {formatNumberEs(mentor.enMercadoCount)} en mercado ·{" "}
                  {formatNumberEs(mentor.openAlertsCount)} alertas
                </span>
              </div>
              <StackedShareBar
                total={mentor.totalActiveClients}
                segments={[
                  { key: "sin", label: "Sin lanzar", value: mentor.sinLanzarCount, color: "#6f8fa6" },
                  { key: "vendiendo", label: "Vendiendo", value: mentor.vendiendoCount, color: MARKET_COLORS.vendiendo },
                  { key: "estancado", label: "Estancados", value: mentor.estancadoCount, color: MARKET_COLORS.estancado },
                  { key: "inactivo", label: "Inactivos", value: mentor.inactivoCount, color: MARKET_COLORS.inactivo },
                ]}
              />
              <div className="mentor-compare-meta">
                Sin lanzar {formatNumberEs(mentor.sinLanzarCount)} · Vendiendo {formatPct(mentor.vendiendoPctMercado)} ·
                Estancados {formatPct(mentor.estancadoPctMercado)} · Inactivos {formatPct(mentor.inactivoPctMercado)}
                {" · "}
                {formatNumberEs(stackedShare(mentor.enMercadoCount, mentor.totalActiveClients), 1)} % en mercado
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
