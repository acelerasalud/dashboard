import { useMemo, useState } from "react";
import type { EntregaRepository } from "../../application/entrega/ports";
import { requestMetricsTracking } from "../../application/entrega/requestMetricsTracking";
import {
  METRICS_TRACKING_CONFIRMATION,
  latestMetricsTrackingRequest,
  metricsTrackingButtonState,
} from "../../domain/entrega/audit";
import {
  CLIENT_SHEET_COLUMNS,
  METRICS_GRANULARITIES,
  WEEK_RANGE_PRESETS,
  type ClientMonthlyMetrics,
  type ClientWeeklyMetrics,
  type DeliveryClientDetail,
  type MetricsGranularity,
  type WeekRangePreset,
} from "../../domain/entrega/entities";
import { auditRequestStatusLabel } from "../../domain/entrega/labels";
import {
  filterMonthsByRange,
  formatMonthLabelEs,
  formatReferenceTicketLabel,
  formatSheetMetricValue,
  formatWeeksCountBadge,
  resolveReferenceTicket,
} from "../../domain/entrega/clientSheet";
import { SEMAPHORE_LEGEND, resolveMetricStatus } from "../../domain/entrega/semaphore";
import { filterWeeksByRange, isValidOptionalRange, rangeForPreset } from "../../domain/entrega/weekRange";
import { formatIsoDayEs } from "./format";

const PRESET_LABELS: Record<WeekRangePreset, string> = {
  last4: "Últimas 4 semanas",
  last8: "Últimas 8 semanas",
  all: "Todo",
  custom: "Rango personalizado",
};

const GRANULARITY_LABELS: Record<MetricsGranularity, string> = {
  month: "Mes por mes",
  week: "Semana por semana",
};

type SheetRow = {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly metrics: ClientWeeklyMetrics["metrics"];
  readonly statuses: ClientWeeklyMetrics["statuses"];
  readonly ticketEur: number | null;
  readonly ticketIsDefault: boolean;
};

type Props = {
  detail: DeliveryClientDetail;
  requestedBy: string;
  repository: EntregaRepository;
  onDetailChange: (detail: DeliveryClientDetail) => void;
};

function monthRow(month: ClientMonthlyMetrics): SheetRow {
  return {
    id: month.monthKey,
    title: formatMonthLabelEs(month.monthKey),
    subtitle: formatWeeksCountBadge(month.weeksCount),
    metrics: month.metrics,
    statuses: month.statuses,
    ticketEur: month.ticketEur,
    ticketIsDefault: month.ticketIsDefault,
  };
}

function weekRow(week: ClientWeeklyMetrics): SheetRow {
  return {
    id: week.id,
    title: week.weekLabel,
    subtitle: formatIsoDayEs(week.weekStart),
    metrics: week.metrics,
    statuses: week.statuses,
    ticketEur: week.ticketEur,
    ticketIsDefault: week.ticketIsDefault,
  };
}

