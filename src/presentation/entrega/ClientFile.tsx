import { useMemo, useState } from "react";
import { formatNumberEs } from "../../domain/caja-ventas/formatters";
import type { EntregaRepository } from "../../application/entrega/ports";
import { prepareEntregoAudit, requestEntregoAudit } from "../../application/entrega/requestAudit";
import {
  PROTOCOL5_METRIC_KEYS,
  WEEK_RANGE_PRESETS,
  type DeliveryClientDetail,
  type WeekRangePreset,
} from "../../domain/entrega/entities";
import {
  deliveryStatusLabel,
  deliveryStatusTone,
  salesSourceLabel,
} from "../../domain/entrega/labels";
import { SEMAPHORE_LEGEND, resolveMetricStatus } from "../../domain/entrega/semaphore";
import { filterWeeksByRange, isValidOptionalRange, rangeForPreset } from "../../domain/entrega/weekRange";
import { StatusBadge } from "../shared/StatusBadge";
import { formatDateTimeEs, formatIsoDayEs, formatMetricValue } from "./format";

const PRESET_LABELS: Record<WeekRangePreset, string> = {
  last4: "Últimas 4 semanas",
  last8: "Últimas 8 semanas",
  all: "Todo",
  custom: "Rango personalizado",
};

type Props = {
  detail: DeliveryClientDetail;
  requestedBy: string;
  repository: EntregaRepository;
  onClose: () => void;
  onDetailChange: (detail: DeliveryClientDetail) => void;
};

