import { useMemo, useState } from "react";
import type { EntregaSnapshot } from "../../application/entrega/dtos";
import {
  ALERT_SEVERITY_FILTERS,
  ALERT_STATUS_FILTERS,
  type AlertSeverityFilter,
  type AlertStatus,
  type AlertStatusFilter,
  type DeliveryAlert,
} from "../../domain/entrega/entities";
import {
  alertSeverityLabel,
  alertSeverityTone,
  alertStatusLabel,
  deliveryStatusLabel,
} from "../../domain/entrega/labels";
import { SectionHead } from "../shared/SectionHead";
import { StatusBadge } from "../shared/StatusBadge";
import { formatDateTimeEs } from "./format";
import { ClientName } from "./ClientName";

const SEVERITY_LABELS: Record<AlertSeverityFilter, string> = {
  todas: "Todas",
  critica: "Crítica",
  alta: "Alta",
  media: "Media",
};

type Props = {
  snapshot: EntregaSnapshot;
  savingId: string | null;
  statusError: string | null;
  onOpenClient: (clientId: string) => void;
  onStatusChange: (alert: DeliveryAlert, next: AlertStatus) => void;
};

export function AlertsTab({ snapshot, savingId, statusError, onOpenClient, onStatusChange }: Props) {
  const [severity, setSeverity] = useState<AlertSeverityFilter>("todas");
  const [mentor, setMentor] = useState("todas");
  const [status, setStatus] = useState<AlertStatusFilter>("abierta");

  const rows = useMemo(() => {
    return snapshot.alerts.filter((alert) => {
      if (severity !== "todas" && alert.severity !== severity) return false;
      if (mentor !== "todas" && alert.mentorCode !== mentor) return false;
      if (alert.status !== status) return false;
      return true;
    });
  }, [mentor, severity, snapshot.alerts, status]);

  return (
    <div className="fade">
      <SectionHead
        area="Entrega"
        section="Alertas"
        number="03"
        eyebrow="SLA · Seguimiento · Mercado"
        title={
          <>
            Alertas de <em>entrega</em>
          </>
        }
        meta={`${rows.length} visibles · ${snapshot.summary.openAlertsCount} abiertas o en curso`}
      />

      {statusError ? <div className="alert" style={{ marginTop: 12 }}>{statusError}</div> : null}

      <div className="filter-stack">
        <div className="filter-row">
          {ALERT_SEVERITY_FILTERS.map((item) => (
            <button key={item} type="button" className={`wk ${severity === item ? "on" : ""}`} onClick={() => setSeverity(item)}>
              {SEVERITY_LABELS[item]}
            </button>
          ))}
        </div>
        <div className="filter-row">
          <button type="button" className={`wk ${mentor === "todas" ? "on" : ""}`} onClick={() => setMentor("todas")}>
            Todas las mentoras
          </button>
          {snapshot.mentors.map((item) => (
            <button
              key={item.mentorCode}
              type="button"
              className={`wk ${mentor === item.mentorCode ? "on" : ""}`}
              onClick={() => setMentor(item.mentorCode)}
            >
              {item.mentorName}
            </button>
          ))}
        </div>
        <div className="filter-row">
          {ALERT_STATUS_FILTERS.map((item) => (
            <button key={item} type="button" className={`wk ${status === item ? "on" : ""}`} onClick={() => setStatus(item)}>
              {alertStatusLabel(item)}
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        {rows.length === 0 ? (
          <div className="empty">No hay alertas con estos filtros.</div>
        ) : (
          rows.map((alert) => (
            <article className="alert-row" key={alert.id}>
              <div className="alert-row-main">
                <div className="alert-row-top">
                  <StatusBadge tone={alertSeverityTone(alert.severity)} label={alertSeverityLabel(alert.severity)} />
                  <StatusBadge tone={alert.status === "resuelta" ? "success" : "neutral"} label={alertStatusLabel(alert.status)} />
                  <span className="xs">{alert.mentorName} · {alert.program} · {deliveryStatusLabel(alert.deliveryStatus)}</span>
                </div>
                <button type="button" className="linkish" onClick={() => onOpenClient(alert.clientId)}>
                  <ClientName name={alert.clientName} program={alert.program} />
                </button>
                <h3>{alert.title}</h3>
                <p>{alert.description}</p>
                <div className="alert-row-meta">
                  <span>{formatDateTimeEs(alert.detectedAt)}</span>
                  {alert.slackPermalink ? (
                    <a href={alert.slackPermalink} target="_blank" rel="noreferrer">
                      Abrir en Slack
                    </a>
                  ) : null}
                </div>
              </div>
              <label className="alert-status">
                Estado
                <select
                  className="sel"
                  value={alert.status}
                  disabled={savingId === alert.id}
                  onChange={(event) => onStatusChange(alert, event.target.value as AlertStatus)}
                >
                  {ALERT_STATUS_FILTERS.map((item) => (
                    <option key={item} value={item}>
                      {alertStatusLabel(item)}
                    </option>
                  ))}
                </select>
              </label>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