export function ClientMetricsCard({ detail, requestedBy, repository, onDetailChange }: Props) {
  const [granularity, setGranularity] = useState<MetricsGranularity>("month");
  const [preset, setPreset] = useState<WeekRangePreset>("last8");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [trackingOk, setTrackingOk] = useState<string | null>(null);
  const [trackingSaving, setTrackingSaving] = useState(false);

  const range = rangeForPreset(preset, detail.weeks, {
    start: customStart || null,
    end: customEnd || null,
  });
  const weeks = useMemo(() => filterWeeksByRange(detail.weeks, range), [detail.weeks, range]);
  const months = useMemo(() => filterMonthsByRange(detail.months, range), [detail.months, range]);
  const rows = granularity === "month" ? months.map(monthRow) : weeks.map(weekRow);
  const ticket = resolveReferenceTicket(rows);
  const hasAnyMetrics = detail.weeks.length > 0 || detail.months.length > 0;
  const periodHeader = granularity === "month" ? "Mes" : "Semana";
  const latestTracking = latestMetricsTrackingRequest(detail.auditRequests);
  const trackingButton = metricsTrackingButtonState({
    driveSheetId: detail.client.driveSheetId,
    weeksCount: detail.weeks.length,
    monthsCount: detail.months.length,
    latestStatus: latestTracking?.status ?? null,
  });

  async function requestTracking() {
    setTrackingSaving(true);
    setTrackingError(null);
    setTrackingOk(null);
    const result = await requestMetricsTracking(repository, detail, requestedBy);
    setTrackingSaving(false);
    if (!result.ok) {
      setTrackingError(result.error.message);
      return;
    }
    onDetailChange({
      ...detail,
      auditRequests: [result.value, ...detail.auditRequests],
    });
    setTrackingOk(METRICS_TRACKING_CONFIRMATION);
  }

  return (
    <div className="card">
      <div className="ch">
        <div>
          <h3>Métricas</h3>
          <div className="sub">Hoja del cliente · semáforo de 4 colores del Protocolo 5 EVO</div>
        </div>
        <div className="granularity-switch" role="tablist" aria-label="Granularidad de métricas">
          {METRICS_GRANULARITIES.map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={granularity === item}
              className={`wk ${granularity === item ? "on" : ""}`}
              onClick={() => setGranularity(item)}
            >
              {GRANULARITY_LABELS[item]}
            </button>
          ))}
        </div>
      </div>
      <div className="metrics-controls">
        <div className="legend semaphore-legend">
          {SEMAPHORE_LEGEND.map((item) => (
            <span key={item.color}>
              <i className={`sem-${item.color}`} />
              {item.label}: {item.hint}
            </span>
          ))}
          <span className="ticket-chip">{formatReferenceTicketLabel(ticket)}</span>
        </div>
        <div className="filter-row">
          {WEEK_RANGE_PRESETS.map((item) => (
            <button key={item} type="button" className={`wk ${preset === item ? "on" : ""}`} onClick={() => setPreset(item)}>
              {PRESET_LABELS[item]}
            </button>
          ))}
        </div>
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

      {!hasAnyMetrics ? (
        <div className="empty">
          Este alumno todavía no tiene hoja de métricas sincronizada. No se muestran datos inventados.
        </div>
      ) : rows.length === 0 ? (
        <div className="empty">
          {granularity === "month"
            ? "No hay meses de métricas en el rango seleccionado."
            : "No hay semanas de métricas en el rango seleccionado."}
        </div>
      ) : (
        <div className="metrics-sheet">
          <table className="metrics-table">
            <thead>
              <tr>
                <th className="sticky-col">{periodHeader}</th>
                {CLIENT_SHEET_COLUMNS.map((column) => (
                  <th key={column.key}>{column.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="sticky-col">
                    <span className="nm">{row.title}</span>
                    <span className={granularity === "month" ? "week-badge" : "xs"}>{row.subtitle}</span>
                  </td>
                  {CLIENT_SHEET_COLUMNS.map((column) => {
                    const value = row.metrics[column.key] ?? null;
                    const formatted = formatSheetMetricValue(column.key, value);
                    if (!column.semaphore) {
                      return (
                        <td key={column.key}>
                          <span className="metric-plain">{formatted}</span>
                        </td>
                      );
                    }
                    const color = resolveMetricStatus(column.key, row.metrics, row.statuses, detail.benchmarks);
                    return (
                      <td key={column.key}>
                        <span className={`sem-cell ${color ? `sem-${color}` : "sem-empty"}`}>{formatted}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {trackingButton.visible ? (
        <div className="metrics-tracking">
          {hasAnyMetrics ? (
            <div className="empty">
              Este alumno no tiene hoja de Drive sincronizada. El rastreo buscará el archivo en su canal de Slack.
            </div>
          ) : null}
          <button
            className="btn primary"
            type="button"
            disabled={!trackingButton.enabled || trackingSaving}
            onClick={() => void requestTracking()}
          >
            Rastreo de métricas
          </button>
          {latestTracking ? (
            <div className="metrics-tracking-status">
              Última solicitud de rastreo: <b>{auditRequestStatusLabel(latestTracking.status)}</b>
              {" · "}
              {latestTracking.requestedBy}
            </div>
          ) : (
            <div className="metrics-tracking-status">Todavía no hay solicitudes de rastreo para este alumno.</div>
          )}
          {trackingError ? <div className="alert">{trackingError}</div> : null}
          {trackingOk ? <div className="okmsg">{trackingOk}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
