import { useMemo, useState } from "react";
import { formatNumberEs } from "../../domain/caja-ventas/formatters";
import type { EntregaSnapshot } from "../../application/entrega/dtos";
import {
  CLIENT_STATUS_FILTERS,
  type ClientStatusFilter,
  type DeliveryClient,
} from "../../domain/entrega/entities";
import { deliveryStatusLabel, deliveryStatusTone } from "../../domain/entrega/labels";
import { filterClientsByMentorAndStatus } from "../../domain/entrega/search";
import { KpiCard } from "../shared/KpiCard";
import { SectionHead } from "../shared/SectionHead";
import { StatusBadge } from "../shared/StatusBadge";
import { formatPct } from "./format";
import { StackedShareBar } from "./StackedShareBar";
import { ClientName } from "./ClientName";

const FILTER_LABELS: Record<ClientStatusFilter, string> = {
  todos: "Todos",
  vendiendo: "Vendiendo",
  estancado: "Estancados",
  inactivo: "Inactivos",
  sin_lanzar: "Sin lanzar",
};

type Props = {
  snapshot: EntregaSnapshot;
  selectedMentor: string;
  onMentorChange: (mentorCode: string) => void;
  onOpenClient: (client: DeliveryClient) => void;
};

export function MentorTab({ snapshot, selectedMentor, onMentorChange, onOpenClient }: Props) {
  const [status, setStatus] = useState<ClientStatusFilter>("todos");
  const mentor = snapshot.mentors.find((item) => item.mentorCode === selectedMentor) ?? snapshot.mentors[0] ?? null;
  const rows = useMemo(
    () => (mentor ? filterClientsByMentorAndStatus(snapshot.clients, mentor.mentorCode, status) : []),
    [mentor, snapshot.clients, status],
  );

  if (!mentor) {
    return (
      <div className="state-card">
        <h1>Sin mentores activos</h1>
      </div>
    );
  }

  return (
    <div className="fade">
      <SectionHead
        area="Entrega"
        section="Por mentor"
        number="02"
        eyebrow="Cartera · Estado · Alertas"
        title={
          <>
            Alumnas de <em>{mentor.mentorName}</em>
          </>
        }
        meta={`${formatNumberEs(mentor.totalActiveClients)} en activo · ${formatNumberEs(mentor.totalSalesReported)} ventas reportadas`}
      />

      <div className="mentor-switch">
        {snapshot.mentors.map((item) => (
          <button
            key={item.mentorCode}
            type="button"
            className={`wk ${item.mentorCode === mentor.mentorCode ? "on" : ""}`}
            onClick={() => onMentorChange(item.mentorCode)}
          >
            {item.mentorName}
          </button>
        ))}
      </div>

      <div className="kpis">
        <KpiCard label="Sin lanzar" value={formatNumberEs(mentor.sinLanzarCount)} subtitle="Fuera del cómputo de mercado" />
        <KpiCard
          label="En mercado"
          value={formatNumberEs(mentor.enMercadoCount)}
          subtitle={`${formatNumberEs(mentor.vendiendoCount)} vendiendo · ${formatNumberEs(mentor.estancadoCount)} estancados`}
          tone="teal"
        />
        <KpiCard
          label="Inactivos"
          value={formatNumberEs(mentor.inactivoCount)}
          subtitle={`${formatPct(mentor.inactivoPctMercado)} de en mercado`}
          tone="red"
        />
        <KpiCard
          label="Alertas abiertas"
          value={formatNumberEs(mentor.openAlertsCount)}
          subtitle={`${formatNumberEs(mentor.criticalAlertsCount)} críticas`}
          tone={mentor.criticalAlertsCount > 0 ? "red" : "amber"}
        />
      </div>

      <div className="card">
        <div className="ch">
          <div>
            <h3>Desglose de {mentor.mentorName}</h3>
            <div className="sub">Sin lanzar separado del mercado</div>
          </div>
        </div>
        <StackedShareBar
          total={mentor.totalActiveClients}
          segments={[
            { key: "sin", label: "Sin lanzar", value: mentor.sinLanzarCount, color: "#6f8fa6" },
            { key: "vendiendo", label: "Vendiendo", value: mentor.vendiendoCount, color: "#38e0d0" },
            { key: "estancado", label: "Estancados", value: mentor.estancadoCount, color: "#e0b040" },
            { key: "inactivo", label: "Inactivos", value: mentor.inactivoCount, color: "#e5484d" },
          ]}
        />
        <div className="legend" style={{ marginTop: 12 }}>
          <span><i style={{ background: "#6f8fa6" }} />Sin lanzar {formatNumberEs(mentor.sinLanzarCount)}</span>
          <span><i style={{ background: "#38e0d0" }} />Vendiendo {formatPct(mentor.vendiendoPctMercado)}</span>
          <span><i style={{ background: "#e0b040" }} />Estancados {formatPct(mentor.estancadoPctMercado)}</span>
          <span><i style={{ background: "#e5484d" }} />Inactivos {formatPct(mentor.inactivoPctMercado)}</span>
        </div>
      </div>

      <div className="filter-row">
        {CLIENT_STATUS_FILTERS.map((item) => (
          <button key={item} type="button" className={`wk ${status === item ? "on" : ""}`} onClick={() => setStatus(item)}>
            {FILTER_LABELS[item]}
          </button>
        ))}
      </div>

      <div className="card">
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>Nutricionista</th>
                <th>Programa</th>
                <th>Estado</th>
                <th className="r">Ventas</th>
                <th className="r">Semanas</th>
                <th>Alertas</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="empty">
                    No hay alumnas con este filtro.
                  </td>
                </tr>
              ) : (
                rows.map((client) => (
                  <tr key={client.id} className="click-row" onClick={() => onOpenClient(client)}>
                    <td>
                      <ClientName className="nm" name={client.clientName} program={client.program} />
                      <span className="xs">{client.slackChannelName ? `#${client.slackChannelName}` : "Sin canal"}</span>
                    </td>
                    <td>{client.program}</td>
                    <td>
                      <StatusBadge tone={deliveryStatusTone(client.deliveryStatus)} label={deliveryStatusLabel(client.deliveryStatus)} />
                    </td>
                    <td className="r">{formatNumberEs(client.salesReportedCount)}</td>
                    <td className="r">{formatNumberEs(client.weeksWithMetricsCount)}</td>
                    <td>
                      {client.openAlertsCount > 0 ? (
                        <StatusBadge
                          tone={client.criticalAlertsCount > 0 ? "danger" : "warning"}
                          label={`${client.openAlertsCount} abiertas`}
                        />
                      ) : (
                        <span className="xs">Sin alertas</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