export function ClientFile({ detail, requestedBy, repository, onClose, onDetailChange }: Props) {
  const [preset, setPreset] = useState<WeekRangePreset>("last8");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [auditError, setAuditError] = useState<string | null>(null);
  const [auditOk, setAuditOk] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const client = detail.client;
  const range = rangeForPreset(preset, detail.weeks, {
    start: customStart || null,
    end: customEnd || null,
  });
  const weeks = useMemo(() => filterWeeksByRange(detail.weeks, range), [detail.weeks, range]);
  const benchmarks = detail.benchmarks;
  const metricKeys = PROTOCOL5_METRIC_KEYS.filter((key) => benchmarks.some((item) => item.metricKey === key));
  const latestWeek = detail.weeks[0] ?? null;
  const prepared = prepareEntregoAudit({
    client,
    latestWeek,
    decisions: detail.decisions,
    alerts: detail.alerts,
    requestedBy,
  });

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prepared.copyPrompt);
      setCopyState("Prompt copiado para pegar en @ENTREGO");
    } catch {
      setCopyState("No se pudo copiar. Selecciona el texto del historial.");
    }
  }

  async function requestAudit() {
    setSaving(true);
    setAuditError(null);
    setAuditOk(null);
    const result = await requestEntregoAudit(repository, {
      client,
      latestWeek,
      decisions: detail.decisions,
      alerts: detail.alerts,
      requestedBy,
    });
    setSaving(false);
    if (!result.ok) {
      setAuditError(result.error.message);
      return;
    }
    onDetailChange({
      ...detail,
      auditRequests: [result.value.request, ...detail.auditRequests],
    });
    setAuditOk("Solicitud guardada para ENTREGO.");
  }

  return (
    <div className="client-file fade">
      <div className="client-file-head">
        <div>
          <span className="eyebrow">Ficha de cliente</span>
          <h1 className="title">{client.clientName}</h1>
          <div className="chips">
            <span className="chip">Mentor <b>{client.mentorName}</b></span>
            <span className="chip">Programa <b>{client.program}</b></span>
            <StatusBadge tone={deliveryStatusTone(client.deliveryStatus)} label={deliveryStatusLabel(client.deliveryStatus)} />
          </div>
        </div>
        <div className="client-file-actions">
          {client.slackChannelUrl ? (
            <a className="btn" href={client.slackChannelUrl} target="_blank" rel="noreferrer">
              Canal de Slack
            </a>
          ) : null}
          {client.driveSheetUrl ? (
            <a className="btn" href={client.driveSheetUrl} target="_blank" rel="noreferrer">
              Google Sheet
            </a>
          ) : null}
          <button className="btn" type="button" onClick={onClose}>
            Cerrar ficha
          </button>
        </div>
      </div>

      <div className="card">
        <div className="ch">
          <div>
            <h3>Resumen de estado</h3>
            <div className="sub">Última actividad, ventas reportadas y fuentes</div>
          </div>
        </div>
        <p className="status-summary">{client.statusSummary ?? "Sin resumen de estado todavía."}</p>
        <div className="chips">
          <span className="chip">Última actividad <b>{formatDateTimeEs(client.lastActivityAt)}</b></span>
          <span className="chip">Ventas reportadas <b>{formatNumberEs(client.salesReportedCount)}</b></span>
          <span className="chip">
            Fuentes{" "}
            <b>
              {client.salesSources.length > 0
                ? client.salesSources.map(salesSourceLabel).join(" · ")
                : "sin ventas reportadas"}
            </b>
          </span>
        </div>
      </div>

      <div className="card">
        <div className="ch">
          <div>
            <h3>Métricas semana a semana</h3>
            <div className="sub">Semáforo de 4 colores del Protocolo 5 EVO</div>
          </div>
        </div>
        <div className="legend semaphore-legend">
          {SEMAPHORE_LEGEND.map((item) => (
            <span key={item.color}>
              <i className={`sem-${item.color}`} />
              {item.label}: {item.hint}
            </span>
          ))}
        </div>
        <div className="filter-row">
          {WEEK_RANGE_PRESETS.map((item) => (
            <button key={item} type="button" className={`wk ${preset === item ? "on" : ""}`} onClick={() => setPreset(item)}>
              {PRESET_LABELS[item]}
            </button>
          ))}
        </div>
        {preset === "custom" ? (
          <div className="custom-range">
            <label>
              Desde
              <input type="date" value={customStart} onChange={(event) => setCustomStart(event.target.value)} />
            </label>
            <label>
              Hasta
              <input type="date" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} />
            </label>
            {!isValidOptionalRange(customStart || null, customEnd || null) ? (
              <span className="alert">El rango desde/hasta no es válido.</span>
            ) : null}
          </div>
        ) : null}

        {detail.weeks.length === 0 ? (
          <div className="empty">
            Este alumno todavía no tiene hoja de métricas sincronizada. No se muestran datos inventados.
          </div>
        ) : weeks.length === 0 ? (
          <div className="empty">No hay semanas de métricas en el rango seleccionado.</div>
        ) : (
          <div className="tw">
            <table className="metrics-table">
              <thead>
                <tr>
                  <th>Semana</th>
                  {metricKeys.map((key) => (
                    <th key={key}>{benchmarks.find((item) => item.metricKey === key)?.metricLabel ?? key}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {weeks.map((week) => (
                  <tr key={week.id}>
                    <td>
                      <span className="nm">{week.weekLabel}</span>
                      <span className="xs">{formatIsoDayEs(week.weekStart)}</span>
                    </td>
                    {metricKeys.map((key) => {
                      const color = resolveMetricStatus(key, week.metrics, week.statuses, benchmarks);
                      const benchmark = benchmarks.find((item) => item.metricKey === key);
                      return (
                        <td key={key}>
                          <span className={`sem-cell ${color ? `sem-${color}` : "sem-empty"}`}>
                            {formatMetricValue(week.metrics[key] ?? null, benchmark)}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <div className="ch">
          <div>
            <h3>Cambios y decisiones de la mentor</h3>
            <div className="sub">Orden cronológico inverso</div>
          </div>
        </div>
        {detail.decisions.length === 0 ? (
          <div className="empty">Todavía no hay decisiones registradas para este alumno.</div>
        ) : (
          <ol className="decision-list">
            {detail.decisions.map((decision) => (
              <li key={decision.id}>
                <div className="decision-date">{formatIsoDayEs(decision.decisionDate)}</div>
                <div>
                  <b>{decision.title}</b>
                  <p>{decision.summary}</p>
                  {decision.slackPermalink ? (
                    <a href={decision.slackPermalink} target="_blank" rel="noreferrer">
                      Ver en Slack
                    </a>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="card">
        <div className="ch">
          <div>
            <h3>Auditoría ENTREGO</h3>
            <div className="sub">Solicitud persistida y prompt listo para pegar</div>
          </div>
        </div>
        <div className="audit-actions">
          <button className="btn primary" type="button" disabled={saving} onClick={() => void requestAudit()}>
            Solicitar auditoría e informe completo a ENTREGO
          </button>
          <button className="btn" type="button" onClick={() => void copyPrompt()}>
            Copiar prompt para @ENTREGO
          </button>
        </div>
        {auditError ? <div className="alert">{auditError}</div> : null}
        {auditOk ? <div className="okmsg">{auditOk}</div> : null}
        {copyState ? <div className="okmsg">{copyState}</div> : null}
        {detail.auditRequests.length === 0 ? (
          <div className="empty">Aún no hay solicitudes de auditoría para este alumno.</div>
        ) : (
          <ul className="audit-history">
            {detail.auditRequests.map((request) => (
              <li key={request.id}>
                <b>{formatDateTimeEs(request.requestedAt)}</b>
                <span>
                  {request.requestedBy} · {request.targetBot} · {request.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
